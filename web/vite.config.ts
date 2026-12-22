import compiled from '@compiled/vite-plugin';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** robots.txt and sitemap.xml name the site's address from VITE_SITE_URL, so a new domain is a settings change. */
function siteUrlFiles(siteUrl: string): Plugin {
  return {
    name: 'archcrm-site-url',
    closeBundle() {
      for (const f of ['dist/robots.txt', 'dist/sitemap.xml']) {
        try {
          writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__SITE_URL__', siteUrl));
        } catch {
          // Not built (dev server).
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const siteUrl = (loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL ?? 'http://localhost:5173').replace(/\/$/, '');
  process.env.VITE_SITE_URL = siteUrl;
  return {
  plugins: [
    siteUrlFiles(siteUrl),
    // Atlassian components ship atomic CSS (*.compiled.css). This plugin sorts it so
    // responsive (media query) rules win over base rules, in dev and in the build.
    compiled({ importReact: false, sortOnlyCompiledCss: true }),
    react(),
    VitePWA({
      // Ask before switching: a page left open keeps its own files until the person reloads (Atlassian, Linear).
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'logo.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      manifest: {
        name: 'ArchCRM',
        short_name: 'ArchCRM',
        description: 'CRM for interior designers, architects and design-build firms.',
        start_url: '/app',
        scope: '/',
        id: '/app',
        display: 'standalone',
        theme_color: '#0C66E4',
        background_color: '#FFFFFF',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectRegister: false,
      workbox: {
        // A new release takes over at once, without a banner or a forced reload. A page left open keeps running its
        // loaded code; if it needs a file that is gone, it reloads once into the new version (see main.tsx).
        // Push notifications (public/push-sw.js): show them and open the record on tap.
        importScripts: ['/push-sw.js'],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // Pages always come from the network first, so a new release (app or public site) shows on the next load
        // with no cache clearing. The cached copy is only used offline or when the network takes over 3 seconds.
        navigateFallback: null,
        // The map library is big and only opens on the map, so phones fetch it then.
        globIgnores: ['site/**', '**/*.html', '**/maplibre*'],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.mode === 'navigate' && !url.pathname.startsWith('/api/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pages',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 30 },
              // Offline on site: any app page opens from the app shell already on the phone (the data comes from the
              // copy saved by lib/offline).
              plugins: [{ handlerDidError: async () => { const c = (globalThis as unknown as { caches: { match: (u: string, o?: object) => Promise<Response | undefined> } }).caches; return (await c.match('/app', { ignoreSearch: true, cacheName: 'pages' })) ?? (await c.match('/', { cacheName: 'pages' })) ?? Response.error(); } }],
            },
          },
        ],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  // A new value on every build. Public-site images carry it as ?v=, because Cloudflare tells browsers to keep
  // images for 4 hours and a changed picture under the same name would otherwise stay old (20 Dec 2026).
  define: { __SITE_V__: JSON.stringify(Date.now().toString(36)) },
  build: {
    rollupOptions: {
      output: {
        // A version tag in every built file name. Bump it if a CDN ever caches a missing file as "not found":
        // new names are new cache entries. (20 Dec 2026: Cloudflare kept 404s for two chunks after a deploy.)
        entryFileNames: 'assets/[name]-[hash]-b2.js',
        chunkFileNames: 'assets/[name]-[hash]-b2.js',
      },
    },
  },
  server: {
    port: 5173,
    // In development the API runs on :3000 and is reached through this proxy, so cookies stay same-origin.
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:3000' },
  },
};
});
