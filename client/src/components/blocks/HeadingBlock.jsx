import { useYText } from '../../hooks/useYText.js';

export function HeadingBlock({ ymap }) {
  const ytext = ymap.get('content');
  const [value, onChange] = useYText(ytext);
  const level = ymap.get('level') || 2;

  return (
    <input
      className={`block-input heading h${level}`}
      placeholder="Heading"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
