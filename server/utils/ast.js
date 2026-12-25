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

export function yjsToAst(ydoc) {
  const blocks = ydoc.getArray('blocks');
  const children = blocks.toArray().map((map) => {
    const type = map.get('type');
    const attrs = {};
    if (type === 'heading') attrs.level = map.get('level') ?? 2;
    if (type === 'codeBlock') attrs.language = map.get('language') ?? 'javascript';
    if (type === 'list') attrs.ordered = Boolean(map.get('ordered'));
    return {
      id: map.get('id'),
      type,
      content: map.get('content')?.toString() ?? '',
      attrs,
      children: [],
    };
  });

  return {
    id: createBlockId(),
    type: 'list',
    content: '',
    attrs: { documentRoot: true },
    children,
  };
}

export const yDocToAst = yjsToAst;

export function astToYjs(root, ydoc = new Y.Doc()) {
  const blocks = ydoc.getArray('blocks');
  const children = root?.attrs?.documentRoot ? root.children ?? [] : [root].filter(Boolean);
  ydoc.transact(() => {
    if (blocks.length) blocks.delete(0, blocks.length);
    const maps = children.map((node) => {
      const map = new Y.Map();
      map.set('id', node.id || createBlockId());
      map.set('type', node.type);
      const text = new Y.Text();
      if (node.content) text.insert(0, node.content);
      map.set('content', text);
      const attrs = node.attrs ?? {};
      if (node.type === 'heading') map.set('level', attrs.level ?? 2);
      if (node.type === 'codeBlock') map.set('language', attrs.language ?? 'javascript');
      if (node.type === 'list') map.set('ordered', Boolean(attrs.ordered));
      return map;
    });
    if (maps.length) blocks.push(maps);
  });
  return ydoc;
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
