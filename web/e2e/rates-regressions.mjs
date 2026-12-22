// Checks for vendor rate comparison: two vendors' orders for the same material show on Purchase > Rates with the
// lowest rate first, and writing a new order at a higher rate warns that another vendor charged less.
// Orders made for the check are cancelled or deleted after.
// Usage: node e2e/rates-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: rates-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });
const stamp = Date.now();
const item = `Rate check laminate ${stamp}`;
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const made = [];
for (const [vendorName, rate] of [['Rate Check Vendor A', 1200], ['Rate Check Vendor B', 1050]]) {
  const po = (await call('POST', '/api/purchase-orders', {})).order;
  await call('PUT', `/api/purchase-orders/${po.id}`, { vendorName, orderDate: today, items: [{ description: item, unit: 'sheet', quantity: 5, rate, gstRate: 18 }] });
  const sent = await call('POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
  made.push({ id: po.id, status: sent?.order?.status });
}
check('two test orders sent', made.every((m) => m.status === 'sent'), JSON.stringify(made));

await p.goto(`${APP}/app/purchase/rates?q=${encodeURIComponent(String(stamp))}`, { waitUntil: 'networkidle' });
const row = p.locator('tr', { hasText: item }).first();
await row.waitFor({ timeout: 15000 }).catch(() => {});
check('Purchase has a Rates tab', await p.getByRole('link', { name: 'Rates', exact: true }).isVisible());
check('the material shows the lowest rate and its vendor', ((await row.textContent()) ?? '').includes('₹1,050.00') && ((await row.textContent()) ?? '').includes('Rate Check Vendor B'), (await row.textContent()) ?? '');
await row.getByRole('button', { name: item }).click();
const dialog = p.getByRole('dialog');
await dialog.waitFor({ timeout: 10000 });
const first = dialog.locator('tbody tr').first();
check('the detail lists vendors cheapest first, marked Lowest', ((await first.textContent()) ?? '').includes('Rate Check Vendor B') && ((await first.textContent()) ?? '').includes('Lowest'));
await p.screenshot({ path: '/private/tmp/claude-501/s/438793199791/scratchpad/rates.png' });
await dialog.getByRole('button', { name: 'Close' }).click();

// A draft at Vendor A's rate warns that Vendor B charged less.
const draft = (await call('POST', '/api/purchase-orders', {})).order;
await call('PUT', `/api/purchase-orders/${draft.id}`, { vendorName: 'Rate Check Vendor A', orderDate: today, items: [{ description: item, unit: 'sheet', quantity: 2, rate: 1200, gstRate: 18 }] });
await p.goto(`${APP}/app/purchase/${draft.id}`, { waitUntil: 'networkidle' });
const warn = p.getByText(/Rate Check Vendor B charged ₹1,050.00 on .*lower than this rate/);
await warn.waitFor({ timeout: 15000 }).catch(() => {});
check('a new order at a higher rate warns that another vendor charged less', await warn.isVisible());

await call('DELETE', `/api/purchase-orders/${draft.id}`);
for (const m of made) await call('POST', `/api/purchase-orders/${m.id}/status`, { status: 'cancelled' });
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
