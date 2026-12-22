// Checks for the Summary card on a lead, a deal and a project: written from the record's notes, says when it is
// behind them, and each next step makes one task. Uses the server's AI key. The records made are archived after.
// Usage: node e2e/ai-summary-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [shots-dir]
import { readFileSync } from 'node:fs';
import { chromium, request } from 'playwright-core';

const [APP, API, STATE, MODE = 'phone', SHOTS] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: ai-summary-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]');
const phone = MODE === 'phone';
const state = JSON.parse(readFileSync(STATE, 'utf8'));
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const api = await request.newContext({ storageState: STATE, extraHTTPHeaders: { origin: APP } });
const wsId = state.origins.flatMap((o) => o.localStorage).find((x) => x.name === 'archcrm.workspaceId')?.value ?? (await (await api.get(`${API}/api/me`)).json()).workspaces[0].id;
const call = async (method, path, data) => {
  const r = await api.fetch(`${API}${path}`, { method, data, headers: { 'x-workspace-id': wsId } });
  if (!r.ok()) throw new Error(`${method} ${path}: ${r.status()} ${(await r.text()).slice(0, 200)}`);
  return r.status() === 204 ? null : r.json();
};
const stamp = Date.now().toString().slice(-6);
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ storageState: STATE, viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: 'light' });
await ctx.addInitScript((id) => localStorage.setItem('archcrm.workspaceId', id), wsId);
const page = await ctx.newPage();
page.setDefaultTimeout(20_000);
page.on('pageerror', (e) => check('no script errors', false, e.message));
const card = page.locator('.summary-card');
const shot = async (n) => SHOTS && card.screenshot({ path: `${SHOTS}/summary-${n}-${MODE}.png` });
let lead;
let project;
try {
  lead = (await call('POST', '/api/leads', { name: `Summary check ${stamp}`, phone: `98${stamp}12`.padEnd(10, '0'), source: 'referral' })).lead;
  await page.goto(`${APP}/app/leads/${lead.id}`);
  await card.getByText('Nothing to summarise yet').waitFor();
  check('a lead with no notes says what to add', (await card.getByRole('button').count()) === 0);
  await call('POST', `/api/leads/${lead.id}/activities`, { type: 'call', outcome: 'connected', body: 'Wants a white modular kitchen and two wardrobes in the 3BHK. Budget around 8 lakh. Quotation chahiye by Friday. Worried about seepage on the sink wall, wants us to check it before work starts. Call back on 98200 33333.' });
  await page.reload();
  await card.getByRole('button', { name: 'Summarise' }).click();
  await card.locator('.summary-text').waitFor({ timeout: 50_000 });
  const text = await card.textContent();
  check('the summary comes from the notes', /kitchen/i.test(text) && /8/.test(text) && !/98200/.test(text), (await card.locator('.summary-text').textContent()).slice(0, 160));
  const steps = card.locator('.tool-row');
  const count = await steps.count();
  check('it suggests next steps', count > 0 && count <= 4, `${count} steps`);
  const title = await steps.first().locator('.summary-step').textContent();
  const tasks = async () => (await call('GET', `/api/tasks?leadId=${lead.id}`)).tasks;
  check('no task is made before a person adds one', (await tasks()).length === 0);
  await shot('lead');
  await steps.first().getByRole('button', { name: 'Add task' }).dblclick();
  await steps.first().getByText('Task added').waitFor();
  const made = await tasks();
  check('adding a step makes one task on this lead', made.length === 1 && made[0].title === title, title);
  if (count > 1) {
    await steps.nth(1).getByRole('button', { name: 'Skip' }).click();
    await page.waitForFunction((n) => document.querySelectorAll('.summary-card .tool-row').length === n, count - 1);
    check('a skipped step goes away', true);
  }
  check('the card fits the screen', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await call('POST', `/api/leads/${lead.id}/activities`, { type: 'note', body: 'They now want the utility area done too.' });
  await page.reload();
  await card.getByText('1 new note since this was written.').waitFor();
  check('it says when a new note has come in', await card.getByRole('button', { name: 'Update summary' }).isVisible());
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(500);
  await shot('lead-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await card.getByRole('button', { name: 'Update summary' }).click();
  await card.getByRole('button', { name: 'Write again' }).waitFor({ timeout: 50_000 });
  check('after an update the added step stays, once', (await steps.filter({ hasText: title }).count()) === 1);
  await steps.first().getByRole('link', { name: /^T-/ }).click();
  await page.getByText(title).first().waitFor();
  check('the added step opens its task', page.url().includes('task='));

  const deal = (await call('POST', `/api/leads/${lead.id}/convert`, {})).deal;
  await page.goto(`${APP}/app/pipeline/${deal.id}`);
  await card.getByRole('button', { name: 'Summarise' }).click();
  await card.locator('.summary-text').waitFor({ timeout: 50_000 });
  check('a deal is summarised with its lead’s notes', /kitchen/i.test(await card.textContent()));
  await shot('deal');

  project = (await call('POST', '/api/projects', { name: `Summary check ${stamp}`, clientName: 'Summary check', dealId: deal.id })).project;
  const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  await call('POST', `/api/projects/${project.id}/reports`, { reportDate: day, workDone: 'Base cabinets fixed on the sink wall', manpower: [{ trade: 'Carpenter', count: 2 }], issues: 'Hob cutout size not received from the client', nextPlan: 'Fix wall cabinets' });
  await page.goto(`${APP}/app/projects/${project.id}`);
  await card.getByRole('button', { name: 'Summarise' }).click();
  await card.locator('.summary-text').waitFor({ timeout: 50_000 });
  check('a project is summarised from its site reports', /hob|cabinet/i.test(await card.textContent()));
  await shot('project');
} catch (e) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/summary-failed-${MODE}.png` }).catch(() => {});
  check('the run finished', false, String(e).slice(0, 500));
} finally {
  if (project) await call('DELETE', `/api/projects/${project.id}`).catch(() => {});
  if (lead) await call('DELETE', `/api/leads/${lead.id}`).catch(() => {});
  await browser.close();
}
console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
