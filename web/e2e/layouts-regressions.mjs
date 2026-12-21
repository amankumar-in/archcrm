// Checks for page layouts per role: in Settings, Page layouts, untick Budget for the signed-in person's role on
// leads; a lead page then has no Budget row, and ticking it again brings it back.
// Usage: node e2e/layouts-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: layouts-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const me = (await call('GET', '/api/me')).json;
const roleKey = me?.role?.key ?? 'owner';
const before = (await call('GET', '/api/layouts?object=lead')).json?.layouts?.find((l) => l.roleKey === roleKey)?.hidden ?? [];
const lead = ((await call('GET', '/api/leads?pageSize=1')).json?.leads ?? [])[0];
const budgetRow = () => p.locator('.hs-props dt', { hasText: /^Budget$/ });
try {
  await p.goto(`${APP}/app/settings/layouts`, { waitUntil: 'networkidle' });
  await p.locator('#layout-role').focus();
  await p.keyboard.press('ArrowDown');
  await p.locator('.react-select__option, [class*="option"]', { hasText: new RegExp(`^${me?.role?.name ?? 'Owner'}$`) }).first().click();
  await p.getByLabel('Budget', { exact: true }).click({ force: true });
  await p.getByRole('button', { name: 'Save' }).click();
  await p.getByText(/Layout saved for/).first().waitFor({ timeout: 8000 });
  await p.goto(`${APP}/app/leads/${lead.id}`, { waitUntil: 'networkidle' });
  await p.locator('.hs-props').first().waitFor({ timeout: 8000 });
  check('the lead page has no Budget row', (await budgetRow().count()) === 0);
  await call('PUT', `/api/layouts/lead/${roleKey}`, { hidden: before });
  await p.reload({ waitUntil: 'networkidle' });
  await p.locator('.hs-props').first().waitFor({ timeout: 8000 });
  check('putting it back shows Budget again', (await budgetRow().count()) > 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 220));
} finally {
  await call('PUT', `/api/layouts/lead/${roleKey}`, { hidden: before });
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
