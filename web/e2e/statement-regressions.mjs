// Checks for the client statement: on a client's Money tab, the invoice and its payment show with the running balance.
// Usage: node e2e/statement-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: statement-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'content-type': 'application/json', 'x-workspace-id': ws }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const s = Date.now().toString().slice(-5);
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const c = (await call('POST', '/api/contacts', { type: 'client', name: `E2E Statement ${s}`, phone: `98770${s}` })).json?.contact;
let inv = null;
try {
  inv = (await call('POST', '/api/invoices', { contactId: c.id })).json?.invoice;
  await call('PUT', `/api/invoices/${inv.id}`, { contactId: c.id, clientName: c.name, invoiceDate: today, items: [{ description: 'E2E fee', quantity: 1, rate: 5000, gstRate: 0 }] });
  await call('POST', `/api/invoices/${inv.id}/issue`, {});
  await call('POST', `/api/invoices/${inv.id}/payments`, { amount: 2000, receivedOn: today, mode: 'upi' });
  await p.goto(`${APP}/app/contacts/${c.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('tab', { name: /Invoices and payments/ }).first().click();
  await p.getByText(`Statement for E2E Statement ${s}`).waitFor({ timeout: 8000 });
  check('the statement shows on the client’s Money tab', true);
  check('it ends with what is still due', (await p.locator('tr', { hasText: 'Balance due' }).getByText('₹3,000.00').count()) > 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (inv) await call('POST', `/api/invoices/${inv.id}/void`, { reason: 'E2E check' });
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
