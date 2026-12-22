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

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

describe('vendor rate comparison', () => {
  it('compares what each vendor charged per item, after discount, ignoring drafts and estimates', async () => {
    const { owner, member } = await firmWithMember(app, 'site_supervisor');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Shah villa', clientName: 'Mr. Shah' })).json().project.id;
    const vendor = async (company: string) => (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: company, company, phone: `98220${Math.floor(10000 + Math.random() * 89999)}`, state: 'MH' })).json().contact.id;
    const order = async (vendorId: string, vendorName: string, date: string, items: object[], send = true) => {
      const po = (await call(app, owner, 'POST', '/api/purchase-orders', { projectId, vendorId })).json().order;
      await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName, vendorState: 'MH', orderDate: date, items });
      if (send) await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
      return po.id as string;
    };
    const laxmi = await vendor('Laxmi Plywood');
    const shree = await vendor('Shree Hardware');
    await order(laxmi, 'Laxmi Plywood', daysAgo(40), [{ description: 'Plywood 18mm BWP', unit: 'sheet', quantity: 20, rate: 3000, gstRate: 18 }]);
    await order(laxmi, 'Laxmi Plywood', daysAgo(10), [{ description: 'plywood  18mm bwp', unit: 'sheet', quantity: 10, rate: 3200, gstRate: 18 }]);
    // 10% off 3,100 is 2,790: the lowest after discount.
    await order(shree, 'Shree Hardware', daysAgo(5), [{ description: 'Plywood 18mm BWP', unit: 'sheet', quantity: 10, rate: 3100, discountPercent: 10, gstRate: 18 }]);
    // A draft does not count.
    await order(shree, 'Shree Hardware', today, [{ description: 'Plywood 18mm BWP', unit: 'sheet', quantity: 10, rate: 1000, gstRate: 18 }], false);

    const items = (await call(app, owner, 'GET', '/api/purchase/rates?q=plywood')).json().items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ unit: 'sheet', orders: 3, best: { vendorName: 'Shree Hardware', rate: 2790 }, last: { vendorName: 'Shree Hardware', rate: 2790 } });
    expect(items[0].vendors.map((v: { vendorName: string; lastRate: number; lowestRate: number }) => `${v.vendorName}:${v.lastRate}:${v.lowestRate}`)).toEqual(['Shree Hardware:2790:2790', 'Laxmi Plywood:3200:3000']);
    expect(items[0].spread).toBe(14.7);

    const look = (await call(app, owner, 'POST', '/api/purchase/rates/lookup', { items: [{ description: 'PLYWOOD 18mm BWP', unit: 'sheet' }, { description: 'Hinges', unit: 'nos' }] })).json().items;
    expect(look['plywood 18mm bwp|sheet']).toMatchObject({ best: { vendorName: 'Shree Hardware', rate: 2790 }, vendors: 2 });
    expect(look['hinges|nos']).toBeUndefined();
    // People who cannot see cost prices get nothing.
    expect((await call(app, member, 'GET', '/api/purchase/rates')).statusCode).toBe(403);
    expect((await call(app, member, 'POST', '/api/purchase/rates/lookup', { items: [{ description: 'Plywood 18mm BWP', unit: 'sheet' }] })).json().items).toEqual({});
  });
});
