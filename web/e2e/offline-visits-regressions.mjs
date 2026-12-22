// Checks for site visits with no signal: work is kept on the phone, survives closing the app, is sent once, and a
// change by someone else is asked about. Needs a built app (the service worker opens it offline), for example
// `vite build` then `vite preview`. The visits made for the check are deleted after.
// Usage: node e2e/offline-visits-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [shots-dir]
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, request } from 'playwright-core';

const [APP, API, STATE, MODE = 'phone', SHOTS] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: offline-visits-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]');
const phone = MODE === 'phone';
const state = JSON.parse(readFileSync(STATE, 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'archcrm-offline-'));
const results = [];
let current = null;
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** The app on a phone. Closing it and opening it again uses the same storage, as a real phone does. */
const openApp = async (offline = false) => {
  const ctx = await chromium.launchPersistentContext(dir, {
    channel: 'chrome', viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, isMobile: phone, hasTouch: phone,
    permissions: ['geolocation', 'microphone'], geolocation: { latitude: 18.559, longitude: 73.7868 }, colorScheme: 'light',
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  });
  if (offline) await ctx.setOffline(true);
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  page.setDefaultTimeout(15_000);
  current = page;
  page.on('pageerror', (e) => check('no script errors', false, e.message));
  return { ctx, page };
};

// Someone else in the firm, on another device.
const other = await request.newContext({ storageState: STATE, extraHTTPHeaders: { origin: APP } });
const wsId = state.origins.flatMap((o) => o.localStorage).find((x) => x.name === 'archcrm.workspaceId')?.value ?? (await (await other.get(`${API}/api/me`)).json()).workspaces[0].id;
const call = async (method, path, data) => {
  const r = await other.fetch(`${API}${path}`, { method, data, headers: { 'x-workspace-id': wsId } });
  return r.status() === 204 ? null : r.json();
};
const me = (await call('GET', '/api/me')).user;
const makeVisit = async (name) => (await call('POST', '/api/site-visits', { contactName: name, scheduledAt: new Date(Date.now() + 5 * 60_000).toISOString(), assignedTo: me.id })).visit;
const stamp = Date.now().toString().slice(-6);
const v = await makeVisit(`Offline check ${stamp}`);
const v2 = await makeVisit(`Deleted check ${stamp}`);
const hall = (await call('POST', `/api/site-visits/${v.id}/rooms`, { name: 'Hall', lengthFt: 16, widthFt: 12, heightFt: 10 })).room;
const get = () => call('GET', `/api/site-visits/${v.id}`);
const media = async () => (await call('GET', `/api/site-visits/${v.id}/media`)).media;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

