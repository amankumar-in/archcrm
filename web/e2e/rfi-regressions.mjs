// Checks for RFI replies and the consultant link: send an RFI from its window, the consultant answers on the link
// without signing in, and the answer shows on the RFI as the official one.
// Usage: node e2e/rfi-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: rfi-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
let pr = null;
try {
  pr = (await call('POST', '/api/projects', { name: `E2E RFI villa ${s}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json.project;
  const q = (await call('POST', `/api/projects/${pr.id}/rfis`, { subject: `Beam depth ${s}`, question: 'Drawing shows 450 mm; site has 380 mm. Proceed?', drawingRef: 'S-201', askedTo: 'Er. Mehta' })).json.rfi;
  await p.goto(`${APP}/app/projects/${pr.id}?tab=rfis`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: `Beam depth ${s}` }).click();
  const dialog = p.getByRole('dialog');
  await dialog.locator('#rfi-send-email').fill('consultant@example.com');
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await dialog.getByText(/Sent to consultant@example\.com/).waitFor({ timeout: 8000 });
  check('the RFI is sent to the consultant', true);
  const link = (await call('GET', `/api/projects/${pr.id}/rfis/${q.id}/responses`)).json.link;
  // The consultant has no account: a fresh browser without the firm's sign-in.
  const outside = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await outside.goto(`${APP}${link}`, { waitUntil: 'networkidle' });
  await outside.getByText('Drawing shows 450 mm').waitFor({ timeout: 8000 });
  check('the consultant sees the question on the link', (await outside.locator('#rfi-name').inputValue()) === 'Er. Mehta');
  await outside.locator('#rfi-answer').fill('Proceed at 380 mm with two extra 16 mm bars.');
  await outside.getByRole('button', { name: 'Send answer' }).click();
  await outside.getByText('Thank you. Your answer has been sent to the team.').waitFor({ timeout: 8000 });
  const tools = (await call('GET', `/api/projects/${pr.id}/tools`)).json;
  const item = tools.rfis.find((r) => r.id === q.id);
  check('the answer is on the RFI', item?.status === 'answered' && item?.answer?.startsWith('Proceed at 380 mm'), JSON.stringify({ status: item?.status }));
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByRole('button', { name: `Beam depth ${s}` }).click();
  await p.getByRole('dialog').getByText('Official answer').first().waitFor({ timeout: 8000 });
  check('the team sees it marked as the official answer', true);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (pr) await call('DELETE', `/api/projects/${pr.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
