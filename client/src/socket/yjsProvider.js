import { io } from 'socket.io-client';
import * as Y from 'yjs';
import { getSocketUrl, getToken } from '../services/api.js';

export function connectYjs(documentId, ydoc, { onAwareness, onMeta } = {}) {
  const socket = io(getSocketUrl(), {
    auth: { token: getToken() },
    transports: ['websocket'],
  });

  const onUpdate = (update, origin) => {
    if (origin === 'remote') return;
    socket.emit('yjs:update', update);
  };

  ydoc.on('update', onUpdate);

  const ready = new Promise((resolve, reject) => {
    socket.on('connect_error', (err) => reject(err));

    socket.on('connect', () => {
      socket.emit('doc:join', { documentId }, (res) => {
        if (res?.error) reject(new Error(res.error));
        else {
          onMeta?.(res.data);
          resolve(res.data);
        }
      });
    });
  });

  socket.on('yjs:sync', (state) => {
    const bytes = new Uint8Array(state);
    Y.applyUpdate(ydoc, bytes, 'remote');
  });

  socket.on('yjs:update', (update) => {
    const bytes = new Uint8Array(update);
    Y.applyUpdate(ydoc, bytes, 'remote');
  });

  socket.on('awareness:update', (payload) => onAwareness?.('update', payload));
  socket.on('awareness:leave', (payload) => onAwareness?.('leave', payload));

  function sendAwareness(payload) {
    socket.emit('awareness:update', payload);
  }

  function destroy() {
    ydoc.off('update', onUpdate);
    socket.disconnect();
  }

  return { socket, ready, sendAwareness, destroy };
}
