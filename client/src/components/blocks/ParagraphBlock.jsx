import { useYText } from '../../hooks/useYText.js';

export function ParagraphBlock({ ymap, onEnter, onDelete, onFocus, onBlur }) {
  const ytext = ymap.get('content');
  const [value, onChange, inputRef] = useYText(ytext);

  return (
    <textarea
      ref={inputRef}
      className="block-input paragraph"
      rows={1}
      placeholder="Write a paragraph…"
      value={value}
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          onEnter?.();
        } else if (e.key === 'Backspace' && value.length === 0) {
          e.preventDefault();
          onDelete?.();
        }
      }}
      onInput={(e) => {
        e.target.style.height = 'auto';
        e.target.style.height = `${e.target.scrollHeight}px`;
      }}
    />
  );
}
