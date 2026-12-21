import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import { BlockList } from '../components/BlockList.jsx';
import { Presence } from '../components/Presence.jsx';
import { Toolbar } from '../components/Toolbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useYjsDocument } from '../hooks/useYjsDocument.js';
import api from '../services/api.js';

function createBlock(type) {
  const map = new Y.Map();
  map.set('id', crypto.randomUUID().slice(0, 12));
  map.set('type', type);
  map.set('content', new Y.Text());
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

  const handleMeta = useCallback((meta) => {
    if (meta?.document?.title) setTitle(meta.document.title);
  }, []);

  const handleAwareness = useCallback((kind, payload) => {
    if (kind === 'leave') {
      peersMapRef.current.delete(payload.clientId);
    } else if (payload?.name) {
      peersMapRef.current.set(payload.clientId, { id: payload.clientId, name: payload.name });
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
      sendAwareness({ name: user?.name });
    }
  }, [connected, sendAwareness, user?.name]);

  const displayError = error || syncError?.message || '';

  function addBlock(type) {
    blocks?.push([createBlock(type)]);
  }

  function removeBlock(index) {
    blocks?.delete(index, 1);
  }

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
        <Presence peers={peers} self={user} />
      </header>
      {displayError ? <p className="error pad">{displayError}</p> : null}
      <article className="paper">
        <Toolbar title={title} onTitle={setTitle} onSaveTitle={saveTitle} onAdd={addBlock} />
        {ydoc && blocks ? <BlockList yarray={blocks} onRemove={removeBlock} /> : <p>Connecting…</p>}
      </article>
    </main>
  );
}
