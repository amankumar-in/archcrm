import { createStore, del, entries, get, set, update } from 'idb-keyval';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { API_URL } from '../config';
import { labels } from '../labels';

/**
 * Work waiting on this phone to be sent (docs/research/offline-visits.md).
 * Each change is written to the phone before it is sent, with its own number the server remembers, so closing the app
 * loses nothing and a retry is never saved twice. A change the server refuses stays here with the reason until the
 * person sorts it out; it is never dropped.
 */
const itemStore = createStore('archcrm-outbox', 'items');
const fileStore = createStore('archcrm-files', 'files');

export type ChangeKind =
  | 'checkin' | 'complete' | 'visit' | 'room.add' | 'room.edit' | 'room.delete' | 'feature.add' | 'feature.edit' | 'feature.delete' | 'item.add' | 'item.edit' | 'item.delete'
  | 'note.add' | 'note.edit' | 'note.delete' | 'media.add' | 'media.delete' | 'checklist' | 'other';

export interface Clash { field: string; label?: string; was: unknown; yours: unknown; theirs: unknown }
export interface Conflict { kind: 'fields' | 'deleted' | 'closed' | 'edited'; canForce: boolean; clashes?: Clash[]; current?: Record<string, unknown> }
export interface PhoneFile { name: string; type: string; size: number; fields: Record<string, string> }

export interface Change {
  kind: ChangeKind;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  json?: Record<string, unknown>;
  /** What it is about, in the person's words: the room, the start of a note. */
  about?: string;
  visitId?: string;
  visitName?: string;
  /** The record it changes. Two changes to one record are sent in order. */
  key: string;
  /** The record it adds, for changes that come after it (a window in a new room). */
  creates?: string;
  needs?: string[];
}

export interface WaitingItem extends Change {
  id: string;
  userId: string | null;
  workspaceId: string | null;
  /** When the person did it, by the phone's clock. */
  at: number;
  order: number;
  file?: PhoneFile;
  state: 'waiting' | 'failed' | 'conflict';
  tries: number;
  error?: string;
  conflict?: Conflict;
}
/** `sending` and `sent` live only while the page is open. */
export type ShownItem = WaitingItem & { sending?: boolean; sent?: boolean; percent?: number };

export class NotSavedError extends Error {}
export class RefusedError extends Error {
  constructor(message: string, public readonly status: number, public readonly fields: Array<{ path: string; message: string }>) {
    super(message);
  }
}

// ---------- What is waiting, shared by every screen ----------
let items: ShownItem[] = [];
let userId: string | null = null;
const listeners = new Set<() => void>();
const publish = (next: ShownItem[]) => {
  items = next.sort((a, b) => a.order - b.order);
  listeners.forEach((l) => l());
};
const patchShown = (id: string, patch: Partial<ShownItem>) => publish(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('archcrm-outbox');
/** Counts this tab's own writes, so a slower read of the phone's store never overwrites them. */
let writes = 0;
const tellTabs = () => {
  writes++;
  channel?.postMessage('changed');
};

/** Saves that are waiting for their own answer (a form that is still open). */
const answers = new Map<string, (a: Answer) => void>();
type Answer = { to: 'sent'; result: unknown } | { to: 'later' } | { to: 'conflict' } | { to: 'refused'; error: RefusedError };
const answer = (id: string, a: Answer) => {
  answers.get(id)?.(a);
  answers.delete(id);
};

async function reload() {
  let saved: WaitingItem[];
  let before: number;
  do {
    before = writes;
    saved = (await entries<string, WaitingItem | undefined>(itemStore)).flatMap(([, v]) => v ?? []);
  } while (before !== writes);
  const shown = new Map(items.map((i) => [i.id, i]));
  // Another tab may have sent something this tab is waiting for.
  for (const id of answers.keys()) {
    const now = saved.find((s) => s.id === id);
    if (!now && !shown.get(id)?.sending) answer(id, { to: 'sent', result: null });
    else if (now?.state === 'conflict') answer(id, { to: 'conflict' });
    else if (now?.state === 'failed') answer(id, { to: 'later' });
  }
  publish([...saved.map((s) => ({ ...s, sending: shown.get(s.id)?.sending, percent: shown.get(s.id)?.percent })), ...items.filter((i) => i.sent && !saved.some((s) => s.id === i.id))]);
}
channel?.addEventListener('message', () => void reload().then(flush));

const unsent = () => items.filter((i) => !i.sent);
export const signedInAs = () => userId;
const isMine = (i: WaitingItem) => i.userId === userId;

export const useOutbox = () => useSyncExternalStore(subscribe, () => items);
export const waitingCount = () => unsent().filter(isMine).length;
export const hasWaiting = () => unsent().some((i) => i.state === 'waiting' && isMine(i));
export const useVisitChanges = (visitId: string) => useOutbox().filter((i) => i.visitId === visitId && isMine(i));
export const ownItems = (all: ShownItem[]) => all.filter((i) => !i.sent && isMine(i));
export const othersCount = (all: ShownItem[]) => all.filter((i) => !i.sent && !isMine(i)).length;

// ---------- Saving on the phone ----------
let lastOrder = 0;
const nextOrder = () => (lastOrder = Math.max(Date.now(), lastOrder + 1, ...items.map((i) => i.order + 1)));
let askedToKeep = false;

/** Writes to the phone and says plainly when the phone could not keep it. */
async function keep<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch {
    throw new NotSavedError(labels.offline.phoneFull);
  }
}

