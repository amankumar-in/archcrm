import '@atlaskit/css-reset';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/auth.css';
import './styles/page.css';
import './styles/records.css';
import './styles/site.css';
import './styles/site-home.css';
import './styles/print.css';
import './styles/calendar.css';
import './styles/documents.css';
import './styles/projects.css';
import './styles/dense.css';
import './styles/taskboard.css';
import './styles/leadrecord.css';
import './styles/pipeline.css';
import './styles/invoices.css';
import './styles/colour.css';
import './styles/charts.css';
import './styles/gcal.css';
import './styles/capture.css';
import './styles/quotes.css';
import './styles/project-tools.css';

import AppProvider from '@atlaskit/app-provider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { ApiError } from './lib/api';
import { SessionProvider } from './session/SessionProvider';
import { RouterLink } from './shell/RouterLink';
import { brandTheme } from './theme/brand';
import { storedColorMode } from './theme/color-mode';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

// Check for a new release on load and every 30 minutes; autoUpdate reloads into it.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (registration) setInterval(() => void registration.update(), 30 * 60 * 1000);
  },
});

// No <StrictMode>: in development its double mount leaves Atlassian modal portals empty.
createRoot(document.getElementById('root')!).render(
    <AppProvider defaultColorMode={storedColorMode()} defaultTheme={brandTheme} routerLinkComponent={RouterLink}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </QueryClientProvider>
    </AppProvider>,
);
