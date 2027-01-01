import http from 'node:http';
import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import * as Y from 'yjs';
import { io as createClient } from '../../client/node_modules/socket.io-client/build/esm/index.js';
import { env } from '../utils/env.js';

const OWNER_ID = '64b000000000000000000001';
const COLLAB_ID = '64b000000000000000000002';
const STRANGER_ID = '64b000000000000000000099';

const mockUserFindById = jest.fn();
const mockDocumentFindById = jest.fn();

jest.unstable_mockModule('../models/User.js', () => ({
  User: {
    findById: mockUserFindById,
  },
}));

jest.unstable_mockModule('../models/Document.js', () => ({
  Document: {
    findById: mockDocumentFindById,
  },
}));

const { attachSocket } = await import('../sockets/index.js');
const { getActiveRoomCount } = await import('../sockets/documentRoom.js');

function makeUser(id, name = 'Test User') {
  return {
    _id: { toString: () => id },
    name,
    email: `${id}@example.com`,
    toJSON() {
      return { id, name: this.name, email: this.email };
    },
  };
}

function makeDoc(id, initialYDoc) {
  return {
    _id: id,
    title: 'Shared Doc',
    owner: OWNER_ID,
    collaborators: [COLLAB_ID],
    yjsState: initialYDoc ? Buffer.from(Y.encodeStateAsUpdate(initialYDoc)) : null,
    root: null,
    save: jest.fn().mockResolvedValue(undefined),
    toJSON() {
      return { id, title: this.title, owner: this.owner, collaborators: this.collaborators };
    },
  };
}

function connectClient(port, token) {
  return createClient(`http://localhost:${port}`, {
    auth: token ? { token } : undefined,
    transports: ['websocket'],
    reconnection: false,
  });
}

