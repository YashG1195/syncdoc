import * as Y from 'yjs';
import { Document } from '../models/Document.js';
import { astToYjs, encodeYDoc, yDocFromState, yjsToAst } from '../utils/ast.js';

const rooms = new Map();

function getOrCreateRoom(docId) {
  if (!rooms.has(docId)) {
    rooms.set(docId, {
      ydoc: null,
      sockets: new Set(),
      locks: new Map(),
      saveTimer: null,
      loading: null,
    });
  }
  return rooms.get(docId);
}

function toUint8Array(payload) {
  if (payload instanceof Uint8Array) return payload;
  if (payload instanceof ArrayBuffer) return new Uint8Array(payload);
  if (ArrayBuffer.isView(payload)) {
    return new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
  }
  return new Uint8Array(payload);
}

async function loadRoom(docId) {
  const room = getOrCreateRoom(docId);
  if (room.ydoc) return room;
  if (room.loading) {
    await room.loading;
    return room;
  }

  room.loading = (async () => {
    const doc = await Document.findById(docId);
    if (!doc) throw Object.assign(new Error('Document not found'), { status: 404 });
    const ydoc = doc.yjsState?.length ? yDocFromState(doc.yjsState) : astToYjs(doc.root);
    ydoc.on('update', (update, origin) => {
      if (origin && typeof origin.to === 'function') {
        origin.to(docId).emit('yjs:update', Buffer.from(update));
      }
      scheduleSave(docId);
    });
    room.ydoc = ydoc;
  })();

  try {
    await room.loading;
  } finally {
    room.loading = null;
  }
  return room;
}

function scheduleSave(docId) {
  const room = rooms.get(docId);
  if (!room) return;
  if (room.saveTimer) clearTimeout(room.saveTimer);
  room.saveTimer = setTimeout(() => {
    persistRoom(docId).catch((err) => console.error('persist failed', err));
  }, 2000);
}

async function persistRoom(docId) {
  const room = rooms.get(docId);
  if (!room?.ydoc) return;
  const doc = await Document.findById(docId);
  if (!doc) return;
  doc.yjsState = encodeYDoc(room.ydoc);
  doc.root = yjsToAst(room.ydoc);
  await doc.save();
}

async function leaveDocumentRoom(socket, docId) {
  const room = rooms.get(docId);
  if (!room) return;
  socket.leave(docId);
  room.sockets.delete(socket);
  for (const [blockId, lock] of room.locks) {
    if (lock.clientId === socket.id) {
      clearTimeout(lock.timer);
      room.locks.delete(blockId);
      socket.to(docId).emit('block-lock:update', { blockId, lock: null });
    }
  }
  socket.to(docId).emit('awareness:leave', { clientId: socket.id });
  if (room.sockets.size === 0) {
    if (room.saveTimer) {
      clearTimeout(room.saveTimer);
      room.saveTimer = null;
    }
    try {
      await persistRoom(docId);
    } finally {
      room.ydoc?.destroy();
      rooms.delete(docId);
    }
  }
}

export function getActiveRoomCount() {
  return rooms.size;
}

export async function joinDocumentRoom(socket, docId) {
  const prevDocId = socket.data?.docId;
  if (prevDocId && prevDocId !== docId) {
    await leaveDocumentRoom(socket, prevDocId);
  }

  const room = await loadRoom(docId);
  socket.join(docId);
  room.sockets.add(socket);
  socket.data = { ...socket.data, docId };

  socket.emit('block-lock:snapshot', [...room.locks.values()].map(({ timer, ...lock }) => lock));

  // Yjs sync step 1: send server's state vector so client can return any missing updates
  const stateVector = Y.encodeStateVector(room.ydoc);
  socket.emit('yjs:sync-step1', Buffer.from(stateVector));

  if (!socket.data.yjsHandlersAttached) {
    socket.data.yjsHandlersAttached = true;

    socket.on('yjs:sync-step1', (payload) => {
      try {
        const activeDocId = socket.data?.docId;
        const activeRoom = activeDocId ? rooms.get(activeDocId) : null;
        if (!activeRoom?.ydoc) return;
        const clientVector = toUint8Array(payload);
        const diff = Y.encodeStateAsUpdate(activeRoom.ydoc, clientVector);
        socket.emit('yjs:sync-step2', Buffer.from(diff));
      } catch (err) {
        console.error('yjs:sync-step1', err);
      }
    });

    socket.on('yjs:sync-step2', (payload) => {
      try {
        const activeDocId = socket.data?.docId;
        const activeRoom = activeDocId ? rooms.get(activeDocId) : null;
        if (!activeRoom?.ydoc) return;
        const update = toUint8Array(payload);
        if (update.byteLength > 0) {
          Y.applyUpdate(activeRoom.ydoc, update, socket);
        }
      } catch (err) {
        console.error('yjs:sync-step2', err);
      }
    });

    socket.on('yjs:update', (payload) => {
      try {
        const activeDocId = socket.data?.docId;
        const activeRoom = activeDocId ? rooms.get(activeDocId) : null;
        if (!activeRoom?.ydoc) return;
        const update = toUint8Array(payload);
        Y.applyUpdate(activeRoom.ydoc, update, socket);
      } catch (err) {
        console.error('yjs:update', err);
      }
    });

    socket.on('awareness:update', (payload) => {
      const activeDocId = socket.data?.docId;
      if (!activeDocId) return;
      const userId = socket.user?._id?.toString();
      const name = socket.user?.name || 'Collaborator';
      const color = typeof payload?.color === 'string' ? payload.color : '#8c2f0d';
      const activeBlockId = typeof payload?.activeBlockId === 'string' ? payload.activeBlockId : null;
      socket.to(activeDocId).emit('awareness:update', { clientId: socket.id, userId, name, color, activeBlockId });

      const activeRoom = rooms.get(activeDocId);
      if (!activeRoom) return;
      for (const [blockId, lock] of activeRoom.locks) {
        if (lock.clientId === socket.id && blockId !== activeBlockId) {
          clearTimeout(lock.timer);
          activeRoom.locks.delete(blockId);
          socket.to(activeDocId).emit('block-lock:update', { blockId, lock: null });
        }
      }
      if (!activeBlockId) return;
      const previous = activeRoom.locks.get(activeBlockId);
      if (previous?.timer) clearTimeout(previous.timer);
      const lock = { blockId: activeBlockId, clientId: socket.id, userId, name, color, expiresAt: Date.now() + 10000 };
      lock.timer = setTimeout(() => {
        if (activeRoom.locks.get(activeBlockId)?.clientId !== socket.id) return;
        activeRoom.locks.delete(activeBlockId);
        socket.to(activeDocId).emit('block-lock:update', { blockId: activeBlockId, lock: null });
      }, 10000);
      activeRoom.locks.set(activeBlockId, lock);
      socket.to(activeDocId).emit('block-lock:update', { blockId: activeBlockId, lock: { ...lock, timer: undefined } });
    });

    socket.on('disconnect', async () => {
      const activeDocId = socket.data?.docId;
      if (activeDocId) {
        await leaveDocumentRoom(socket, activeDocId);
      }
    });
  }
}

export function canAccessDocument(doc, userId) {
  const id = userId.toString();
  if (doc.owner.toString() === id) return true;
  return doc.collaborators.some((c) => c.toString() === id);
}
