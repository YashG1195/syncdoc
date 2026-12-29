export const BLOCK_TYPE_OPTIONS = [
  { key: 'paragraph', label: 'Paragraph', shortLabel: 'P', slash: 'paragraph', type: 'paragraph', attrs: {} },
  { key: 'heading-1', label: 'Heading 1', shortLabel: 'H1', slash: 'h1', type: 'heading', attrs: { level: 1 } },
  { key: 'heading-2', label: 'Heading 2', shortLabel: 'H2', slash: 'h2', type: 'heading', attrs: { level: 2 } },
  { key: 'heading-3', label: 'Heading 3', shortLabel: 'H3', slash: 'h3', type: 'heading', attrs: { level: 3 } },
  { key: 'codeBlock', label: 'Code', shortLabel: 'Code', slash: 'code', type: 'codeBlock', attrs: { language: 'javascript' } },
  { key: 'list', label: 'Bullet List', shortLabel: 'List', slash: 'list', type: 'list', attrs: { ordered: false } },
];