/** Puts a change on the phone. Nothing is sent here. */
export async function putOnPhone(change: Change, opts: { file?: File; fields?: Record<string, string>; at?: number; id?: string; workspaceId?: string | null; userId?: string | null } = {}): Promise<WaitingItem> {
  // Ask the browser not to clear what is waiting when the phone runs low on space.
  if (!askedToKeep) {
    askedToKeep = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
  // An autosave (a checklist tick, a field) replaces the one still waiting, so ten ticks are one change to send.
  if (!opts.file && (change.kind === 'visit' || (change.kind === 'checklist' && !change.json?.done))) {
    const last = unsent().filter((i) => i.key === change.key && isMine(i)).at(-1);
    if (last && last.kind === change.kind && last.path === change.path && !last.tries && !last.sending && last.state === 'waiting') {
      let joined: WaitingItem | undefined;
      await keep(() =>
        update<WaitingItem>(
          last.id,
          (now) => {
            if (!now || now.tries) return now!;
            joined = { ...now, json: join(now, change) };
            return joined;
          },
          itemStore,
        ),
      );
      if (joined) {
        patchShown(joined.id, joined);
        tellTabs();
        return joined;
      }
      // It was sent in the meantime (update wrote nothing useful back).
      if (!(await get(last.id, itemStore))) await del(last.id, itemStore);
    }
  }
  const item: WaitingItem = {
    ...change,
    id: opts.id ?? crypto.randomUUID(),
    userId: opts.userId === undefined ? userId : opts.userId,
    workspaceId: opts.workspaceId === undefined ? localStorage.getItem('archcrm.workspaceId') : opts.workspaceId,
    at: opts.at ?? Date.now(),
    order: nextOrder(),
    state: 'waiting',
    tries: 0,
    ...(opts.file ? { file: { name: opts.file.name, type: opts.file.type, size: opts.file.size, fields: opts.fields ?? {} } } : {}),
  };
  await keep(async () => {
    // The file goes in first, so an item never points at a file that is not there. Kept as plain bytes: iPhones can
    // lose a file from the camera that is only kept by reference.
    if (opts.file) await set(item.id, await opts.file.arrayBuffer(), fileStore);
    try {
      await set(item.id, item, itemStore);
    } catch (e) {
      await del(item.id, fileStore).catch(() => undefined);
      throw e;
    }
  });
  publish([...items.filter((i) => i.id !== item.id), item]);
  tellTabs();
  return item;
}

function join(old: WaitingItem, next: Change): Record<string, unknown> {
  const a = old.json ?? {};
  const b = next.json ?? {};
  // A checklist is always sent whole, against what was there before the first tick.
  if (next.kind === 'checklist') return { ...b, base: a.base };
  return { ...a, ...b, base: { ...(b.base as object), ...(a.base as object) } };
}

/**
 * Saves a change: on the phone first, then to ArchCRM if there is a signal. Resolves once it is sent, or as soon as it
 * is clear that it has to wait. Throws only when nothing was kept: the phone is full, or ArchCRM refused what a form
 * sent (the form is still open with the reason).
 */
export async function saveChange<T = unknown>(change: Change, opts: Parameters<typeof putOnPhone>[1] = {}): Promise<{ sent: boolean; result: T | null }> {
  const item = await putOnPhone(change, opts);
  if (!navigator.onLine) return { sent: false, result: null };
  const mine = new Promise<Answer>((resolve) => answers.set(item.id, resolve));
  void flush();
  const a = await Promise.race([mine, new Promise<Answer>((r) => setTimeout(() => r({ to: 'later' }), 8000))]);
  answers.delete(item.id);
  if (a.to === 'sent') return { sent: true, result: a.result as T };
  if (a.to === 'refused' && !opts.file) {
    await forget([item.id]);
    throw a.error;
  }
  return { sent: false, result: null };
}

async function forget(ids: string[]) {
  for (const id of ids) {
    await del(id, itemStore);
    await del(id, fileStore);
  }
  publish(items.filter((i) => !ids.includes(i.id)));
  tellTabs();
}

/** An item and everything that cannot be sent without it (the openings of a room that was never sent). */
export function withDependents(id: string): ShownItem[] {
  const out = unsent().filter((i) => i.id === id);
  for (let i = 0; i < out.length; i++) {
    const made = out[i]!.creates;
    if (made) for (const x of unsent()) if (!out.includes(x) && (x.key === made || x.needs?.includes(made))) out.push(x);
  }
  return out;
}
export const discard = (id: string) => forget(withDependents(id).map((i) => i.id));

/**
 * Deletes something that may itself still be waiting. If it certainly never reached ArchCRM, it is just taken off the
 * phone; otherwise the delete waits its turn behind it.
 */
export async function removeRecord(change: Change) {
  const adding = unsent().find((i) => i.creates === change.key);
  if (adding && !adding.sending && (adding.tries === 0 || adding.state === 'failed')) return discard(adding.id);
  await saveChange(change);
}

// ---------- Sending ----------
let running = false;
let again = false;
let misses = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let onSent: (sent: ShownItem[]) => Promise<unknown> = () => Promise.resolve();

const waitTimes = [5, 15, 30, 60, 120, 300];
function tryLater() {
  clearTimeout(timer);
  if (!navigator.onLine) return;
  timer = setTimeout(() => void flush(), waitTimes[Math.min(misses, waitTimes.length - 1)]! * 1000);
  misses++;
}

const blocked = (i: ShownItem) => unsent().some((j) => j.order < i.order && isMine(j) && (j.key === i.key || (j.creates && i.needs?.includes(j.creates))));

/** Sends what is waiting, oldest first. One item that cannot be sent holds up only the changes that depend on it. */
export async function flush(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  if (!userId || !navigator.onLine || !unsent().some((i) => i.state === 'waiting' && isMine(i))) return;
  running = true;
  clearTimeout(timer);
  const done: ShownItem[] = [];
  let retry = false;
  const work = async () => {
    const skip = new Set<string>();
    for (;;) {
      const next = unsent().find((i) => i.state === 'waiting' && isMine(i) && !skip.has(i.id) && !blocked(i));
      if (!next || !navigator.onLine) break;
      const r = await sendOne(next);
      if (r === 'sent') {
        misses = 0;
        done.push(next);
      } else if (r === 'stop') {
        retry = true;
        break;
      } else if (r === 'later') {
        retry = true;
        skip.add(next.id);
      }
    }
  };
  try {
    // One tab sends at a time.
    if (navigator.locks) await navigator.locks.request('archcrm-outbox', { ifAvailable: true }, async (lock) => (lock ? work() : void (retry = true)));
    else await work();
  } finally {
    running = false;
  }
  if (done.length) {
    // Keep showing what was sent until the page has the saved copy, so nothing blinks out in between.
    void onSent(done)
      .catch(() => undefined)
      .then(() => publish(items.filter((i) => !done.some((d) => d.id === i.id))));
  }
  if (again) {
    again = false;
    return flush();
  }
  if (retry) tryLater();
}

async function sendOne(shown: ShownItem): Promise<'sent' | 'later' | 'stop' | 'held'> {
  let item: WaitingItem | undefined;
  await update<WaitingItem>(
    shown.id,
    (now) => {
      item = now && { ...now, tries: now.tries + 1 };
      return item!;
    },
    itemStore,
  );
  if (!item) {
    // Another tab sent or deleted it.
    await del(shown.id, itemStore);
    publish(items.filter((i) => i.id !== shown.id));
    return 'held';
  }
  patchShown(item.id, { ...item, sending: true, percent: item.file ? 0 : undefined });
  const settle = async (patch: Partial<WaitingItem>) => {
    const next = { ...item!, ...patch };
    await set(next.id, next, itemStore);
    patchShown(next.id, { ...next, sending: false, percent: undefined });
    tellTabs();
  };
  let res: { status: number; body: Body | null };
  try {
    res = await request(item);
  } catch {
    // No answer. It may or may not have arrived; its number makes sending it again safe.
    await settle({});
    answer(item.id, { to: 'later' });
    return 'stop';
  }
  const { status, body } = res;
  if (status < 300 || (status === 404 && item.method === 'DELETE')) {
    await del(item.id, itemStore);
    await del(item.id, fileStore);
    patchShown(item.id, { sending: false, sent: true });
    tellTabs();
    answer(item.id, { to: 'sent', result: body });
    return 'sent';
  }
  // Signed out, or signed in as someone else: everything waits.
  if (status === 401 || body?.code === 'other_user') {
    await settle({ error: status === 401 ? labels.offline.signIn : body?.message });
    answer(item.id, { to: 'later' });
    return 'stop';
  }
  if (body?.code === 'still_sending' || status === 408 || status === 429 || status >= 500) {
    // A fault on the server's side is tried again; after several tries the person is told.
    const giveUp = status >= 500 && item.tries >= 6;
    await settle(giveUp ? { state: 'failed', error: body?.message ?? labels.common.errorGeneric } : {});
    answer(item.id, { to: 'later' });
    return giveUp ? 'held' : 'later';
  }
  if (body?.code === 'changed_elsewhere' && body.conflict) {
    await settle({ state: 'conflict', error: body.message, conflict: body.conflict });
    answer(item.id, { to: 'conflict' });
    return 'held';
  }
  const message = status === 404 ? labels.offline.gone : (body?.message ?? labels.common.errorGeneric);
  await settle({ state: 'failed', error: message });
  answer(item.id, { to: 'refused', error: new RefusedError(message, status, body?.fields ?? []) });
  return 'held';
}

type Body = { code?: string; message?: string; fields?: Array<{ path: string; message: string }>; conflict?: Conflict };

async function request(item: WaitingItem): Promise<{ status: number; body: Body | null }> {
  const headers: Record<string, string> = {
    ...(item.workspaceId ? { 'x-workspace-id': item.workspaceId } : {}),
    'x-change-id': item.id,
    // An age, not a time: the phone's clock may be wrong.
    'x-change-age': String(Math.max(0, Date.now() - item.at)),
    ...(item.userId ? { 'x-change-user': item.userId } : {}),
  };
  const url = `${API_URL}${item.path}`;
  if (!item.file) {
    const r = await fetch(url, { method: item.method, credentials: 'include', headers: { ...headers, ...(item.json ? { 'Content-Type': 'application/json' } : {}) }, body: item.json ? JSON.stringify(item.json) : undefined, signal: AbortSignal.timeout(30_000) });
    return { status: r.status, body: r.status === 204 ? null : ((await r.json().catch(() => null)) as Body | null) };
  }
  const bytes = await get<ArrayBuffer>(item.id, fileStore);
  if (!bytes) return { status: 400, body: { message: labels.offline.fileMissing } };
  // XMLHttpRequest, because fetch cannot report upload progress.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    // Give up only when nothing has moved for a minute; a video on a weak signal can take much longer in all.
    let quiet = setTimeout(() => xhr.abort(), 60_000);
    xhr.upload.onprogress = (e) => {
      clearTimeout(quiet);
      quiet = setTimeout(() => xhr.abort(), 60_000);
      if (e.lengthComputable) patchShown(item.id, { percent: Math.round((e.loaded / e.total) * 100) });
    };
    const lost = () => {
      clearTimeout(quiet);
      reject(new TypeError('No answer'));
    };
    xhr.onerror = lost;
    xhr.onabort = lost;
    xhr.onload = () => {
      clearTimeout(quiet);
      let body: Body | null = null;
      try {
        body = JSON.parse(xhr.responseText) as Body;
      } catch {
        // Not JSON: the status says enough.
      }
      resolve({ status: xhr.status, body });
    };
    const form = new FormData();
    // Text fields first: the server reads them before the file.
    for (const [k, v] of Object.entries(item.file!.fields)) form.append(k, v);
    form.append('file', new Blob([bytes], { type: item.file!.type }), item.file!.name);
    xhr.send(form);
  });
}

