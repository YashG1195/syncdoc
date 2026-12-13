import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import { api } from '../api/client.js';
import { BlockList } from '../components/BlockList.jsx';
import { Presence } from '../components/Presence.jsx';
import { Toolbar } from '../components/Toolbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { connectYjs } from '../socket/yjsProvider.js';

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
  const [ydoc, setYdoc] = useState(null);
  const [blocks, setBlocks] = useState(null);
  const [title, setTitle] = useState('Untitled');
  const [error, setError] = useState('');
  const [peers, setPeers] = useState([]);

  useEffect(() => {
    const doc = new Y.Doc();
    const yarray = doc.getArray('blocks');
    setYdoc(doc);
    setBlocks(yarray);
    setPeers([]);

    const peersMap = new Map();
    const provider = connectYjs(id, doc, {
      onMeta: (meta) => {
        if (meta?.document?.title) setTitle(meta.document.title);
      },
      onAwareness: (kind, payload) => {
        if (kind === 'leave') {
          peersMap.delete(payload.clientId);
        } else if (payload?.name) {
          peersMap.set(payload.clientId, { id: payload.clientId, name: payload.name });
        }
        setPeers([...peersMap.values()]);
      },
    });

    provider.ready
      .then(() => {
        provider.sendAwareness({ name: user?.name });
      })
      .catch((err) => setError(err.message));

    return () => {
      provider.destroy();
      doc.destroy();
      setYdoc(null);
      setBlocks(null);
    };
  }, [id, user?.name]);

  function addBlock(type) {
    blocks?.push([createBlock(type)]);
  }

  function removeBlock(index) {
    blocks?.delete(index, 1);
  }

  async function saveTitle() {
    try {
      await api(`/api/documents/${id}`, { method: 'PATCH', body: { title } });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="editor-page">
      <header className="editor-head">
        <Link to="/" className="back">
          ← Library
        </Link>
        <Presence peers={peers} self={user} />
      </header>
      {error ? <p className="error pad">{error}</p> : null}
      <article className="paper">
        <Toolbar title={title} onTitle={setTitle} onSaveTitle={saveTitle} onAdd={addBlock} />
        {ydoc && blocks ? <BlockList yarray={blocks} onRemove={removeBlock} /> : <p>Connecting…</p>}
      </article>
    </main>
  );
}
