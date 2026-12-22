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

describe('custom objects', () => {
  it('defines an object with fields, keeps records linked to a project, and lists them on the project', async () => {
    const { owner, member: designer } = await firmWithMember(app, 'designer');
    expect((await call(app, designer, 'POST', '/api/custom-objects', { label: 'Material sample', labelPlural: 'Material samples', links: ['project'] })).statusCode).toBe(403);
    const o = (await call(app, owner, 'POST', '/api/custom-objects', { label: 'Material sample', labelPlural: 'Material samples', links: ['project', 'contact'] })).json().object;
    expect(o.key).toBe('x_material_sample');
    // A second object with the same name gets its own key.
    expect((await call(app, owner, 'POST', '/api/custom-objects', { label: 'Material sample', labelPlural: 'Material samples 2' })).json().object.key).toBe('x_material_sample_2');

    const f = await call(app, owner, 'POST', '/api/custom-fields', { object: o.key, label: 'Finish', type: 'select', options: [{ label: 'Matte' }, { label: 'Gloss' }], required: true });
    expect(f.statusCode).toBe(201);
    expect((await call(app, owner, 'POST', '/api/custom-fields', { object: 'x_no_such_thing', label: 'X', type: 'text' })).statusCode).toBe(400);
    const finish = f.json().field;

    const pr = (await call(app, owner, 'POST', '/api/projects', { name: 'Shah flat', clientName: 'Mrs. Shah', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json().project;
    // Required field is checked.
    expect((await call(app, designer, 'POST', `/api/custom-objects/${o.key}/records`, { name: 'Laminate 1mm walnut', projectId: pr.id })).statusCode).toBe(400);
    const matte = finish.options[0].key;
    const rec = await call(app, designer, 'POST', `/api/custom-objects/${o.key}/records`, { name: 'Laminate 1mm walnut', projectId: pr.id, custom: { [finish.key]: matte } });
    expect(rec.statusCode).toBe(201);
    expect(rec.json().record).toMatchObject({ number: 1, name: 'Laminate 1mm walnut', projectId: pr.id });
    // A link the object doesn't allow is refused.
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Some lead', phone: '9876594201', source: 'facebook' })).json().lead;
    expect((await call(app, owner, 'POST', `/api/custom-objects/${o.key}/records`, { name: 'X', leadId: lead.id, custom: { [finish.key]: matte } })).statusCode).toBe(400);

    const list = (await call(app, owner, 'GET', `/api/custom-objects/${o.key}/records?projectId=${pr.id}`)).json().records;
    expect(list.map((r: { name: string; projectName: string }) => [r.name, r.projectName])).toEqual([['Laminate 1mm walnut', 'Shah flat']]);
    const related = (await call(app, owner, 'GET', `/api/custom-objects/related/project/${pr.id}`)).json().related;
    expect(related.map((x: { object: { key: string }; records: unknown[] }) => [x.object.key, x.records.length])).toEqual([['x_material_sample', 1]]);

    expect((await call(app, owner, 'GET', '/api/custom-objects')).json().objects.find((x: { key: string }) => x.key === o.key).count).toBe(1);

    const id = rec.json().record.id;
    const upd = await call(app, owner, 'PUT', `/api/custom-records/${id}`, { custom: { [finish.key]: finish.options[1].key } });
    expect(upd.json().record.custom[finish.key]).toBe(finish.options[1].key);
    expect((await call(app, owner, 'GET', `/api/custom-records/${id}`)).json().object.key).toBe('x_material_sample');
    // Another firm can't see it.
    const other = (await firmWithMember(app, 'sales')).owner;
    expect((await call(app, other, 'GET', `/api/custom-records/${id}`)).statusCode).toBe(404);
    expect((await call(app, owner, 'DELETE', `/api/custom-records/${id}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', '/api/custom-objects')).json().objects.find((x: { key: string }) => x.key === o.key).count).toBe(0);
  });
});
