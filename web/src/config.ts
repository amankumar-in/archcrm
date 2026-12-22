/** Base URL of the API. Empty in development, where Vite proxies /api to the local API. */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/** The public site's address (canonical links, sitemap). Set per deployment, so moving domains is a settings change. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? window.location.origin).replace(/\/$/, '');
export const SITE_HOST = new URL(SITE_URL).host;
