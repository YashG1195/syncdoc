import { useYText } from '../../hooks/useYText.js';

export function HeadingBlock({ ymap, onEnter, onDelete, onFocus, onBlur }) {
  const ytext = ymap.get('content');
  const [value, onChange] = useYText(ytext);
  const level = ymap.get('level') || 2;

  return (
    <input
      className={`block-input heading h${level}`}
      placeholder="Heading"
      value={value}
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); }
        else if (e.key === 'Backspace' && !value) { e.preventDefault(); onDelete?.(); }
      }}
    />
  );
}
