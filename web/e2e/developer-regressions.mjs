// Checks for Settings, API and webhooks: a key is made and shown once, works from another system, and is revoked; a
// webhook is added (its secret shown once) and deleted.
// Usage: node e2e/developer-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium, request } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: developer-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE, permissions: ['clipboard-read', 'clipboard-write'] });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const name = `E2E key ${Date.now().toString().slice(-5)}`;
const outside = await request.newContext();
try {
  await p.goto(`${APP}/app/settings/developer`, { waitUntil: 'networkidle' });
  await p.locator('#key-name').fill(name);
  await p.getByRole('button', { name: 'Create key' }).click();
  const dialog = p.getByRole('dialog');
  await dialog.waitFor();
  const token = await dialog.locator('input').inputValue();
  check('a new key is shown once', token.startsWith('ak_'));
  await dialog.getByRole('button', { name: 'Done' }).click();
  const read = await outside.get(`${API}/api/leads`, { headers: { authorization: `Bearer ${token}` } });
  check('another system reads leads with the key', read.status() === 200, String(read.status()));
  const write = await outside.post(`${API}/api/leads`, { headers: { authorization: `Bearer ${token}` }, data: { name: 'x', phone: '9800000000', source: 'website' } });
  check('a read-only key cannot change records', write.status() === 403, String(write.status()));
  check('the list shows the key without the key itself', (await p.getByText(name).count()) > 0 && (await p.getByText(token).count()) === 0);
  const row = p.locator('.site-list-item', { hasText: name });
  await row.getByRole('button', { name: 'Revoke' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Revoke' }).click();
  await p.waitForTimeout(800);
  const after = await outside.get(`${API}/api/leads`, { headers: { authorization: `Bearer ${token}` } });
  check('a revoked key stops working', after.status() === 401, String(after.status()));

  const url = `https://example.com/archcrm-e2e-${Date.now().toString().slice(-5)}`;
  await p.locator('#hook-url').fill(url);
  await p.getByRole('button', { name: 'Add webhook' }).click();
  await p.getByRole('dialog').waitFor();
  check('a new webhook shows its signing secret once', (await p.getByRole('dialog').locator('input').inputValue()).length === 48);
  await p.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  const hook = p.locator('.site-list-item', { hasText: url });
  await hook.getByRole('button', { name: 'Delete' }).click();
  await p.waitForTimeout(800);
  check('deleting the webhook removes it', (await p.getByText(url).count()) === 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await outside.dispose();
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
