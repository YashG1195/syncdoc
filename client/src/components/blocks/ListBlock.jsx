import { useYText } from '../../hooks/useYText.js';

export function ListBlock({ ymap }) {
  const ytext = ymap.get('content');
  const [value, onChange] = useYText(ytext);
  const ordered = Boolean(ymap.get('ordered'));

  return (
    <div className="list-row">
      <span className="list-mark">{ordered ? '1.' : '•'}</span>
      <textarea
        className="block-input list"
        rows={1}
        placeholder="List item"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
