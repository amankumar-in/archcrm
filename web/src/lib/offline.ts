import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { createStore, del, get, set } from 'idb-keyval';
import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Working with weak site signal (plan: offline-capable PWA for site teams).
 * - Reads: what was last loaded stays on the phone (IndexedDB), so lists and records open with no signal.
 * - Writes: notes, calls, checklists and task updates made offline wait in an outbox on the phone and send, in
 *   order, as soon as the signal is back.
 */
const store = createStore('archcrm', 'offline');

export const persister: Persister = {
  persistClient: (client: PersistedClient) => set('query-cache', client, store),
  restoreClient: () => get<PersistedClient>('query-cache', store),
  removeClient: () => del('query-cache', store),
};

/** Writes that may wait for the signal: they add to a record rather than create one others depend on. */
const QUEUEABLE: Array<[string, RegExp]> = [
  ['POST', /^\/api\/leads\/[^/]+\/activities$/],
  ['POST', /^\/api\/contacts\/[^/]+\/activities$/],
  ['POST', /^\/api\/deals\/[^/]+\/activities$/],
  ['PUT', /^\/api\/site-visits\/[^/]+\/checklists\/[^/]+$/],
  ['PATCH', /^\/api\/site-visits\/[^/]+$/],
  ['PATCH', /^\/api\/tasks\/[^/]+$/],
  ['POST', /^\/api\/tasks$/],
  ['POST', /^\/api\/projects\/[^/]+\/reports$/],
];
export const queueable = (method: string, path: string) => QUEUEABLE.some(([m, re]) => m === method && re.test(path.split('?')[0]!));

export interface OutboxItem {
  id: string;
  method: string;
  path: string;
  json: unknown;
  workspaceId: string | null;
  at: number;
}

let pending = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const readOutbox = async () => (await get<OutboxItem[]>('outbox', store)) ?? [];
void readOutbox().then((l) => {
  pending = l.length;
  emit();
});

export async function enqueue(item: Omit<OutboxItem, 'id' | 'at'>) {
  const list = await readOutbox();
  list.push({ ...item, id: `${Date.now()}-${list.length}`, at: Date.now() });
  await set('outbox', list, store);
  pending = list.length;
  emit();
}

/** Sends waiting changes in order; stops at the first one that can't reach the server, keeps the rest. */
export async function replayOutbox(send: (item: OutboxItem) => Promise<void>): Promise<{ sent: number; failed: number }> {
  let list = await readOutbox();
  let sent = 0;
  let failed = 0;
  while (list.length) {
    const item = list[0]!;
    try {
      await send(item);
      sent++;
    } catch (e) {
      // No signal again: try later. A refusal from the server (bad data) is dropped so the queue can't jam.
      if (e instanceof TypeError) break;
      failed++;
    }
    list = list.slice(1);
    await set('outbox', list, store);
    pending = list.length;
    emit();
  }
  return { sent, failed };
}

export const usePending = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pending,
  );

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
