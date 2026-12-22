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

/** "Download PDF" (?pdf=1) opens the print page with the browser's save window already up. */
export function usePrintOnOpen(ready: boolean) {
  useEffect(() => {
    if (!ready || new URLSearchParams(window.location.search).get('pdf') !== '1') return;
    // A moment for the logo and the fonts. Going back or reloading does not print again.
    const timer = setTimeout(() => {
      window.history.replaceState(window.history.state, '', window.location.pathname);
      window.print();
    }, 700);
    return () => clearTimeout(timer);
  }, [ready]);
}
