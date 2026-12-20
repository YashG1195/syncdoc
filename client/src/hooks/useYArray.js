import { useEffect, useState } from 'react';

export function useYArray(yarray) {
  const [state, setState] = useState(() => ({ yarray, items: yarray?.toArray() ?? [] }));

  useEffect(() => {
    if (!yarray) return undefined;
    const refresh = () => setState({ yarray, items: yarray.toArray() });
    refresh();
    yarray.observe(refresh);
    return () => yarray.unobserve(refresh);
  }, [yarray]);

  return state.yarray === yarray ? state.items : yarray?.toArray() ?? [];
}
