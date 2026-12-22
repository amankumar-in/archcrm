import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { createStore, del, get, set } from 'idb-keyval';
import { useEffect, useState } from 'react';
import { inSupport } from './support-flag';

/**
 * Working with weak site signal (plan: offline-capable PWA for site teams).
 * - Reads: what was last loaded stays on the phone (IndexedDB), so lists and records open with no signal.
 * - Writes: work at a site visit, notes, calls and task updates made offline wait on the phone and send as soon as
 *   the signal is back (lib/outbox).
 */
const store = createStore('archcrm', 'offline');

export const persister: Persister = {
  // A refresh that got no answer leaves good data marked as failed. It is saved as the good data it is.
  // In a support session nothing of the firm is kept in this browser.
  persistClient: async (client: PersistedClient) => {
    if (inSupport()) return;
    await set('query-cache', { ...client, clientState: { ...client.clientState, queries: client.clientState.queries.map((q) => (q.state.status === 'error' ? { ...q, state: { ...q.state, status: 'success' as const, error: null, fetchFailureCount: 0, fetchFailureReason: null } } : q)) } }, store);
  },
  restoreClient: async () => {
    if (inSupport()) return undefined;
    const saved = await get<PersistedClient>('query-cache', store);
    // A new release normally starts with fresh data. With no signal there is none to fetch, so what is here is kept:
    // a release that arrived overnight must not empty the phone of the visits it holds.
    if (saved && !navigator.onLine) saved.buster = __SITE_V__;
    return saved;
  },
  removeClient: () => del('query-cache', store),
};

/**
 * Keeps the page that opens with no signal in step with the app files on the phone. A release replaces the files, and
 * an older page would ask for ones that are gone.
 */
export async function keepAppPage() {
  if (!navigator.onLine || !('caches' in window)) return;
  try {
    const page = await fetch('/app', { cache: 'no-store' });
    if (page.ok) await (await caches.open('pages')).put('/app', page);
  } catch {
    // No signal after all: the page already kept is used.
  }
}

/** Writes that may wait for the signal: they add to a record rather than create one others depend on. */
const QUEUEABLE: Array<[string, RegExp]> = [
  ['POST', /^\/api\/leads\/[^/]+\/activities$/],
  ['POST', /^\/api\/contacts\/[^/]+\/activities$/],
  ['POST', /^\/api\/deals\/[^/]+\/activities$/],
  ['PATCH', /^\/api\/site-visits\/[^/]+$/],
  ['PATCH', /^\/api\/tasks\/[^/]+$/],
  ['POST', /^\/api\/tasks$/],
  ['POST', /^\/api\/projects\/[^/]+\/reports$/],
];
export const queueable = (method: string, path: string) => QUEUEABLE.some(([m, re]) => m === method && re.test(path.split('?')[0]!));

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