// ---------- What the person can do about an item ----------
async function change(id: string, fn: (i: WaitingItem) => WaitingItem) {
  let next: WaitingItem | undefined;
  await update<WaitingItem>(id, (now) => (next = now && fn(now))!, itemStore);
  if (next) patchShown(id, next);
  else await del(id, itemStore);
  tellTabs();
}

export async function tryAgain(ids: string[]) {
  for (const id of ids) await change(id, (i) => (i.state === 'failed' ? { ...i, state: 'waiting', error: undefined, tries: 1 } : i));
  misses = 0;
  await flush();
}

export async function keepMine(id: string) {
  await change(id, (i) => ({ ...i, state: 'waiting', error: undefined, conflict: undefined, json: { ...i.json, force: true } }));
  await flush();
}

/** Takes the other person's value where both changed the same thing. The rest of this change is still sent. */
export async function keepTheirs(id: string) {
  const item = items.find((i) => i.id === id);
  if (!item) return;
  if (item.conflict?.kind !== 'fields' || !item.conflict.clashes) return discard(id);
  await change(id, (i) => {
    const theirs = Object.fromEntries((i.conflict?.clashes ?? []).map((c) => [c.field, c.theirs]));
    const base = { ...(i.json?.base as object), ...theirs };
    const json = i.kind === 'checklist' ? { ...i.json, answers: { ...(i.json?.answers as object), ...theirs }, base } : { ...i.json, ...theirs, base };
    return { ...i, state: 'waiting', error: undefined, conflict: undefined, json };
  });
  await flush();
}

