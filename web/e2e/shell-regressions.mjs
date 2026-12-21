// Checks for the app shell (research: docs/research/global-shell.md): search, the command menu, shortcuts, Create.
// Usage: node e2e/shell-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: shell-regressions.mjs <app-url> <api-url> <storage-state.json>');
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

await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const stamp = Date.now().toString().slice(-6);
const phone = `98${stamp}77`;
let leadId = null;
try {
  const made = (await call('POST', '/api/leads', { name: `E2E Find ${stamp}`, phone, source: 'walk_in' })).json;
  leadId = made?.lead?.id ?? made?.id;
  await call('POST', `/api/leads/${leadId}/activities`, { type: 'note', body: `E2E wants walnut finish ${stamp}` });

  // "/" opens search; a phone number finds the lead, with its count and a preview.
  await p.keyboard.press('/');
  await p.waitForTimeout(300);
  check('"/" opens the search panel', (await p.locator('.find').count()) === 1);
  await p.keyboard.type(phone.slice(-6));
  await p.waitForTimeout(1500);
  check('a phone number finds the lead', (await p.locator('.find-results [id^="find-leads"]').getByText(`E2E Find ${stamp}`).count()) === 1);
  check('the preview shows the highlighted record with Call', (await p.locator('.find-preview').getByRole('button', { name: 'Call' }).count()) === 1);
  // Note text is searched too.
  await p.locator('.find-input').fill(`walnut finish ${stamp}`);
  await p.waitForTimeout(1500);
  check('note text is searched', (await p.locator('.find-results [id^="find-notes"]').getByText(`E2E Find ${stamp}`).count()) === 1);
  // A type chip narrows the results.
  await p.locator('.find-input').fill(`E2E Find ${stamp}`);
  await p.waitForTimeout(1200);
  await p.locator('.find-chips').getByRole('button', { name: 'Deals', exact: true }).click();
  await p.waitForTimeout(1200);
  check('a type chip narrows the results', (await p.locator('.find-results .search-hit').getByText(`E2E Find ${stamp}`).count()) === 0);
  await p.locator('.find-chips').getByRole('button', { name: 'All', exact: true }).click();
  await p.waitForTimeout(1200);
  // Enter opens the highlighted record and it becomes Recently viewed.
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1500);
  check('Enter opens the record', p.url().includes(`/app/leads/${leadId}`), p.url());
  await p.keyboard.press('/');
  await p.waitForTimeout(400);
  check('the record shows under Recently viewed', (await p.locator('.find-results').getByText(`E2E Find ${stamp}`).count()) === 1);
  // Pages and settings are results of their own.
  await p.locator('.find-input').fill('roles');
  await p.waitForTimeout(800);
  check('settings pages show in search', (await p.locator('.find-results').getByText('Pages and settings').count()) === 1);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  check('Esc closes search', (await p.locator('.find').count()) === 0);

  // Ctrl/Cmd+K opens the command menu; "Create lead" opens the create panel over the page.
  await p.goto(`${APP}/app/tasks`, { waitUntil: 'networkidle' });
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(400);
  check('Ctrl+K opens the command menu', (await p.locator('.find.cmd').count()) === 1);
  await p.keyboard.type('create lead');
  await p.waitForTimeout(300);
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(800);
  check('Create lead opens the create panel on the same page', (await p.locator('.create-panel').count()) === 1 && p.url().includes('/app/tasks'), p.url());
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  // "g" then "l" goes to Leads.
  await p.locator('body').click({ position: { x: 5, y: 300 } });
  await p.keyboard.press('g');
  await p.keyboard.press('l');
  await p.waitForTimeout(800);
  check('g then l goes to Leads', /\/app\/leads$|\/app\/leads\?/.test(p.url()), p.url());
  // The top-bar Create opens Contact in the panel too.
  await p.getByRole('button', { name: 'Create', exact: true }).first().click();
  await p.getByRole('menuitem', { name: /Contact/ }).first().click();
  await p.waitForTimeout(800);
  check('top-bar Create > Contact opens the create panel', (await p.locator('.create-panel').count()) === 1);
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (leadId) await call('DELETE', `/api/leads/${leadId}`);
  const e2e = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of e2e.filter((x) => x.name.startsWith('E2E '))) await call('DELETE', `/api/contacts/${c.id}`);
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
