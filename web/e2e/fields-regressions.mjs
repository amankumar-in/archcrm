// Checks for custom fields (plan section 4; HubSpot Properties): Settings > Fields, create form, record card, list column.
// Usage: node e2e/fields-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: fields-regressions.mjs <app-url> <api-url> <storage-state.json>');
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

await p.goto(`${APP}/app/settings/fields`, { waitUntil: 'networkidle' });
const stamp = Date.now().toString().slice(-6);
const label = `E2E Kitchen ${stamp}`;
let fieldId = null;
let leadId = null;
try {
  // Settings > Fields: create a dropdown field shown on the create form.
  await p.getByRole('button', { name: 'Create field' }).click();
  await p.locator('#cf-label').fill(label);
  await p.locator('#cf-type').click();
  await p.getByText('Dropdown (one choice)', { exact: true }).last().click();
  await p.getByRole('textbox', { name: 'Option 1' }).fill('L-shape');
  await p.getByRole('textbox', { name: 'Option 2' }).fill('U-shape');
  await p.getByText('Show in the create form').click();
  await p.locator('.create-panel').getByRole('button', { name: 'Create', exact: true }).click();
  await p.waitForTimeout(1000);
  check('the new field is listed in Settings > Fields', (await p.getByText(label).count()) > 0);
  const fields = (await call('GET', '/api/custom-fields?object=lead')).json?.fields ?? [];
  fieldId = fields.find((f) => f.label === label)?.id ?? null;

  // The lead create panel shows it.
  await p.goto(`${APP}/app/leads?create=1`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  check('the create panel shows the field', (await p.locator('.create-panel').getByText(label).count()) > 0);
  await p.keyboard.press('Escape');

  // The record shows it in More details and edits it in place.
  const made = (await call('POST', '/api/leads', { name: `E2E Fields ${stamp}`, phone: `97${stamp}55`, source: 'walk_in' })).json;
  leadId = made?.lead?.id;
  await p.goto(`${APP}/app/leads/${leadId}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: `Edit ${label}` }).click();
  await p.locator('.cf-edit').click();
  await p.getByText('U-shape', { exact: true }).click();
  await p.locator('.cf-edit').getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(1000);
  const lead = (await call('GET', `/api/leads/${leadId}`)).json?.lead;
  const key = Object.keys(lead?.custom ?? {})[0];
  check('editing on the record saves the value', key && lead.custom[key] === 'u_shape', JSON.stringify(lead?.custom));
  check('the record shows the chosen option', (await p.getByRole('button', { name: `Edit ${label}` }).innerText()).includes('U-shape'));

  // The list offers it as a column.
  await p.goto(`${APP}/app/leads?q=${encodeURIComponent(`E2E Fields ${stamp}`)}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: /Edit columns|Columns/ }).first().click();
  await p.waitForTimeout(400);
  check('the list offers the field as a column', (await p.getByText(label).count()) > 0);
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (leadId) await call('DELETE', `/api/leads/${leadId}`);
  if (fieldId) await call('DELETE', `/api/custom-fields/${fieldId}`);
  const e2e = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of e2e.filter((x) => x.name.startsWith('E2E '))) await call('DELETE', `/api/contacts/${c.id}`);
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
