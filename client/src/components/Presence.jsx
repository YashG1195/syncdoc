export function Presence({ peers, self }) {
  const everyone = [
    { id: 'self', name: self?.name || 'You', color: self?.color, self: true },
    ...peers,
  ];

  return (
    <div className="presence" aria-label={`Online collaborators, ${everyone.length}`}>
      {everyone.map((p) => (
        <span
          key={p.id}
          className={`avatar ${p.self ? 'self' : ''}`}
          style={p.color ? { backgroundColor: p.color } : undefined}
          title={p.self ? `${p.name} (you)` : p.name}
        >
          {(p.name || '?').slice(0, 1).toUpperCase()}
        </span>
      ))}
    </div>
  );
}
