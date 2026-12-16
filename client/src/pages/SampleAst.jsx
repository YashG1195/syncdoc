import { Link } from 'react-router-dom';
import { BlockRenderer } from '../components/BlockRenderer.jsx';
import { sampleDocument } from '../types/sampleDocument.js';

export function SampleAst() {
  return (
    <main className="editor-page">
      <header className="editor-head">
        <Link to="/documents" className="back">← Library</Link>
        <span className="eyebrow">Renderer preview</span>
      </header>
      <article className="paper sample-paper">
        <h1>{sampleDocument.title}</h1>
        <BlockRenderer nodes={[sampleDocument.root]} />
      </article>
    </main>
  );
}
