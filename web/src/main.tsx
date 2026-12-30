import '@atlaskit/css-reset';
import '@fontsource-variable/figtree';
import '@fontsource-variable/bricolage-grotesque';
import { onStored } from './lib/unsaved';
import { watchRequired } from './ui/show-missing';
import './styles/theme.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/shell.css';
import './styles/auth.css';
import './styles/kitchen.css';
import './styles/page.css';
import './styles/inbox.css';
import './styles/records.css';
import './styles/settings.css';
import './styles/site.css';
import './styles/site-home.css';
import './styles/print.css';
import './styles/calendar.css';
import './styles/documents.css';
import './styles/projects.css';
import './styles/dense.css';
import './styles/taskboard.css';
import './styles/leadrecord.css';
import './styles/hsrecord.css';
import './styles/phone.css';
import './styles/pipeline.css';
import './styles/invoices.css';
import './styles/colour.css';
import './styles/charts.css';
import './styles/gcal.css';
import './styles/capture.css';
import './styles/quotes.css';
import './styles/material-list.css';
import './styles/project-tools.css';
import './styles/purchase.css';
import './styles/client-quote.css';
import './styles/media.css';
import './styles/portal.css';
import './styles/campaigns.css';
import './styles/waiting.css';
import './styles/summary.css';
import './styles/support.css';
import './styles/layouts.css';
import './styles/map.css';
import './styles/home.css';
import './styles/lists.css';
import './styles/record.css';
import './styles/forms.css';
import './styles/help.css';
import './styles/fields.css';
import './styles/look.css';

import AppProvider from '@atlaskit/app-provider';
import { onlineManager, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { keepAppPage, persister } from './lib/offline';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { toast } from './components/Toast';
import { labels } from './labels';
import { ApiError } from './lib/api';
import { SessionProvider } from './session/SessionProvider';
import { RouterLink } from './shell/RouterLink';
import { watchMissingPictures } from './lib/missing-picture';
import { brandTheme } from './theme/brand';
import { storedColorMode } from './theme/color-mode';

// The query library assumes a signal until told otherwise; opened without one, it would try and fail every refresh.
onlineManager.setOnline(navigator.onLine);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Kept three days so what was loaded opens offline on site (saved to the phone, see lib/offline).
      gcTime: 3 * 24 * 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

// Check for a new release on load and every 30 minutes. When one is ready, offer Reload (Atlassian and Linear do this)
// instead of swapping files under an open page.
let updateShown = false;
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    // Once per page load: the periodic check can report the same waiting version again.
    if (updateShown) return;
    updateShown = true;
    toast(labels.update.title, {
      kind: 'info',
      description: labels.update.body,
      persist: true,
      actions: [
        {
          label: labels.update.reload,
          run: () => {
            void updateSW(true);
            // If the new version cannot take over (an old service worker), reload anyway.
            setTimeout(() => window.location.reload(), 1500);
          },
        },
      ],
    });
  },
  onRegisteredSW(_url, registration) {
    void navigator.serviceWorker.ready.then(keepAppPage);
    navigator.serviceWorker.addEventListener('controllerchange', () => void keepAppPage());
    if (registration) setInterval(() => void registration.update(), 30 * 60 * 1000);
  },
});

// A page piece that no longer exists after a release: reload once into the new version rather than show a blank page.
const reloadOnce = () => {
  if (sessionStorage.getItem('archcrm.chunk-reload')) return;
  sessionStorage.setItem('archcrm.chunk-reload', String(Date.now()));
  window.location.reload();
};
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault();
  reloadOnce();
});
window.addEventListener('unhandledrejection', (e) => {
  const msg = String((e.reason as Error | undefined)?.message ?? e.reason ?? '');
  if (/dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(msg)) reloadOnce();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('archcrm.chunk-reload'), 10_000));

// Esc on an open dropdown closes only the dropdown, not the dialog around it (which would throw away what was typed).
// The dialog listens on the document, so the key stops here and the field is refocused, which closes its menu.
window.addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Escape' || !document.querySelector('.modal-select__menu')) return;
    const el = document.activeElement;
    if (!(el instanceof HTMLElement)) return;
    e.stopPropagation();
    el.blur();
    el.focus();
  },
  true,
);

// No <StrictMode>: in development its double mount leaves Atlassian modal portals empty.
watchMissingPictures();
watchRequired();
// Its own page asks again itself once what was typed is saved; asking now would start that page over.
onStored((id) => void queryClient.invalidateQueries({ predicate: (q) => !JSON.stringify(q.queryKey).includes(id) }));
createRoot(document.getElementById('root')!).render(
    <AppProvider defaultColorMode={storedColorMode()} defaultTheme={brandTheme} routerLinkComponent={RouterLink}>
      <PersistQueryClientProvider
        client={queryClient}
        // What was saved on the phone shows at once, then everything is fetched fresh (it may be hours old).
        onSuccess={() => void queryClient.invalidateQueries()}
        persistOptions={{
          persister,
          maxAge: 3 * 24 * 60 * 60 * 1000,
          // A new release starts with a fresh copy; searches and quotes for a moment aren't worth keeping.
          buster: __SITE_V__,
          dehydrateOptions: { shouldDehydrateQuery: (q) => (q.state.status === 'success' || (q.state.data !== undefined && !(q.state.error instanceof ApiError))) && !['search', 'global-search', 'billing-quote'].includes(String(q.queryKey[0])) },
        }}
      >
        <SessionProvider>
          <App />
        </SessionProvider>
      </PersistQueryClientProvider>
    </AppProvider>,
);
