import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import { BlockList } from '../components/BlockList.jsx';
import { Presence } from '../components/Presence.jsx';
import { Toolbar } from '../components/Toolbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useYjsDocument } from '../hooks/useYjsDocument.js';
import api from '../services/api.js';

function createBlock(type, content = '') {
  const map = new Y.Map();
  map.set('id', crypto.randomUUID());
  map.set('type', type);
  map.set('content', new Y.Text());
  if (content) map.get('content').insert(0, content);
  if (type === 'heading') map.set('level', 2);
  if (type === 'codeBlock') map.set('language', 'javascript');
  if (type === 'list') map.set('ordered', false);
  return map;
}

export function Editor() {
  const { id } = useParams();
  const { user } = useAuth();
  const [title, setTitle] = useState('Untitled');
  const [error, setError] = useState('');
  const [peers, setPeers] = useState([]);
  const peersMapRef = useRef(new Map());
  const [editingBlockId, setEditingBlockId] = useState(null);
  const color = useMemo(() => {
    const palette = ['#8c2f0d', '#1f4d3a', '#4c5b9b', '#8a4f7d', '#98711c'];
    const seed = user?.id || user?.email || user?.name || 'guest';
    return palette[[...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % palette.length];
  }, [user?.id, user?.email, user?.name]);

  const handleMeta = useCallback((meta) => {
    if (meta?.document?.title) setTitle(meta.document.title);
  }, []);

  const handleAwareness = useCallback((kind, payload) => {
    if (kind === 'leave') {
      peersMapRef.current.delete(payload.clientId);
    } else if (payload?.name) {
      peersMapRef.current.set(payload.clientId, { id: payload.clientId, userId: payload.userId, name: payload.name, color: payload.color, activeBlockId: payload.activeBlockId ?? null });
    }
    setPeers([...peersMapRef.current.values()]);
  }, []);

  const { ydoc, connected, error: syncError, sendAwareness } = useYjsDocument(id, {
    onMeta: handleMeta,
    onAwareness: handleAwareness,
  });

  const blocks = useMemo(() => (ydoc ? ydoc.getArray('blocks') : null), [ydoc]);

  useEffect(() => {
    peersMapRef.current.clear();
    setPeers([]);
  }, [id]);

  useEffect(() => {
    if (connected) {
      sendAwareness({ userId: user?.id, name: user?.name, color, activeBlockId: editingBlockId });
    }
  }, [connected, sendAwareness, user?.id, user?.name, color, editingBlockId]);

  const displayError = error || syncError?.message || '';

  const addBlock = useCallback((type, index, content = '') => {
    if (!blocks) return;
    const insertAt = index ?? blocks.length;
    blocks.insert(insertAt, [createBlock(type, content)]);
  }, [blocks]);

  const removeBlock = useCallback((index) => {
    blocks?.delete(index, 1);
  }, [blocks]);

  const updateEditingBlock = useCallback((blockId) => {
    setEditingBlockId(blockId);
    sendAwareness({ name: user?.name, editingBlockId: blockId });
  }, [sendAwareness, user?.name]);

  const lockedByBlock = useMemo(() => {
    const locks = new Map();
    for (const peer of peers) {
      if (peer.activeBlockId) locks.set(peer.activeBlockId, peer);
    }
    return locks;
  }, [peers]);

  async function saveTitle() {
    try {
      await api.patch(`/documents/${id}`, { title });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="editor-page">
      <header className="editor-head">
        <Link to="/documents" className="back">
          ← Library
        </Link>
        <Presence peers={peers} self={{ ...user, color }} />
      </header>
      {displayError ? <p className="error pad">{displayError}</p> : null}
      <article className="paper">
        <Toolbar title={title} onTitle={setTitle} onSaveTitle={saveTitle} onAdd={addBlock} />
        {ydoc && blocks ? <BlockList yarray={blocks} onRemove={removeBlock} onInsert={addBlock} lockedByBlock={lockedByBlock} onEditingBlock={updateEditingBlock} selfEditingBlockId={editingBlockId} /> : <p>Connecting…</p>}
      </article>
    </main>
  );
}
