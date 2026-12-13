import { useEffect, useRef, useState } from 'react';

function applyDiff(ytext, next) {
  const prev = ytext.toString();
  if (prev === next) return;

  let start = 0;
  while (start < prev.length && start < next.length && prev[start] === next[start]) {
    start += 1;
  }

  let prevEnd = prev.length;
  let nextEnd = next.length;
  while (prevEnd > start && nextEnd > start && prev[prevEnd - 1] === next[nextEnd - 1]) {
    prevEnd -= 1;
    nextEnd -= 1;
  }

  const deleteLen = prevEnd - start;
  const insert = next.slice(start, nextEnd);
  ytext.doc.transact(() => {
    if (deleteLen > 0) ytext.delete(start, deleteLen);
    if (insert) ytext.insert(start, insert);
  });
}

export function useYText(ytext) {
  const [value, setValue] = useState(() => ytext?.toString() ?? '');
  const local = useRef(false);

  useEffect(() => {
    if (!ytext) return undefined;
    setValue(ytext.toString());

    const observer = () => {
      if (local.current) return;
      setValue(ytext.toString());
    };
    ytext.observe(observer);
    return () => ytext.unobserve(observer);
  }, [ytext]);

  function onChange(next) {
    local.current = true;
    setValue(next);
    if (ytext) applyDiff(ytext, next);
    queueMicrotask(() => {
      local.current = false;
    });
  }

  return [value, onChange];
}
