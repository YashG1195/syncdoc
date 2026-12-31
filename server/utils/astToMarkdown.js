function renderList(node, depth = 0) {
  const ordered = Boolean(node.attrs?.ordered);
  const indent = '  '.repeat(depth);
  const children = Array.isArray(node.children) ? node.children : [];

  if (children.length === 0 && node.content) {
    const marker = ordered ? '1.' : '-';
    return `${indent}${marker} ${node.content}`;
  }

  let itemNumber = 1;
  const lines = [];

  for (const child of children) {
    if (child.type === 'list') {
      lines.push(renderList(child, depth + 1));
      continue;
    }

    const marker = ordered ? `${itemNumber}.` : '-';
    itemNumber += 1;
    lines.push(`${indent}${marker} ${child.content ?? ''}`);

    if (Array.isArray(child.children) && child.children.length > 0) {
      for (const nested of child.children) {
        if (nested.type === 'list') {
          lines.push(renderList(nested, depth + 1));
        }
      }
    }
  }

  return lines.join('\n');
}

function renderBlock(node) {
  switch (node.type) {
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2));
      return `${'#'.repeat(level)} ${node.content ?? ''}`;
    }
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      return `\`\`\`${lang}\n${node.content ?? ''}\n\`\`\``;
    }
    case 'list': {
      if (node.attrs?.documentRoot) {
        return (node.children ?? []).map(renderBlock).filter(Boolean).join('\n\n');
      }
      return renderList(node, 0);
    }
    case 'paragraph': {
      if (node.attrs?.quote) {
        return `> ${node.content ?? ''}`;
      }
      return node.content ?? '';
    }
    default:
      return node.content ?? '';
  }
}

/**
 * Recursively convert a SyncDoc AST into Markdown.
 */
export function astToMarkdown(node) {
  if (!node) return '';
  if (Array.isArray(node)) {
    return node.map(renderBlock).filter(Boolean).join('\n\n');
  }
  return renderBlock(node);
}
