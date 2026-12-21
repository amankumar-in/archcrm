// Checks for client portal messages: the client writes on their portal page, the firm sees it on the contact and
// replies, and the client sees the reply. Usage: node e2e/portal-messages-regressions.mjs <app-url> <api-url> <state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: portal-messages-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const c = (await call('POST', '/api/contacts', { type: 'client', name: `E2E Portal ${stamp}`, phone: `98766${stamp}` })).json?.contact;
try {
  const token = (await call('POST', `/api/contacts/${c.id}/portal`, { enabled: true })).json.token;
  const client = await b.newPage();
  await client.goto(`${APP}/portal/${token}`, { waitUntil: 'networkidle' });
  await client.getByPlaceholder('Write a message').fill(`Question ${stamp}`);
  await client.getByRole('button', { name: 'Send', exact: true }).click();
  await client.getByText(`Question ${stamp}`).waitFor({ timeout: 8000 });
  check('the client writes on their portal', true);
  await p.goto(`${APP}/app/contacts/${c.id}`, { waitUntil: 'networkidle' });
  await p.getByText(`Question ${stamp}`).waitFor({ timeout: 8000 });
  check('the firm sees it on the contact', true);
  await p.getByPlaceholder('Write a message').fill(`Answer ${stamp}`);
  await p.getByRole('button', { name: 'Send', exact: true }).click();
  await p.getByText(`Answer ${stamp}`).waitFor({ timeout: 8000 });
  await client.reload({ waitUntil: 'networkidle' });
  check('the client sees the reply', (await client.getByText(`Answer ${stamp}`).count()) > 0);
  await client.close();
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (c) await call('POST', `/api/contacts/${c.id}/portal`, { enabled: false });
  if (c) await call('DELETE', `/api/contacts/${c.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
