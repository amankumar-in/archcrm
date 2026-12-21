// Checks for vendor credit notes with lines: from a vendor, Record vendor credit against their bill with a returned
// line at 18% GST; the credit is saved with the bill, the GST split and the total.
// Usage: node e2e/vendor-credit-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: vendor-credit-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const name = `E2E Credit Ply ${s}`;
let bill = null;
let credit = null;
try {
  const state = (await call('GET', '/api/workspace')).json?.workspace?.state ?? 'MH';
  bill = (await call('POST', '/api/purchase-bills', { vendorName: name, vendorState: state, billDate: today, items: [{ description: 'Ply 18 mm', unit: 'nos', quantity: 10, rate: 3000, gstRate: 18 }] })).json.bill;
  await p.goto(`${APP}/app/purchase/vendors/${bill.vendorId}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'More', exact: true }).first().click();
  await p.getByRole('menuitem', { name: 'Record vendor credit' }).click();
  const dialog = p.getByRole('dialog');
  await p.waitForResponse((r) => r.url().includes('/api/purchase-bills?vendorId='), { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(500);
  await dialog.locator('#cr-bill').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByText(/^BILL-\d+ · /).first().click();
  await dialog.getByLabel('Enter the lines with GST (needed for the GST return when the vendor charged GST)').click({ force: true });
  await dialog.getByLabel('Item 1').fill('Ply 18 mm returned (warped)');
  await dialog.getByLabel('Qty 1').fill('2').catch(async () => dialog.locator('input[aria-label^="Qty"]').first().fill('2'));
  await dialog.getByLabel('Rate 1').fill('3000');
  await dialog.getByText(/Credit ₹7,080/).waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'detached', timeout: 10000 });
  credit = ((await call('GET', `/api/vendor-credits?vendorId=${bill.vendorId}`)).json?.credits ?? [])[0];
  check('the credit is against the bill with GST worked out', credit?.billId === bill.id && credit?.taxable === 6000 && credit?.cgst + credit?.sgst + credit?.igst === 1080 && credit?.amount === 7080, JSON.stringify({ billId: credit?.billId === bill.id, taxable: credit?.taxable, amount: credit?.amount }));
} catch (e) {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (credit) await call('POST', `/api/vendor-credits/${credit.id}/void`, {});
  if (bill) await call('DELETE', `/api/purchase-bills/${bill.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
