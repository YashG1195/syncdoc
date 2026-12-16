function ParagraphView({ node }) {
  const Tag = node.attrs?.listItem ? 'li' : 'p';
  return (
    <Tag className={node.attrs?.listItem ? 'rendered-list-item' : 'rendered-paragraph'}>
      {node.content}
      {node.children?.length ? <BlockRenderer nodes={node.children} /> : null}
    </Tag>
  );
}

function HeadingView({ node }) {
  const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2));
  const Tag = `h${level}`;
  return <Tag className="rendered-heading">{node.content}</Tag>;
}

function CodeView({ node }) {
  return (
    <figure className="rendered-code">
      {node.attrs?.language ? <figcaption>{node.attrs.language}</figcaption> : null}
      <pre><code>{node.content}</code></pre>
    </figure>
  );
}

function ListView({ node }) {
  const Tag = node.attrs?.documentRoot ? 'div' : node.attrs?.ordered ? 'ol' : 'ul';
  return (
    <Tag className={node.attrs?.documentRoot ? 'rendered-document-root' : 'rendered-list'}>
      <BlockRenderer nodes={node.children ?? []} />
    </Tag>
  );
}

const BLOCK_COMPONENTS = {
  paragraph: ParagraphView,
  heading: HeadingView,
  codeBlock: CodeView,
  list: ListView,
};

export function BlockRenderer({ nodes = [] }) {
  return nodes.map((node) => {
    const View = BLOCK_COMPONENTS[node.type] ?? ParagraphView;
    return <View key={node.id} node={node} />;
  });
}

export { BLOCK_COMPONENTS };
