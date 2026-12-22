import { useEffect, useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';

const kept = new Map<string, number>();
/** The shell's content scrolls inside the window; a page without the shell scrolls the window itself. */
const scroller = (): Element => document.getElementById('main-content') ?? document.documentElement;

/** A page opens at its top; going back returns to where you were, once the page is long enough again. */
export function usePageScroll() {
  const { key, pathname } = useLocation();
  const how = useNavigationType();
  useEffect(() => {
    const keep = () => kept.set(key, scroller().scrollTop);
    window.addEventListener('scroll', keep, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', keep, { capture: true });
  }, [key]);
  useLayoutEffect(() => {
    const y = how === 'POP' ? (kept.get(key) ?? 0) : 0;
    scroller().scrollTo(0, y);
    if (!y) return;
    // The list is still loading: try again until it has filled in, or give up after a second.
    let left = 20;
    const id = setInterval(() => {
      scroller().scrollTo(0, y);
      if (--left === 0 || Math.abs(scroller().scrollTop - y) < 2) clearInterval(id);
    }, 50);
    return () => clearInterval(id);
    // Tabs and filters change only what is after the "?", and stay where they are.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
}
