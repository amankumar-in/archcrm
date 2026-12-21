import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { recurringExpense } from '../src/db/schema/index.js';
import { runRecurringExpenses } from '../src/routes/purchase-pay.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const day = (n: number) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);

describe('recurring expenses', () => {
  it('repeats an expense on schedule, once per date, and stops when told', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const base = { date: day(-14), costCode: 'Other', description: 'Studio rent', amount: 45000, gstRate: 0, mode: 'neft', paidThrough: 'Bank account' };
    const res = await call(app, owner, 'POST', '/api/expenses', { ...base, repeat: { every: 1, unit: 'week' } });
    expect(res.statusCode).toBe(201);
    const rec = res.json().recurring;
    expect(rec).toMatchObject({ status: 'active', nextOn: day(-7) });
    // Two weeks have passed: the run makes the expenses for one week ago and today, each once.
    await runRecurringExpenses();
    await runRecurringExpenses();
    const rent = (await call(app, owner, 'GET', '/api/expenses')).json().expenses.filter((e: { description: string }) => e.description === 'Studio rent');
    expect(rent.map((e: { date: string }) => e.date).sort()).toEqual([day(-14), day(-7), day(0)]);
    expect((await db.select().from(recurringExpense).where(eq(recurringExpense.id, rec.id)))[0]!.nextOn).toBe(day(7));

    expect((await call(app, owner, 'POST', `/api/recurring-expenses/${rec.id}/action`, { action: 'stop' })).json().recurring.status).toBe('stopped');
    await db.update(recurringExpense).set({ nextOn: day(0) }).where(eq(recurringExpense.id, rec.id));
    await runRecurringExpenses();
    expect((await call(app, owner, 'GET', '/api/expenses')).json().expenses.filter((e: { description: string }) => e.description === 'Studio rent')).toHaveLength(3);
    const list = (await call(app, owner, 'GET', '/api/recurring-expenses')).json().recurring;
    expect(list.find((r: { id: string }) => r.id === rec.id).status).toBe('stopped');
  });
});
