import { memo, useCallback } from 'react';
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

const BlockItem = memo(function BlockItem({
  ymap,
  id,
  type,
  index,
  editor,
  isSelfEditing,
  onRemove,
  onInsert,
  onEditingBlock,
}) {
  const View = BLOCKS[type] || ParagraphBlock;
  const locked = Boolean(editor && editor.userId !== onEditingBlock?.userId);

  const handleFocus = useCallback(() => {
    onEditingBlock?.(id);
  }, [onEditingBlock, id]);

  const handleBlur = useCallback(() => {
    if (isSelfEditing) onEditingBlock?.(null);
  }, [isSelfEditing, onEditingBlock]);

  const handleEnter = useCallback(
    (content) => {
      if (!locked) onInsert?.(type, index + 1, content);
    },
    [locked, onInsert, type, index],
  );

  const handleDelete = useCallback(() => {
    if (!locked) onRemove?.(index);
  }, [locked, onRemove, index]);

  return (
    <div className={`block${locked ? ' block-locked' : ''}`} data-type={type}>
      {locked ? <span className="editing-label">{editor} is editing…</span> : null}
      <button
        type="button"
        className="block-remove"
        onClick={handleDelete}
        aria-label="Remove block"
        disabled={locked}
      >
        ×
      </button>
      <View
        ymap={ymap}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onEnter={handleEnter}
        onDelete={handleDelete}
      />
    </div>
  );
});

export function BlockList({ yarray, onRemove, onInsert, lockedByBlock = new Map(), onEditingBlock, selfEditingBlockId }) {
  const items = useYArray(yarray);

  return (
    <div className="blocks">
      {items.map((ymap, index) => {
        const type = ymap.get('type');
        const id = ymap.get('id');
        return (
          <BlockItem
            key={id}
            ymap={ymap}
            id={id}
            type={type}
            index={index}
            editor={lockedByBlock.get(id)}
            isSelfEditing={selfEditingBlockId === id}
            onRemove={onRemove}
            onInsert={onInsert}
            onEditingBlock={onEditingBlock}
          />
        );
      })}
    </div>
  );
}
