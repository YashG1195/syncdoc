import cors from 'cors';
import express from 'express';
import http from 'node:http';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import api from './routes/index.js';
import { attachSocket } from './sockets/index.js';
import { connectDb } from './utils/db.js';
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

async function main() {
  await connectDb();
  const app = createApp();
  const server = http.createServer(app);
  attachSocket(server);
  server.listen(env.port, () => {
    console.log(`SyncDoc server on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
