import http from 'node:http';
import { createApp } from './app.js';
import { attachSocket } from './sockets/index.js';
import { connectDb } from './utils/db.js';
import { env } from './utils/env.js';

export { createApp };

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
