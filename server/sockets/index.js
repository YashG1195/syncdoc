import { Server } from 'socket.io';
import { userFromToken } from '../middleware/auth.js';
import { Document } from '../models/Document.js';
import { env } from '../utils/env.js';
import { canAccessDocument, joinDocumentRoom } from './documentRoom.js';

export function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.clientOrigin, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
      const token = socket.handshake.auth?.token || bearerToken;
      const user = await userFromToken(token);
      if (!user) return next(new Error('Unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('doc:join', async ({ documentId } = {}, ack) => {
      try {
        if (!documentId) {
          ack?.({ error: 'documentId is required' });
          return;
        }
        const doc = await Document.findById(documentId);
        if (!doc) {
          ack?.({ error: 'Document not found' });
          return;
        }
        if (!canAccessDocument(doc, socket.user._id)) {
          ack?.({ error: 'Forbidden' });
          return;
        }
        await joinDocumentRoom(socket, String(documentId));
        ack?.({
          data: {
            document: doc.toJSON(),
            user: socket.user.toJSON(),
          },
        });
      } catch (err) {
        ack?.({ error: err.message || 'Failed to join' });
      }
    });
  });

  return io;
}
