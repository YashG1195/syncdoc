/** @typedef {import('./ast.js').Block} Block */

/** @type {Block} */
export const sampleRoot = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  type: 'list',
  content: '',
  attrs: { documentRoot: true },
  children: [
    {
      id: '550e8400-e29b-41d4-a716-446655440001',
      type: 'heading',
      content: 'Getting started',
      attrs: { level: 1 },
      children: [],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440002',
      type: 'paragraph',
      content: 'A small document showing the supported nested block shapes.',
      attrs: {},
      children: [],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440003',
      type: 'codeBlock',
      content: "const message = 'Hello, SyncDoc';\nconsole.log(message);",
      attrs: { language: 'javascript' },
      children: [],
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440004',
      type: 'list',
      content: '',
      attrs: { ordered: false },
      children: [
        {
          id: '550e8400-e29b-41d4-a716-446655440005',
          type: 'paragraph',
          content: 'Create a document',
          attrs: { listItem: true },
          children: [],
        },
        {
          id: '550e8400-e29b-41d4-a716-446655440006',
          type: 'paragraph',
          content: 'Invite collaborators',
          attrs: { listItem: true },
          children: [
            {
              id: '550e8400-e29b-41d4-a716-446655440007',
              type: 'list',
              content: '',
              attrs: { ordered: true },
              children: [
                {
                  id: '550e8400-e29b-41d4-a716-446655440008',
                  type: 'paragraph',
                  content: 'Nested lists are ordinary child blocks',
                  attrs: { listItem: true },
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

/** @type {import('./ast.js').AstDocument} */
export const sampleDocument = {
  title: 'Renderer sample',
  version: 1,
  root: sampleRoot,
};
