// Checks for the first-response time limit: it is set in Settings, Lead assignment, and the leads list API says which
// leads are late. Usage: node e2e/response-limit-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: response-limit-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const before = (await call('GET', '/api/workspace')).json?.workspace?.leadResponseMinutes ?? null;
try {
  await p.goto(`${APP}/app/settings/lead-assignment`, { waitUntil: 'networkidle' });
  await p.locator('#response-limit').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name: '30 minutes' }).click();
  await p.waitForTimeout(1200);
  check('the limit is saved from Settings', (await call('GET', '/api/workspace')).json?.workspace?.leadResponseMinutes === 30);
  const list = (await call('GET', '/api/leads?status=all&pageSize=5')).json;
  check('the leads list says which leads are late', list.leads.every((l) => typeof l.responseLate === 'boolean'));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await call('PATCH', '/api/workspace', { leadResponseMinutes: before });
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
