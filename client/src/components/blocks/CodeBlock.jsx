import { useYText } from '../../hooks/useYText.js';
import { RemoteCursors, readSelectionOffsets } from '../RemoteCursors.jsx';

export function CodeBlock({
  ymap,
  onEnter,
  onDelete,
  onFocus,
  onBlur,
  onSelectionChange,
  remoteCursors,
}) {
  const ytext = ymap.get('content');
  const [value, onChange, inputRef] = useYText(ytext);
  const language = ymap.get('language') || 'javascript';

  function syncSelection(target) {
    onSelectionChange?.(readSelectionOffsets(target));
  }

  return (
    <div className="code-wrap">
      <div className="code-meta">{language}</div>
      <div className="block-input-wrap">
        <RemoteCursors inputRef={inputRef} value={value} cursors={remoteCursors} />
        <textarea
          ref={inputRef}
          className="block-input code"
          spellCheck={false}
          rows={4}
          placeholder="// code"
          value={value}
          onFocus={(e) => {
            onFocus?.(e);
            syncSelection(e.target);
          }}
          onBlur={onBlur}
          onSelect={(e) => syncSelection(e.target)}
          onKeyUp={(e) => syncSelection(e.target)}
          onMouseUp={(e) => syncSelection(e.target)}
          onChange={(e) => {
            onChange(e.target.value);
            syncSelection(e.target);
          }}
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
    </div>
  );
}
