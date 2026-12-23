import { useYText } from '../../hooks/useYText.js';

export function CodeBlock({ ymap, onFocus, onBlur }) {
  const ytext = ymap.get('content');
  const [value, onChange] = useYText(ytext);
  const language = ymap.get('language') || 'javascript';

  return (
    <div className="code-wrap">
      <div className="code-meta">{language}</div>
      <textarea
        className="block-input code"
        spellCheck={false}
        rows={4}
        placeholder="// code"
        value={value}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
