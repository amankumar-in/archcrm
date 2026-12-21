// Checks for repeating expenses: ticking Repeat on a new expense makes a monthly repeating expense, listed above the
// expenses with its next date, and Stop stops it.
// Usage: node e2e/recurring-expense-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: recurring-expense-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const what = `E2E studio rent ${s}`;
let recId = null;
let expId = null;
try {
  await p.goto(`${APP}/app/purchase/expenses`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Record expense' }).first().click();
  await p.locator('#ex-what').fill(what);
  await p.locator('#ex-amt').fill('45000');
  await p.getByLabel('Repeat this expense (rent, salaries, software)').click({ force: true });
  await p.locator('#ex-repeat').waitFor({ timeout: 5000 });
  await p.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 10000 });
  const row = p.locator('li', { hasText: what });
  await row.waitFor({ timeout: 8000 });
  const text = await row.innerText();
  check('the repeating expense is listed monthly with its next date', /Every month/.test(text) && /Next on/.test(text), text.replace(/\n/g, ' | '));
  const list = (await call('GET', '/api/recurring-expenses')).json?.recurring ?? [];
  recId = list.find((r) => r.template.description === what)?.id ?? null;
  expId = ((await call('GET', '/api/expenses')).json?.expenses ?? []).find((e) => e.description === what)?.id ?? null;
  await row.getByRole('button', { name: 'Stop' }).click();
  await row.getByRole('button', { name: 'Restart' }).waitFor({ timeout: 8000 });
  check('Stop stops it', true);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (recId) await call('POST', `/api/recurring-expenses/${recId}/action`, { action: 'stop' });
  if (expId) await call('DELETE', `/api/expenses/${expId}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
