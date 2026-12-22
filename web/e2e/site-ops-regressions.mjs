// Checks for a project's Materials and Labour tabs (Powerplay's site app): ask for material, approve it, turn it into a
// purchase order, and mark a day's labour with its wages.
// Usage: node e2e/site-ops-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: site-ops-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const project = (await call('POST', '/api/projects', { name: `E2E site ${stamp}`, clientName: 'E2E client' })).json?.project;
let poId = null;
try {
  await p.goto(`${APP}/app/projects/${project.id}?tab=materials`, { waitUntil: 'networkidle' });
  if (!(await p.getByRole('button', { name: 'Ask for material' }).count())) {
    await p.getByRole('button', { name: /More tabs|More/ }).first().click().catch(() => {});
    await p.getByRole('button', { name: 'Materials', exact: true }).click();
  }
  await p.getByRole('button', { name: 'Ask for material' }).click();
  await p.locator('#mr-item-0').fill(`E2E plywood ${stamp}`);
  await p.locator('#mr-qty-0').fill('12');
  await p.locator('#mr-unit-0').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name: 'sheet', exact: true }).click();
  await p.getByRole('button', { name: 'Send request' }).click();
  await p.getByText(`E2E plywood ${stamp} × 12 sheet`).waitFor({ timeout: 8000 });
  check('a material request from site shows on the project', true);
  await p.getByRole('button', { name: 'Approve' }).click();
  await p.getByRole('button', { name: 'Create purchase order' }).waitFor({ timeout: 8000 });
  check('the office approves it', true);
  await p.getByRole('button', { name: 'Create purchase order' }).click();
  await p.waitForURL(/\/app\/purchase\/[0-9a-f-]{36}/, { timeout: 10000 });
  poId = p.url().split('/').pop();
  check('ordering it opens the new purchase order with the requested line', (await p.getByText(`E2E plywood ${stamp}`).count()) > 0);

  await p.goto(`${APP}/app/projects/${project.id}?tab=labour`, { waitUntil: 'networkidle' });
  if (!(await p.getByRole('button', { name: 'Mark attendance' }).count())) await p.getByRole('button', { name: 'Labour', exact: true }).click();
  await p.getByRole('button', { name: 'Mark attendance' }).click();
  await p.locator('#lab-workers').fill('3');
  await p.locator('#lab-rate').fill('900');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByText('₹2,700.00').first().waitFor({ timeout: 8000 });
  check('a day of labour shows with its wages', true);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (poId) await call('POST', `/api/purchase-orders/${poId}/status`, { status: 'cancelled' });
  if (poId) await call('DELETE', `/api/purchase-orders/${poId}`);
  if (project) await call('DELETE', `/api/projects/${project.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
