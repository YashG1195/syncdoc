import * as Y from 'yjs';
import { createBlockId } from './ids.js';

export const BLOCK_TYPES = ['paragraph', 'heading', 'codeBlock', 'list'];

export function createEmptyYDoc() {
  const ydoc = new Y.Doc();
  const blocks = ydoc.getArray('blocks');
  ydoc.transact(() => {
    blocks.push([createBlockMap('paragraph')]);
  });
  return ydoc;
}

export function createBlockMap(type, attrs = {}) {
  const map = new Y.Map();
  map.set('id', createBlockId());
  map.set('type', type);
  map.set('content', new Y.Text());

  if (type === 'heading') {
    map.set('level', attrs.level ?? 2);
  }
  if (type === 'codeBlock') {
    map.set('language', attrs.language ?? 'javascript');
  }
  if (type === 'list') {
    map.set('ordered', attrs.ordered ?? false);
  }

  return map;
}

export function yDocToAst(ydoc) {
  const blocks = ydoc.getArray('blocks');
  return blocks.toArray().map((map) => {
    const type = map.get('type');
    const node = {
      id: map.get('id'),
      type,
      content: map.get('content')?.toString() ?? '',
    };
    if (type === 'heading') node.level = map.get('level') ?? 2;
    if (type === 'codeBlock') node.language = map.get('language') ?? 'javascript';
    if (type === 'list') node.ordered = Boolean(map.get('ordered'));
    return node;
  });
}

export function yDocFromState(state) {
  const ydoc = new Y.Doc();
  if (state && state.length) {
    Y.applyUpdate(ydoc, new Uint8Array(state));
  }
  return ydoc;
}

export function encodeYDoc(ydoc) {
  return Buffer.from(Y.encodeStateAsUpdate(ydoc));
}
