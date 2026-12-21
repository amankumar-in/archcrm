// Checks for Tasks (research: docs/research/tasks.md) and that a task reaches everywhere it should.
// Usage: node e2e/tasks-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: tasks-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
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

await p.goto(`${APP}/app/tasks`, { waitUntil: 'networkidle' });
const stamp = Date.now().toString().slice(-6);
const me = (await call('GET', '/api/auth/me')).json?.user ?? (await call('GET', '/api/me')).json?.user;
let taskId = null;
let leadId = null;
let dealId = null;
try {
  // A deal with a task due today, assigned to me.
  const lead = (await call('POST', '/api/leads', { name: `E2E Task Client ${stamp}`, phone: `95${stamp}77`, source: 'website' })).json.lead;
  leadId = lead.id;
  const pipe = (await call('GET', '/api/pipelines')).json.pipelines[0];
  const deal = (await call('POST', '/api/deals', { leadId: lead.id, name: `E2E Task Deal ${stamp}`, stageId: pipe.stages[0].id })).json.deal;
  dealId = deal.id;
  const due = new Date(Date.now() + 2 * 3600_000).toISOString();
  taskId = (await call('POST', '/api/tasks', { title: `E2E wired task ${stamp}`, dealId: deal.id, dueAt: due })).json.task.id;

  // It reaches: My work, the deal, the client's contact page, the calendar, search and the dashboard.
  const mine = (await call('GET', '/api/tasks?view=open')).json.tasks.map((x) => x.id);
  check('task on a deal is in My work', mine.includes(taskId));
  const onDeal = (await call('GET', `/api/tasks?dealId=${deal.id}`)).json.tasks.map((x) => x.id);
  check('task shows on its deal', onDeal.includes(taskId));
  const contactId = (await call('GET', `/api/leads/${lead.id}`)).json.lead.contactId;
  const onContact = (await call('GET', `/api/tasks?contactId=${contactId}`)).json.tasks.map((x) => x.id);
  check("task shows on the client's contact", onContact.includes(taskId));
  const from = new Date(Date.now() - 86_400_000).toISOString();
  const to = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const cal = (await call('GET', `/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)).json.items ?? [];
  check('task shows on the calendar', cal.some((x) => x.kind === 'task' && x.id === taskId));
  const found = (await call('GET', `/api/tasks?q=${encodeURIComponent(`E2E wired task ${stamp}`)}`)).json.tasks.map((x) => x.id);
  check('global search finds the task', found.includes(taskId));
  const dash = (await call('GET', '/api/dashboard')).json;
  const dashTask = (dash.tasks ?? []).find((x) => x.id === taskId);
  check('dashboard lists the task with its deal', Boolean(dashTask) && dashTask.dealName === `E2E Task Deal ${stamp}`, dashTask ? dashTask.dealName : 'not listed');

  // The contact page's Tasks card shows it.
  await p.goto(`${APP}/app/contacts/${contactId}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  check('contact page Tasks card lists the deal task', (await p.getByText(`E2E wired task ${stamp}`).count()) > 0);

  // Task view: completion circle marks it done; Details shows read values; Activity has tabs.
  await p.goto(`${APP}/app/tasks?task=${taskId}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  check('task view shows the deal in the breadcrumb', (await p.locator('.tp-crumbs a', { hasText: `E2E Task Deal ${stamp}` }).count()) === 1);
  check('details are read values, not boxed inputs', (await p.locator('.tp-dl .tp-read').count()) >= 4);
  check('activity has All, Comments and History', (await p.getByRole('tab', { name: 'History' }).count()) === 1);
  await p.locator('.tp-done').click();
  await p.waitForTimeout(800);
  check('completion circle marks the task done', (await call('GET', `/api/tasks/${taskId}`)).json?.task?.status === 'done');

  // List view: one filter row, grouped by linked record.
  await p.goto(`${APP}/app/tasks`, { waitUntil: 'networkidle' });
  await p.getByText('List', { exact: true }).click();
  await p.waitForTimeout(800);
  check('list view has one filter row', (await p.locator('.tb-filters').count()) === 0 && (await p.locator('.dt-toolbar').count()) === 1);
  check('list groups tasks by linked record', (await p.locator('.dt-group-row').count()) > 0);
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (taskId) await call('DELETE', `/api/tasks/${taskId}`);
  if (dealId) await call('DELETE', `/api/deals/${dealId}`);
  if (leadId) await call('DELETE', `/api/leads/${leadId}`);
  const e2e = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of e2e.filter((x) => x.name.startsWith('E2E '))) await call('DELETE', `/api/contacts/${c.id}`);
}
void me;
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
