// Checks for contact relationships: link two contacts from one contact's record and see the link, worded from each side.
// Usage: node e2e/relations-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: relations-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const a = (await call('POST', '/api/contacts', { type: 'consultant', name: `E2E Architect ${s}`, phone: `98768${s}` })).json?.contact;
const c = (await call('POST', '/api/contacts', { type: 'client', name: `E2E Client ${s}`, phone: `98769${s}` })).json?.contact;
try {
  await p.goto(`${APP}/app/contacts/${a.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: '+ Link' }).click();
  await p.getByRole('dialog').waitFor();
  await p.waitForTimeout(500);
  await p.locator('#rel-label').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name: 'Architect for' }).click();
  await p.locator('#rel-contact').fill(`E2E Client ${s}`);
  await p.getByRole('option', { name: new RegExp(`E2E Client ${s}`) }).first().click();
  await p.getByRole('dialog').getByRole('button', { name: 'Link', exact: true }).click();
  await p.locator('.hs-assoc-list', { hasText: `E2E Client ${s}` }).first().waitFor({ timeout: 8000 });
  check('a link is made from the contact', (await p.getByText('Architect for').count()) > 0);
  await p.goto(`${APP}/app/contacts/${c.id}`, { waitUntil: 'networkidle' });
  await p.getByText(`E2E Architect ${s}`).first().waitFor({ timeout: 8000 });
  check('the other contact reads it the other way round', (await p.getByText('Client of').count()) > 0);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (a) await call('DELETE', `/api/contacts/${a.id}`);
  if (c) await call('DELETE', `/api/contacts/${c.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
