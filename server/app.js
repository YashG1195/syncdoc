import cors from 'cors';
import express from 'express';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import api from './routes/index.js';
import { env } from './utils/env.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', api);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
