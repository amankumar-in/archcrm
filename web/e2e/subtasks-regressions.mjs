// Checks for subtasks: added from a task's panel with a person, shown with progress, and opened with the parent in the
// breadcrumb. Usage: node e2e/subtasks-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: subtasks-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const stamp = Date.now().toString().slice(-5);
const parent = (await call('POST', '/api/tasks', { title: `E2E parent ${stamp}` })).json?.task;
let subId = null;
try {
  await p.goto(`${APP}/app/tasks?task=${parent.id}`, { waitUntil: 'networkidle' });
  await p.getByPlaceholder('Add a subtask').fill(`E2E sub ${stamp}`);
  await p.getByRole('button', { name: 'Add', exact: true }).click();
  await p.getByText(/Subtasks · 0 of 1 done/).waitFor({ timeout: 8000 });
  check('a subtask is added with progress shown', true);
  subId = (await call('GET', `/api/tasks/${parent.id}`)).json.subtasks[0]?.id;
  await p.locator('.tcheck li', { hasText: `E2E sub ${stamp}` }).getByRole('button', { name: 'Open' }).click();
  await p.waitForURL(new RegExp(`task=${subId}`), { timeout: 8000 });
  await p.waitForTimeout(800);
  check('opening it shows the parent in the breadcrumb', (await p.locator('.tp-crumbs a', { hasText: `T-${parent.number}` }).count()) > 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (parent) await call('DELETE', `/api/tasks/${parent.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
