import type { QueryClient } from '@tanstack/react-query';
import { api } from './api';
import { removeRecord, saveChange, type Change, type ShownItem } from './outbox';
import type { SiteItem } from './site-items';
import { visitNumber, type Room, type RoomFeature, type Visit } from './visits';

export type Mark = 'waiting' | 'sending' | 'failed' | 'conflict';
type Marked<T> = T & { mark?: Mark };
export interface VisitNote { id: string; body: string; createdBy: string | null; authorName: string | null; createdAt: string; updatedAt: string }
export interface VisitResponse {
  visit: Marked<Visit> & { checklists?: Record<string, Record<string, unknown>> };
  rooms: Array<Marked<Room> & { features?: Array<Marked<RoomFeature>> }>;
  notes?: Array<Marked<VisitNote>>;
  areas?: { carpetSqft: number; floorSqft: number };
  lead: { id: string; number: number; name: string } | null;
  deal: { id: string; number: number; name: string } | null;
}

const rank: Record<Mark, number> = { sending: 1, waiting: 2, failed: 3, conflict: 4 };
export const markOf = (i: ShownItem): Mark | undefined => (i.sent ? undefined : i.state !== 'waiting' ? i.state : i.sending ? 'sending' : 'waiting');
const worse = (a: Mark | undefined, b: Mark | undefined) => (!a || (b && rank[b] > rank[a]) ? b : a);

/** The fields of a change without the parts only the server reads. */
const fieldsOf = (json: Record<string, unknown> | undefined) => {
  const { id: _id, base: _base, force: _force, ...rest } = json ?? {};
  return rest;
};
const lastId = (path: string) => path.split('/').at(-1)!;

/**
 * The visit as the person left it: what ArchCRM has, with the changes still on this phone on top. Safe to apply over
 * data that already includes a change that was just sent.
 */
export function withPhoneChanges(data: VisitResponse, changes: ShownItem[], me: { id: string; name: string } | null): VisitResponse {
  if (!changes.length) return data;
  const out: VisitResponse = { ...data, visit: { ...data.visit }, rooms: data.rooms.map((r) => ({ ...r, features: [...(r.features ?? [])], items: [...(r.items ?? [])] })), notes: [...(data.notes ?? [])] };
  const edit = <T extends { id: string }>(list: Array<Marked<T>>, id: string, patch: object, mark: Mark | undefined) => {
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list[at] = { ...list[at]!, ...patch, mark: worse(list[at]!.mark, mark) };
  };
  const add = <T extends { id: string }>(list: Array<Marked<T>>, item: Marked<T>, first = false) => {
    if (list.some((x) => x.id === item.id)) return edit(list, item.id, {}, item.mark);
    if (first) list.unshift(item);
    else list.push(item);
  };
  const remove = <T extends { id: string }>(list: Array<Marked<T>>, id: string, mark: Mark | undefined) => {
    // A delete that was refused shows the record again, with the reason.
    if (mark === 'conflict' || mark === 'failed') return edit(list, id, {}, mark);
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list.splice(at, 1);
  };

  for (const c of changes) {
    const mark = markOf(c);
    const f = fieldsOf(c.json);
    const at = new Date(c.at).toISOString();
    const features = () => out.rooms.find((r) => r.id === c.path.split('/')[5])?.features;
    switch (c.kind) {
      case 'checkin':
        Object.assign(out.visit, { status: data.visit.status === 'completed' ? 'completed' : 'checked_in', checkInAt: at, checkInLat: f.lat ?? null, checkInLng: f.lng ?? null, mark: worse(out.visit.mark, mark) });
        break;
      case 'complete':
        Object.assign(out.visit, {
          status: f.result === 'cancelled' ? 'cancelled' : f.result === 'client_absent' ? 'no_show' : 'completed',
          result: f.result, outcome: f.outcome, nextStep: f.nextStep ?? out.visit.nextStep, checkOutAt: at, checkOutLat: f.lat ?? null, checkMovedM: null, checkInAt: out.visit.checkInAt ?? at, mark: worse(out.visit.mark, mark),
        });
        break;
      case 'visit':
        Object.assign(out.visit, f, { mark: worse(out.visit.mark, mark) });
        break;
      case 'checklist': {
        const id = lastId(c.path);
        const had = out.visit.checklists?.[id];
        out.visit.checklists = { ...out.visit.checklists, [id]: { ...(f.answers as object), _done: Boolean(f.done) || Boolean(had?._done) } };
        break;
      }
      case 'room.add':
        add(out.rooms, { notes: null, inCarpet: true, lengthFt: null, widthFt: null, heightFt: null, ...f, id: String(c.json?.id), features: [], mark } as unknown as (typeof out.rooms)[number]);
        break;
      case 'room.edit':
        edit(out.rooms, lastId(c.path), f, mark);
        break;
      case 'room.delete':
        remove(out.rooms, lastId(c.path), mark);
        break;
      case 'item.add': {
        const room = out.rooms.find((r) => r.id === c.path.split('/')[5]);
        if (room) add((room.items ??= []), { material: null, brand: null, heightFt: null, widthFt: null, count: 1, quantity: null, unit: null, notes: null, ...f, id: String(c.json?.id), roomId: room.id, mark } as unknown as Marked<SiteItem>);
        break;
      }
      case 'item.edit':
      case 'item.delete': {
        const list = out.rooms.find((r) => r.id === c.path.split('/')[5])?.items as Array<Marked<SiteItem>> | undefined;
        if (list && c.kind === 'item.edit') edit(list, lastId(c.path), f, mark);
        else if (list) remove(list, lastId(c.path), mark);
        break;
      }
      case 'feature.add': {
        const list = features();
        if (list) add(list, { ...f, id: String(c.json?.id), roomId: c.path.split('/')[5]!, mark } as Marked<RoomFeature>);
        break;
      }
      case 'feature.edit':
        edit(features() ?? [], lastId(c.path), f, mark);
        break;
      case 'feature.delete':
        remove(features() ?? [], lastId(c.path), mark);
        break;
      case 'note.add':
        add(out.notes!, { id: String(c.json?.id), body: String(f.body), createdBy: me?.id ?? null, authorName: me?.name ?? null, createdAt: at, updatedAt: at, mark }, true);
        break;
      case 'note.edit':
        edit(out.notes!, lastId(c.path), f, mark);
        break;
      case 'note.delete':
        remove(out.notes!, lastId(c.path), mark);
        break;
      default:
    }
  }
  const size = (r: Room) => (r.lengthFt && r.widthFt ? r.lengthFt * r.widthFt : 0);
  out.areas = { carpetSqft: Math.round(out.rooms.filter((r) => r.inCarpet).reduce((s, r) => s + size(r), 0)), floorSqft: Math.round(out.rooms.reduce((s, r) => s + size(r), 0)) };
  return out;
}

