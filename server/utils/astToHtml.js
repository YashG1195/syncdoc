const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Recursively compile a SyncDoc AST node (or array of nodes) into semantic HTML.
 */
export function astToHtml(node) {
  if (!node) return '';
  if (Array.isArray(node)) {
    return node.map((child) => astToHtml(child)).join('');
  }

  const childrenHtml = Array.isArray(node.children)
    ? node.children.map((child) => astToHtml(child)).join('')
    : '';
  const text = escapeHtml(node.content ?? '');

  switch (node.type) {
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2));
      return `<h${level}>${text}</h${level}>`;
    }
    case 'codeBlock': {
      const lang = node.attrs?.language;
      const langAttr = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      return `<pre><code${langAttr}>${text}</code></pre>`;
    }
    case 'list': {
      if (node.attrs?.documentRoot) {
        return childrenHtml;
      }
      const tag = node.attrs?.ordered ? 'ol' : 'ul';
      if (!childrenHtml && text) {
        return `<${tag}><li>${text}</li></${tag}>`;
      }
      return `<${tag}>${childrenHtml}</${tag}>`;
    }
    case 'paragraph': {
      if (node.attrs?.listItem) {
        return `<li>${text}${childrenHtml}</li>`;
      }
      return `<p>${text}${childrenHtml}</p>`;
    }
    default:
      return `<p>${text}${childrenHtml}</p>`;
  }
}
