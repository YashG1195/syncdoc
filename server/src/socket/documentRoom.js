import * as Y from 'yjs';
import { Document } from '../models/Document.js';
import { encodeYDoc, yDocFromState, yDocToAst } from '../utils/ast.js';

const rooms = new Map();

function getOrCreateRoom(docId) {
  if (!rooms.has(docId)) {
    rooms.set(docId, {
      ydoc: null,
      sockets: new Set(),
      saveTimer: null,
      loading: null,
    });
  }
  return rooms.get(docId);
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
    room.ydoc = yDocFromState(doc.yjsState);
    if (room.ydoc.getArray('blocks').length === 0 && doc.ast?.length) {
      // empty CRDT but AST exists — still a valid empty doc
    }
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
  }, 800);
}

async function persistRoom(docId) {
  const room = rooms.get(docId);
  if (!room?.ydoc) return;
  const ast = yDocToAst(room.ydoc);
  const yjsState = encodeYDoc(room.ydoc);
  await Document.findByIdAndUpdate(docId, { ast, yjsState });
}

export async function joinDocumentRoom(socket, docId) {
  const room = await loadRoom(docId);
  socket.join(docId);
  room.sockets.add(socket);

  const state = Y.encodeStateAsUpdate(room.ydoc);
  socket.emit('yjs:sync', Buffer.from(state));

  socket.on('yjs:update', (payload) => {
    try {
      const update = payload instanceof ArrayBuffer ? new Uint8Array(payload) : new Uint8Array(payload);
      Y.applyUpdate(room.ydoc, update);
      socket.to(docId).emit('yjs:update', Buffer.from(update));
      scheduleSave(docId);
    } catch (err) {
      console.error('yjs:update', err);
    }
  });

  socket.on('awareness:update', (payload) => {
    socket.to(docId).emit('awareness:update', { clientId: socket.id, ...payload });
  });

  socket.on('disconnect', async () => {
    room.sockets.delete(socket);
    socket.to(docId).emit('awareness:leave', { clientId: socket.id });
    if (room.sockets.size === 0) {
      if (room.saveTimer) clearTimeout(room.saveTimer);
      await persistRoom(docId);
      room.ydoc?.destroy();
      rooms.delete(docId);
    }
  });
}

export function canAccessDocument(doc, userId) {
  const id = userId.toString();
  if (doc.owner.toString() === id) return true;
  return doc.collaborators.some((c) => c.toString() === id);
}