try {
  let { ctx, page } = await openApp();
  await ctx.addCookies(state.cookies);
  await page.goto(`${APP}/login`);
  await page.evaluate((id) => localStorage.setItem('archcrm.workspaceId', id), wsId);
  await page.goto(`${APP}/app`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // Today's visits are saved by themselves: this one is never opened with a signal.
  await page.waitForResponse((r) => r.url().includes(`/api/site-visits/${v.id}/media`), { timeout: 40_000 });
  await page.waitForTimeout(3000);
  await page.goto(`${APP}/app`);
  await page.waitForTimeout(3500);

  await ctx.setOffline(true);
  await page.goto(`${APP}/app/site-visits/${v.id}`);
  const shot = async (n) => {
    if (!SHOTS) return;
    await current.waitForTimeout(600);
    await current.screenshot({ path: `${SHOTS}/offline-${n}-${MODE}.png` });
  };
  await page.getByRole('heading', { name: new RegExp(`Offline check ${stamp}`) }).waitFor();
  check('today’s visit opens with no signal', true);
  check('the bar says there is no signal', await page.getByText(/^No signal/).isVisible());

  const pressed = Date.now();
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await page.locator('.hs-name', { hasText: 'Checked in' }).waitFor();
  check('check-in works with no signal', await page.locator('.hs-name .send-mark', { hasText: 'Waiting to send' }).isVisible());

  await page.getByRole('button', { name: 'Add room' }).click();
  await page.locator('#room-name-new').fill('Kitchen');
  await page.locator('#room-l-new').fill("10'6");
  await page.locator('#room-w-new').fill('8');
  await page.locator('.room-form').getByRole('button', { name: 'Save', exact: true }).click();
  const row = (name) => page.locator('tr', { has: page.locator('td.strong', { hasText: name }) });
  await row('Kitchen').waitFor();
  check('a new room shows at once, marked as waiting', (await row('Kitchen').textContent()).includes('Waiting to send'));

  const features = page.locator('.room-features[aria-label="Openings and fittings in Kitchen"]');
  await features.getByRole('button', { name: '+ Add opening or fitting' }).click();
  await features.locator('[id^="ft-w-"]').fill('4');
  await features.locator('[id^="ft-h-"]').fill('3');
  await features.getByRole('button', { name: 'Save', exact: true }).click();
  await features.locator('.room-feature', { hasText: 'Window' }).waitFor();
  check('a window can be added to a room that is not sent yet', true);

  await row('Hall').getByRole('button', { name: 'Edit' }).click();
  await page.locator(`#room-w-${hall.id}`).fill('11.5');
  await page.locator(`#room-l-${hall.id}`).fill('17');
  await page.locator('.room-form').getByRole('button', { name: 'Save', exact: true }).click();
  await row('Hall').getByText('11').first().waitFor();

  await page.locator('#visit-note').fill('Seepage on wall 2');
  await page.getByRole('button', { name: 'Add note' }).click();
  await page.locator('.visit-note', { hasText: 'Seepage on wall 2' }).waitFor();

  await page.locator('input[accept="image/*,video/*"]').setInputFiles([1, 2].map((n) => ({ name: `wall-${n}.png`, mimeType: 'image/png', buffer: png })));
  await page.locator('.media-thumb .media-state').nth(1).waitFor();
  check('photos show from the phone while they wait', await page.locator('.media-thumb img').first().evaluate(async (i) => { await i.decode(); return i.src.startsWith('blob:') && i.naturalWidth > 0; }));
  await page.getByRole('button', { name: 'Voice note' }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Stop and save/ }).click();
  await page.locator('.voice-item', { hasText: 'Waiting to send' }).waitFor();
  // A second recording is cut off by closing the app.
  await page.getByRole('button', { name: 'Voice note' }).click();
  await page.waitForTimeout(7500);
  await shot('captured');

  const before = await get();
  check('nothing was sent while there was no signal', before.visit.status === 'scheduled' && before.rooms.length === 1);
  await ctx.close();

  // Meanwhile someone else changes the same room, and deletes the other visit.
  await call('PATCH', `/api/site-visits/${v.id}/rooms/${hall.id}`, { widthFt: 13, heightFt: 9.5 });

  ({ ctx, page } = await openApp(true));
  await page.goto(`${APP}/app/site-visits/${v.id}`);
  await row('Kitchen').waitFor();
  await page.locator('.voice-item').nth(1).waitFor();
  check('after closing and opening the app with no signal, everything is still there', (await page.locator('.media-thumb').count()) === 2 && (await page.locator('.visit-note').count()) === 1 && (await page.locator('.hs-name', { hasText: 'Checked in' }).count()) === 1);
  check('a voice note cut off by closing the app is kept', (await page.locator('.voice-item').count()) === 2);
  await page.goto(`${APP}/app/site-visits/${v2.id}`);
  await page.locator('#visit-note').fill('Note on a deleted visit');
  await page.getByRole('button', { name: 'Add note' }).click();
  await page.locator('.visit-note').waitFor();
  await call('DELETE', `/api/site-visits/${v2.id}`);
  await page.locator('.offline-bar').getByRole('button', { name: 'View' }).click();
  await page.locator('.waiting-item').first().waitFor();
  check('the waiting list names what is waiting', (await page.locator('.waiting-list').textContent()).includes('New room: Kitchen'), `${await page.locator('.waiting-item').count()} items`);
  await shot('list');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).last().click();

  // The signal is back, but the first note's answer is lost after ArchCRM saved it.
  let lost = 0;
  await page.route(`**/api/site-visits/${v.id}/notes`, async (route) => {
    if (route.request().method() === 'POST' && !lost++) {
      await route.fetch();
      return route.abort('connectionreset');
    }
    return route.continue();
  });
  await page.goto(`${APP}/app/site-visits/${v.id}`);
  await ctx.setOffline(false);
  await page.waitForFunction(() => document.querySelector('.offline-bar')?.textContent.startsWith('2 changes were not sent'), null, { timeout: 60_000 });
  // The rest go on being sent while those two wait for the person.
  for (let i = 0; i < 40 && ((await media()).length < 4 || !(await get()).notes.length); i++) await page.waitForTimeout(500);
  await page.waitForTimeout(6000);
  const after = await get();
  const files = await media();
  check('everything is saved once', after.rooms.length === 2 && after.rooms.find((r) => r.name === 'Kitchen')?.features.length === 1 && files.filter((m) => m.kind === 'photo').length === 2 && files.filter((m) => m.kind === 'audio').length === 2, `${after.rooms.length} rooms, ${files.length} files`);
  check('a note whose answer was lost is not saved twice', lost >= 2 && after.notes.length === 1, `sent ${lost} times, ${after.notes.length} saved`);
  const off = Math.abs(Date.parse(after.visit.checkInAt) - pressed);
  check('the check-in time is when the button was pressed', off < 12_000 && after.visit.checkInLat != null, `${Math.round(off / 1000)} s apart`);

  await row('Hall').getByRole('button', { name: 'Changed by someone else' }).waitFor();
  check('a size someone else also changed is not overwritten', after.rooms.find((r) => r.id === hall.id).widthFt === 13);
  await row('Hall').getByRole('button', { name: 'Changed by someone else' }).click();
  const clash = page.locator('.waiting-item', { hasText: 'Hall' });
  check('both values are shown', /11′ 6″|11' 6"|11′6″|11'6/.test(await clash.locator('.waiting-diff').textContent()) && /13/.test(await clash.locator('.waiting-diff').textContent()), await clash.locator('.waiting-diff').textContent());
  await shot('conflict');
  await clash.getByRole('button', { name: 'Keep mine' }).click();
  await clash.waitFor({ state: 'detached' });
  const kept = (await get()).rooms.find((r) => r.id === hall.id);
  check('Keep mine saves my sizes and leaves the height they changed', kept.widthFt === 11.5 && kept.lengthFt === 17 && kept.heightFt === 9.5, JSON.stringify([kept.lengthFt, kept.widthFt, kept.heightFt]));

  const refused = page.locator('.waiting-item', { hasText: 'Note on a deleted visit' });
  check('a refused change stays with its reason', (await refused.textContent()).includes('was deleted'));
  await refused.getByRole('button', { name: 'Delete', exact: true }).click();
  await refused.getByRole('button', { name: 'Delete from this device' }).click();
  await refused.waitFor({ state: 'detached' });
  await page.getByText('Everything is sent.').waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).last().click();
  await page.waitForTimeout(1500);
  check('the bar goes away once everything is sent', (await page.locator('.offline-bar').count()) === 0);

  // With a signal, saving feels the same as before.
  await page.locator('#visit-note').fill('Saved with a signal');
  await page.getByRole('button', { name: 'Add note' }).click();
  await page.locator('.visit-note', { hasText: 'Saved with a signal' }).waitFor();
  await page.waitForTimeout(1500);
  check('a note saved with a signal is sent at once', (await get()).notes.length === 2 && (await page.locator('.send-mark').count()) === 0);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(500);
  await shot('sent-dark');

  // Logging out with work waiting asks first.
  await ctx.setOffline(true);
  await page.locator('#visit-note').fill('Still here');
  await page.getByRole('button', { name: 'Add note' }).click();
  await page.locator('.visit-note', { hasText: 'Still here' }).waitFor();
  // The message at the foot of the page covers the menu on a phone until it goes.
  await page.waitForTimeout(9000);
  if (phone) {
    await page.getByRole('button', { name: /menu|more/i }).last().click();
  } else await page.getByRole('button', { name: /profile|account/i }).first().click();
  await page.getByText('Log out', { exact: true }).last().click();
  check('logging out warns about work that is not sent', await page.getByText('Some work is not sent yet').waitFor().then(() => true, () => false));
  await shot('signout');
  await ctx.close();
} catch (e) {
  if (SHOTS) await current?.screenshot({ path: `${SHOTS}/offline-failed-${MODE}.png` }).catch(() => {});
  check('the run finished', false, String(e).slice(0, 600));
} finally {
  await call('DELETE', `/api/site-visits/${v.id}`).catch(() => {});
  await call('DELETE', `/api/site-visits/${v2.id}`).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
}
console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
