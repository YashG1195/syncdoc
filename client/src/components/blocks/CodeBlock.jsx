import { useYText } from '../../hooks/useYText.js';

export function CodeBlock({ ymap, onEnter, onDelete, onFocus, onBlur }) {
  const ytext = ymap.get('content');
  const [value, onChange, inputRef] = useYText(ytext);
  const language = ymap.get('language') || 'javascript';

  return (
    <div className="code-wrap">
      <div className="code-meta">{language}</div>
      <textarea
        ref={inputRef}
        className="block-input code"
        spellCheck={false}
        rows={4}
        placeholder="// code"
        value={value}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onEnter?.();
          } else if (e.key === 'Backspace' && value.length === 0) {
            e.preventDefault();
            onDelete?.();
          }
        }}
      />
    </div>
  );
}
