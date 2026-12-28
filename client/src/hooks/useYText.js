import { useEffect, useLayoutEffect, useRef, useState } from 'react';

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

function adjustCursorForDelta(pos, delta) {
  let cursor = pos;
  let index = 0;
  for (const op of delta) {
    if (op.retain) {
      index += op.retain;
    } else if (typeof op.insert === 'string') {
      if (index <= cursor) {
        cursor += op.insert.length;
      }
      index += op.insert.length;
    } else if (op.delete) {
      if (index < cursor) {
        cursor = Math.max(index, cursor - op.delete);
      }
    }
  }
  return Math.max(0, cursor);
}

export function useYText(ytext) {
  const [value, setValue] = useState(() => ytext?.toString() ?? '');
  const local = useRef(false);
  const inputRef = useRef(null);
  const pendingSelectionRef = useRef(null);

  useEffect(() => {
    if (!ytext) return undefined;
    setValue(ytext.toString());

    const observer = (event) => {
      if (local.current) return;
      const el = inputRef.current;
      if (el && document.activeElement === el && typeof el.selectionStart === 'number') {
        const delta = event?.changes?.delta ?? [];
        pendingSelectionRef.current = {
          start: adjustCursorForDelta(el.selectionStart, delta),
          end: adjustCursorForDelta(el.selectionEnd ?? el.selectionStart, delta),
        };
      }
      setValue(ytext.toString());
    };
    ytext.observe(observer);
    return () => ytext.unobserve(observer);
  }, [ytext]);

  useLayoutEffect(() => {
    const sel = pendingSelectionRef.current;
    const el = inputRef.current;
    if (sel && el && document.activeElement === el) {
      const maxLen = el.value.length;
      el.setSelectionRange(Math.min(sel.start, maxLen), Math.min(sel.end, maxLen));
    }
    pendingSelectionRef.current = null;
  }, [value]);

  function onChange(next) {
    local.current = true;
    setValue(next);
    if (ytext) applyDiff(ytext, next);
    queueMicrotask(() => {
      local.current = false;
    });
  }

  return [value, onChange, inputRef];
}
