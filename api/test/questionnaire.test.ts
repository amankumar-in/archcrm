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

describe('design questionnaire', () => {
  it('is filled by the team and the client on one record, keeps internal notes from the client, and takes their confirmation', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Brief Client', phone: '9811100055', source: 'walk_in' })).json();
    const leadId = lead.lead?.id ?? lead.id;
    const own = [{ id: 'own.vastu', section: 'family', label: 'Do you follow Vastu?', type: 'yesno' }];
    expect((await call(app, owner, 'PUT', '/api/questionnaire/questions', { extra: own })).statusCode).toBe(200);
    expect((await call(app, owner, 'PUT', `/api/questionnaire?leadId=${leadId}`, { answers: { 'family.people': 4, 'own.vastu': true, 'nonsense.key': 'x' }, internalNotes: 'Budget is tight' })).statusCode).toBe(200);
    const token = (await call(app, owner, 'POST', `/api/questionnaire/share?leadId=${leadId}`)).json().token;

    const seen = await app.inject({ method: 'GET', url: `/api/public/brief/${token}` });
    expect(seen.body).not.toContain('Budget is tight');
    expect(seen.json().answers).toEqual({ 'family.people': 4, 'own.vastu': true });
    expect(seen.json().sections[0].questions.some((q: { id: string }) => q.id === 'own.vastu')).toBe(true);

    await app.inject({ method: 'PUT', url: `/api/public/brief/${token}`, payload: { answers: { 'design.styles': ['Modern'], 'family.people': null } } });
    const done = await app.inject({ method: 'POST', url: `/api/public/brief/${token}/submit`, payload: { name: 'Brief Client', confirm: true } });
    expect(done.statusCode, done.body).toBe(200);

    const team = (await call(app, owner, 'GET', `/api/questionnaire?leadId=${leadId}`)).json();
    expect(team.record.answers).toEqual({ 'own.vastu': true, 'design.styles': ['Modern'] });
    expect(team.record.signedName).toBe('Brief Client');
    expect(team.record.internalNotes).toBe('Budget is tight');
    expect((await app.inject({ method: 'GET', url: '/api/public/brief/aaaaaaaaaaaaaaaaaaaaaaaa' })).statusCode).toBe(404);
  });
});
