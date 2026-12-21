// Checks for payables ageing: Purchase, Ageing lists a vendor's late bill in the right column with the MSME mark.
// Usage: node e2e/payables-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: payables-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const name = `E2E Payables ${s}`;
let bill = null;
try {
  bill = (await call('POST', '/api/purchase-bills', { vendorName: name, vendorState: 'MH', billDate: day(-60), dueDate: day(-50), items: [{ description: 'E2E laminate', unit: 'nos', quantity: 1, rate: 7000, gstRate: 0 }] })).json?.bill;
  await call('PUT', `/api/vendors/${bill.vendorId}/profile`, { gstTreatment: 'registered', msme: true });
  await p.goto(`${APP}/app/purchase/ageing`, { waitUntil: 'networkidle' });
  const row = p.locator('tr', { hasText: name });
  await row.waitFor({ timeout: 8000 });
  const cells = await row.locator('td').allInnerTexts();
  check('the late bill is in the over-45-days column', cells[4] === '₹7,000.00', JSON.stringify(cells));
  check('the vendor is marked MSME and late', (await row.getByText('MSME').count()) > 0 && (await row.getByText('Oldest bill 60 days').count()) > 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (bill) await call('DELETE', `/api/purchase-bills/${bill.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
