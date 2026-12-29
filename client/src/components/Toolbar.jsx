import { BLOCK_TYPE_OPTIONS } from '../types/blockOptions.js';

export function Toolbar({
  onAdd,
  onSaveTitle,
  title,
  onTitle,
  activeBlock,
  onChangeBlockType,
}) {
  return (
    <div className="toolbar">
      <input
        className="title-input"
        value={title}
        onChange={(e) => onTitle(e.target.value)}
        onBlur={() => onSaveTitle()}
        placeholder="Untitled document"
      />
      <div className="toolbar-groups">
        <div className="toolbar-actions" aria-label="Change active block type">
          <span className="toolbar-label">Type:</span>
          {BLOCK_TYPE_OPTIONS.map((opt) => {
            const isActive =
              activeBlock &&
              activeBlock.type === opt.type &&
              (opt.type !== 'heading' || (activeBlock.level ?? 2) === opt.attrs.level);
            return (
              <button
                key={opt.key}
                type="button"
                className={isActive ? 'is-active' : undefined}
                disabled={!activeBlock}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => activeBlock && onChangeBlockType?.(activeBlock.id, opt.type, opt.attrs)}
                title={activeBlock ? `Convert block to ${opt.label}` : 'Focus a block to change its type'}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
        <div className="toolbar-actions" aria-label="Add block">
          <span className="toolbar-label">Add:</span>
          <button type="button" onClick={() => onAdd('paragraph')}>
            + Paragraph
          </button>
          <button type="button" onClick={() => onAdd('heading')}>
            + Heading
          </button>
          <button type="button" onClick={() => onAdd('codeBlock')}>
            + Code
          </button>
          <button type="button" onClick={() => onAdd('list')}>
            + List
          </button>
        </div>
      </div>
    </div>
  );
}
