// Checks for messages from records (HubSpot's record e-mail, Interakt's WhatsApp templates): pick a saved message on a
// lead, WhatsApp opens with it filled in, it is logged, and a merge field with nothing to fill drops its sentence.
// Then a follow-up sequence is started and stopped from the lead's record.
// Usage: node e2e/messages-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: messages-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const made = await call('POST', '/api/leads', { name: 'E2E Message Check', phone: `98765${Date.now().toString().slice(-5)}`, source: 'referral' });
const lead = made.json?.lead;
let seq = null;
try {
  await p.goto(`${APP}/app/leads/${lead.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: /^WhatsApp$/ }).first().click();
  await p.getByRole('dialog').waitFor();
  await p.waitForTimeout(600);
  await p.locator('#msg-pick').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name: 'First reply to an enquiry' }).click();
  const body = await p.locator('#msg-body').inputValue();
  check('the saved message is filled in with the client’s first name', body.startsWith('Hi E2E,'), body.slice(0, 40));
  // Regression: an empty {{my_phone}} left "call me on ." in the message.
  check('an empty merge field drops its sentence', !/ \.|\{\{/.test(body), body);
  const [popup] = await Promise.all([p.waitForEvent('popup', { timeout: 5000 }).catch(() => null), p.getByRole('button', { name: 'Open WhatsApp' }).click()]);
  await popup?.waitForURL(/whatsapp|wa\.me/, { timeout: 8000 }).catch(() => {});
  check('WhatsApp opens with the message', Boolean(popup && /whatsapp|wa\.me/.test(popup.url())), popup?.url().slice(0, 50));
  await p.waitForTimeout(1200);
  const d = (await call('GET', `/api/leads/${lead.id}`)).json;
  check('the WhatsApp is logged on the lead', d.activities.some((a) => a.type === 'whatsapp' && a.body === body));
  check('a new lead moves to Attempting', d.lead.status === 'attempting', d.lead.status);
  await p.goto(`${APP}/app/settings/messages`, { waitUntil: 'networkidle' });
  check('Settings lists the ready-made messages', (await p.getByText('Site visit confirmation').count()) > 0);

  // Sequences: put the lead in one from its record, see it running, stop it.
  seq = (await call('POST', '/api/sequences', { name: `E2E sequence ${Date.now().toString().slice(-5)}`, steps: [{ day: 2, kind: 'call' }] })).json?.sequence;
  await p.goto(`${APP}/app/leads/${lead.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: '+ Add to sequence' }).click();
  await p.getByRole('dialog').waitFor();
  await p.waitForTimeout(600);
  await p.locator('#seq-pick').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name: seq.name }).click();
  await p.getByRole('button', { name: 'Start' }).click();
  await p.getByText('Running').first().waitFor({ timeout: 8000 });
  check('the lead shows its sequence running with the next step', (await p.getByText(/Step 1 of 1\. Next: Call task/).count()) > 0);
  await p.getByRole('button', { name: 'Stop', exact: true }).click();
  await p.getByText('Stopped', { exact: true }).first().waitFor({ timeout: 8000 });
  check('stopping it from the record works', true);
} finally {
  if (seq) await call('DELETE', `/api/sequences/${seq.id}`);
  if (lead) await call('DELETE', `/api/leads/${lead.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
