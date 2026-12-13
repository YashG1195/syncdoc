export function Toolbar({ onAdd, onSaveTitle, title, onTitle }) {
  return (
    <div className="toolbar">
      <input
        className="title-input"
        value={title}
        onChange={(e) => onTitle(e.target.value)}
        onBlur={() => onSaveTitle()}
        placeholder="Untitled document"
      />
      <div className="toolbar-actions">
        <button type="button" onClick={() => onAdd('paragraph')}>
          Paragraph
        </button>
        <button type="button" onClick={() => onAdd('heading')}>
          Heading
        </button>
        <button type="button" onClick={() => onAdd('codeBlock')}>
          Code
        </button>
        <button type="button" onClick={() => onAdd('list')}>
          List
        </button>
      </div>
    </div>
  );
}
