import http from 'node:http';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import * as Y from 'yjs';
import { io as createClient } from '../../client/node_modules/socket.io-client/build/esm/index.js';
import { Document } from '../models/Document.js';
import { User } from '../models/User.js';
import { attachSocket } from '../sockets/index.js';
import { createEmptyYDoc, encodeYDoc, yjsToAst } from '../utils/ast.js';
import { env } from '../utils/env.js';

const CLIENT_COUNT = 10;
const EDITS_PER_CLIENT = 200;
const DOC_ID = 'stress-test-doc-1';

function serializeBlocks(ydoc) {
  const blocks = ydoc.getArray('blocks');
  return blocks.toArray().map((map) => ({
    id: map.get('id'),
    type: map.get('type'),
    content: map.get('content')?.toString() ?? '',
  }));
}

function performRandomEdit(ydoc, clientIndex, step) {
  const blocks = ydoc.getArray('blocks');
  const roll = Math.random();

  ydoc.transact(() => {
    if (blocks.length === 0 || roll < 0.2) {
      // Add a block
      const map = new Y.Map();
      map.set('id', crypto.randomUUID());
      map.set('type', 'paragraph');
      const text = new Y.Text();
      text.insert(0, `c${clientIndex}-b${step} `);
      map.set('content', text);
      const pos = Math.floor(Math.random() * (blocks.length + 1));
      blocks.insert(pos, [map]);
      return;
    }

    if (roll < 0.3 && blocks.length > 1) {
      // Remove a random block (keep at least 1)
      const pos = Math.floor(Math.random() * blocks.length);
      blocks.delete(pos, 1);
      return;
    }

    const target = blocks.get(Math.floor(Math.random() * blocks.length));
    const ytext = target?.get('content');
    if (!(ytext instanceof Y.Text)) return;

    if (ytext.length === 0 || roll < 0.75) {
      // Insert text
      const pos = Math.floor(Math.random() * (ytext.length + 1));
      ytext.insert(pos, `x${clientIndex}`);
    } else {
      // Delete text
      const pos = Math.floor(Math.random() * ytext.length);
      const len = Math.min(2, ytext.length - pos);
      if (len > 0) ytext.delete(pos, len);
    }
  });
}

async function main() {
  const startedAt = Date.now();
  const initialYDoc = createEmptyYDoc();
  const users = Array.from({ length: CLIENT_COUNT }, (_, i) => ({
    _id: { toString: () => `64b0000000000000000000${String(i).padStart(2, '0')}` },
    name: `StressUser-${i + 1}`,
    email: `stress${i + 1}@example.com`,
    toJSON() {
      return { id: this._id.toString(), name: this.name, email: this.email };
    },
  }));

  const fakeDoc = {
    _id: DOC_ID,
    title: 'Stress Test Document',
    owner: users[0]._id.toString(),
    collaborators: users.slice(1).map((u) => u._id.toString()),
    yjsState: encodeYDoc(initialYDoc),
    root: yjsToAst(initialYDoc),
    save: async () => undefined,
    toJSON() {
      return { id: DOC_ID, title: this.title, owner: this.owner, collaborators: this.collaborators };
    },
  };
  initialYDoc.destroy();

  // Stub Mongoose lookups so the stress test runs standalone without external DB
  User.findById = async (id) => users.find((u) => u._id.toString() === String(id)) || null;
  Document.findById = async (id) => (String(id) === DOC_ID ? fakeDoc : null);

  const httpServer = http.createServer();
  const ioServer = attachSocket(httpServer);
  await new Promise((resolve) => httpServer.listen(0, resolve));
  const { port } = httpServer.address();

  const clients = [];

  try {
    for (let i = 0; i < CLIENT_COUNT; i += 1) {
      const token = jwt.sign({ sub: users[i]._id.toString() }, env.jwtSecret);
      const socket = createClient(`http://localhost:${port}`, {
        auth: { token },
        transports: ['websocket'],
        reconnection: false,
      });
      const ydoc = new Y.Doc();

      const synced = new Promise((resolve, reject) => {
        socket.on('connect_error', reject);
        socket.on('yjs:sync-step1', (serverVector) => {
          const diff = Y.encodeStateAsUpdate(ydoc, new Uint8Array(serverVector));
          if (diff.byteLength > 0) socket.emit('yjs:sync-step2', diff);
        });
        socket.on('yjs:sync-step2', (update) => {
          if (update.byteLength > 0) Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
          resolve();
        });
        socket.on('yjs:update', (update) => {
          Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
        });
        ydoc.on('update', (update, origin) => {
          if (origin !== 'remote' && socket.connected) {
            socket.emit('yjs:update', update);
          }
        });
        socket.on('connect', () => {
          socket.emit('doc:join', { documentId: DOC_ID }, (res) => {
            if (res?.error) reject(new Error(res.error));
            else socket.emit('yjs:sync-step1', Y.encodeStateVector(ydoc));
          });
        });
      });

      await synced;
      clients.push({ index: i, socket, ydoc });
    }

    // Run 200 concurrent random edits on each of the 10 clients
    await Promise.all(
      clients.map(async ({ index, ydoc }) => {
        for (let step = 0; step < EDITS_PER_CLIENT; step += 1) {
          performRandomEdit(ydoc, index, step);
          if (step % 10 === 0) {
            await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 6)));
          }
        }
      }),
    );

    // Allow in-flight Socket.io updates to settle and converge
    const baseline = JSON.stringify(serializeBlocks(clients[0].ydoc));
    const deadline = Date.now() + 5000;
    let converged = false;
    while (Date.now() < deadline) {
      const ref = JSON.stringify(serializeBlocks(clients[0].ydoc));
      if (clients.every((c) => JSON.stringify(serializeBlocks(c.ydoc)) === ref)) {
        converged = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }

    const snapshots = clients.map((c) => JSON.stringify(serializeBlocks(c.ydoc)));
    const uniqueStates = new Set(snapshots).size;
    const finalBlockCount = clients[0].ydoc.getArray('blocks').length;
    const durationMs = Date.now() - startedAt;

    console.log('\n=== SyncDoc Yjs Stress Test Report ===');
    console.log(`Clients:          ${CLIENT_COUNT}`);
    console.log(`Edits per client: ${EDITS_PER_CLIENT}`);
    console.log(`Total edits:      ${CLIENT_COUNT * EDITS_PER_CLIENT}`);
    console.log(`Final blocks:     ${finalBlockCount}`);
    console.log(`Unique states:    ${uniqueStates}`);
    console.log(`Duration:         ${durationMs} ms`);
    console.log(`Result:           ${converged && uniqueStates === 1 ? 'PASS' : 'FAIL'}`);
    console.log('======================================\n');

    if (!converged || uniqueStates !== 1 || !baseline) {
      process.exitCode = 1;
    }
  } finally {
    for (const { socket, ydoc } of clients) {
      socket.disconnect();
      ydoc.destroy();
    }
    await new Promise((resolve) => ioServer.close(() => resolve()));
  }
}

main().catch((err) => {
  console.error('Stress test failed:', err);
  process.exit(1);
});
