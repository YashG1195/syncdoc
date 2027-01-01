import { useYText } from '../../hooks/useYText.js';
import { RemoteCursors, readSelectionOffsets } from '../RemoteCursors.jsx';

export function ListBlock({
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
  const ordered = Boolean(ymap.get('ordered'));

  function syncSelection(target) {
    onSelectionChange?.(readSelectionOffsets(target));
  }

  return (
    <div className="list-row">
      <span className="list-mark">{ordered ? '1.' : '•'}</span>
      <div className="block-input-wrap">
        <RemoteCursors inputRef={inputRef} value={value} cursors={remoteCursors} />
        <textarea
          ref={inputRef}
          className="block-input list"
          rows={1}
          placeholder="List item"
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
    </div>
  );
}
