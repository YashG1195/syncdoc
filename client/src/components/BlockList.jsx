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
  totalCount,
  lock,
  isSelfEditing,
  onRemove,
  onMove,
  onInsert,
  onEditingBlock,
}) {
  const View = BLOCKS[type] || ParagraphBlock;
  const locked = Boolean(lock);

  const handleFocus = useCallback(() => {
    onEditingBlock?.(id);
  }, [onEditingBlock, id]);

  const handleBlur = useCallback(() => {
    if (isSelfEditing) onEditingBlock?.(null);
  }, [isSelfEditing, onEditingBlock]);

  const handleEnter = useCallback(
    (content) => {
      onInsert?.(type, index + 1, content);
    },
    [onInsert, type, index],
  );

  const handleDelete = useCallback(() => {
    if (!locked) onRemove?.(index);
  }, [locked, onRemove, index]);

  const handleMoveUp = useCallback(() => {
    if (!locked && index > 0) onMove?.(index, index - 1);
  }, [locked, onMove, index]);

  const handleMoveDown = useCallback(() => {
    if (!locked && index < totalCount - 1) onMove?.(index, index + 1);
  }, [locked, onMove, index, totalCount]);

  return (
    <div
      className={`block${locked ? ' block-locked' : ''}`}
      data-type={type}
      style={locked && lock.color ? { '--lock-color': lock.color } : undefined}
    >
      {locked ? (
        <span className="editing-label" style={lock.color ? { backgroundColor: lock.color } : undefined}>
          {lock.name} is editing…
        </span>
      ) : null}
      <div className="block-actions">
        <button
          type="button"
          className="block-action"
          onClick={handleMoveUp}
          aria-label="Move block up"
          disabled={locked || index === 0}
        >
          ↑
        </button>
        <button
          type="button"
          className="block-action"
          onClick={handleMoveDown}
          aria-label="Move block down"
          disabled={locked || index >= totalCount - 1}
        >
          ↓
        </button>
        <button
          type="button"
          className="block-action block-remove"
          onClick={handleDelete}
          aria-label="Remove block"
          disabled={locked}
        >
          ×
        </button>
      </div>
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

export function BlockList({ yarray, onRemove, onMove, onInsert, lockedByBlock = new Map(), onEditingBlock, selfEditingBlockId }) {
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
            totalCount={items.length}
            lock={lockedByBlock.get(id)}
            isSelfEditing={selfEditingBlockId === id}
            onRemove={onRemove}
            onMove={onMove}
            onInsert={onInsert}
            onEditingBlock={onEditingBlock}
          />
        );
      })}
    </div>
  );
}
