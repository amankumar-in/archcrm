// Checks for automations (plan section 4; HubSpot workflows): build one in Settings, then a new lead triggers it.
// Usage: node e2e/automations-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: automations-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, storageState: STATE });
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
await p.goto(`${APP}/app/settings/automations/new`, { waitUntil: 'networkidle' });
const stamp = Date.now().toString().slice(-6);
const name = `E2E auto ${stamp}`;
let autoId = null;
let leadId = null;
try {
  await p.locator('#auto-name').fill(name);
  // Only if: name contains the stamp, so it fires only for this check's lead.
  await p.getByRole('button', { name: 'Add condition' }).click();
  await p.getByLabel('Field', { exact: true }).first().click();
  await p.keyboard.type('Source');
  await p.keyboard.press('Enter');
  await p.getByLabel('Test', { exact: true }).click();
  await p.keyboard.type('is');
  await p.keyboard.press('Enter');
  await p.getByLabel('Value', { exact: true }).first().click();
  await p.keyboard.type('Referral');
  await p.keyboard.press('Enter');
  await p.getByLabel('Task title').fill(`E2E call {{name}} ${stamp}`);
  await p.getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(1500);
  check('saving opens the automation', /\/app\/settings\/automations\/[0-9a-f-]{36}/.test(p.url()), p.url());
  autoId = p.url().split('/').pop();
  const made = (await call('POST', '/api/leads', { name: `E2E Auto Lead ${stamp}`, phone: `96${stamp}44`, source: 'referral' })).json;
  leadId = made?.lead?.id;
  const tasks = (await call('GET', `/api/tasks?leadId=${leadId}`)).json?.tasks ?? [];
  check('a matching new lead gets the task', tasks.some((t) => t.title === `E2E call E2E Auto Lead ${stamp} ${stamp}`), tasks.map((t) => t.title).join(' | '));
  await p.reload({ waitUntil: 'networkidle' });
  check('the run shows in the history', (await p.locator('.auto-runs li').count()) === 1);
  await p.goto(`${APP}/app/settings/automations`, { waitUntil: 'networkidle' });
  check('the list shows it with one run', (await p.getByRole('row').filter({ hasText: name }).getByRole('cell').allInnerTexts()).some((x) => x.trim() === '1'));
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (autoId) await call('DELETE', `/api/automations/${autoId}`);
  if (leadId) {
    const tasks = (await call('GET', `/api/tasks?leadId=${leadId}`)).json?.tasks ?? [];
    for (const t of tasks) await call('DELETE', `/api/tasks/${t.id}`);
    await call('DELETE', `/api/leads/${leadId}`);
  }
  const e2e = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of e2e.filter((x) => x.name.startsWith('E2E '))) await call('DELETE', `/api/contacts/${c.id}`);
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