/** The photo, video or voice note itself, for showing it or saving it to the phone's own storage. */
export async function phoneFile(id: string): Promise<File | null> {
  const item = items.find((i) => i.id === id);
  const bytes = item?.file && (await get<ArrayBuffer>(id, fileStore));
  return bytes ? new File([bytes], item!.file!.name, { type: item!.file!.type }) : null;
}

/** A link to a file still on the phone, for as long as the screen shows it. */
export function usePhoneFile(id: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let made: string | null = null;
    let left = false;
    void phoneFile(id).then((f) => {
      if (!f || left) return;
      made = URL.createObjectURL(f);
      setUrl(made);
    });
    return () => {
      left = true;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [id]);
  return url;
}

// ---------- Voice notes, kept while they are being recorded ----------
interface Recording { id: string; visitId: string; visitName: string; type: string; at: number; userId: string | null; workspaceId: string | null }
const recordingLock = (id: string) => `archcrm-recording-${id}`;

export async function startRecording(r: Pick<Recording, 'visitId' | 'visitName' | 'type'>) {
  const rec: Recording = { ...r, id: crypto.randomUUID(), at: Date.now(), userId, workspaceId: localStorage.getItem('archcrm.workspaceId') };
  await keep(() => set(`rec:${rec.id}`, rec, fileStore));
  // Held while the recording runs, so another tab does not take it for one that was cut off.
  let release = () => undefined as void;
  void navigator.locks?.request(recordingLock(rec.id), () => new Promise<void>((resolve) => (release = resolve)));
  let n = 0;
  let last = Promise.resolve();
  let full = false;
  return {
    /** Each few seconds of sound, as it is recorded. */
    add(piece: Blob) {
      const key = `recpart:${rec.id}:${String(n++).padStart(6, '0')}`;
      last = last.then(async () => set(key, await piece.arrayBuffer(), fileStore)).catch(() => void (full = true));
    },
    async finish() {
      await last;
      if (full) throw new NotSavedError(labels.offline.phoneFull);
      const item = await finishRecording(rec);
      release();
      return item;
    },
  };
}

