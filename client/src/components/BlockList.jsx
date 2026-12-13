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

export function BlockList({ yarray, onRemove }) {
  const items = useYArray(yarray);

  return (
    <div className="blocks">
      {items.map((ymap, index) => {
        const type = ymap.get('type');
        const id = ymap.get('id');
        const View = BLOCKS[type] || ParagraphBlock;
        return (
          <div className="block" key={id} data-type={type}>
            <button
              type="button"
              className="block-remove"
              onClick={() => onRemove(index)}
              aria-label="Remove block"
            >
              ×
            </button>
            <View ymap={ymap} />
          </div>
        );
      })}
    </div>
  );
}
