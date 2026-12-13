import http from 'node:http';
import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { attachSocket } from './socket/index.js';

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