async function finishRecording(rec: Recording) {
  const parts = (await entries<string, ArrayBuffer>(fileStore)).filter(([k]) => String(k).startsWith(`recpart:${rec.id}:`)).sort(([a], [b]) => a.localeCompare(b));
  let item: WaitingItem | null = null;
  if (parts.length) {
    const ext = rec.type.includes('mp4') ? 'm4a' : rec.type.includes('ogg') ? 'ogg' : 'webm';
    const stamp = new Date(rec.at).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const file = new File(parts.map(([, b]) => b), `voice-note-${stamp}.${ext}`, { type: rec.type });
    // The recording's own number, so one that was saved just before the app closed is not added a second time.
    item = await putOnPhone(mediaChange(rec.visitId, rec.visitName, rec.id, labels.visits.voice.label), { id: rec.id, file, fields: { id: rec.id }, at: rec.at, userId: rec.userId, workspaceId: rec.workspaceId });
  }
  await del(`rec:${rec.id}`, fileStore);
  for (const [k] of parts) await del(k, fileStore);
  return item;
}

/** Voice notes cut off when the app closed: what was recorded until then is saved. */
async function recoverRecordings() {
  let found = 0;
  for (const [k, v] of await entries<string, unknown>(fileStore)) {
    if (!String(k).startsWith('rec:')) continue;
    const rec = v as Recording;
    const save = async () => {
      if (await finishRecording(rec)) found++;
    };
    if (navigator.locks) await navigator.locks.request(recordingLock(rec.id), { ifAvailable: true }, async (lock) => (lock ? save() : undefined));
    else await save();
  }
  return found;
}

