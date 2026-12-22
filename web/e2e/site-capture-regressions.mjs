// Checks for site visit capture: add a window to a room, record a voice note (fake microphone), add a 360 photo,
// mark up a photo, and check in and out at two places (fake GPS) so the visit shows how far apart they were.
// The visit made for the check is deleted after.
// Usage: node e2e/site-capture-regressions.mjs <app-url> <api-url> <storage-state.json> [phone]
import { chromium } from 'playwright-core';

const [APP, API, STATE, MODE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: site-capture-regressions.mjs <app-url> <api-url> <storage-state.json>');
const phone = MODE === 'phone';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, storageState: STATE, permissions: ['geolocation', 'microphone'], geolocation: { latitude: 18.559, longitude: 73.7868 } });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });
const shot = (n) => p.screenshot({ path: `/private/tmp/claude-501/s/438793199791/scratchpad/site-${n}${phone ? '-phone' : ''}.png` });

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const v = (await call('POST', '/api/site-visits', { contactName: `Capture check ${Date.now()}`, scheduledAt: new Date(Date.now() + 10 * 60_000).toISOString() })).visit;
await call('POST', `/api/site-visits/${v.id}/rooms`, { name: 'Living', lengthFt: 16, widthFt: 12, heightFt: 10 });
await call('POST', `/api/site-visits/${v.id}/check-in`, { lat: 18.559, lng: 73.7868 });

await p.goto(`${APP}/app/site-visits/${v.id}`, { waitUntil: 'networkidle' });
const addBtn = p.getByRole('button', { name: '+ Add opening or fitting' });
await addBtn.waitFor({ timeout: 15000 }).catch(() => {});
check('each room offers Add opening or fitting', await addBtn.isVisible());
await addBtn.click();
await p.locator('[id^="ft-w-"]').fill('6');
await p.locator('[id^="ft-h-"]').fill('4');
await p.locator('[id^="ft-l-"]').fill("3'");
await p.getByRole('button', { name: 'Save', exact: true }).click();
const line = p.locator('.room-feature', { hasText: 'Window' });
await line.waitFor({ timeout: 10000 }).catch(() => {});
check('the window shows under the room with its size and sill', ((await line.textContent()) ?? '').includes('sill'), (await line.textContent()) ?? '');

// Voice note from the fake microphone.
await p.getByRole('button', { name: 'Voice note' }).click();
await p.getByText(/Recording…/).waitFor({ timeout: 10000 }).catch(() => {});
await p.waitForTimeout(2200);
await p.getByRole('button', { name: /Stop and save/ }).click();
await p.locator('.voice-item audio').waitFor({ timeout: 20000 }).catch(() => {});
check('a recorded voice note is saved with a player', (await p.locator('.voice-item audio').count()) === 1);

// A 360 photo and an ordinary photo, made as real images in the page.
const png = await p.evaluate(async () => {
  const c = document.createElement('canvas');
  c.width = 400; c.height = 200;
  const g = c.getContext('2d'); g.fillStyle = '#88aacc'; g.fillRect(0, 0, 400, 200); g.fillStyle = '#334'; g.fillRect(150, 60, 100, 80);
  return Array.from(new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer()));
});
await p.locator('input[accept="image/jpeg,image/png,image/webp"]').setInputFiles({ name: 'living-360.png', mimeType: 'image/png', buffer: Buffer.from(png) });
await p.locator('.media-badge', { hasText: '360°' }).waitFor({ timeout: 15000 }).catch(() => {});
check('a 360 photo shows a 360° badge', await p.locator('.media-badge', { hasText: '360°' }).isVisible());
await p.locator('input[accept="image/*,video/*"]').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: Buffer.from(png) });
await p.waitForTimeout(1500);
const thumbs = p.locator('.media-thumb');
await thumbs.nth(1).click();
await p.getByRole('button', { name: 'Mark up' }).click();
const canvas = p.locator('canvas.sketch-canvas');
await canvas.waitFor({ timeout: 15000 });
const box = await canvas.boundingBox();
await p.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
await p.mouse.down();
await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6, { steps: 8 });
await p.mouse.up();
await shot('sketch');
await p.getByRole('button', { name: 'Save marked-up copy' }).click();
await p.locator('.media-badge', { hasText: 'Marked up' }).waitFor({ timeout: 15000 }).catch(() => {});
check('the marked-up copy is saved beside the original', (await p.locator('.media-badge', { hasText: 'Marked up' }).count()) === 1 && (await thumbs.count()) === 3);

// Check out about 1.1 km away.
await ctx.setGeolocation({ latitude: 18.569, longitude: 73.7868 });
await p.getByRole('button', { name: 'Complete visit' }).first().click().catch(() => {});
const outcome = p.getByLabel(/What happened/);
await outcome.waitFor({ timeout: 10000 }).catch(() => {});
if (await outcome.isVisible()) {
  await outcome.fill('Measured the living room');
  await p.getByRole('dialog').getByRole('button', { name: /Complete/ }).last().click();
}
if (phone) await p.getByRole('tab', { name: 'About' }).click().catch(() => {});
await p.getByText(/Checked out .* from where they checked in/).waitFor({ timeout: 15000 }).catch(() => {});
await p.waitForTimeout(1500);
check('the Complete visit dialog closes', (await p.getByRole('dialog').count()) === 0, (await p.getByRole('dialog').allTextContents()).join(' / ').slice(0, 200));
check('the visit shows how far check-out was from check-in', await p.getByText(/Checked out 1\.\d km from where they checked in/).isVisible());
await shot('done');

await call('DELETE', `/api/site-visits/${v.id}`);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
