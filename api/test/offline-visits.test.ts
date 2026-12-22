import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { firmAudit, sentChange } from '../src/db/schema/index.js';
import { forgetOldChanges } from '../src/lib/sent-changes.js';
import { mergeEdit } from '../src/lib/merge-edit.js';
import { call, firmWithMember, freshApp, ORIGIN, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'admin'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

type Send = { id?: string; age?: number; user?: string };
/** A change as the phone sends it: numbered, with how long ago it was made. */
const send = (who: Client, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload: object | undefined, { id = randomUUID(), age = 0, user }: Send = {}) =>
  app.inject({ method, url, headers: { cookie: who.cookie, origin: ORIGIN, 'x-workspace-id': who.workspaceId!, 'x-change-id': id, 'x-change-age': String(age), ...(user ? { 'x-change-user': user } : {}) }, ...(payload ? { payload } : {}) });

const newVisit = async (extra: object = {}) => (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Test client', scheduledAt: new Date().toISOString(), ...extra })).json().visit as { id: string; number: number };
const detail = async (id: string) => (await call(app, owner, 'GET', `/api/site-visits/${id}`)).json();

const upload = (who: Client, visitId: string, fields: Record<string, string>, id = randomUUID(), age = 0) => {
  const b = 'xxBOUNDARYxx';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const body = Buffer.concat([
    ...Object.entries(fields).map(([k, v]) => Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)),
    Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="wall.png"\r\nContent-Type: image/png\r\n\r\n`),
    png,
    Buffer.from(`\r\n--${b}--\r\n`),
  ]);
  return app.inject({ method: 'POST', url: `/api/site-visits/${visitId}/media`, headers: { cookie: who.cookie, origin: ORIGIN, 'x-workspace-id': who.workspaceId!, 'content-type': `multipart/form-data; boundary=${b}`, 'x-change-id': id, 'x-change-age': String(age) }, payload: body });
};

describe('changes sent from a phone', () => {
  it('saves a change once however many times it is sent', async () => {
    const v = await newVisit();
    const id = randomUUID();
    const room = { name: 'Kitchen', lengthFt: 10, widthFt: 8 };
    const a = await send(owner, 'POST', `/api/site-visits/${v.id}/rooms`, room, { id });
    const b = await send(owner, 'POST', `/api/site-visits/${v.id}/rooms`, room, { id });
    expect([a.statusCode, b.statusCode]).toEqual([201, 201]);
    expect(b.json()).toEqual(a.json());
    expect((await detail(v.id)).rooms).toHaveLength(1);
    // Two at the same moment (two tabs): one is saved, the other is told to wait or given the same answer.
    const id2 = randomUUID();
    const both = await Promise.all([1, 2].map(() => send(owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bath' }, { id: id2 })));
    expect(both.every((r) => r.statusCode === 201 || r.json().code === 'still_sending')).toBe(true);
    expect((await detail(v.id)).rooms).toHaveLength(2);
  });

  it('gives back the first copy when the answer was never recorded', async () => {
    const v = await newVisit();
    const roomId = randomUUID();
    await send(owner, 'POST', `/api/site-visits/${v.id}/rooms`, { id: roomId, name: 'Hall' });
    const again = await send(owner, 'POST', `/api/site-visits/${v.id}/rooms`, { id: roomId, name: 'Hall' });
    expect(again.json().room.id).toBe(roomId);
    expect((await detail(v.id)).rooms).toHaveLength(1);
    const other = await newVisit();
    expect((await send(owner, 'POST', `/api/site-visits/${other.id}/rooms`, { id: roomId, name: 'Hall' })).statusCode).toBe(400);
  });

  it('does not write a second audit entry or hold on to a refused change', async () => {
    const v = await newVisit();
    const id = randomUUID();
    for (let i = 0; i < 2; i++) expect((await send(owner, 'DELETE', `/api/site-visits/${v.id}`, undefined, { id })).statusCode).toBe(204);
    const logged = (await db.select().from(firmAudit)).filter((x) => JSON.stringify(x.detail).includes(v.id));
    expect(logged.length).toBeLessThanOrEqual(1);
    const bad = randomUUID();
    const w = await newVisit();
    expect((await send(owner, 'POST', `/api/site-visits/${w.id}/rooms`, { name: '' }, { id: bad })).statusCode).toBe(400);
    expect((await send(owner, 'POST', `/api/site-visits/${w.id}/rooms`, { name: 'Study' }, { id: bad })).statusCode).toBe(201);
  });

  it('never sends one person’s work as another, and never reuses a number', async () => {
    const v = await newVisit();
    const me = (await call(app, owner, 'GET', '/api/me')).json().user.id as string;
    const id = randomUUID();
    const wrong = await send(member, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bed' }, { id, user: me });
    expect(wrong.json().code).toBe('other_user');
    expect((await send(owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bed' }, { id, user: me })).statusCode).toBe(201);
    expect((await send(member, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bed' }, { id })).statusCode).toBe(400);
    expect((await send(owner, 'POST', `/api/site-visits/${v.id}/notes`, { body: 'x' }, { id })).statusCode).toBe(400);
  });

  it('records when the person did it, not when it was sent', async () => {
    const v = await newVisit();
    const r = await send(owner, 'POST', `/api/site-visits/${v.id}/check-in`, { lat: 18.5, lng: 73.8 }, { age: 3 * 3600_000 });
    expect(Math.abs(Date.now() - 3 * 3600_000 - Date.parse(r.json().visit.checkInAt))).toBeLessThan(5000);
    const done = await send(owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'Measured' }, { age: 3600_000 });
    expect(Math.abs(Date.now() - 3600_000 - Date.parse(done.json().visit.checkOutAt))).toBeLessThan(5000);
    // The same check-out again, after the answer and its record were both lost.
    const again = await send(owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'Measured' }, { age: 3600_000 });
    expect(again.statusCode).toBe(200);
  });

  it('forgets old numbers', async () => {
    const id = randomUUID();
    const v = await newVisit();
    await send(owner, 'POST', `/api/site-visits/${v.id}/notes`, { body: 'Old' }, { id });
    await db.update(sentChange).set({ createdAt: new Date(Date.now() - 70 * 86_400_000) }).where(eq(sentChange.id, id));
    await forgetOldChanges();
    expect(await db.select().from(sentChange).where(eq(sentChange.id, id))).toHaveLength(0);
  });
});

describe('two people changing the same visit', () => {
  const seen = { name: 'Living', lengthFt: 16, widthFt: 12, heightFt: 10, notes: null, inCarpet: true };

  it('keeps both people’s changes to different sizes, and asks about the same size', async () => {
    const v = await newVisit();
    const room = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, seen)).json().room;
    const url = `/api/site-visits/${v.id}/rooms/${room.id}`;
    await call(app, member, 'PATCH', url, { widthFt: 13 });
    const merged = await send(owner, 'PATCH', url, { ...seen, lengthFt: 17, base: seen });
    expect(merged.json().room).toMatchObject({ lengthFt: 17, widthFt: 13 });
    const clash = await send(owner, 'PATCH', url, { ...seen, widthFt: 11.5, base: seen });
    expect(clash.statusCode).toBe(409);
    expect(clash.json()).toMatchObject({ code: 'changed_elsewhere', conflict: { kind: 'fields', canForce: true, clashes: [{ field: 'widthFt', was: 12, yours: 11.5, theirs: 13 }] } });
    expect((await detail(v.id)).rooms[0].widthFt).toBe(13);
    const mine = await send(owner, 'PATCH', url, { ...seen, widthFt: 11.5, base: seen, force: true });
    // Keep mine changes only what the person changed.
    expect(mine.json().room).toMatchObject({ widthFt: 11.5, lengthFt: 17 });
  });

  it('brings back a deleted room only when asked, and warns before deleting one that changed', async () => {
    const v = await newVisit();
    const add = async () => (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, seen)).json().room.id as string;
    const gone = await add();
    await call(app, member, 'DELETE', `/api/site-visits/${v.id}/rooms/${gone}`);
    const r = await send(owner, 'PATCH', `/api/site-visits/${v.id}/rooms/${gone}`, { ...seen, lengthFt: 20, base: seen });
    expect(r.json().conflict).toMatchObject({ kind: 'deleted', canForce: true });
    const back = await send(owner, 'PATCH', `/api/site-visits/${v.id}/rooms/${gone}`, { ...seen, lengthFt: 20, base: seen, force: true });
    expect(back.json().room).toMatchObject({ id: gone, lengthFt: 20 });

    await call(app, member, 'PATCH', `/api/site-visits/${v.id}/rooms/${gone}`, { heightFt: 9 });
    const del = await send(owner, 'DELETE', `/api/site-visits/${v.id}/rooms/${gone}`, { base: { ...seen, lengthFt: 20 } });
    expect(del.json().conflict).toMatchObject({ kind: 'edited', clashes: [{ field: 'heightFt', theirs: 9 }] });
    expect((await send(owner, 'DELETE', `/api/site-visits/${v.id}/rooms/${gone}`, { base: seen, force: true })).statusCode).toBe(204);
    expect((await detail(v.id)).rooms).toHaveLength(0);
  });

  it('treats openings and notes the same way', async () => {
    const v = await newVisit();
    const roomId = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, seen)).json().room.id;
    const id = randomUUID();
    const door = { kind: 'door', wall: 1, widthFt: 3, heightFt: 7, count: 1 };
    const url = `/api/site-visits/${v.id}/rooms/${roomId}/features`;
    for (let i = 0; i < 2; i++) await send(owner, 'POST', url, { ...door, id });
    expect((await detail(v.id)).rooms[0].features).toHaveLength(1);
    await call(app, member, 'PATCH', `${url}/${id}`, { widthFt: 4 });
    expect((await send(owner, 'PATCH', `${url}/${id}`, { ...door, widthFt: 3.5, base: door })).statusCode).toBe(409);

    const noteId = randomUUID();
    await send(owner, 'POST', `/api/site-visits/${v.id}/notes`, { id: noteId, body: 'Seepage near window' }, { age: 7200_000 });
    await call(app, member, 'PATCH', `/api/site-visits/${v.id}/notes/${noteId}`, { body: 'Seepage near window, wall 2' });
    const mine = await send(owner, 'PATCH', `/api/site-visits/${v.id}/notes/${noteId}`, { body: 'No seepage', base: { body: 'Seepage near window' } });
    expect(mine.statusCode).toBe(409);
    expect((await detail(v.id)).notes).toMatchObject([{ id: noteId, body: 'Seepage near window, wall 2', authorName: 'Asha Rao' }]);
  });

  it('says when the visit was closed meanwhile, and still lets the person record their check-in', async () => {
    const v = await newVisit();
    await call(app, member, 'PATCH', `/api/site-visits/${v.id}`, { status: 'cancelled' });
    const r = await send(owner, 'POST', `/api/site-visits/${v.id}/check-in`, {});
    expect(r.json()).toMatchObject({ code: 'changed_elsewhere', message: 'This visit was cancelled while you were working on it.', conflict: { kind: 'closed', current: { status: 'cancelled' } } });
    expect((await send(owner, 'POST', `/api/site-visits/${v.id}/check-in`, { force: true })).json().visit.status).toBe('checked_in');
    await call(app, member, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'Done by me' });
    const c = await send(owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'Mine' }, { age: 60_000 });
    expect(c.json().conflict.current.outcome).toBe('Done by me');
    expect((await send(owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'Mine', force: true }, { age: 60_000 })).json().visit.outcome).toBe('Mine');
  });

  it('puts two people’s checklist answers together', async () => {
    const v = await newVisit();
    const list = (await call(app, owner, 'POST', '/api/visit-checklists', { name: 'Survey', purposes: [], items: [{ id: 'a', label: 'Lift size', type: 'text' }, { id: 'b', label: 'Power on', type: 'check' }] })).json().checklist;
    const url = `/api/site-visits/${v.id}/checklists/${list.id}`;
    await call(app, member, 'PUT', url, { answers: { a: '6 ft' }, done: false });
    const r = await send(owner, 'PUT', url, { answers: { b: true }, base: {}, done: false });
    expect(r.json().checklists[list.id]).toMatchObject({ a: '6 ft', b: true });
    const c = await send(owner, 'PUT', url, { answers: { a: '7 ft', b: true }, base: { b: true }, done: false });
    expect(c.json().conflict.clashes).toMatchObject([{ field: 'a', label: 'Lift size', yours: '7 ft', theirs: '6 ft' }]);
    await Promise.all([send(owner, 'PUT', url, { answers: { a: '8 ft', b: true }, base: { a: '6 ft', b: true } }), send(member, 'PUT', url, { answers: { a: '6 ft', b: false }, base: { a: '6 ft', b: true } })]);
    expect((await detail(v.id)).visit.checklists[list.id]).toMatchObject({ a: '8 ft', b: false });
  });
});

describe('photos sent later', () => {
  it('saves a photo once and keeps it when its room was deleted', async () => {
    const v = await newVisit();
    const roomId = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bed' })).json().room.id as string;
    await call(app, member, 'DELETE', `/api/site-visits/${v.id}/rooms/${roomId}`);
    const id = randomUUID();
    const number = randomUUID();
    const a = await upload(owner, v.id, { id, roomId }, number, 3600_000);
    expect(a.statusCode).toBe(201);
    expect(a.json().media).toMatchObject({ id, roomId: null });
    expect(Math.abs(Date.now() - 3600_000 - Date.parse(a.json().media.createdAt))).toBeLessThan(5000);
    expect((await upload(owner, v.id, { id, roomId }, number)).json().media.id).toBe(id);
    // The record of the first send was lost, the file was not.
    expect((await upload(owner, v.id, { id })).json().media.id).toBe(id);
    expect((await call(app, owner, 'GET', `/api/site-visits/${v.id}/media`)).json().media).toHaveLength(1);
  });
});

describe('site notes on the lead', () => {
  it('shows on the lead’s timeline and follows edits and deletes', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Note client', phone: '9876500011', source: 'referral' })).json().lead;
    const v = await newVisit({ leadId: lead.id });
    const note = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/notes`, { body: 'Beam above the kitchen' })).json().note;
    const bodies = async () => ((await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json().activities as Array<{ body: string }>).map((x) => x.body);
    expect(await bodies()).toContainEqual(expect.stringContaining('Beam above the kitchen'));
    await call(app, owner, 'PATCH', `/api/site-visits/${v.id}/notes/${note.id}`, { body: 'Beam above the hall' });
    expect(await bodies()).toContainEqual(expect.stringContaining('Beam above the hall'));
    await call(app, owner, 'DELETE', `/api/site-visits/${v.id}/notes/${note.id}`);
    expect((await bodies()).some((b) => b?.includes('Beam above'))).toBe(false);
  });
});

it('merges only what changed', () => {
  expect(mergeEdit({ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 1, b: 2 })).toEqual({ set: { b: 3 }, clashes: [] });
  expect(mergeEdit({ a: 9, b: 2 }, { a: 1, b: 3 }, { a: 1, b: 2 })).toEqual({ set: { b: 3 }, clashes: [] });
  expect(mergeEdit({ a: 12.33 }, { a: 12.5 }, { a: 12.3333 })).toEqual({ set: { a: 12.5 }, clashes: [] });
});
