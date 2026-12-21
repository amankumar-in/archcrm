// Regression: saving a view on the Bills list did nothing (the server refused the list). Add view, name it, save,
// and the view tab appears and is kept.
// Usage: node e2e/money-views-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: money-views-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const name = `E2E bills view ${Date.now().toString().slice(-5)}`;
try {
  await p.goto(`${APP}/app/purchase/bills`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Add view' }).click();
  await p.getByRole('textbox', { name: 'View name' }).fill(name);
  await p.getByRole('textbox', { name: 'View name' }).press('Enter');
  await p.getByRole('tab', { name }).waitFor({ timeout: 8000 });
  const views = (await call('GET', '/api/views?module=purchase-bills')).json?.views ?? [];
  check('the view is saved on the Bills list', views.some((v) => v.name === name));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  const views = (await call('GET', '/api/views?module=purchase-bills')).json?.views ?? [];
  for (const v of views.filter((x) => x.name === name)) await call('DELETE', `/api/views/${v.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
