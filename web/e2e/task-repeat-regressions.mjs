// Checks for repeating tasks and reminders: set Repeat and Reminder in the task panel, the card shows the repeat
// icon, and finishing it makes the next one a week later with the same reminder. Tasks made here are deleted after.
// Usage: node e2e/task-repeat-regressions.mjs <app-url> <api-url> <storage-state.json> [phone]
import { chromium } from 'playwright-core';

const [APP, API, STATE, MODE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: task-repeat-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: MODE === 'phone' ? { width: 390, height: 844 } : { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });
const stamp = Date.now();
const title = `Weekly site walk ${stamp}`;

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const me = (await call('GET', '/api/me')).user.id;
const due = new Date(Date.now() + 2 * 86_400_000);
const t = (await call('POST', '/api/tasks', { title, assignedTo: me, dueAt: due.toISOString() })).task;

await p.goto(`${APP}/app/tasks?task=${t.id}`, { waitUntil: 'networkidle' });
const repeat = p.getByLabel('Repeat', { exact: true });
await repeat.waitFor({ timeout: 15000 }).catch(() => {});
check('the task panel has Repeat', await repeat.isVisible());
await repeat.click();
await p.locator('.modal-select__option', { hasText: /^Every week$/ }).click();
await p.getByText('When it is done, the next one is made with the next due date.').waitFor({ timeout: 10000 }).catch(() => {});
await p.getByLabel('Reminder', { exact: true }).click();
await p.locator('.modal-select__option', { hasText: '1 hour before' }).click();
await p.waitForTimeout(1500);
const saved = (await call('GET', `/api/tasks/${t.id}`)).task;
check('the field shows Every week', (await p.locator('.modal-select__single-value', { hasText: 'Every week' }).count()) > 0);
check('Repeat and Reminder are saved', saved.recurrence?.every === 'week' && saved.remindBefore === 60, JSON.stringify({ r: saved.recurrence, m: saved.remindBefore }));
await p.screenshot({ path: `/private/tmp/claude-501/s/438793199791/scratchpad/repeat${MODE === 'phone' ? '-phone' : ''}.png` });
await p.keyboard.press('Escape');

await p.goto(`${APP}/app/tasks?view=board`, { waitUntil: 'networkidle' });
const card = p.locator('.tcard', { hasText: title }).first();
await card.waitFor({ timeout: 15000 }).catch(() => {});
check('the card shows it repeats', (await card.getByRole('img', { name: 'Repeats' }).count()) > 0 || (await card.locator('[title="Repeats"]').count()) > 0);

await call('PATCH', `/api/tasks/${t.id}`, { status: 'done' });
const board = (await call('GET', '/api/task-board?scope=all')).tasks.filter((x) => x.title === title && x.status === 'open');
check('finishing it makes the next one', board.length === 1);
const next = board[0] ? (await call('GET', `/api/tasks/${board[0].id}`)).task : null;
check('a week later, with the same reminder', next && Math.round((Date.parse(next.dueAt) - due.getTime()) / 86_400_000) === 7 && next.remindBefore === 60, JSON.stringify(next?.dueAt));

for (const x of (await call('GET', '/api/task-board?scope=all&doneDays=30')).tasks.filter((x) => x.title === title)) await call('DELETE', `/api/tasks/${x.id}`);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
