// Checks for one payment across several invoices: Record payment on Payments received settles the oldest invoice first
// and keeps the rest as the client's advance.
// Usage: node e2e/receive-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: receive-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const day = (n) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);
const name = `E2E Receive ${s}`;
const c = (await call('POST', '/api/contacts', { type: 'client', name, phone: `98771${s}` })).json?.contact;
const made = [];
try {
  for (const [d, rate] of [[-10, 3000], [-2, 4000]]) {
    const inv = (await call('POST', '/api/invoices', { contactId: c.id })).json?.invoice;
    await call('PUT', `/api/invoices/${inv.id}`, { contactId: c.id, clientName: name, invoiceDate: day(d), dueDate: day(d), items: [{ description: 'E2E fee', quantity: 1, rate, gstRate: 0 }] });
    await call('POST', `/api/invoices/${inv.id}/issue`, {});
    made.push(inv.id);
  }
  await p.goto(`${APP}/app/invoices/payments`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Record payment' }).click();
  await p.locator('#rcv-client').fill(name);
  await p.getByText(name, { exact: true }).last().click();
  await p.locator('#rcv-amt').fill('5000');
  await p.getByText('Kept as advance').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  await p.getByText('Applied to invoices: ₹5,000.00').waitFor({ timeout: 8000 });
  const first = await p.locator('input[aria-label^="Payment "]').first().inputValue();
  check('the oldest invoice is settled first', first === '3000', first);
  await p.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 10000 });
  const open = (await call('GET', `/api/contacts/${c.id}/open-invoices`)).json?.invoices ?? [];
  check('what is left is due on the newer invoice', open.length === 1 && open[0].due === 2000, JSON.stringify(open.map((o) => o.due)));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
