import { useEffect, useRef } from 'react';

/** A row of tabs on a phone: the open one may sit past the edge, so bring it in, moving only the row and not the page. */
export function useBringIn(value: string) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = bar.current?.querySelector<HTMLElement>('[aria-selected=true]');
    if (bar.current && open) bar.current.scrollLeft = open.offsetLeft - (bar.current.clientWidth - open.offsetWidth) / 2;
  }, [value]);
  return bar;
}