export const mediaChange = (visitId: string, visitName: string, mediaId: string, about: string, needs?: string[]): Change => ({
  kind: 'media.add', method: 'POST', path: `/api/site-visits/${visitId}/media`, about, visitId, visitName, key: `media:${mediaId}`, creates: `media:${mediaId}`, needs,
});

// ---------- Start ----------
/** Notes and task updates parked by earlier versions of the app. */
async function takeOverOldList() {
  const old = createStore('archcrm', 'offline');
  type Old = { id: string; method: Change['method']; path: string; json: Record<string, unknown>; workspaceId: string | null; at: number };
  const list = ((await get<Old[]>('outbox', old)) ?? []).map((x) => ({ ...x, id: x.id.length === 36 ? x.id : crypto.randomUUID() }));
  if (!list.length) return;
  // Numbered in the old list first, so stopping half way cannot add anything twice.
  await set('outbox', list, old);
  for (const x of list) await putOnPhone(otherChange(x.method, x.path, x.json), { id: x.id, at: x.at, workspaceId: x.workspaceId });
  await del('outbox', old);
}

/** A note, call, checklist or task update from the rest of the app. */
export const otherChange = (method: Change['method'], path: string, json?: Record<string, unknown>): Change => ({ kind: 'other', method, path, json, key: method === 'POST' ? crypto.randomUUID() : path });

let started: string | null = null;
/** Called once the app knows who is signed in. Returns how many cut-off voice notes were saved. */
export async function startOutbox(forUser: string, sent: typeof onSent): Promise<number> {
  onSent = sent;
  userId = forUser;
  if (started === forUser) return 0;
  started = forUser;
  await reload();
  await takeOverOldList();
  const recovered = await recoverRecordings();
  void flush();
  return recovered;
}
export const stopOutbox = () => {
  userId = null;
  started = null;
  publish([...items]);
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    misses = 0;
    void flush();
  });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void flush());
}

/** Removes what this person's session left waiting since a moment (a support session that has ended). */
export async function dropSince(person: string, since: number) {
  for (const [id, item] of await entries<string, WaitingItem>(itemStore)) {
    if (item.userId !== person || item.at < since) continue;
    await del(id, itemStore);
    await del(id, fileStore);
  }
}
