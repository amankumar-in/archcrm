import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const day = (n: number) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);

describe('payables ageing', () => {
  let owner: Client;
  let designer: Client;

  it('splits what is owed to each vendor by how late it is, and marks MSME vendors', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const late = (await call(app, owner, 'POST', '/api/purchase-bills', { vendorName: 'Late Laminates', vendorState: 'MH', billDate: day(-60), dueDate: day(-50), items: [{ description: 'Laminate', unit: 'nos', quantity: 1, rate: 10000, gstRate: 0 }] })).json().bill;
    await call(app, owner, 'PUT', `/api/vendors/${late.vendorId}/profile`, { gstTreatment: 'registered', msme: true });
    await call(app, owner, 'POST', '/api/purchase-bills', { vendorId: late.vendorId, vendorName: 'Late Laminates', vendorState: 'MH', billDate: day(-1), dueDate: day(20), items: [{ description: 'Edge band', unit: 'nos', quantity: 1, rate: 2000, gstRate: 0 }] });
    await call(app, owner, 'POST', '/api/purchase-bills', { vendorName: 'Fresh Fittings', vendorState: 'MH', billDate: day(-20), dueDate: day(-10), items: [{ description: 'Hinges', unit: 'nos', quantity: 1, rate: 3000, gstRate: 0 }] });

    expect((await call(app, designer, 'GET', '/api/purchase-bills/ageing')).statusCode).toBe(403);
    const rows = (await call(app, owner, 'GET', '/api/purchase-bills/ageing')).json().rows;
    expect(rows.find((r: { vendorName: string }) => r.vendorName === 'Late Laminates')).toMatchObject({ msme: true, current: 2000, over45: 10000, total: 12000, oldestDays: 60 });
    expect(rows.find((r: { vendorName: string }) => r.vendorName === 'Fresh Fittings')).toMatchObject({ msme: false, d15: 3000, total: 3000 });
  });
});
