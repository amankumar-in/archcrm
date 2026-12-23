// Checks for the sales forecast and cost-per-lead reports: both open from Reports, spend is entered for a month and
// shows as cost per lead; a report made in the builder is saved, opened and deleted.
// Usage: node e2e/reports-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: reports-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
// A month far in the past, so the check never touches real spend.
const month = '2019-01';
try {
  await p.goto(`${APP}/app/reports?report=forecast&range=this_quarter`, { waitUntil: 'networkidle' });
  check('the sales forecast opens with its likely-to-win figure', (await p.getByText('Likely to win').count()) > 0);
  await p.goto(`${APP}/app/reports?report=acquisition&range=custom&from=${month}-01&to=${month}-31`, { waitUntil: 'networkidle' });
  check('the cost-per-lead report opens', (await p.getByRole('heading', { name: 'Cost per lead' }).count()) + (await p.getByText('Cost per lead').count()) > 0);
  await p.getByRole('button', { name: 'Enter spend' }).click();
  await p.getByRole('dialog').waitFor();
  await p.locator('#spend-month').fill(month);
  await p.locator('#spend-justdial').waitFor();
  await p.locator('#spend-justdial').fill('4500');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 8000 });
  await p.waitForTimeout(800);
  check('spend entered for a source shows in the report', (await p.getByText('₹4,500').count()) > 0);

  // Report builder: make a report, see it under My reports, delete it.
  const name = `E2E leads by source ${Date.now().toString().slice(-5)}`;
  await p.goto(`${APP}/app/reports?range=this_fy`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: '+ New report' }).click();
  await p.locator('#rb-name').fill(name);
  await p.waitForTimeout(1200);
  check('the builder previews the report as it is set up', (await p.getByText('Preview, this month').count()) > 0);
  await p.getByRole('button', { name: 'Save report' }).click();
  await p.getByRole('heading', { name }).waitFor({ timeout: 8000 });
  check('a saved report opens under My reports', (await p.getByRole('button', { name }).count()) > 0);
  await p.getByRole('button', { name: 'Delete report' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Delete report' }).click();
  await p.waitForTimeout(1000);
  check('deleting it removes it from My reports', (await p.getByRole('button', { name }).count()) === 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await call('PUT', '/api/marketing-spend', { month, items: [{ source: 'justdial', amount: 0 }] });
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
