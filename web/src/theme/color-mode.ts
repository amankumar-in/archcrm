import { useSetColorMode } from '@atlaskit/app-provider';
import { useCallback, useSyncExternalStore } from 'react';

export type ColorModePreference = 'light' | 'dark' | 'auto';
const STORAGE_KEY = 'archcrm.colorMode';
const listeners = new Set<() => void>();

export function storedColorMode(): ColorModePreference {
  const value = localStorage.getItem(STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : 'auto';
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Read and change the light/dark preference. "auto" follows the device. One shared value for every screen. */
export function useColorModePreference() {
  const setColorMode = useSetColorMode();
  const preference = useSyncExternalStore(subscribe, storedColorMode);
  const setPreference = useCallback(
    (next: ColorModePreference) => {
      localStorage.setItem(STORAGE_KEY, next);
      setColorMode(next);
      listeners.forEach((fn) => fn());
    },
    [setColorMode],
  );
  return { preference, setPreference };
}
