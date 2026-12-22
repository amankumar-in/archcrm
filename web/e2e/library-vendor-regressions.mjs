// Checks for the vendor on a catalogue item: set it, see it, filter by it, and find the item on the vendor's page.
// The vendor and item made for the check are deleted after.
// Usage: node e2e/library-vendor-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [shots-dir]
import { readFileSync } from 'node:fs';
import { chromium, request } from 'playwright-core';

const [APP, API, STATE, MODE = 'phone', SHOTS] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: library-vendor-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]');
const phone = MODE === 'phone';
const state = JSON.parse(readFileSync(STATE, 'utf8'));
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const api = await request.newContext({ storageState: STATE, extraHTTPHeaders: { origin: APP } });
const wsId = state.origins.flatMap((o) => o.localStorage).find((x) => x.name === 'archcrm.workspaceId')?.value ?? (await (await api.get(`${API}/api/me`)).json()).workspaces[0].id;
const call = async (method, path, data) => {
  const r = await api.fetch(`${API}${path}`, { method, data, headers: { 'x-workspace-id': wsId } });
  if (!r.ok()) throw new Error(`${method} ${path}: ${r.status()} ${(await r.text()).slice(0, 200)}`);
  return r.status() === 204 ? null : r.json();
};
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ storageState: STATE, viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: 'light' });
await ctx.addInitScript((id) => localStorage.setItem('archcrm.workspaceId', id), wsId);
const page = await ctx.newPage();
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => check('no script errors', false, e.message));
const shot = async (n) => {
  if (!SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/vendor-${n}-${MODE}.png` });
};
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const stamp = Date.now().toString().slice(-6);
const company = `Vendor check ${stamp}`;
const name = `Check laminate ${stamp}`;
let vendor;
let item;
try {
  vendor = (await call('POST', '/api/contacts', { type: 'vendor', name: 'Suresh Pawar', company, phone: `98${stamp}55` })).contact;
  item = (await call('POST', '/api/quote-items', { description: name, category: 'Laminates', unit: 'sqft', rate: 120, purchaseRate: 90, gstRate: 18 })).item;
  await page.goto(`${APP}/app/quotations/catalogue`);
  const search = page.getByRole('textbox', { name: 'Search items' });
  await search.fill(name);
  await page.getByRole('button', { name }).click();
  await page.locator('#ci-vendor').fill(company);
  await page.getByRole('option', { name: new RegExp(company) }).click();
  await page.locator('#ci-lead').fill('12');
  await page.locator('#ci-url').fill('example.com');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Enter a full web address').first().waitFor();
  check('a link that is not a full address is explained', true);
  await page.locator('#ci-url').fill('https://example.com/oak');
  await shot('form');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('#ci-url').waitFor({ state: 'detached' });
  await page.getByText(`${company} · 12 days`).waitFor();
  check('the item shows its vendor and delivery time', true);
  await search.fill(company);
  check('search finds items by vendor', (await page.getByRole('button', { name }).count()) === 1);
  await search.fill('');
  await page.locator('#cat-v').focus();
  await page.keyboard.press('ArrowDown');
  await page.getByRole('option', { name: company }).click();
  await page.getByText('1 item', { exact: true }).waitFor();
  check('the catalogue filters by vendor', (await page.getByRole('button', { name }).count()) === 1);
  check('the catalogue fits the screen', await fits());
  await shot('catalogue');
  await page.goto(`${APP}/app/purchase/vendors/${vendor.id}`);
  await page.getByRole('tab', { name: 'Items', exact: true }).click();
  await page.getByText('Items you buy from this vendor').scrollIntoViewIfNeeded();
  const row = page.getByRole('row').filter({ hasText: name });
  await row.waitFor();
  await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  // The row was once drawn inside a table squashed to no height.
  await page.waitForTimeout(400);
  const seen = await row.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const at = document.elementFromPoint(r.left + r.width / 4, r.top + r.height / 2);
    return r.height > 20 && el.contains(at);
  });
  check('the vendor’s page lists the item where it can be seen', seen);
  check('the vendor’s page fits the screen', await fits());
  await shot('page');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot('page-dark');
} catch (e) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/vendor-failed-${MODE}.png` }).catch(() => {});
  check('the run finished', false, String(e).slice(0, 500));
} finally {
  if (item) await call('DELETE', `/api/quote-items/${item.id}`).catch(() => {});
  if (vendor) await call('DELETE', `/api/contacts/${vendor.id}`).catch(() => {});
  await browser.close();
}
console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
