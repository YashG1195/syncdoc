import { describe, expect, test } from '@jest/globals';
import { astToHtml, escapeHtml } from '../utils/astToHtml.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const block = (n, type, content = '', attrs = {}, children = []) => ({
  id: uuid(n),
  type,
  content,
  attrs,
  children,
});

describe('astToHtml compiler', () => {
  test('escapes HTML special characters in all text content and attributes', () => {
    expect(escapeHtml(`<script>alert("xss" & '1')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;',
    );

    const ast = block(1, 'list', '', { documentRoot: true }, [
      block(2, 'heading', `Title <1> & "2"`, { level: 1 }),
      block(3, 'paragraph', `Hello <b>world</b> & 'friends'`),
      block(4, 'codeBlock', `const a = "x" < "y" && 'z';`, { language: `js" onclick="alert(1)` }),
    ]);

    const html = astToHtml(ast);
    expect(html).toBe(
      '<h1>Title &lt;1&gt; &amp; &quot;2&quot;</h1>'
      + '<p>Hello &lt;b&gt;world&lt;/b&gt; &amp; &#39;friends&#39;</p>'
      + '<pre><code class="language-js&quot; onclick=&quot;alert(1)">const a = &quot;x&quot; &lt; &quot;y&quot; &amp;&amp; &#39;z&#39;;</code></pre>',
    );
  });

  test('compiles headings h1-h6 and clamps out-of-range levels', () => {
    const ast = block(1, 'list', '', { documentRoot: true }, [
      block(2, 'heading', 'H1', { level: 1 }),
      block(3, 'heading', 'H3', { level: 3 }),
      block(4, 'heading', 'H6', { level: 6 }),
      block(5, 'heading', 'Clamped Low', { level: 0 }),
      block(6, 'heading', 'Clamped High', { level: 9 }),
    ]);

    expect(astToHtml(ast)).toBe(
      '<h1>H1</h1><h3>H3</h3><h6>H6</h6><h2>Clamped Low</h2><h6>Clamped High</h6>',
    );
  });

  test('recursively compiles nested list structures (ul/ol/li)', () => {
    const ast = block(1, 'list', '', { documentRoot: true }, [
      block(2, 'heading', 'Nested Lists', { level: 2 }),
      block(3, 'list', '', { ordered: false }, [
        block(4, 'paragraph', 'Parent <1>', { listItem: true }, [
          block(5, 'list', '', { ordered: true }, [
            block(6, 'paragraph', 'Child A', { listItem: true }, [
              block(7, 'list', '', { ordered: false }, [
                block(8, 'paragraph', 'Grandchild & more', { listItem: true }),
              ]),
            ]),
            block(9, 'paragraph', 'Child B', { listItem: true }),
          ]),
        ]),
        block(10, 'paragraph', 'Parent 2', { listItem: true }),
      ]),
    ]);

    expect(astToHtml(ast)).toBe(
      '<h2>Nested Lists</h2>'
      + '<ul>'
      + '<li>Parent &lt;1&gt;<ol>'
      + '<li>Child A<ul><li>Grandchild &amp; more</li></ul></li>'
      + '<li>Child B</li>'
      + '</ol></li>'
      + '<li>Parent 2</li>'
      + '</ul>',
    );
  });
});
