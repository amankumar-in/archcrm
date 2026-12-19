import { useColorMode, useSetColorMode } from '@atlaskit/app-provider';
import { useCallback, useState } from 'react';

export type ColorModePreference = 'light' | 'dark' | 'auto';
const STORAGE_KEY = 'archcrm.colorMode';

export function storedColorMode(): ColorModePreference {
  const value = localStorage.getItem(STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : 'auto';
}

/** Read and change the light/dark preference. "auto" follows the device setting. */
export function useColorModePreference() {
  const setColorMode = useSetColorMode();
  const resolved = useColorMode();
  const [preference, setPreference] = useState<ColorModePreference>(storedColorMode);

  const update = useCallback(
    (next: ColorModePreference) => {
      localStorage.setItem(STORAGE_KEY, next);
      setPreference(next);
      setColorMode(next);
    },
    [setColorMode],
  );

  return { preference, resolved, setPreference: update };
}
