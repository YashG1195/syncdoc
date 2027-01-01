import { useYText } from '../../hooks/useYText.js';
import { RemoteCursors, readSelectionOffsets } from '../RemoteCursors.jsx';

export function ParagraphBlock({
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

  function syncSelection(target) {
    onSelectionChange?.(readSelectionOffsets(target));
  }

  return (
    <div className="block-input-wrap">
      <RemoteCursors inputRef={inputRef} value={value} cursors={remoteCursors} />
      <textarea
        ref={inputRef}
        className="block-input paragraph"
        rows={1}
        placeholder="Write a paragraph…"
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
    </div>
  );
}
