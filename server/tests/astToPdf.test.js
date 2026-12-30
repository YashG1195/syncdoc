import { describe, expect, test } from '@jest/globals';
import { astToPdf, buildPdfHtml } from '../utils/astToPdf.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const block = (n, type, content = '', attrs = {}, children = []) => ({
  id: uuid(n),
  type,
  content,
  attrs,
  children,
});

describe('astToPdf', () => {
  const sampleAst = block(1, 'list', '', { documentRoot: true }, [
    block(2, 'heading', 'Architecture <Spec>', { level: 1 }),
    block(3, 'paragraph', 'Collaborative editing with CRDTs.'),
    block(4, 'codeBlock', 'const ydoc = new Y.Doc();', { language: 'js' }),
    block(5, 'list', '', { ordered: false }, [
      block(6, 'paragraph', 'Item A', { listItem: true }, [
        block(7, 'list', '', { ordered: true }, [
          block(8, 'paragraph', 'Nested 1', { listItem: true }),
        ]),
      ]),
    ]),
  ]);

  test('buildPdfHtml includes styled headings, monospace code blocks, and lists', () => {
    const html = buildPdfHtml(sampleAst, { title: 'My <Doc>' });
    expect(html).toContain('<title>My &lt;Doc&gt;</title>');
    expect(html).toContain('<h1>Architecture &lt;Spec&gt;</h1>');
    expect(html).toContain('font-family: \'IBM Plex Mono\'');
    expect(html).toContain('background: #1a1814');
    expect(html).toContain('<ul><li>Item A<ol><li>Nested 1</li></ol></li></ul>');
  });

  test('renders HTML to a valid PDF Buffer via Puppeteer', async () => {
    const buffer = await astToPdf(sampleAst, { title: 'Architecture Spec' });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 4).toString('ascii')).toBe('%PDF');
  }, 30000);
});
