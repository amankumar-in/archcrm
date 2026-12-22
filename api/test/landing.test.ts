import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { projectPhoto } from '../src/db/schema/index.js';
import { filePath } from '../src/routes/media.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('landing pages', () => {
  let owner: Client;

  it('puts a headline, points and the firm’s own project photos around a form, and serves only those photos', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    await call(app, owner, 'PATCH', '/api/workspace', { phone: '020 2567 1234' });
    const project = (await call(app, owner, 'POST', '/api/projects', { name: 'Sea view flat', clientName: 'Mr. Shah' })).json().project;
    const key = `test/${project.id}/living.jpg`;
    mkdirSync(dirname(filePath(key)), { recursive: true });
    writeFileSync(filePath(key), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    const [ph] = await db.insert(projectPhoto).values({ workspaceId: owner.workspaceId!, projectId: project.id, fileName: 'living.jpg', mimeType: 'image/jpeg', sizeBytes: 4, storageKey: key, kind: 'photo' }).returning();
    // With no cover chosen, the project page shows its latest photo.
    expect((await call(app, owner, 'GET', `/api/projects/${project.id}`)).json().coverUrl).toBe(`/api/projects/${project.id}/photos/${ph!.id}`);
    const [other] = await db.insert(projectPhoto).values({ workspaceId: owner.workspaceId!, projectId: project.id, fileName: 'kitchen.jpg', mimeType: 'image/jpeg', sizeBytes: 4, storageKey: key, kind: 'photo' }).returning();

    expect((await call(app, owner, 'GET', '/api/landing-photos')).json().photos.map((p: { id: string }) => p.id)).toEqual(expect.arrayContaining([ph!.id, other!.id]));
    const source = (await call(app, owner, 'POST', '/api/lead-sources', { kind: 'website_form' })).json().source;
    // Only the firm's own photos.
    const bad = await call(app, owner, 'PATCH', `/api/lead-sources/${source.id}`, { form: { page: { enabled: true, photoIds: ['00000000-0000-0000-0000-000000000000'] } } });
    expect(bad.statusCode).toBe(400);
    const ok = await call(app, owner, 'PATCH', `/api/lead-sources/${source.id}`, { form: { title: 'Get a free design consultation', page: { enabled: true, headline: 'Homes designed around you', points: ['45-day handover', '10-year warranty'], photoIds: [ph!.id], showWhatsApp: true } } });
    expect(ok.statusCode).toBe(200);

    const pub = (await app.inject({ method: 'GET', url: `/api/capture/forms/${source.token}` })).json();
    expect(pub.page).toMatchObject({ headline: 'Homes designed around you', points: ['45-day handover', '10-year warranty'], whatsApp: '912025671234' });
    expect(pub.page.photos).toEqual([`/api/capture/forms/${source.token}/photos/${ph!.id}`]);
    const img = await app.inject({ method: 'GET', url: pub.page.photos[0] });
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/jpeg');
    // A photo the firm didn't put on the page stays private.
    expect((await app.inject({ method: 'GET', url: `/api/capture/forms/${source.token}/photos/${other!.id}` })).statusCode).toBe(404);
    // Turning the page off hides it and its photos.
    await call(app, owner, 'PATCH', `/api/lead-sources/${source.id}`, { form: { page: { enabled: false, photoIds: [ph!.id] } } });
    expect((await app.inject({ method: 'GET', url: `/api/capture/forms/${source.token}` })).json().page).toBeNull();
    expect((await app.inject({ method: 'GET', url: pub.page.photos[0] })).statusCode).toBe(404);
  });
});
