// Checks for custom objects: Settings adds "Material sample" linked to projects, it appears in the menu, a record is
// added with a project and a custom field, its page opens, and the project shows it in its Material samples card.
// Usage: node e2e/custom-objects-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: custom-objects-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const s = Date.now().toString().slice(-5);
const label = `E2E Sample ${s}`;
let key = null;
let pr = null;
try {
  pr = (await call('POST', '/api/projects', { name: `E2E Objects flat ${s}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json.project;
  await p.goto(`${APP}/app/settings/objects`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Add object' }).click();
  await p.locator('#co-label').fill(label);
  await p.locator('#co-plural').fill(`${label}s`);
  await p.getByRole('button', { name: 'Save' }).click();
  await p.getByRole('button', { name: `${label}s` }).waitFor({ timeout: 8000 });
  key = ((await call('GET', '/api/custom-objects')).json?.objects ?? []).find((o) => o.label === label)?.key;
  check('the object is added', Boolean(key), key ?? '');
  const field = (await call('POST', '/api/custom-fields', { object: key, label: 'Finish', type: 'select', options: [{ label: 'Matte' }, { label: 'Gloss' }], showOnCreate: true })).json.field;
  await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
  // The side menu may be collapsed; its item is in the page either way.
  await p.locator(`a[href="/app/x/${key}"]`).first().waitFor({ state: 'attached', timeout: 8000 });
  await p.goto(`${APP}/app/x/${key}`, { waitUntil: 'networkidle' });
  check('it has its own menu item and list', true);
  await p.getByRole('button', { name: `Add ${label.toLowerCase()}` }).click();
  await p.locator('#cr-name').fill('Laminate 1 mm walnut');
  await p.locator('#cr-link-project').fill(`E2E Objects flat ${s}`);
  await p.locator('.modal-select__option', { hasText: `E2E Objects flat ${s}` }).first().click();
  const finishInput = p.getByRole('dialog').locator('input[id$="-finish"]');
  await finishInput.focus();
  await p.keyboard.press('ArrowDown');
  await p.getByText('Matte', { exact: true }).last().click();
  await p.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await p.waitForURL(new RegExp(`/app/x/${key}/[0-9a-f-]+$`), { timeout: 10000 });
  await p.getByRole('heading', { name: 'Laminate 1 mm walnut' }).waitFor({ timeout: 8000 });
  const rec = (await call('GET', `/api/custom-objects/${key}/records`)).json.records[0];
  check('the record is saved with its project and field', rec?.projectId === pr.id && rec?.custom?.[field.key] === field.options[0].key, JSON.stringify({ project: rec?.projectId === pr.id, finish: rec?.custom?.[field.key] }));
  await p.goto(`${APP}/app/projects/${pr.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('link', { name: 'Laminate 1 mm walnut' }).waitFor({ timeout: 8000 });
  check('the project lists it in its card', true);
} catch (e) {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  check('flow finished', false, String(e).slice(0, 220));
} finally {
  if (key) await call('DELETE', `/api/custom-objects/${key}`);
  if (pr) await call('DELETE', `/api/projects/${pr.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
