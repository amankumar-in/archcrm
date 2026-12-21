// Checks for the contractor snag link: a snag with a contractor and photo, Send to contractors gives a link, the
// contractor (no account) marks it fixed with a photo on a phone, and the team sees it ready to check.
// Usage: node e2e/snag-share-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: snag-share-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE, permissions: ['clipboard-read', 'clipboard-write'] });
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
// A tiny valid PNG.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const s = Date.now().toString().slice(-5);
let pr = null;
try {
  pr = (await call('POST', '/api/projects', { name: `E2E Snag flat ${s}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json.project;
  const vendor = (await call('POST', '/api/contacts', { type: 'vendor', name: `E2E Carpentry ${s}`, phone: `98773${s}` })).json.contact;
  await p.goto(`${APP}/app/projects/${pr.id}?tab=punch`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Add snag' }).first().click();
  const dialog = p.getByRole('dialog');
  await dialog.locator('#pn-title').fill('Wardrobe shutter gap');
  await dialog.locator('#pn-vendor').fill(vendor.name);
  await p.getByText(vendor.name, { exact: false }).last().click();
  await dialog.locator('input[type=file][aria-label="Photo of the snag"]').setInputFiles({ name: 'gap.png', mimeType: 'image/png', buffer: png });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'detached', timeout: 10000 });
  const item = (await call('GET', `/api/projects/${pr.id}/tools`)).json.punch.find((x) => x.title === 'Wardrobe shutter gap');
  check('the snag is saved with its contractor and photo', item?.vendorId === vendor.id && Boolean(item?.photoId));
  await p.getByRole('button', { name: 'Send to contractors' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Copy link' }).click();
  await p.getByText('Link copied').first().waitFor({ timeout: 8000 });
  const link = await p.evaluate(() => navigator.clipboard.readText());
  check('a contractor link is made', /\/snags\/[A-Za-z0-9_-]{20,}$/.test(link), link);
  const phone = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await phone.goto(link.replace(/^https?:\/\/[^/]+/, APP), { waitUntil: 'networkidle' });
  await phone.getByText('#1 Wardrobe shutter gap').waitFor({ timeout: 8000 });
  await phone.locator('input[type=file][aria-label="Photo of the fixed work #1"]').setInputFiles({ name: 'fixed.png', mimeType: 'image/png', buffer: png });
  await phone.locator(`#snag-note-${item.id}`).fill('Hinge adjusted');
  await phone.getByRole('button', { name: 'Mark fixed' }).click();
  await phone.getByText('Marked fixed; the team will check it.').waitFor({ timeout: 10000 });
  const after = (await call('GET', `/api/projects/${pr.id}/tools`)).json.punch.find((x) => x.id === item.id);
  check('the team sees it ready to check, with the photo and note', after?.status === 'ready_for_review' && Boolean(after?.fixPhotoId) && after?.fixedNote === 'Hinge adjusted', JSON.stringify({ status: after?.status }));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (pr) await call('DELETE', `/api/projects/${pr.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