describe('Socket.io Yjs sync server', () => {
  let httpServer;
  let ioServer;
  let port;
  const openClients = [];

  beforeAll((done) => {
    httpServer = http.createServer();
    ioServer = attachSocket(httpServer);
    httpServer.listen(0, () => {
      port = httpServer.address().port;
      done();
    });
  });

  afterEach(async () => {
    while (openClients.length) {
      const c = openClients.pop();
      if (c.connected) c.disconnect();
    }
    const deadline = Date.now() + 2000;
    while (getActiveRoomCount() > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    jest.clearAllMocks();
  });

  afterAll((done) => {
    ioServer.close(() => done());
  });

  test('rejects socket handshake without a valid JWT', async () => {
    const client = connectClient(port, null);
    openClients.push(client);

    const err = await new Promise((resolve) => {
      client.on('connect_error', resolve);
    });
    expect(err.message).toBe('Unauthorized');
  });

  test('verifies document access before allowing user to join room', async () => {
    const strangerToken = jwt.sign({ sub: STRANGER_ID }, env.jwtSecret);
    mockUserFindById.mockResolvedValue(makeUser(STRANGER_ID, 'Stranger'));
    mockDocumentFindById.mockResolvedValue(makeDoc('doc-auth-1'));

    const client = connectClient(port, strangerToken);
    openClients.push(client);

    await new Promise((resolve) => client.on('connect', resolve));
    const res = await new Promise((resolve) => {
      client.emit('doc:join', { documentId: 'doc-auth-1' }, resolve);
    });

    expect(res.error).toBe('Forbidden');
  });

  test('performs state vector exchange and broadcasts incremental updates between peers', async () => {
    const initialDoc = new Y.Doc();
    initialDoc.getText('content').insert(0, 'Hello');

    const dbDoc = makeDoc('doc-sync-1', initialDoc);
    mockDocumentFindById.mockResolvedValue(dbDoc);
    mockUserFindById.mockImplementation(async (id) => {
      if (id === OWNER_ID) return makeUser(OWNER_ID, 'Owner');
      if (id === COLLAB_ID) return makeUser(COLLAB_ID, 'Collab');
      return null;
    });

    const ownerToken = jwt.sign({ sub: OWNER_ID }, env.jwtSecret);
    const collabToken = jwt.sign({ sub: COLLAB_ID }, env.jwtSecret);

    const clientA = connectClient(port, ownerToken);
    const clientB = connectClient(port, collabToken);
    openClients.push(clientA, clientB);

    const ydocA = new Y.Doc();
    const ydocB = new Y.Doc();

    await Promise.all([
      new Promise((resolve) => clientA.on('connect', resolve)),
      new Promise((resolve) => clientB.on('connect', resolve)),
    ]);

    // Wire up state vector exchange + incremental updates on both test clients
    const wireSync = (client, ydoc) => {
      const synced = new Promise((resolve) => {
        client.on('yjs:sync-step1', (serverVector) => {
          const diff = Y.encodeStateAsUpdate(ydoc, new Uint8Array(serverVector));
          if (diff.byteLength > 0) client.emit('yjs:sync-step2', diff);
        });
        client.on('yjs:sync-step2', (update) => {
          if (update.byteLength > 0) Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
          resolve();
        });
      });
      client.on('yjs:update', (update) => {
        Y.applyUpdate(ydoc, new Uint8Array(update), 'remote');
      });
      ydoc.on('update', (update, origin) => {
        if (origin !== 'remote') client.emit('yjs:update', update);
      });
      return synced;
    };

    const syncedA = wireSync(clientA, ydocA);
    const syncedB = wireSync(clientB, ydocB);

    const joinA = await new Promise((resolve) => {
      clientA.emit('doc:join', { documentId: 'doc-sync-1' }, resolve);
    });
    expect(joinA.data.document.id).toBe('doc-sync-1');
    clientA.emit('yjs:sync-step1', Y.encodeStateVector(ydocA));
    await syncedA;
    expect(ydocA.getText('content').toString()).toBe('Hello');

    const joinB = await new Promise((resolve) => {
      clientB.emit('doc:join', { documentId: 'doc-sync-1' }, resolve);
    });
    expect(joinB.data.document.id).toBe('doc-sync-1');
    clientB.emit('yjs:sync-step1', Y.encodeStateVector(ydocB));
    await syncedB;
    expect(ydocB.getText('content').toString()).toBe('Hello');

    // Incremental update from A -> B
    const bUpdated = new Promise((resolve) => {
      ydocB.on('update', (_u, origin) => {
        if (origin === 'remote') resolve();
      });
    });
    ydocA.getText('content').insert(5, ' World');
    await bUpdated;
    expect(ydocB.getText('content').toString()).toBe('Hello World');
  });

  test('hydrates from yjsState, debounces 2s saves, and flushes/destroys room on last disconnect', async () => {
    const seededDoc = new Y.Doc();
    seededDoc.getText('content').insert(0, 'Seeded');
    const dbDoc = makeDoc('doc-persist-1', seededDoc);
    mockDocumentFindById.mockResolvedValue(dbDoc);
    mockUserFindById.mockResolvedValue(makeUser(OWNER_ID, 'Owner'));

    const ownerToken = jwt.sign({ sub: OWNER_ID }, env.jwtSecret);
    const client = connectClient(port, ownerToken);
    openClients.push(client);

    await new Promise((resolve) => client.on('connect', resolve));
    const joinRes = await new Promise((resolve) => {
      client.emit('doc:join', { documentId: 'doc-persist-1' }, resolve);
    });
    expect(joinRes.data.document.id).toBe('doc-persist-1');
    expect(getActiveRoomCount()).toBe(1);

    // Send an update and verify save is debounced (not called immediately)
    const localDoc = new Y.Doc();
    const updatePromise = new Promise((resolve) => {
      localDoc.on('update', (u) => resolve(u));
    });
    localDoc.getText('content').insert(0, '!');
    const update = await updatePromise;

    client.emit('yjs:update', update);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(dbDoc.save).not.toHaveBeenCalled();

    // Wait past the 2s debounce window and verify persistence
    await new Promise((resolve) => setTimeout(resolve, 2050));
    expect(dbDoc.save).toHaveBeenCalledTimes(1);
    const savedDoc = new Y.Doc();
    Y.applyUpdate(savedDoc, new Uint8Array(dbDoc.yjsState));
    expect(savedDoc.getText('content').toString()).toContain('Seeded');

    // Send another update then immediately disconnect to verify flush + room destruction
    const localDoc2 = new Y.Doc();
    const updatePromise2 = new Promise((resolve) => {
      localDoc2.on('update', (u) => resolve(u));
    });
    localDoc2.getText('content').insert(0, '?');
    client.emit('yjs:update', await updatePromise2);
    await new Promise((resolve) => setTimeout(resolve, 50));

    client.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(dbDoc.save).toHaveBeenCalledTimes(2);
    expect(getActiveRoomCount()).toBe(0);
  });

  test('broadcasts awareness and soft block-locks while still merging CRDT edits', async () => {
    const initialDoc = new Y.Doc();
    initialDoc.getText('content').insert(0, 'Hi');
    const dbDoc = makeDoc('doc-lock-1', initialDoc);
    mockDocumentFindById.mockResolvedValue(dbDoc);
    mockUserFindById.mockImplementation(async (id) => {
      if (id === OWNER_ID) return makeUser(OWNER_ID, 'Priya');
      if (id === COLLAB_ID) return makeUser(COLLAB_ID, 'Alex');
      return null;
    });

    const ownerToken = jwt.sign({ sub: OWNER_ID }, env.jwtSecret);
    const collabToken = jwt.sign({ sub: COLLAB_ID }, env.jwtSecret);
    const clientA = connectClient(port, ownerToken);
    const clientB = connectClient(port, collabToken);
    openClients.push(clientA, clientB);

    await Promise.all([
      new Promise((resolve) => clientA.on('connect', resolve)),
      new Promise((resolve) => clientB.on('connect', resolve)),
    ]);

    await new Promise((resolve) => clientA.emit('doc:join', { documentId: 'doc-lock-1' }, resolve));
    await new Promise((resolve) => clientB.emit('doc:join', { documentId: 'doc-lock-1' }, resolve));

    const lockPromise = new Promise((resolve) => {
      clientB.on('block-lock:update', (payload) => {
        if (payload.lock) resolve(payload);
      });
    });
    const awarenessPromise = new Promise((resolve) => {
      clientB.on('awareness:update', resolve);
    });

    clientA.emit('awareness:update', { color: '#1f4d3a', activeBlockId: 'block-1' });

    const [awareness, lockEvent] = await Promise.all([awarenessPromise, lockPromise]);
    expect(awareness).toMatchObject({
      userId: OWNER_ID,
      name: 'Priya',
      color: '#1f4d3a',
      activeBlockId: 'block-1',
    });
    expect(lockEvent.blockId).toBe('block-1');
    expect(lockEvent.lock).toMatchObject({
      blockId: 'block-1',
      userId: OWNER_ID,
      name: 'Priya',
      color: '#1f4d3a',
    });

    // CRDT edits from clientB must still merge even while clientA holds the soft lock
    const ydocA = new Y.Doc();
    const ydocB = new Y.Doc();
    const aReceived = new Promise((resolve) => {
      clientA.on('yjs:update', (u) => {
        Y.applyUpdate(ydocA, new Uint8Array(u), 'remote');
        resolve();
      });
    });
    ydocB.on('update', (u, origin) => {
      if (origin !== 'remote') clientB.emit('yjs:update', u);
    });
    ydocB.getText('content').insert(0, 'CRDT');
    await aReceived;
    expect(ydocA.getText('content').toString()).toBe('CRDT');

    // Unlock on disconnect
    const unlockPromise = new Promise((resolve) => {
      clientB.on('block-lock:update', (payload) => {
        if (payload.blockId === 'block-1' && payload.lock === null) resolve(payload);
      });
    });
    clientA.disconnect();
    const unlocked = await unlockPromise;
    expect(unlocked.lock).toBeNull();
  });

  test('propagates { blockId, anchorOffset, focusOffset }, throttles to <= 20/s, and cleans up on disconnect', async () => {
    const dbDoc = makeDoc('doc-awareness-1');
    mockDocumentFindById.mockResolvedValue(dbDoc);
    mockUserFindById.mockImplementation(async (id) => {
      if (id === OWNER_ID) return makeUser(OWNER_ID, 'Priya');
      if (id === COLLAB_ID) return makeUser(COLLAB_ID, 'Alex');
      return null;
    });

    const ownerToken = jwt.sign({ sub: OWNER_ID }, env.jwtSecret);
    const collabToken = jwt.sign({ sub: COLLAB_ID }, env.jwtSecret);
    const clientA = connectClient(port, ownerToken);
    const clientB = connectClient(port, collabToken);
    openClients.push(clientA, clientB);

    await Promise.all([
      new Promise((resolve) => clientA.on('connect', resolve)),
      new Promise((resolve) => clientB.on('connect', resolve)),
    ]);

    await new Promise((resolve) => clientA.emit('doc:join', { documentId: 'doc-awareness-1' }, resolve));
    await new Promise((resolve) => clientB.emit('doc:join', { documentId: 'doc-awareness-1' }, resolve));

    const received = [];
    clientB.on('awareness:update', (state) => received.push(state));

    // Burst 10 rapid awareness updates within a few milliseconds
    for (let i = 0; i < 10; i += 1) {
      clientA.emit('awareness:update', {
        color: '#2b5b84',
        blockId: 'block-42',
        anchorOffset: i,
        focusOffset: i + 3,
      });
    }

    // Wait > 80ms so the leading + trailing throttled updates both arrive
    await new Promise((resolve) => setTimeout(resolve, 120));

    expect(received.length).toBeGreaterThanOrEqual(2);
    expect(received.length).toBeLessThanOrEqual(3);
    const latest = received[received.length - 1];
    expect(latest).toMatchObject({
      userId: OWNER_ID,
      name: 'Priya',
      color: '#2b5b84',
      blockId: 'block-42',
      anchorOffset: 9,
      focusOffset: 12,
    });

    // Verify cleanup on disconnect emits awareness:leave
    const leavePromise = new Promise((resolve) => {
      clientB.on('awareness:leave', resolve);
    });
    clientA.disconnect();
    const left = await leavePromise;
    expect(left.clientId).toBeTruthy();
  });
});
