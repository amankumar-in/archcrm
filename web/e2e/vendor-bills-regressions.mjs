// Checks for bills sent by vendors: the vendor sends their bill from the purchase order link, and the office records it
// as a bill from the order page. Usage: node e2e/vendor-bills-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: vendor-bills-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const stamp = Date.now().toString().slice(-5);
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
let po = null;
let billId = null;
try {
  const vendor = (await call('POST', '/api/contacts', { type: 'vendor', name: `E2E Vendor ${stamp}`, phone: `98220${stamp}` })).json?.contact;
  po = (await call('POST', '/api/purchase-orders', { vendorId: vendor.id })).json?.order;
  await call('PUT', `/api/purchase-orders/${po.id}`, { vendorId: vendor.id, vendorName: vendor.name, orderDate: today, items: [{ description: 'E2E laminate', unit: 'nos', quantity: 2, rate: 1000, gstRate: 18 }] });
  await call('POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
  const token = (await call('POST', `/api/purchase-orders/${po.id}/share`, {})).json.token;
  const pub = await ctx.newPage();
  await pub.goto(`${APP}/po/${token}`, { waitUntil: 'networkidle' });
  await pub.getByRole('button', { name: 'Send your bill' }).click();
  await pub.locator('#vb-name').fill('E2E Vendor');
  await pub.locator('#vb-number').fill(`INV-${stamp}`);
  // The date field is a date picker: type the day the way it shows dates, then Enter.
  await pub.locator('#vb-date').click();
  await pub.keyboard.type(new Date(`${today}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }));
  await pub.keyboard.press('Enter');
  await pub.locator('#vb-amount').fill('2360');
  await pub.locator('#vb-file').setInputFiles({ name: 'bill.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e bill') });
  await pub.getByRole('dialog').getByRole('button', { name: 'Send your bill' }).click();
  await pub.getByText('Bill sent.').waitFor({ timeout: 8000 });
  check('the vendor sends their bill from the order link', true);
  await pub.close();
  await p.goto(`${APP}/app/purchase/${po.id}`, { waitUntil: 'networkidle' });
  await p.getByText('Bills from the vendor').waitFor({ timeout: 8000 });
  check('the order shows the vendor’s bill to check', (await p.getByText(`INV-${stamp}`).count()) > 0);
  await p.getByRole('button', { name: 'Record bill' }).click();
  await p.waitForURL(/\/app\/purchase\/bills\/[0-9a-f-]{36}/, { timeout: 10000 });
  billId = p.url().split('/').pop();
  check('recording it opens the new bill with the vendor’s number', (await p.getByText(`INV-${stamp}`).count()) > 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (billId) await call('POST', `/api/purchase-bills/${billId}/void`, { reason: 'E2E check' });
  if (po) await call('POST', `/api/purchase-orders/${po.id}/status`, { status: 'cancelled' });
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
