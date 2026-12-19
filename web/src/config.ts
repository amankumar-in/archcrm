/** Base URL of the API. Empty in development, where Vite proxies /api to the local API. */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
