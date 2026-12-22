// Checks for the modular kitchen planner: on a draft quotation, Plan kitchen with an L-shape of 10 ft and 8 ft walls
// fills units to fit, and Add to quotation puts base units, wall units and countertop lines under a Kitchen heading.
// Usage: node e2e/kitchen-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: kitchen-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
let pr = null;
let q = null;
try {
  pr = (await call('POST', '/api/projects', { name: `E2E Kitchen flat ${Date.now().toString().slice(-5)}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json.project;
  q = (await call('POST', '/api/quotations', { projectId: pr.id })).json.quotation;
  await p.goto(`${APP}/app/quotations/${q.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Plan kitchen' }).click();
  const d = p.getByRole('dialog');
  await d.locator('#kw-len-0').fill("10'");
  await d.locator('#kw-len-1').fill("8'");
  await d.getByText(/Base units [\d.]+ rft/).waitFor({ timeout: 8000 });
  const totals = await d.locator('.kitchen-totals').innerText();
  check('the plan fills both walls', /Base units 15\.\d rft/.test(totals), totals.split('\n')[1] ?? '');
  await d.getByRole('button', { name: 'Add to quotation' }).click();
  await d.waitFor({ state: 'detached', timeout: 8000 });
  await p.getByText('Kitchen added to the quotation').first().waitFor({ timeout: 8000 });
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
  const lineTexts = await p.evaluate(() => [...document.querySelectorAll('input, textarea')].map((x) => x.value).join(' | '));
  check('the lines show on the quotation', lineTexts.includes('Modular kitchen base units'), '');
  const resp = p.waitForResponse((r) => r.url().includes(`/api/quotations/${q.id}`) && r.request().method() === 'PUT', { timeout: 10000 });
  await p.getByRole('button', { name: 'Save draft' }).last().click();
  const r = await resp;
  if (r.status() >= 400) console.log('save', r.status(), (await r.text()).slice(0, 300));
  const got = (await call('GET', `/api/quotations/${q.id}`)).json;
  const items = got?.items ?? got?.quotation?.items ?? [];
  if (!items.length) console.log(JSON.stringify(Object.keys(got ?? {})));
  const kitchen = items.filter((i) => i.section === 'Kitchen').map((i) => i.material);
  check('base, wall and countertop lines are under Kitchen', ['Kitchen base units', 'Kitchen wall units', 'Kitchen countertop'].every((m) => kitchen.includes(m)), JSON.stringify(kitchen));
} catch (e) {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  check('flow finished', false, String(e).slice(0, 220));
} finally {
  if (q) await call('DELETE', `/api/quotations/${q.id}`);
  if (pr) await call('DELETE', `/api/projects/${pr.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
