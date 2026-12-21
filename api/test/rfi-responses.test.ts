import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('RFI replies and the consultant link', () => {
  it('sends an RFI to a consultant who answers on the link, and the team can mark another reply official', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const pr = (await call(app, owner, 'POST', '/api/projects', { name: 'Kapoor villa', clientName: 'Mr. Kapoor', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json().project;
    const q = (await call(app, owner, 'POST', `/api/projects/${pr.id}/rfis`, { subject: 'Beam depth at staircase', question: 'Drawing shows 450 mm; site has 380 mm. Proceed?', drawingRef: 'S-201', askedTo: 'Structural consultant' })).json().rfi;
    expect(q.drawingRef).toBe('S-201');
    const sent = await call(app, owner, 'POST', `/api/projects/${pr.id}/rfis/${q.id}/send`, { email: 'struct@example.com', name: 'Er. Mehta' });
    expect(sent.statusCode).toBe(200);
    const token = sent.json().link.split('/rfi/')[1];

    const pub = (await call(app, owner, 'GET', `/api/public/rfis/${token}`)).json();
    expect(pub).toMatchObject({ project: 'Kapoor villa', rfi: { subject: 'Beam depth at staircase', drawingRef: 'S-201', status: 'open' } });
    expect((await call(app, owner, 'GET', '/api/public/rfis/not-a-real-token-at-all-xx')).statusCode).toBe(404);
    expect((await call(app, owner, 'POST', `/api/public/rfis/${token}/responses`, { name: 'Er. Mehta', body: 'Proceed at 380 mm with 2 extra 16 mm bars.' })).statusCode).toBe(201);

    let detail = (await call(app, owner, 'GET', `/api/projects/${pr.id}`)).json();
    let item = (detail.tools?.rfis ?? (await call(app, owner, 'GET', `/api/projects/${pr.id}/tools`)).json().rfis).find((r: { id: string }) => r.id === q.id);
    expect(item).toMatchObject({ status: 'answered', answer: 'Proceed at 380 mm with 2 extra 16 mm bars.', answeredBy: 'Er. Mehta' });

    const team = (await call(app, owner, 'POST', `/api/projects/${pr.id}/rfis/${q.id}/responses`, { body: 'Site to add the bars; checked by me.' })).json().response;
    const list = (await call(app, owner, 'GET', `/api/projects/${pr.id}/rfis/${q.id}/responses`)).json();
    expect(list.responses.map((r: { authorName: string; external: boolean; official: boolean }) => [r.external, r.official])).toEqual([[true, true], [false, false]]);
    expect(list.askedToEmail).toBe('struct@example.com');
    await call(app, owner, 'POST', `/api/projects/${pr.id}/rfis/${q.id}/responses/${team.id}/official`, {});
    detail = (await call(app, owner, 'GET', `/api/projects/${pr.id}`)).json();
    item = (detail.tools?.rfis ?? (await call(app, owner, 'GET', `/api/projects/${pr.id}/tools`)).json().rfis).find((r: { id: string }) => r.id === q.id);
    expect(item.answer).toBe('Site to add the bars; checked by me.');
    // A closed RFI takes no more answers on the link.
    await call(app, owner, 'PATCH', `/api/projects/${pr.id}/rfis/${q.id}`, { status: 'closed' });
    expect((await call(app, owner, 'POST', `/api/public/rfis/${token}/responses`, { name: 'Er. Mehta', body: 'One more thing' })).statusCode).toBe(400);
  });
});
