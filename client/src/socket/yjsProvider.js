import { io } from 'socket.io-client';
import * as Y from 'yjs';
import { getSocketUrl, getToken } from '../services/api.js';

export function connectYjs(documentId, ydoc, { onAwareness, onLocks, onMeta, onStatus, onError, onDelta } = {}) {
  const socket = io(getSocketUrl(), {
    auth: { token: getToken() },
    transports: ['websocket'],
  });

  const onUpdate = (update, origin) => {
    if (origin === 'remote') return;
    if (socket.connected) {
      socket.emit('yjs:update', update);
    }
  };

  ydoc.on('update', onUpdate);

  let settled = false;
  const ready = new Promise((resolve, reject) => {
    socket.on('connect_error', (err) => {
      onStatus?.(false);
      onError?.(err);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    socket.on('connect', () => {
      socket.emit('doc:join', { documentId }, (res) => {
        if (res?.error) {
          const err = new Error(res.error);
          onStatus?.(false);
          onError?.(err);
          if (!settled) {
            settled = true;
            reject(err);
          }
          return;
        }
        onMeta?.(res.data);
        onStatus?.(true);
        // Yjs sync step 1: send local state vector to receive missing server updates
        socket.emit('yjs:sync-step1', Y.encodeStateVector(ydoc));
        if (!settled) {
          settled = true;
          resolve(res.data);
        }
      });
    });
  });

  socket.on('disconnect', () => {
    onStatus?.(false);
  });

  // Server sends its state vector -> respond with any local updates the server is missing
  socket.on('yjs:sync-step1', (serverVector) => {
    const diff = Y.encodeStateAsUpdate(ydoc, new Uint8Array(serverVector));
    if (diff.byteLength > 0) {
      socket.emit('yjs:sync-step2', diff);
    }
  });

  // Server sends missing updates for our state vector
  socket.on('yjs:sync-step2', (update) => {
    const bytes = new Uint8Array(update);
    if (bytes.byteLength > 0) {
      onDelta?.({ bytes: bytes.byteLength, timestamp: Date.now() });
      Y.applyUpdate(ydoc, bytes, 'remote');
    }
  });

  // Incremental remote updates
  socket.on('yjs:update', (update) => {
    const bytes = new Uint8Array(update);
    onDelta?.({ bytes: bytes.byteLength, timestamp: Date.now() });
    Y.applyUpdate(ydoc, bytes, 'remote');
  });

  socket.on('awareness:sync', (states) => onAwareness?.('sync', states));
  socket.on('awareness:update', (payload) => onAwareness?.('update', payload));
  socket.on('awareness:leave', (payload) => onAwareness?.('leave', payload));
  socket.on('block-lock:snapshot', (locks) => onLocks?.('snapshot', locks));
  socket.on('block-lock:update', (payload) => onLocks?.('update', payload));

  function sendAwareness(payload) {
    socket.emit('awareness:update', payload);
  }

  function destroy() {
    ydoc.off('update', onUpdate);
    socket.disconnect();
  }

  return { socket, ready, sendAwareness, destroy };
}
