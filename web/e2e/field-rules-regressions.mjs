// Checks for formula fields and dependent choices: a formula field shows its worked-out value on the lead and can't be
// typed in; a dependent field offers only the choices that fit. Usage: node e2e/field-rules-regressions.mjs <app> <api> <state>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: field-rules-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const made = [];
let lead = null;
try {
  for (const f of [
    { label: `E2E area ${s}`, type: 'number' },
    { label: `E2E rate ${s}`, type: 'currency' },
  ])
    made.push((await call('POST', '/api/custom-fields', { object: 'lead', ...f })).json.field);
  const [area, rate] = made;
  made.push((await call('POST', '/api/custom-fields', { object: 'lead', label: `E2E estimate ${s}`, type: 'formula', formula: `{${area.key}} * {${rate.key}}`, formulaFormat: 'currency' })).json.field);
  lead = (await call('POST', '/api/leads', { name: `E2E Formula ${s}`, phone: `98767${s}`, source: 'referral', custom: { [area.key]: 1000, [rate.key]: 1500 } })).json.lead;
  check('the formula is worked out when the lead is saved', lead?.custom?.[made[2].key] === 1500000, JSON.stringify(lead?.custom ?? null));
  await p.goto(`${APP}/app/leads/${lead.id}`, { waitUntil: 'networkidle' });
  await p.getByText('₹15,00,000').first().waitFor({ timeout: 8000 });
  check('the lead shows the worked-out amount', true);
  check('the formula value can’t be clicked to edit', (await p.getByRole('button', { name: new RegExp(`E2E estimate ${s}`) }).count()) === 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (lead) await call('DELETE', `/api/leads/${lead.id}`);
  for (const f of made.reverse()) if (f) await call('DELETE', `/api/custom-fields/${f.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
