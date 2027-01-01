import * as Y from 'yjs';
import { Document } from '../models/Document.js';
import { astToYjs, encodeYDoc, yDocFromState, yjsToAst } from '../utils/ast.js';

const rooms = new Map();
const LOCK_TTL_MS = 10_000;
const AWARENESS_THROTTLE_MS = 50; // max 20 updates/s per client

function getOrCreateRoom(docId) {
  if (!rooms.has(docId)) {
    rooms.set(docId, {
      ydoc: null,
      sockets: new Set(),
      awareness: new Map(),
      locks: new Map(),
      saveTimer: null,
      loading: null,
    });
  }
  return rooms.get(docId);
}

function serializeLock(lock) {
  const { timer, ...rest } = lock;
  return rest;
}

function refreshBlockLock(socket, docId, activeRoom, blockId, meta = {}) {
  const userId = meta.userId || socket.user?._id?.toString();
  const name = meta.name || socket.user?.name || 'Collaborator';
  const color = typeof meta.color === 'string' ? meta.color : '#8c2f0d';
  const previous = activeRoom.locks.get(blockId);
  if (previous && previous.clientId !== socket.id && previous.expiresAt > Date.now()) {
    return;
  }
  if (previous?.timer) clearTimeout(previous.timer);
  const lock = {
    blockId,
    clientId: socket.id,
    userId,
    name,
    color,
    expiresAt: Date.now() + LOCK_TTL_MS,
  };
  lock.timer = setTimeout(() => {
    if (activeRoom.locks.get(blockId)?.clientId !== socket.id) return;
    activeRoom.locks.delete(blockId);
    socket.to(docId).emit('block-lock:update', { blockId, lock: null });
  }, LOCK_TTL_MS);
  activeRoom.locks.set(blockId, lock);
  socket.to(docId).emit('block-lock:update', { blockId, lock: serializeLock(lock) });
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
  if (socket.data?.awarenessThrottleTimer) {
    clearTimeout(socket.data.awarenessThrottleTimer);
    socket.data.awarenessThrottleTimer = null;
  }
  if (socket.data) {
    socket.data.pendingAwarenessPayload = null;
    socket.data.activeBlockId = null;
  }
  socket.leave(docId);
  room.sockets.delete(socket);
  room.awareness.delete(socket.id);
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
    for (const lock of room.locks.values()) {
      clearTimeout(lock.timer);
    }
    room.locks.clear();
    try {
      await persistRoom(docId);
    } finally {
      room.ydoc?.destroy();
      rooms.delete(docId);
    }
  }
}

function normalizeOffset(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.floor(value));
}

function applyAwarenessUpdate(socket, payload) {
  const activeDocId = socket.data?.docId;
  if (!activeDocId) return;
  const activeRoom = rooms.get(activeDocId);
  if (!activeRoom) return;

  const userId = socket.user?._id?.toString();
  const name = socket.user?.name || 'Collaborator';
  const color = typeof payload?.color === 'string' ? payload.color : '#8c2f0d';
  const blockId = typeof payload?.blockId === 'string'
    ? payload.blockId
    : (typeof payload?.activeBlockId === 'string' ? payload.activeBlockId : null);
  const anchorOffset = blockId ? normalizeOffset(payload?.anchorOffset) : null;
  const focusOffset = blockId ? normalizeOffset(payload?.focusOffset) : null;

  const state = {
    clientId: socket.id,
    userId,
    name,
    color,
    blockId,
    activeBlockId: blockId,
    anchorOffset,
    focusOffset,
  };

  socket.data.activeBlockId = blockId;
  socket.data.awarenessLastSentAt = Date.now();
  activeRoom.awareness.set(socket.id, state);
  socket.to(activeDocId).emit('awareness:update', state);

  for (const [lockedBlockId, lock] of activeRoom.locks) {
    if (lock.clientId === socket.id && lockedBlockId !== blockId) {
      clearTimeout(lock.timer);
      activeRoom.locks.delete(lockedBlockId);
      socket.to(activeDocId).emit('block-lock:update', { blockId: lockedBlockId, lock: null });
    }
  }
  if (!blockId) return;
  refreshBlockLock(socket, activeDocId, activeRoom, blockId, state);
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
  socket.data = { ...socket.data, docId, activeBlockId: null };

  socket.emit('awareness:sync', [...room.awareness.values()]);
  socket.emit('block-lock:snapshot', [...room.locks.values()].map(serializeLock));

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
        // Never hard-reject edits: CRDT always merges incoming updates
        Y.applyUpdate(activeRoom.ydoc, update, socket);
        // Refresh soft-lock TTL on editing activity
        if (socket.data?.activeBlockId) {
          const awareness = activeRoom.awareness.get(socket.id);
          refreshBlockLock(socket, activeDocId, activeRoom, socket.data.activeBlockId, awareness);
        }
      } catch (err) {
        console.error('yjs:update', err);
      }
    });

    socket.on('awareness:update', (payload) => {
      if (!socket.data?.docId) return;
      const now = Date.now();
      const lastSentAt = socket.data.awarenessLastSentAt || 0;
      const elapsed = now - lastSentAt;

      if (elapsed >= AWARENESS_THROTTLE_MS) {
        if (socket.data.awarenessThrottleTimer) {
          clearTimeout(socket.data.awarenessThrottleTimer);
          socket.data.awarenessThrottleTimer = null;
        }
        socket.data.pendingAwarenessPayload = null;
        applyAwarenessUpdate(socket, payload);
        return;
      }

      socket.data.pendingAwarenessPayload = payload;
      if (!socket.data.awarenessThrottleTimer) {
        socket.data.awarenessThrottleTimer = setTimeout(() => {
          socket.data.awarenessThrottleTimer = null;
          const pending = socket.data.pendingAwarenessPayload;
          socket.data.pendingAwarenessPayload = null;
          if (pending && socket.connected && socket.data?.docId) {
            applyAwarenessUpdate(socket, pending);
          }
        }, AWARENESS_THROTTLE_MS - elapsed);
      }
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
