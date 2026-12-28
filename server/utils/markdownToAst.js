import { marked } from 'marked';
import { createBlockId } from './ids.js';

function convertList(token) {
  const children = (token.items || []).map((item) => {
    const itemTokens = item.tokens || [];
    const nestedLists = [];
    const textParts = [];

    for (const child of itemTokens) {
      if (child.type === 'list') {
        nestedLists.push(convertList(child));
      } else if (child.text) {
        textParts.push(child.text);
      }
    }

    const content = textParts.join(' ').trim() || (item.text || '').split('\n')[0].trim();
    return {
      id: createBlockId(),
      type: 'paragraph',
      content,
      attrs: { listItem: true },
      children: nestedLists,
    };
  });

  return {
    id: createBlockId(),
    type: 'list',
    content: '',
    attrs: { ordered: Boolean(token.ordered) },
    children,
  };
}

function tokenToAstBlock(token) {
  switch (token.type) {
    case 'heading':
      return {
        id: createBlockId(),
        type: 'heading',
        content: token.text || '',
        attrs: { level: Math.min(6, Math.max(1, token.depth || 2)) },
        children: [],
      };
    case 'code':
      return {
        id: createBlockId(),
        type: 'codeBlock',
        content: token.text || '',
        attrs: { language: token.lang || 'plaintext' },
        children: [],
      };
    case 'list':
      return convertList(token);
    case 'paragraph':
    case 'text':
      return {
        id: createBlockId(),
        type: 'paragraph',
        content: token.text || '',
        attrs: {},
        children: [],
      };
    case 'blockquote':
      return {
        id: createBlockId(),
        type: 'paragraph',
        content: (token.text || '').trim(),
        attrs: { quote: true },
        children: [],
      };
    default:
      return null;
  }
}

/**
 * Convert a Markdown string into SyncDoc's Mongoose AST JSON format.
 */
export function markdownToAst(markdown = '') {
  const tokens = marked.lexer(String(markdown));
  const children = tokens.map(tokenToAstBlock).filter(Boolean);

  return {
    id: createBlockId(),
    type: 'list',
    content: '',
    attrs: { documentRoot: true },
    children,
  };
}
