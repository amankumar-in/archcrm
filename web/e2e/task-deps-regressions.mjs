// Checks for task dependencies: add a task this one waits for from the panel, the card says Blocked on My work,
// the other task lists it under Blocks, and finishing the blocker clears Blocked. The two tasks are deleted after.
// Usage: node e2e/task-deps-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: task-deps-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const stamp = Date.now();
const me = (await call('GET', '/api/me'))?.user?.id ?? null;
const civil = (await call('POST', '/api/tasks', { title: `Finish false ceiling ${stamp}`, assignedTo: me })).task;
const paint = (await call('POST', '/api/tasks', { title: `Paint living room ${stamp}`, assignedTo: me })).task;

await p.goto(`${APP}/app/tasks?task=${paint.id}`, { waitUntil: 'networkidle' });
const add = p.getByLabel('Add a task this waits for');
await add.waitFor({ timeout: 15000 }).catch(() => {});
check('the task panel offers Add a task this waits for', await add.isVisible());
await add.fill(`Finish false ceiling ${stamp}`);
const opt = p.locator('.modal-select__option', { hasText: `Finish false ceiling ${stamp}` }).first();
await opt.waitFor({ timeout: 10000 }).catch(() => {});
await opt.click();
const warn = p.getByText('This task is waiting for 1 open task.');
await warn.waitFor({ timeout: 10000 }).catch(() => {});
check('the panel says the task is waiting for 1 open task', await warn.isVisible());
await p.keyboard.press('Escape');

await p.goto(`${APP}/app/tasks?view=board`, { waitUntil: 'networkidle' });
const card = p.locator('.tcard', { hasText: `Paint living room ${stamp}` }).first();
await card.waitFor({ timeout: 15000 }).catch(() => {});
check('the waiting card says Blocked on My work', (await card.locator('.tcard-blocked').count()) === 1, `cards ${await card.count()} text ${(await card.textContent().catch(() => ''))?.slice(0, 120)}`);
check('the blocking card does not', (await p.locator('.tcard', { hasText: `Finish false ceiling ${stamp}` }).count()) === 1 && (await p.locator('.tcard', { hasText: `Finish false ceiling ${stamp}` }).first().locator('.tcard-blocked').count()) === 0);

await p.goto(`${APP}/app/tasks?task=${civil.id}`, { waitUntil: 'networkidle' });
const blocks = p.locator('.tdep', { hasText: `Paint living room ${stamp}` });
await blocks.waitFor({ timeout: 10000 }).catch(() => {});
check('the blocking task lists the waiting one under Blocks', await blocks.isVisible());
await p.keyboard.press('Escape');

// The list shows it too.
await p.goto(`${APP}/app/tasks?view=list`, { waitUntil: 'networkidle' });
const lrow = p.locator('tr', { hasText: `Paint living room ${stamp}` }).first();
await lrow.waitFor({ timeout: 15000 }).catch(() => {});
check('the list shows Blocked beside the title', (await lrow.locator('.tcard-blocked').count()) === 1);

await call('PATCH', `/api/tasks/${civil.id}`, { status: 'done' });
await p.goto(`${APP}/app/tasks?view=board`, { waitUntil: 'networkidle' });
await card.waitFor({ timeout: 15000 }).catch(() => {});
check('finishing the blocker clears Blocked', (await card.count()) === 1 && (await card.locator('.tcard-blocked').count()) === 0);

await call('DELETE', `/api/tasks/${paint.id}`);
await call('DELETE', `/api/tasks/${civil.id}`);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
