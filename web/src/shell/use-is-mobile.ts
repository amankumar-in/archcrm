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

/** Tablet: 48rem up to 64rem, where the ADS side menu becomes a flyout. */
const TABLET = '(min-width: 48rem) and (max-width: 63.99rem)';

const subscribeTablet = (onChange: () => void) => {
  const list = window.matchMedia(TABLET);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

export function useIsTablet(): boolean {
  return useSyncExternalStore(subscribeTablet, () => window.matchMedia(TABLET).matches);
}
