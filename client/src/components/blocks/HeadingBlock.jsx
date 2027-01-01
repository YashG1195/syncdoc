import { useYText } from '../../hooks/useYText.js';
import { RemoteCursors, readSelectionOffsets } from '../RemoteCursors.jsx';

export function HeadingBlock({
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
  const level = ymap.get('level') || 2;

  function syncSelection(target) {
    onSelectionChange?.(readSelectionOffsets(target));
  }

  return (
    <div className="block-input-wrap">
      <RemoteCursors inputRef={inputRef} value={value} cursors={remoteCursors} />
      <input
        ref={inputRef}
        className={`block-input heading h${level}`}
        placeholder="Heading"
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
          if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); }
          else if (e.key === 'Backspace' && !value) { e.preventDefault(); onDelete?.(); }
        }}
      />
    </div>
  );
}
