import { Profiler, memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CodeBlock } from './blocks/CodeBlock.jsx';
import { HeadingBlock } from './blocks/HeadingBlock.jsx';
import { ListBlock } from './blocks/ListBlock.jsx';
import { ParagraphBlock } from './blocks/ParagraphBlock.jsx';
import { useYArray } from '../hooks/useYArray.js';
import { BLOCK_TYPE_OPTIONS } from '../types/blockOptions.js';

const BLOCKS = {
  paragraph: ParagraphBlock,
  heading: HeadingBlock,
  codeBlock: CodeBlock,
  list: ListBlock,
};

const BlockItem = memo(function BlockItem({
  ymap,
  id,
  index,
  totalCount,
  lock,
  remoteCursors,
  isSelfEditing,
  onRemove,
  onMove,
  onInsert,
  onChangeType,
  onEditingBlock,
  onSelectionChange,
}) {
  const [type, setType] = useState(() => ymap.get('type'));
  const [, setLevel] = useState(() => ymap.get('level'));
  const [slashQuery, setSlashQuery] = useState(null);

  useEffect(() => {
    setType(ymap.get('type'));
    setLevel(ymap.get('level'));
    const onMapChange = () => {
      setType(ymap.get('type'));
      setLevel(ymap.get('level'));
    };
    ymap.observe(onMapChange);
    return () => ymap.unobserve(onMapChange);
  }, [ymap]);

  useEffect(() => {
    const ytext = ymap.get('content');
    if (!ytext) return undefined;
    const syncSlash = () => {
      const val = ytext.toString();
      const next = val.startsWith('/') && !val.includes('\n')
        ? val.slice(1).toLowerCase()
        : null;
      setSlashQuery((prev) => (prev === next ? prev : next));
    };
    syncSlash();
    ytext.observe(syncSlash);
    return () => ytext.unobserve(syncSlash);
  }, [ymap]);

  const slashOptions = useMemo(() => {
    if (slashQuery === null) return [];
    return BLOCK_TYPE_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(slashQuery) ||
        opt.slash.includes(slashQuery),
    );
  }, [slashQuery]);

  const View = BLOCKS[type] || ParagraphBlock;
  const locked = Boolean(lock);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: locked });

  const blockStyle = useMemo(
    () => ({
      ...(locked && lock.color ? { '--lock-color': lock.color } : {}),
      transform: CSS.Transform.toString(transform),
      transition,
    }),
    [locked, lock?.color, transform, transition],
  );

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

  const handleSelectionChange = useCallback(
    (selection) => {
      onSelectionChange?.(id, selection);
    },
    [onSelectionChange, id],
  );

  const handleSelectSlash = useCallback(
    (opt) => {
      const ytext = ymap.get('content');
      if (ytext && ymap.doc) {
        ymap.doc.transact(() => {
          const text = ytext.toString();
          if (text.startsWith('/')) {
            ytext.delete(0, text.length);
          }
          onChangeType?.(id, opt.type, opt.attrs);
        });
      } else {
        onChangeType?.(id, opt.type, opt.attrs);
      }
      setSlashQuery(null);
    },
    [ymap, id, onChangeType],
  );

  return (
    <div
      ref={setNodeRef}
      className={`block${locked ? ' block-locked' : ''}${isDragging ? ' block-dragging' : ''}`}
      data-type={type}
      style={blockStyle}
    >
      {locked ? (
        <span className="editing-label" style={lock.color ? { backgroundColor: lock.color } : undefined}>
          {lock.name} is editing…
        </span>
      ) : null}
      <div className="block-actions">
        <button
          type="button"
          className="block-action block-drag"
          aria-label="Drag to reorder"
          disabled={locked}
          {...attributes}
          {...listeners}
        >
          ⋮⋮
        </button>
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
        onSelectionChange={handleSelectionChange}
        remoteCursors={remoteCursors}
      />
      {isSelfEditing && slashQuery !== null && slashOptions.length > 0 ? (
        <div className="slash-menu" role="listbox" aria-label="Change block type">
          {slashOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="option"
              className="slash-item"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelectSlash(opt);
              }}
            >
              <span className="slash-badge">{opt.shortLabel}</span>
              <span>{opt.label}</span>
              <span className="slash-cmd">/{opt.slash}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
});

export const BlockList = memo(function BlockList({
  yarray,
  onRemove,
  onMove,
  onInsert,
  onChangeType,
  lockedByBlock = new Map(),
  cursorsByBlock = new Map(),
  onEditingBlock,
  onSelectionChange,
  onBlockProfile,
  selfEditingBlockId,
}) {
  const items = useYArray(yarray);
  const blockIds = useMemo(() => items.map((ymap) => ymap.get('id')), [items]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = blockIds.indexOf(active.id);
      const newIndex = blockIds.indexOf(over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        onMove?.(oldIndex, newIndex);
      }
    },
    [blockIds, onMove],
  );

  const handleRender = useCallback(
    (profilerId, phase, actualDuration) => {
      onBlockProfile?.(profilerId, phase, actualDuration);
    },
    [onBlockProfile],
  );

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={blockIds} strategy={verticalListSortingStrategy}>
        <div className="blocks">
          {items.map((ymap, index) => {
            const id = ymap.get('id');
            const node = (
              <BlockItem
                key={id}
                ymap={ymap}
                id={id}
                index={index}
                totalCount={items.length}
                lock={lockedByBlock.get(id)}
                remoteCursors={cursorsByBlock.get(id)}
                isSelfEditing={selfEditingBlockId === id}
                onRemove={onRemove}
                onMove={onMove}
                onInsert={onInsert}
                onChangeType={onChangeType}
                onEditingBlock={onEditingBlock}
                onSelectionChange={onSelectionChange}
              />
            );
            return onBlockProfile ? (
              <Profiler key={id} id={`block:${id}`} onRender={handleRender}>
                {node}
              </Profiler>
            ) : (
              node
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
});
