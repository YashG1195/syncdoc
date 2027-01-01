import { useLayoutEffect, useState } from 'react';

export function readSelectionOffsets(el) {
  if (!el || typeof el.selectionStart !== 'number') {
    return { anchorOffset: 0, focusOffset: 0 };
  }
  const start = el.selectionStart;
  const end = el.selectionEnd ?? start;
  if (el.selectionDirection === 'backward') {
    return { anchorOffset: end, focusOffset: start };
  }
  return { anchorOffset: start, focusOffset: end };
}

const MIRROR_STYLES = [
  'boxSizing',
  'width',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'letterSpacing',
  'textTransform',
  'textIndent',
  'lineHeight',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'wordSpacing',
];

function clampOffset(offset, maxLen) {
  if (typeof offset !== 'number' || !Number.isFinite(offset)) return 0;
  return Math.max(0, Math.min(Math.floor(offset), maxLen));
}

function measureCursors(el, value, cursors) {
  if (!el || !cursors.length) return [];

  const computed = window.getComputedStyle(el);
  const mirror = document.createElement('div');
  for (const prop of MIRROR_STYLES) {
    mirror.style[prop] = computed[prop];
  }
  mirror.style.position = 'fixed';
  mirror.style.top = '-9999px';
  mirror.style.left = '-9999px';
  mirror.style.visibility = 'hidden';
  mirror.style.pointerEvents = 'none';
  mirror.style.whiteSpace = el.tagName === 'INPUT' ? 'pre' : 'pre-wrap';
  mirror.style.wordBreak = el.tagName === 'INPUT' ? 'normal' : 'break-word';
  mirror.style.overflowWrap = el.tagName === 'INPUT' ? 'normal' : 'break-word';

  const textContent = value || '';
  const textNode = document.createTextNode(textContent + '\u200b');
  mirror.appendChild(textNode);
  document.body.appendChild(mirror);

  try {
    const mirrorRect = mirror.getBoundingClientRect();
    const scrollLeft = el.scrollLeft || 0;
    const scrollTop = el.scrollTop || 0;
    const lineHeight = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.4 || 18;

    return cursors.map((cursor) => {
      const focus = clampOffset(cursor.focusOffset, textContent.length);
      const anchor = clampOffset(cursor.anchorOffset ?? focus, textContent.length);

      const caretRange = document.createRange();
      caretRange.setStart(textNode, focus);
      caretRange.setEnd(textNode, focus);
      const caretRect = caretRange.getBoundingClientRect();
      const caretTop = (caretRect.height ? caretRect.top - mirrorRect.top : parseFloat(computed.paddingTop) || 0) - scrollTop;
      const caretLeft = (caretRect.left ? caretRect.left - mirrorRect.left : parseFloat(computed.paddingLeft) || 0) - scrollLeft;
      const caretHeight = caretRect.height || lineHeight;

      const highlights = [];
      if (anchor !== focus) {
        const start = Math.min(anchor, focus);
        const end = Math.max(anchor, focus);
        const selRange = document.createRange();
        selRange.setStart(textNode, start);
        selRange.setEnd(textNode, end);
        for (const rect of selRange.getClientRects()) {
          if (rect.width <= 0) continue;
          highlights.push({
            top: rect.top - mirrorRect.top - scrollTop,
            left: rect.left - mirrorRect.left - scrollLeft,
            width: rect.width,
            height: rect.height || lineHeight,
          });
        }
      }

      return {
        id: cursor.id,
        name: cursor.name,
        color: cursor.color || '#8c2f0d',
        caret: {
          top: caretTop,
          left: caretLeft,
          height: caretHeight,
        },
        highlights,
      };
    });
  } finally {
    mirror.remove();
  }
}

export function RemoteCursors({ inputRef, value, cursors = [] }) {
  const [measured, setMeasured] = useState([]);

  useLayoutEffect(() => {
    const el = inputRef?.current;
    if (!el || cursors.length === 0) {
      setMeasured([]);
      return undefined;
    }

    const update = () => {
      setMeasured(measureCursors(el, value, cursors));
    };

    update();
    el.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [inputRef, value, cursors]);

  if (!measured.length) return null;

  return (
    <div className="remote-cursors-layer" aria-hidden="true">
      {measured.map((peer) => (
        <div key={peer.id}>
          {peer.highlights.map((rect, idx) => (
            <div
              key={idx}
              className="remote-selection"
              style={{
                top: `${rect.top}px`,
                left: `${rect.left}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
                backgroundColor: peer.color,
              }}
            />
          ))}
          <div
            className="remote-caret"
            style={{
              top: `${peer.caret.top}px`,
              left: `${peer.caret.left}px`,
              height: `${peer.caret.height}px`,
              backgroundColor: peer.color,
            }}
          >
            <span className="remote-caret-flag" style={{ backgroundColor: peer.color }}>
              {peer.name}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
