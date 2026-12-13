import { useYText } from '../../hooks/useYText.js';

export function ParagraphBlock({ ymap }) {
  const ytext = ymap.get('content');
  const [value, onChange] = useYText(ytext);

  return (
    <textarea
      className="block-input paragraph"
      rows={1}
      placeholder="Write a paragraph…"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onInput={(e) => {
        e.target.style.height = 'auto';
        e.target.style.height = `${e.target.scrollHeight}px`;
      }}
    />
  );
}
