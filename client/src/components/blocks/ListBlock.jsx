import { useYText } from '../../hooks/useYText.js';

export function ListBlock({ ymap, onEnter, onDelete, onFocus, onBlur }) {
  const ytext = ymap.get('content');
  const [value, onChange, inputRef] = useYText(ytext);
  const ordered = Boolean(ymap.get('ordered'));

  return (
    <div className="list-row">
      <span className="list-mark">{ordered ? '1.' : '•'}</span>
      <textarea
        ref={inputRef}
        className="block-input list"
        rows={1}
        placeholder="List item"
        value={value}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); }
          else if (e.key === 'Backspace' && !value) { e.preventDefault(); onDelete?.(); }
        }}
      />
    </div>
  );
}
