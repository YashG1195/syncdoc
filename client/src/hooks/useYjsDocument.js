import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { connectYjs } from '../socket/yjsProvider.js';

const INITIAL_DELTA_STATS = {
  count: 0,
  totalBytes: 0,
  lastBytes: 0,
  lastUpdatedAt: null,
};

export function useYjsDocument(docId, { onAwareness, onLocks, onMeta } = {}) {
  const [ydoc, setYdoc] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [deltaStats, setDeltaStats] = useState(INITIAL_DELTA_STATS);
  const providerRef = useRef(null);
  const callbacksRef = useRef({ onAwareness, onLocks, onMeta });
  callbacksRef.current = { onAwareness, onLocks, onMeta };

  useEffect(() => {
    if (!docId) return undefined;
    let active = true;
    const doc = new Y.Doc();
    setYdoc(doc);
    setConnected(false);
    setError(null);
    setDeltaStats(INITIAL_DELTA_STATS);

    const provider = connectYjs(docId, doc, {
      onMeta: (data) => {
        if (active) callbacksRef.current.onMeta?.(data);
      },
      onAwareness: (kind, payload) => {
        if (active) callbacksRef.current.onAwareness?.(kind, payload);
      },
      onLocks: (kind, payload) => {
        if (active) callbacksRef.current.onLocks?.(kind, payload);
      },
      onDelta: ({ bytes, timestamp }) => {
        if (!active) return;
        setDeltaStats((prev) => ({
          count: prev.count + 1,
          totalBytes: prev.totalBytes + bytes,
          lastBytes: bytes,
          lastUpdatedAt: timestamp,
        }));
      },
      onStatus: (isConnected) => {
        if (active) {
          setConnected(isConnected);
          if (isConnected) setError(null);
        }
      },
      onError: (err) => {
        if (active) setError(err);
      },
    });
    providerRef.current = provider;

    provider.ready.catch((err) => {
      if (active) setError(err);
    });

    return () => {
      active = false;
      providerRef.current = null;
      provider.destroy();
      doc.destroy();
      setYdoc(null);
      setConnected(false);
    };
  }, [docId]);

  const sendAwareness = useCallback((payload) => {
    providerRef.current?.sendAwareness(payload);
  }, []);

  return { ydoc, connected, error, deltaStats, sendAwareness };
}
