import { describe, expect, test } from '@jest/globals';
import * as Y from 'yjs';
import { validateAstTree } from '../models/Document.js';
import { astToYjs, createBlockMap, yjsToAst } from '../utils/ast.js';
import { astToHtml } from '../utils/astToHtml.js';
import { astToMarkdown } from '../utils/astToMarkdown.js';
import { astToPdf } from '../utils/astToPdf.js';
import { markdownToAst } from '../utils/markdownToAst.js';

describe('Transformation pipeline integration (concurrent editing -> AST -> HTML / MD / PDF)', () => {
  test('transforms concurrently edited Y.Docs through yjsToAst, validateAstTree, HTML, Markdown, and PDF', async () => {
    const initialMarkdown = [
      '# Project Brief',
      '',
      'Initial summary.',
      '',
      '```js',
      'const v = 1;',
      '```',
    ].join('\n');

    const initialAst = markdownToAst(initialMarkdown);
    expect(validateAstTree(initialAst)).toBe(true);

    const seedDoc = astToYjs(initialAst);
    const seedState = Y.encodeStateAsUpdate(seedDoc);

    // Two concurrent peers hydrate from the same initial state
    const peerA = new Y.Doc();
    const peerB = new Y.Doc();
    Y.applyUpdate(peerA, seedState);
    Y.applyUpdate(peerB, seedState);

    // Peer A edits the heading and appends a new paragraph block
    peerA.transact(() => {
      const blocksA = peerA.getArray('blocks');
      const headingText = blocksA.get(0).get('content');
      headingText.insert(headingText.length, ' <v2>');

      const added = createBlockMap('paragraph');
      blocksA.push([added]);
      added.get('content').insert(0, 'Added by Peer A & verified.');
    });

    // Concurrently, Peer B edits the summary paragraph and changes code block language
    peerB.transact(() => {
      const blocksB = peerB.getArray('blocks');
      const summaryText = blocksB.get(1).get('content');
      summaryText.insert(0, 'Updated: ');
      blocksB.get(2).set('language', 'typescript');
    });

    // Exchange updates in both directions (CRDT merge)
    const updateFromA = Y.encodeStateAsUpdate(peerA, Y.encodeStateVector(peerB));
    const updateFromB = Y.encodeStateAsUpdate(peerB, Y.encodeStateVector(peerA));
    Y.applyUpdate(peerB, updateFromA);
    Y.applyUpdate(peerA, updateFromB);

    // Both peers converge to identical ASTs
    const astA = yjsToAst(peerA);
    const astB = yjsToAst(peerB);
    expect(validateAstTree(astA)).toBe(true);
    expect(validateAstTree(astB)).toBe(true);
    expect(astA.children.map((c) => ({ type: c.type, content: c.content, attrs: c.attrs })))
      .toEqual(astB.children.map((c) => ({ type: c.type, content: c.content, attrs: c.attrs })));

    // Compile merged AST -> HTML (escaped)
    const html = astToHtml(astA);
    expect(html).toContain('<h1>Project Brief &lt;v2&gt;</h1>');
    expect(html).toContain('<p>Updated: Initial summary.</p>');
    expect(html).toContain('<pre><code class="language-typescript">const v = 1;</code></pre>');
    expect(html).toContain('<p>Added by Peer A &amp; verified.</p>');

    // Compile merged AST -> Markdown
    const md = astToMarkdown(astA);
    expect(md).toContain('# Project Brief <v2>');
    expect(md).toContain('Updated: Initial summary.');
    expect(md).toContain('```typescript\nconst v = 1;\n```');
    expect(md).toContain('Added by Peer A & verified.');

    // Compile merged AST -> PDF Buffer
    const pdf = await astToPdf(astA, { title: 'Project Brief <v2>' });
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');

    seedDoc.destroy();
    peerA.destroy();
    peerB.destroy();
  }, 30000);
});
