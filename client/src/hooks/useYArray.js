import { useEffect, useState } from 'react';

export function useYArray(yarray) {
  const [items, setItems] = useState(() => yarray?.toArray() ?? []);

  useEffect(() => {
    if (!yarray) return undefined;
    const refresh = () => setItems(yarray.toArray());
    refresh();
    yarray.observe(refresh);
    return () => yarray.unobserve(refresh);
  }, [yarray]);

  return items;
}