/** The visit a change belongs to, by id and by the name shown in the waiting list. */
export interface VisitRef { id: string; name: string }
export const visitRef = (v: { id: string; number: number; contactName: string }): VisitRef => ({ id: v.id, name: `${v.contactName}, ${visitNumber(v.number)}` });

type Part = Omit<Change, 'visitId' | 'visitName' | 'path'> & { path: string };
const full = (visit: VisitRef, c: Part): Change => ({ ...c, visitId: visit.id, visitName: visit.name, path: c.path.startsWith('/api/') ? c.path : `/api/site-visits/${visit.id}${c.path}` });

/** Saves one change at a visit. While it is only on the phone, the bar and its mark say so. */
export const saveAtVisit = <T = unknown>(visit: VisitRef, c: Part, at?: number) => saveChange<T>(full(visit, c), { at });
export const removeAtVisit = (visit: VisitRef, c: Part) => removeRecord(full(visit, c));

/** Only the named fields, to send along as what the person saw. */
export const seen = <T extends object>(record: T, fields: Array<keyof T>) => Object.fromEntries(fields.map((k) => [k, record[k] ?? null]));
export const roomFields: Array<keyof Room> = ['name', 'lengthFt', 'widthFt', 'heightFt', 'notes', 'inCarpet'];
export const itemFields: Array<keyof SiteItem> = ['name', 'material', 'brand', 'heightFt', 'widthFt', 'count'];
export const featureFields: Array<keyof RoomFeature> = ['kind', 'wall', 'widthFt', 'heightFt', 'levelFt', 'offsetFt', 'count', 'notes'];

/**
 * Downloads today's and tomorrow's visits for this person, so they open at the site with no signal (OFF-12).
 * Quiet: a failure here only means there is nothing new to keep.
 */
export async function keepVisitsOnPhone(queryClient: QueryClient) {
  const day = (add: number) => new Date(Date.now() + add * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const get = (queryKey: unknown[], path: string) => queryClient.prefetchQuery({ queryKey, queryFn: () => api(path) });
  await Promise.all([
    get(['visits', 'today', 'all'], '/api/site-visits?range=today&assigned=all'),
    get(['visits', 'upcoming', 'all'], '/api/site-visits?range=upcoming&assigned=all'),
    get(['visit-options'], '/api/site-visits/options'),
    get(['visit-checklists'], '/api/visit-checklists'),
  ]);
  const lists = await Promise.all([0, 1].map((n) => api<{ visits: Array<{ id: string; status: string }> }>(`/api/site-visits?day=${day(n)}&assigned=me`).catch(() => ({ visits: [] }))));
  // One at a time, so a weak signal is not flooded.
  for (const v of lists.flatMap((l) => l.visits).slice(0, 20)) {
    await get(['visit', v.id], `/api/site-visits/${v.id}`);
    await get(['visit-media', v.id], `/api/site-visits/${v.id}/media`);
  }
}
