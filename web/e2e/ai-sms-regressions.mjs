// Checks for AI assist and SMS: on a lead, the Text button opens a text window (nothing is sent here), and Write with
// AI in the WhatsApp window fills in a draft from the lead's details.
// Usage: node e2e/ai-sms-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: ai-sms-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE })).newPage();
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
let lead = null;
try {
  lead = (await call('POST', '/api/leads', { name: `E2E Ritu ${s}`, phone: `98774${s}`, source: 'facebook', city: 'Pune', requirements: '3BHK full home interiors, possession in March' })).json.lead;
  await p.goto(`${APP}/app/leads/${lead.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Text', exact: true }).first().click();
  await p.getByRole('dialog').getByText(`Text E2E Ritu ${s}`).waitFor({ timeout: 8000 });
  check('the Text button opens a text window', true);
  await p.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await p.getByRole('button', { name: 'WhatsApp', exact: true }).first().click();
  const d = p.getByRole('dialog');
  await d.locator('#msg-ai').fill('ask for a site visit this weekend');
  await d.getByRole('button', { name: 'Write', exact: true }).click();
  await p.waitForFunction(() => (document.querySelector('#msg-body')?.value ?? '').length > 20, null, { timeout: 45000 });
  const text = await d.locator('#msg-body').inputValue();
  check('Write with AI fills in a draft', /Ritu/i.test(text), text.slice(0, 80).replace(/\n/g, ' '));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 220));
} finally {
  if (lead) await call('DELETE', `/api/leads/${lead.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
