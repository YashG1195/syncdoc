import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { connectYjs } from '../socket/yjsProvider.js';

export function useYjsDocument(docId, { onAwareness, onLocks, onMeta } = {}) {
  const [ydoc, setYdoc] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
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

  return { ydoc, connected, error, sendAwareness };
}
