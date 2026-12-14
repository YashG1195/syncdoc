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
      const token = socket.handshake.auth?.token;
      const user = await userFromToken(token);
      if (!user) return next(new Error('Unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('doc:join', async ({ documentId }, ack) => {
      try {
        const doc = await Document.findById(documentId);
        if (!doc) {
          ack?.({ error: 'Document not found' });
          return;
        }
        if (!canAccessDocument(doc, socket.user._id)) {
          ack?.({ error: 'Forbidden' });
          return;
        }
        await joinDocumentRoom(socket, documentId);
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
