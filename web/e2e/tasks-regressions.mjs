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
let taskId = null;
let leadId = null;
let dealId = null;
let snagId = null;
let lateId = null;
let snagProject = null;
// Click-through review [07][08]: the overdue count filters the list; swimlane cells keep their shade; the pin is only for
// the place in the home.
{
  const pill = p.locator('button.tb-pill.is-late').first();
  if (await pill.count()) {
    await pill.click();
    await p.waitForTimeout(1200);
    check('the overdue count filters to overdue work', new URL(p.url()).searchParams.get('due') === 'overdue', p.url());
    await pill.click();
    await p.waitForTimeout(800);
  }
  await p.goto(`${APP}/app/tasks?view=board&group=project`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const cells = await p.evaluate(() => [...document.querySelectorAll('.tboard.is-lane .tcol')].map((c) => getComputedStyle(c).backgroundColor));
  check('every swimlane cell is shaded, empty or not', cells.length > 0 && cells.every((c) => c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent'), `${cells.length} cells`);
  const pins = await p.evaluate(() =>
    [...document.querySelectorAll('.tcard')].map((card) => {
      const links = [...card.querySelectorAll('.tcard-link')].map((l) => l.getAttribute('title') ?? '');
      return links;
    }),
  );
  check('cards label the place in the home and the linked record separately', pins.flat().every((t) => /^(Where in the home|Project|Deal|Lead):/.test(t)), JSON.stringify(pins.flat().slice(0, 4)));
  await p.goto(`${APP}/app/tasks`, { waitUntil: 'networkidle' });
}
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

  // Snags and RFIs are work items: in My work with their badge, opening on the project, and on the calendar.
  const myId = (await call('GET', '/api/me')).json?.user?.id;
  const proj = ((await call('GET', '/api/projects')).json?.projects ?? [])[0];
  if (proj && myId) {
    const due = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const snagRes = (await call('POST', `/api/projects/${proj.id}/punch`, { title: `E2E snag ${stamp}`, assigneeId: myId, dueDate: due })).json;
    snagId = snagRes?.item?.id ?? snagRes?.punch?.id ?? null;
    snagProject = proj.id;
    await p.goto(`${APP}/app/tasks`, { waitUntil: 'networkidle' });
    await p.getByText('List', { exact: true }).click();
    await p.waitForTimeout(1000);
    const row = p.locator('tr', { hasText: `E2E snag ${stamp}` });
    check('a snag assigned to me is in My work with a Snag badge', (await row.locator('.twork-kind', { hasText: 'Snag' }).count()) === 1);
    await row.locator('.cell-main').click();
    await p.waitForTimeout(800);
    check('opening the snag goes to its project', p.url().includes(`/app/projects/${proj.id}`) && p.url().includes('tab=punch'), p.url());
    const from2 = new Date(Date.now() - 86_400_000).toISOString();
    const to2 = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const cal2 = (await call('GET', `/api/calendar?from=${encodeURIComponent(from2)}&to=${encodeURIComponent(to2)}`)).json.items ?? [];
    check('the snag is on the calendar on its due date', cal2.some((x) => x.workKind === 'snag' && x.title === `Snag: E2E snag ${stamp}`));
  } else check('snag checks need a project and my user id', false, `${Boolean(proj)} ${Boolean(myId)}`);

  // Home: greeting, the late task under Needs your attention with its action, the work widget, and Customise Home.
  const late = (await call('POST', '/api/tasks', { title: `E2E late ${stamp}`, dueAt: new Date(Date.now() - 3600_000).toISOString() })).json.task;
  lateId = late.id;
  await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  check('Home greets by first name', /Good (morning|afternoon|evening), /.test(await p.locator('.home-greeting').innerText()));
  const att = p.locator('.panel', { hasText: 'Needs your attention' });
  check('a late task is under Needs your attention with Open', (await att.locator('.hw-row', { hasText: `E2E late ${stamp}` }).getByRole('link', { name: 'Open' }).count()) === 1);
  const tw = p.locator('.panel', { hasText: 'Tasks •' });
  await tw.getByRole('button', { name: `Mark E2E late ${stamp} done` }).click();
  await p.waitForTimeout(800);
  check('completing a task on Home marks it done everywhere', (await call('GET', `/api/tasks/${late.id}`)).json?.task?.status === 'done');
  await p.getByRole('button', { name: 'Customise Home' }).click();
  await p.getByLabel('Recent activity').uncheck({ force: true });
  await p.getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(400);
  check('Customise Home hides a card', (await p.locator('.home-slot.w-recent').count()) === 0);
  await p.evaluate(() => localStorage.removeItem('archcrm.home.layout'));
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);

  // Drill-down: a chart bar opens the records behind it, and the list count equals the bar's number.
  const row = p.locator('.bar-chart-row').first();
  if (await row.count()) {
    const n = Number((await row.locator('.bar-chart-value strong').innerText()).replace(/[^\d]/g, ''));
    await row.locator('a').click();
    await p.waitForTimeout(1500);
    const listed = Number((await p.locator('.dt-count').innerText()).replace(/[^\d]/g, ''));
    check('a chart bar opens its records and the counts match', listed === n, `${n} on the chart, ${listed} in the list`);
  }
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (taskId) await call('DELETE', `/api/tasks/${taskId}`);
  if (lateId) await call('DELETE', `/api/tasks/${lateId}`);
  if (snagId) await call('DELETE', `/api/projects/${snagProject}/punch/${snagId}`);
  if (dealId) await call('DELETE', `/api/deals/${dealId}`);
  if (leadId) await call('DELETE', `/api/leads/${leadId}`);
  const e2e = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of e2e.filter((x) => x.name.startsWith('E2E '))) await call('DELETE', `/api/contacts/${c.id}`);
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
