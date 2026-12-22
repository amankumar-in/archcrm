// Checks for "Draft with AI" on a site visit: an ordinary draft quotation from the measured rooms, with the
// catalogue's rates, and a note for the team that goes once checked. Uses the server's AI key.
// The visit and quotation made for the check are deleted after.
// Usage: node e2e/ai-quote-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [shots-dir]
import { readFileSync } from 'node:fs';
import { chromium, request } from 'playwright-core';

const [APP, API, STATE, MODE = 'phone', SHOTS] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: ai-quote-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]');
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
page.setDefaultTimeout(20_000);
page.on('pageerror', (e) => check('no script errors', false, e.message));
const shot = async (n) => {
  if (!SHOTS) return;
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/ai-quote-${n}-${MODE}.png` });
};
const stamp = Date.now().toString().slice(-6);
let visit;
let quoteId;
try {
  visit = (await call('POST', '/api/site-visits', { contactName: `Draft check ${stamp}`, scheduledAt: new Date().toISOString() })).visit;
  const v = `/api/site-visits/${visit.id}`;
  await call('POST', `${v}/check-in`, {});
  const kitchen = (await call('POST', `${v}/rooms`, { name: 'Kitchen', lengthFt: 12, widthFt: 8, heightFt: 10 })).room;
  await call('POST', `${v}/rooms/${kitchen.id}/features`, { kind: 'window', widthFt: 4, heightFt: 3 });
  await call('POST', `${v}/rooms`, { name: 'Master bedroom', lengthFt: 14, widthFt: 11 });
  await call('POST', `${v}/complete`, { outcome: 'All rooms measured', result: 'measured' });
  await page.goto(`${APP}/app/site-visits/${visit.id}`);
  await page.getByRole('button', { name: 'Draft with AI' }).click();
  await page.locator('#ai-quote-wants').fill('White modular kitchen with base and wall units, a wardrobe in the master bedroom, painting in both rooms, and a robotic vacuum cleaner dock.');
  await shot('dialog');
  await page.getByRole('button', { name: 'Draft quotation' }).click();
  await page.waitForURL(/\/app\/quotations\/[0-9a-f-]{36}/, { timeout: 60_000 });
  quoteId = page.url().split('/').pop().split('?')[0];
  await page.getByText('AI drafted this quotation').waitFor();
  const { quotation, items } = await call('GET', `/api/quotations/${quoteId}`);
  const library = (await call('GET', '/api/quote-catalogue')).items;
  check('it opens as an ordinary draft for the visit’s client', quotation.status === 'draft' && quotation.clientName.startsWith('Draft check') && quotation.total > 0, `${items.length} lines, total ${quotation.total}`);
  check('every rate is the catalogue’s own', items.length > 0 && items.every((i) => { const l = library.find((x) => x.id === i.libraryItemId); return l && l.rate === i.rate && l.unit === i.unit; }));
  const line = (room, what) => items.find((i) => i.section === room && what.test(`${i.material} ${i.description}`));
  check('quantities come from the measurements', line('Kitchen', /base unit/i)?.quantity === 20 && line('Kitchen', /paint/i)?.quantity === 388 && line('Master bedroom', /wardrobe/i)?.quantity === 77, JSON.stringify(items.map((i) => [i.section, i.material, i.quantity])));
  const note = await page.locator('body').textContent();
  check('work with no rate is listed, not priced', /vacuum/i.test(note) && !items.some((i) => /vacuum/i.test(i.description)));
  check('a room without a height is pointed out', note.includes('height not measured'));
  check('the page fits the screen', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await shot('draft');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot('draft-dark');
  await page.getByText('I have checked it').click();
  await page.getByText('AI drafted this quotation').waitFor({ state: 'detached' });
  await page.reload();
  await page.locator('.qdoc').waitFor();
  await page.waitForTimeout(1500);
  check('the note stays away once checked', (await page.getByText('AI drafted this quotation').count()) === 0);
} catch (e) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ai-quote-failed-${MODE}.png` }).catch(() => {});
  check('the run finished', false, String(e).slice(0, 500));
} finally {
  if (quoteId) await call('DELETE', `/api/quotations/${quoteId}`).catch(() => {});
  if (visit) await call('DELETE', `/api/site-visits/${visit.id}`).catch(() => {});
  await browser.close();
}
console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
