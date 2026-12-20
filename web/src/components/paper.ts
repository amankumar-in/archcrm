import { useEffect } from 'react';

/**
 * Printable documents (invoices, quotations, purchase orders) stay white paper in dark mode, as in Zoho Books,
 * because they show exactly what prints. ADS applies a light theme to one subtree through these attributes.
 */
export const PAPER = { 'data-subtree-theme': '', 'data-color-mode': 'light', 'data-theme': 'light:light dark:light' } as const;

/** ADS only loads the active theme, so load the light colours once when a document is on screen in dark mode. */
export function usePaperTheme() {
  useEffect(() => {
    if (document.getElementById('paper-light-theme')) return;
    void import('@atlaskit/tokens/dist/esm/artifacts/themes/atlassian-light.js').then((m: { default: string }) => {
      if (document.getElementById('paper-light-theme')) return;
      const el = document.createElement('style');
      el.id = 'paper-light-theme';
      el.textContent = m.default;
      document.head.appendChild(el);
    });
  }, []);
}
