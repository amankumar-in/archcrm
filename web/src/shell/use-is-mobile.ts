import { useSyncExternalStore } from 'react';

/** Phone layout below 48rem (768px), matching ADS "below.sm" and the breakpoints in shell.css. */
const QUERY = '(max-width: 47.99rem)';

const subscribe = (onChange: () => void) => {
  const list = window.matchMedia(QUERY);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
