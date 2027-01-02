import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import { BlockList } from '../components/BlockList.jsx';
import { DebugPanel } from '../components/DebugPanel.jsx';
import { Presence } from '../components/Presence.jsx';
import { Toolbar } from '../components/Toolbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useYjsDocument } from '../hooks/useYjsDocument.js';
import api, { exportDocument } from '../services/api.js';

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
  const [locksByBlock, setLocksByBlock] = useState(() => new Map());
  const peersMapRef = useRef(new Map());
  const [editingBlockId, setEditingBlockId] = useState(null);
  const [activeBlockMeta, setActiveBlockMeta] = useState(null);
  const selectionRef = useRef({ anchorOffset: 0, focusOffset: 0 });
  const [exportOpen, setExportOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null);
  const profilerCountsRef = useRef({});
  const handleBlockProfile = useCallback((profilerId) => {
    profilerCountsRef.current[profilerId] = (profilerCountsRef.current[profilerId] || 0) + 1;
  }, []);
  const color = useMemo(() => {
    const palette = ['#8c2f0d', '#1f4d3a', '#4c5b9b', '#8a4f7d', '#98711c'];
    const seed = user?.id || user?.email || user?.name || 'guest';
    return palette[[...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % palette.length];
  }, [user?.id, user?.email, user?.name]);

  const handleMeta = useCallback((meta) => {
    if (meta?.document?.title) setTitle(meta.document.title);
  }, []);

  const handleAwareness = useCallback((kind, payload) => {
    if (kind === 'sync' && Array.isArray(payload)) {
      peersMapRef.current.clear();
      for (const peer of payload) {
        if (peer?.clientId) {
          const blockId = peer.blockId ?? peer.activeBlockId ?? null;
          peersMapRef.current.set(peer.clientId, {
            id: peer.clientId,
            userId: peer.userId,
            name: peer.name,
            color: peer.color,
            blockId,
            activeBlockId: blockId,
            anchorOffset: peer.anchorOffset ?? null,
            focusOffset: peer.focusOffset ?? null,
          });
        }
      }
    } else if (kind === 'leave') {
      peersMapRef.current.delete(payload.clientId);
    } else if (payload?.clientId && payload?.name) {
      const blockId = payload.blockId ?? payload.activeBlockId ?? null;
      peersMapRef.current.set(payload.clientId, {
        id: payload.clientId,
        userId: payload.userId,
        name: payload.name,
        color: payload.color,
        blockId,
        activeBlockId: blockId,
        anchorOffset: payload.anchorOffset ?? null,
        focusOffset: payload.focusOffset ?? null,
      });
    }
    setPeers([...peersMapRef.current.values()]);
  }, []);

  const handleLocks = useCallback((kind, payload) => {
    setLocksByBlock((prev) => {
      const next = kind === 'snapshot' ? new Map() : new Map(prev);
      if (kind === 'snapshot' && Array.isArray(payload)) {
        for (const lock of payload) {
          if (lock?.blockId) next.set(lock.blockId, lock);
        }
      } else if (kind === 'update' && payload?.blockId) {
        if (payload.lock) next.set(payload.blockId, payload.lock);
        else next.delete(payload.blockId);
      }
      return next;
    });
  }, []);

  const { ydoc, connected, error: syncError, deltaStats, sendAwareness } = useYjsDocument(id, {
    onMeta: handleMeta,
    onAwareness: handleAwareness,
    onLocks: handleLocks,
  });

  const blocks = useMemo(() => (ydoc ? ydoc.getArray('blocks') : null), [ydoc]);

  useEffect(() => {
    peersMapRef.current.clear();
    setPeers([]);
    setLocksByBlock(new Map());
  }, [id]);

  useEffect(() => {
    if (connected) {
      sendAwareness({
        userId: user?.id,
        name: user?.name,
        color,
        blockId: editingBlockId,
        activeBlockId: editingBlockId,
        anchorOffset: editingBlockId ? selectionRef.current.anchorOffset : null,
        focusOffset: editingBlockId ? selectionRef.current.focusOffset : null,
      });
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

  const moveBlock = useCallback((fromIndex, toIndex) => {
    if (!ydoc || !blocks) return;
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= blocks.length) return;
    ydoc.transact(() => {
      const source = blocks.get(fromIndex);
      const clone = new Y.Map();
      for (const [k, v] of source.entries()) {
        if (v instanceof Y.Text) {
          const text = new Y.Text();
          const str = v.toString();
          if (str) text.insert(0, str);
          clone.set(k, text);
        } else {
          clone.set(k, v);
        }
      }
      blocks.delete(fromIndex, 1);
      blocks.insert(toIndex, [clone]);
    });
  }, [ydoc, blocks]);

  const changeBlockType = useCallback((blockId, nextType, attrs = {}) => {
    if (!ydoc || !blocks || !blockId) return;
    const target = blocks.toArray().find((m) => m.get('id') === blockId);
    if (!target) return;
    ydoc.transact(() => {
      target.set('type', nextType);
      if (nextType === 'heading') {
        target.set('level', attrs.level ?? 2);
      } else if (nextType === 'codeBlock') {
        target.set('language', attrs.language ?? target.get('language') ?? 'javascript');
      } else if (nextType === 'list') {
        target.set('ordered', Boolean(attrs.ordered));
      }
    });
    setActiveBlockMeta({
      id: blockId,
      type: nextType,
      level: nextType === 'heading' ? (attrs.level ?? 2) : undefined,
    });
  }, [ydoc, blocks]);

  const updateEditingBlock = useCallback((blockId, selection) => {
    setEditingBlockId(blockId);
    if (selection) {
      selectionRef.current = selection;
    }
    if (!blockId || !blocks) {
      setActiveBlockMeta(null);
    } else {
      const target = blocks.toArray().find((m) => m.get('id') === blockId);
      setActiveBlockMeta(
        target
          ? { id: blockId, type: target.get('type'), level: target.get('level') }
          : null,
      );
    }
    sendAwareness({
      userId: user?.id,
      name: user?.name,
      color,
      blockId,
      activeBlockId: blockId,
      anchorOffset: blockId ? selectionRef.current.anchorOffset : null,
      focusOffset: blockId ? selectionRef.current.focusOffset : null,
    });
  }, [blocks, sendAwareness, user?.id, user?.name, color]);

  const updateSelection = useCallback((blockId, selection) => {
    if (!blockId || !selection) return;
    selectionRef.current = selection;
    sendAwareness({
      userId: user?.id,
      name: user?.name,
      color,
      blockId,
      activeBlockId: blockId,
      anchorOffset: selection.anchorOffset,
      focusOffset: selection.focusOffset,
    });
  }, [sendAwareness, user?.id, user?.name, color]);

  const cursorsByBlock = useMemo(() => {
    const map = new Map();
    for (const peer of peers) {
      const bid = peer.blockId ?? peer.activeBlockId;
      if (!bid || typeof peer.focusOffset !== 'number') continue;
      if (!map.has(bid)) map.set(bid, []);
      map.get(bid).push({
        id: peer.id,
        name: peer.name,
        color: peer.color,
        anchorOffset: peer.anchorOffset ?? peer.focusOffset,
        focusOffset: peer.focusOffset,
      });
    }
    return map;
  }, [peers]);

  const lockedByBlock = useMemo(() => {
    const locks = new Map();
    for (const [blockId, lock] of locksByBlock) {
      locks.set(blockId, lock);
    }
    for (const peer of peers) {
      if (peer.activeBlockId && !locks.has(peer.activeBlockId)) {
        locks.set(peer.activeBlockId, peer);
      }
    }
    return locks;
  }, [locksByBlock, peers]);

  const simulateRemoteBurst = useCallback(() => {
    if (!ydoc || !blocks || blocks.length === 0) return;
    const target = blocks.get(0);
    const ytext = target?.get('content');
    if (!(ytext instanceof Y.Text)) return;

    const remoteDoc = new Y.Doc();
    Y.applyUpdate(remoteDoc, Y.encodeStateAsUpdate(ydoc));
    const remoteText = remoteDoc.getArray('blocks').get(0)?.get('content');
    if (!(remoteText instanceof Y.Text)) {
      remoteDoc.destroy();
      return;
    }

    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      const update = (() => {
        let captured = null;
        const onUpdate = (u) => { captured = u; };
        remoteDoc.on('update', onUpdate);
        remoteText.insert(0, `[r${step}]`);
        remoteDoc.off('update', onUpdate);
        return captured;
      })();
      if (update) {
        Y.applyUpdate(ydoc, update, 'remote');
      }
      if (step >= 10) {
        clearInterval(timer);
        remoteDoc.destroy();
      }
    }, 30);
  }, [ydoc, blocks]);

  async function saveTitle() {
    try {
      await api.patch(`/documents/${id}`, { title });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExport(format) {
    setExportOpen(false);
    setExportingFormat(format);
    setError('');
    try {
      const blob = await exportDocument(id, format);
      const url = URL.createObjectURL(blob);
      const safeName = (title || 'document')
        .trim()
        .replace(/[^a-z0-9._-]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'document';
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeName}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Export failed');
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <main className="editor-page">
      <header className="editor-head">
        <Link to="/documents" className="back">
          ← Library
        </Link>
        <div className="editor-head-right">
          <div className="export-dropdown">
            <button
              type="button"
              className="ghost"
              disabled={Boolean(exportingFormat)}
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              onClick={() => setExportOpen((v) => !v)}
            >
              {exportingFormat ? `Exporting ${exportingFormat.toUpperCase()}…` : 'Export ▾'}
            </button>
            {exportOpen ? (
              <div className="export-menu" role="menu" aria-label="Export format">
                <button type="button" role="menuitem" onClick={() => handleExport('pdf')}>
                  PDF (.pdf)
                </button>
                <button type="button" role="menuitem" onClick={() => handleExport('html')}>
                  HTML (.html)
                </button>
                <button type="button" role="menuitem" onClick={() => handleExport('md')}>
                  Markdown (.md)
                </button>
                <button type="button" role="menuitem" onClick={() => handleExport('json')}>
                  JSON (.json)
                </button>
              </div>
            ) : null}
          </div>
          <Presence peers={peers} self={{ ...user, color }} />
        </div>
      </header>
      {displayError ? <p className="error pad">{displayError}</p> : null}
      <article className="paper">
        <Toolbar
          title={title}
          onTitle={setTitle}
          onSaveTitle={saveTitle}
          onAdd={addBlock}
          activeBlock={activeBlockMeta}
          onChangeBlockType={changeBlockType}
        />
        {ydoc && blocks ? (
          <BlockList
            yarray={blocks}
            onRemove={removeBlock}
            onMove={moveBlock}
            onInsert={addBlock}
            onChangeType={changeBlockType}
            lockedByBlock={lockedByBlock}
            cursorsByBlock={cursorsByBlock}
            onEditingBlock={updateEditingBlock}
            onSelectionChange={updateSelection}
            onBlockProfile={handleBlockProfile}
            selfEditingBlockId={editingBlockId}
          />
        ) : <p>Connecting…</p>}
      </article>
      <DebugPanel
        connected={connected}
        deltaStats={deltaStats}
        onSimulateBurst={simulateRemoteBurst}
        profilerCounts={profilerCountsRef.current}
      />
    </main>
  );
}
