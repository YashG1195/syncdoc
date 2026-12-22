import { CodeBlock } from './blocks/CodeBlock.jsx';
import { HeadingBlock } from './blocks/HeadingBlock.jsx';
import { ListBlock } from './blocks/ListBlock.jsx';
import { ParagraphBlock } from './blocks/ParagraphBlock.jsx';
import { useYArray } from '../hooks/useYArray.js';

const BLOCKS = {
  paragraph: ParagraphBlock,
  heading: HeadingBlock,
  codeBlock: CodeBlock,
  list: ListBlock,
};

export function BlockList({ yarray, onRemove, onInsert, lockedByBlock = new Map(), onEditingBlock, selfEditingBlockId }) {
  const items = useYArray(yarray);

  return (
    <div className="blocks">
      {items.map((ymap, index) => {
        const type = ymap.get('type');
        const id = ymap.get('id');
        const View = BLOCKS[type] || ParagraphBlock;
        const editor = lockedByBlock.get(id);
        const locked = Boolean(editor);
        return (
          <div className={`block${locked ? ' block-locked' : ''}`} key={id} data-type={type}>
            {locked ? <span className="editing-label">{editor} is editing…</span> : null}
            <button
              type="button"
              className="block-remove"
              onClick={() => onRemove(index)}
              aria-label="Remove block"
              disabled={locked}
            >
              ×
            </button>
            <View
              ymap={ymap}
              onFocus={() => onEditingBlock?.(id)}
              onBlur={() => { if (selfEditingBlockId === id) onEditingBlock?.(null); }}
              onEnter={(content) => { if (!locked) onInsert(type, index + 1, content); }}
              onDelete={() => { if (!locked) onRemove(index); }}
            />
          </div>
        );
      })}
    </div>
  );
}
