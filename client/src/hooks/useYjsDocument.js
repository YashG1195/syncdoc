import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { connectYjs } from '../socket/yjsProvider.js';

export function useYjsDocument(docId) {
  const [ydoc, setYdoc] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!docId) return;
    const doc = new Y.Doc();
    const provider = connectYjs(docId, doc);
    let active = true;
    setYdoc(doc);
    setConnected(false);
    setError(null);
    const onDisconnect = () => { if (active) setConnected(false); };
    provider.socket.on('disconnect', onDisconnect);
    provider.ready.then(() => {
      if (active) setConnected(provider.socket.connected);
    }).catch((err) => { if (active) setError(err); });
    return () => {
      active = false;
      provider.socket.off('disconnect', onDisconnect);
      provider.destroy();
      doc.destroy();
      setYdoc(null);
      setConnected(false);
    };
  }, [docId]);

  return { ydoc, connected, error };
}
