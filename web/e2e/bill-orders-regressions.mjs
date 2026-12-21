// Checks that a new bill offers the vendor's orders still to bill, and that billing one opens the bill made from it.
// Usage: node e2e/bill-orders-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: bill-orders-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const name = `E2E BillPO ${s}`;
let billId = null;
try {
  const vendorId = (await call('POST', '/api/contacts', { type: 'vendor', name, phone: `98772${s}`, state: 'MH' })).json.contact.id;
  const po = (await call('POST', '/api/purchase-orders', { vendorId })).json.order;
  await call('PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName: name, vendorState: 'MH', orderDate: today, items: [{ description: 'E2E hinges', unit: 'nos', quantity: 10, rate: 100, gstRate: 18 }] });
  await call('POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
  await p.goto(`${APP}/app/purchase/bills/new`, { waitUntil: 'networkidle' });
  await p.locator('#bf-vendor').fill(name);
  await p.getByText(name, { exact: false }).last().click();
  const action = p.getByRole('button', { name: /^Bill PO-/ });
  await action.waitFor({ timeout: 8000 });
  check('the vendor’s order is offered', true);
  await action.click();
  await p.waitForURL(/\/app\/purchase\/bills\/[0-9a-f-]+\/edit/, { timeout: 10000 });
  billId = p.url().split('/bills/')[1].split('/')[0];
  const bill = (await call('GET', `/api/purchase-bills/${billId}`)).json;
  check('billing it makes a bill from the order', bill?.bill?.orderId === po.id, bill?.bill?.orderId ?? '');
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (billId) await call('DELETE', `/api/purchase-bills/${billId}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
