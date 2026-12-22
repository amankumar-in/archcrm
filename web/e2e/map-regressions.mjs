// Checks for the map: pins, groups, the list, near me, setting a place, and the links from a lead and a visit.
// The records made for the check are deleted after.
// Usage: node e2e/map-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]
import { readFileSync } from 'node:fs';
import { chromium, request } from 'playwright-core';

const [APP, API, STATE, MODE = 'phone', SHOTS] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: map-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]');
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
const ctx = await browser.newContext({ storageState: STATE, viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: process.env.DARK ? 'dark' : 'light', geolocation: { latitude: 18.53, longitude: 73.85 }, permissions: ['geolocation'] });
await ctx.addInitScript((id) => localStorage.setItem('archcrm.workspaceId', id), wsId);
const page = await ctx.newPage();
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => check('no script errors', false, e.message));
const shot = async (n) => {
  if (!SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/map-${n}-${MODE}.png` });
};
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const stamp = Date.now().toString().slice(-6);
const names = { a: `Map lead ${stamp}`, b: `Map place ${stamp}`, c: `Map closed ${stamp}` };
const made = [];
const mk = async (name, n) => {
  const l = (await call('POST', '/api/leads', { name, phone: `97${stamp}${n}`, source: 'website', city: 'Pune', locality: 'Kothrud' })).lead;
  made.push(`/api/leads/${l.id}`);
  return l;
};
const inMap = async (sel) => {
  await page.waitForTimeout(800);
  const [m, x] = [await page.locator('.map-canvas').boundingBox(), await page.locator(sel).boundingBox()];
  return x.x >= m.x && x.x <= m.x + m.width && x.y >= m.y && x.y <= m.y + m.height;
};
const at = new Date(Date.now() + 2 * 3_600_000).toISOString();
try {
  const a = await mk(names.a, '01');
  const b = await mk(names.b, '02');
  const c = await mk(names.c, '03');
  const v = (await call('POST', '/api/site-visits', { leadId: a.id, contactName: names.a, scheduledAt: at, purpose: 'measurement', address: '12 Karve Road, Pune', mapsUrl: 'https://www.google.com/maps/place/Site/@18.5,73.8,17z/data=!3d18.5074!4d73.8077' })).visit;
  made.unshift(`/api/site-visits/${v.id}`);
  await call('PUT', `/api/map/lead/${c.id}`, { position: { lat: 18.56, lng: 73.91 } });
  await call('PATCH', `/api/leads/${c.id}`, { status: 'unqualified', unqualifiedReason: 'not_interested' }).catch(async () => call('POST', '/api/leads/bulk', { ids: [c.id], action: 'status', value: 'unqualified' }));

  await page.goto(`${APP}/app/map`);
  const list = page.locator('.map-list');
  await page.locator('.map-canvas canvas').waitFor();
  await page.getByRole('textbox', { name: 'Search name or address' }).fill(stamp);
  await list.getByText('2 in this area').waitFor();
  check('a lead and its visit are both on the map, from the Google Maps link', true);
  check('the map picture loads and has a height', !(await page.locator('.map-failed').count()) && (await page.locator('.map-canvas-box').boundingBox()).height > 200);
  check('the page fits the screen', await fits());
  await page.waitForTimeout(1500);
  await shot('list');

  // Two records at one place open as a list, not as one hidden under the other.
  await list.getByRole('button', { name: new RegExp(`${names.a}.*Scheduled`) }).click();
  const card = page.locator('.map-card');
  await card.getByText('From the Google Maps link').waitFor();
  check('a row opens its card, with where the place came from', await card.getByRole('link', { name: 'Directions' }).isVisible());
  await page.waitForTimeout(1200);
  await shot('card');
  await card.getByRole('button', { name: 'Close' }).click();
  const box = await page.locator('.map-canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await card.getByText('2 at this place').waitFor();
  check('records at one place open as a list', true);
  await card.getByRole('button', { name: new RegExp(names.a) }).first().click();
  await card.getByRole('link', { name: 'Open', exact: true }).waitFor();

  // Near me.
  await page.getByRole('button', { name: 'Near me' }).click();
  await list.getByText(/km away/).first().waitFor();
  check('near me lets go of the chosen record, so the circle is in view', !(await card.count()) && (await inMap('.map-me')));
  check('near me shows how far each one is', true);
  await page.waitForTimeout(800);
  await shot('near');
  await page.getByRole('button', { name: 'Show all' }).click();

  // Not on the map yet, then set by a pasted link and by pressing the map.
  await list.getByText('Not on the map yet (1)').click();
  await list.getByRole('button', { name: 'Set on map' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('canvas').waitFor();
  check('nothing can be saved before a place is chosen', await dialog.getByRole('button', { name: 'Save place' }).isDisabled());
  await dialog.getByLabel(/Google Maps link/).fill('https://maps.google.com/?q=Kothrud,Pune');
  await dialog.getByRole('button', { name: 'Use link' }).click();
  await dialog.getByText('does not say exactly where').waitFor();
  check('a link without a position is explained', true);
  await page.waitForTimeout(1500);
  const pick = await dialog.locator('.map-pick').boundingBox();
  await page.mouse.click(pick.x + pick.width / 2, pick.y + pick.height / 2);
  await dialog.locator('.maplibregl-marker').waitFor();
  await shot('set');
  check('the dialog fits the screen', await fits());
  await dialog.getByRole('button', { name: 'Save place' }).click();
  await dialog.waitFor({ state: 'detached' });
  await list.getByText('3 in this area').waitFor().catch(() => undefined);
  check('a pressed place is saved', (await call('GET', `/api/map/lead/${b.id}`)).position?.from === 'pin');

  // Kinds are switches kept in the address.
  await page.getByRole('button', { name: 'Site visits', exact: true }).click();
  await page.waitForURL(/kinds=lead/);
  check('the choice stays in the address', await list.getByText('Scheduled').first().waitFor({ state: 'detached' }).then(() => true, () => false));

  // From the records.
  await page.goto(`${APP}/app/site-visits/${v.id}`);
  const see = page.getByRole('link', { name: 'Show on map' });
  if (!(await see.first().isVisible().catch(() => false))) await page.getByRole('tab', { name: /details|about/i }).first().click().catch(() => undefined);
  await see.first().click();
  await card.getByText(names.a).waitFor();
  check('a visit opens itself on the map', page.url().includes(`at=visit:${v.id}`) || page.url().includes(`at=visit%3A${v.id}`));
  await page.goto(`${APP}/app/map?at=lead:${c.id}`);
  await card.getByText(names.c).waitFor();
  check('a closed lead still opens from its link', true);
  await page.goto(`${APP}/app/leads/${a.id}?tab=site`);
  await page.waitForTimeout(1500);
  await shot('lead');

  // The map picture is down: the list keeps working.
  await ctx.route('https://tiles.openfreemap.org/**', (r) => r.abort());
  await page.goto(`${APP}/app/map`);
  await page.getByText('The map can’t be shown right now').waitFor();
  await page.getByRole('textbox', { name: 'Search name or address' }).fill(names.a);
  await list.getByRole('button', { name: new RegExp(names.a) }).first().click();
  await card.getByRole('link', { name: 'Open', exact: true }).waitFor();
  check('without the map picture the list and card still work', true);
} catch (e) {
  check('the run finished', false, e.message.split('\n')[0]);
  await shot('stuck');
} finally {
  for (const p of made) await call('DELETE', p).catch(() => undefined);
  await browser.close();
}
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
