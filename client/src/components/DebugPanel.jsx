import { useState } from 'react';

function formatTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });
}

export function DebugPanel({ connected, deltaStats, onSimulateBurst }) {
  const [open, setOpen] = useState(true);

  return (
    <aside className="debug-panel" aria-label="Network delta debug panel">
      <div className="debug-head">
        <strong>Sync Debug</strong>
        <span className={`debug-status ${connected ? 'online' : 'offline'}`}>
          {connected ? 'Connected' : 'Disconnected'}
        </span>
        <div className="debug-actions">
          {onSimulateBurst ? (
            <button type="button" className="ghost" onClick={onSimulateBurst}>
              Simulate Remote Burst
            </button>
          ) : null}
          <button type="button" className="ghost" onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      {open ? (
        <dl className="debug-metrics">
          <div>
            <dt>Incoming deltas</dt>
            <dd data-testid="delta-count">{deltaStats.count}</dd>
          </div>
          <div>
            <dt>Last delta size</dt>
            <dd data-testid="delta-last-size">{deltaStats.lastBytes} B</dd>
          </div>
          <div>
            <dt>Total received</dt>
            <dd data-testid="delta-total-size">{deltaStats.totalBytes} B</dd>
          </div>
          <div>
            <dt>Last update</dt>
            <dd data-testid="delta-last-time">{formatTime(deltaStats.lastUpdatedAt)}</dd>
          </div>
        </dl>
      ) : null}
    </aside>
  );
}
