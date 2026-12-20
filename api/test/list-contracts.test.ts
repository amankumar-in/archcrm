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

/**
 * Every query the screens send to list endpoints must be accepted. A screen sending a value the API rejects
 * (for example status=all) shows an empty list and an error, so each list view's exact query is checked here.
 */
const from = new Date(Date.now() - 7 * 86_400_000).toISOString();
const to = new Date(Date.now() + 7 * 86_400_000).toISOString();
const urls = [
  '/api/leads?pageSize=2000',
  '/api/leads?status=all&pageSize=20&q=a',
  '/api/leads?status=open&sort=newest&page=1&pageSize=25',
  '/api/leads?status=new&owner=me&followUp=overdue&created=7d',
  '/api/leads?sort=source_asc',
  '/api/contacts?pageSize=1000',
  '/api/contacts?pageSize=8&q=ab',
  '/api/contacts/duplicates',
  '/api/contact-tags',
  '/api/deals',
  '/api/deals?q=ab',
  '/api/task-board?scope=mine',
  '/api/task-board?scope=created',
  '/api/task-board?scope=watching',
  '/api/task-board?scope=all',
  '/api/task-board?scope=all&sort=updated&label=00000000-0000-0000-0000-000000000000,00000000-0000-0000-0000-000000000001',
  '/api/tasks?q=ab',
  '/api/site-visits?range=today&assigned=all',
  '/api/site-visits?range=upcoming&assigned=me',
  '/api/site-visits?range=past&assigned=all',
  '/api/site-visits?range=all&q=SV-1',
  '/api/documents',
  '/api/documents?q=ab',
  '/api/invoices?tab=all',
  '/api/invoices?tab=unpaid',
  '/api/invoices?q=INV',
  '/api/purchase-orders',
  '/api/quotations',
  '/api/projects?status=active',
  `/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&who=me`,
  '/api/notifications?channel=direct&unread=',
  '/api/notifications?channel=watching&unread=true',
  '/api/notifications/settings',
  '/api/dashboard/overview?range=month',
  '/api/dashboard/attention',
  ...['leads', 'deals', 'contacts', 'projects', 'tasks', 'quotations', 'invoices', 'purchase', 'documents', 'visits'].map((m) => `/api/views?module=${m}`),
];

describe('list endpoints accept what the screens send', () => {
  let owner: Client;
  it.each(urls)('%s', async (url) => {
    owner ??= (await firmWithMember(app, 'sales')).owner;
    const res = await call(app, owner, 'GET', url);
    expect(res.statusCode, `${url}: ${res.body.slice(0, 200)}`).toBe(200);
  });
});
