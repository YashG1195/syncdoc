import { describe, expect, test } from '@jest/globals';
import { astToMarkdown } from '../utils/astToMarkdown.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const block = (n, type, content = '', attrs = {}, children = []) => ({
  id: uuid(n),
  type,
  content,
  attrs,
  children,
});

describe('astToMarkdown converter', () => {
  test('converts headings, paragraphs, fenced code blocks, and nested lists', () => {
    const ast = block(1, 'list', '', { documentRoot: true }, [
      block(2, 'heading', 'SyncDoc Guide', { level: 1 }),
      block(3, 'paragraph', 'Intro paragraph.'),
      block(4, 'codeBlock', 'const ydoc = new Y.Doc();', { language: 'js' }),
      block(5, 'list', '', { ordered: false }, [
        block(6, 'paragraph', 'Parent', { listItem: true }, [
          block(7, 'list', '', { ordered: true }, [
            block(8, 'paragraph', 'First', { listItem: true }),
            block(9, 'paragraph', 'Second', { listItem: true }),
          ]),
        ]),
        block(10, 'paragraph', 'Sibling', { listItem: true }),
      ]),
    ]);

    expect(astToMarkdown(ast)).toBe(
      [
        '# SyncDoc Guide',
        '',
        'Intro paragraph.',
        '',
        '```js',
        'const ydoc = new Y.Doc();',
        '```',
        '',
        '- Parent',
        '  1. First',
        '  2. Second',
        '- Sibling',
      ].join('\n'),
    );
  });
});
