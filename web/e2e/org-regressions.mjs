// Users and teams, who reports to whom, the people picker in forms and filters, a manager's view, and handing work over.
// Usage: node e2e/org-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
// On the live app it only looks: no accounts are made there.
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: org-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const live = APP.startsWith('https');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const look = { viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light' };
const p = await (await b.newContext({ ...look, storageState: STATE })).newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (n, x = p) => process.env.SHOTS && x.screenshot({ path: `${process.env.SHOTS}/org-${n}-${tag}.png` });
const fits = async (n, x = p) => check(`${n} fits the width`, await x.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const caller = (x) => (method, path, body) =>
  x.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const call = caller(p);
const go = (x, path) => x.goto(`${APP}${path}`, { waitUntil: 'networkidle' });
const stamp = Date.now().toString().slice(-6);
await go(p, '/app');
const members = async () => (await call('GET', '/api/members')).json;
const leads = [];

if (live) {
  for (const [tab, word] of [['users', 'Users and teams'], ['teams', 'Teams'], ['chart', 'Who reports to whom']]) {
    await go(p, `/app/settings/users?tab=${tab}`);
    check(`${tab} tab opens`, await seen(p.getByText(word)));
    await fits(tab);
    await shot(tab);
  }
} else {
  const ws = await p.evaluate(() => localStorage.getItem('archcrm.workspaceId'));
  const roles = (await call('GET', '/api/roles')).json.roles;
  const cast = [['Asha Kulkarni', 'admin'], ['Ravi Deshpande', 'sales'], ['Meera Joshi', 'sales'], ['Imran Shaikh', 'designer'], ['Kiran Patil', 'site_supervisor']];
  const pages = {};
  for (const [name, role] of cast) {
    const email = `e2e-${name.split(' ')[0].toLowerCase()}@example.com`;
    const x = await (await b.newContext(look)).newPage();
    x.on('pageerror', (e) => errors.push(`${name}: ${e}`));
    await go(x, '/login');
    const auth = caller(x);
    const password = 'e2e-local-only-password';
    const known = (await members()).members.find((m) => m.email === email);
    if (!known) {
      await auth('POST', '/api/auth/sign-up/email', { name, email, password });
      await auth('POST', '/api/auth/sign-in/email', { email, password });
      const inv = (await call('POST', '/api/invitations', { email, roleId: roles.find((r) => r.key === role).id })).json.invitation;
      check(`${name} joins`, (await auth('POST', `/api/invitations/by-token/${inv.token}/accept`)).status === 200);
    } else {
      await auth('POST', '/api/auth/sign-in/email', { email, password });
      if (known.status !== 'active') await call('PATCH', `/api/members/${known.id}`, { status: 'active' });
    }
    await x.evaluate((ws) => localStorage.setItem('archcrm.workspaceId', ws), ws);
    pages[name.split(' ')[0]] = x;
  }
  const all = (await members()).members;
  const id = (n) => all.find((m) => m.name.startsWith(n)).userId;
  const row = (n) => all.find((m) => m.name.startsWith(n)).id;
  for (const t of (await members()).teams) await call('DELETE', `/api/teams/${t.id}`);
  for (const n of ['Asha', 'Ravi', 'Meera', 'Imran', 'Kiran']) await call('PATCH', `/api/members/${row(n)}`, { managerId: null });

  // Teams through the page: one team, and one under it.
  await go(p, '/app/settings/users?tab=teams');
  const makeTeam = async (name, lead, people, parent) => {
    await p.getByRole('button', { name: 'Create team' }).click();
    await p.locator('#team-name').fill(name);
    if (parent) { await p.locator('#team-parent').focus(); await p.keyboard.press('ArrowDown'); await p.getByRole('option', { name: parent }).click(); }
    await p.locator('#team-lead').focus(); await p.keyboard.press('ArrowDown'); await p.keyboard.type(lead); await p.getByRole('option', { name: new RegExp(lead) }).first().click();
    await p.locator('#team-members').focus(); await p.keyboard.press('ArrowDown');
    for (const n of people) { await p.keyboard.type(n); await p.getByRole('option', { name: new RegExp(n) }).first().click(); }
    if (parent) await shot('team-form');
    await p.keyboard.press('Tab');
    await p.locator('.create-panel button[type=submit]').click();
    check(`${name} is made`, await seen(p.locator('.team-name', { hasText: name })));
  };
  await makeTeam('Sales', 'Asha', []);
  await makeTeam('Pune sales', 'Ravi', ['Meera'], 'Sales');
  await call('PATCH', `/api/members/${row('Imran')}`, { managerId: id('Meera') });
  await p.reload({ waitUntil: 'networkidle' });
  await fits('teams'); await shot('teams');
  check('the team under another counts in it', await seen(p.getByText('Led by Asha Kulkarni · 3 people')));

  const tree = Object.fromEntries((await members()).members.map((m) => [m.name.split(' ')[0], m.managerId]));
  check('Meera reports to Ravi, Ravi to Asha, Imran to Meera', tree.Meera === id('Ravi') && tree.Ravi === id('Asha') && tree.Imran === id('Meera'), JSON.stringify(tree));

  await go(p, '/app/settings/users?tab=chart');
  check('the chart shows Imran under Meera', await seen(p.locator('.org-chart li', { hasText: 'Meera' }).locator('li', { hasText: 'Imran' })));
  await fits('chart'); await shot('chart');

  await go(p, '/app/settings/users');
  check('users list', await seen(p.getByText(phone ? 'reports to Asha Kulkarni' : 'e2e-ravi@example.com')));
  await fits('users'); await shot('users');
  await p.locator(phone ? '.people-card' : 'tr', { has: p.locator('.cell-main, .person-opt-name', { hasText: 'Kiran Patil' }) }).first().click();
  await p.locator('#mem-manager').focus(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(400);
  await shot('person');
  await p.getByRole('option', { name: /^Ravi/ }).click();
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  check('manager saved', await seen(p.getByText('Kiran Patil saved')));
  check('Kiran reports to Ravi', (await members()).members.find((m) => m.name.startsWith('Kiran')).managerId === id('Ravi'));

  // The picker in a form.
  const mk = async (name, ownerId, n) => { const l = (await call('POST', '/api/leads', { name: `${name} ${stamp}`, phone: `97${stamp}0${n}`, source: 'website', ownerId })).json.lead; leads.push(l.id); return l; };
  const imranLead = await mk('E2E Imran lead', id('Imran'), 1);
  const ashaLead = await mk('E2E Asha lead', id('Asha'), 2);
  await go(p, phone ? '/app/leads/new' : '/app/leads?create=1');
  const owner = p.locator('input[id*="owner"]').first();
  await owner.scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
  await owner.focus(); await p.keyboard.press('ArrowDown');
  check('picker groups by team and shows the manager', (await seen(p.getByText('Sales / Pune sales'))) && (await seen(p.getByText('Sales, reports to Ravi Deshpande').or(p.getByText(/reports to Ravi Deshpande/)))));
  await p.waitForTimeout(400); await shot('picker');
  await p.keyboard.type('pune');
  check('picker finds people by team', (await seen(p.getByRole('option', { name: /^Meera/ }))) && !(await p.getByRole('option', { name: /^Asha/ }).count()));

  // Filter by a team, and by a manager and their people.
  await go(p, '/app/leads');
  if (phone) {
    await p.getByRole('button', { name: /filter/i }).first().click();
    await p.getByRole('button', { name: /^Owner:/ }).click();
    await p.waitForTimeout(300); await shot('filter');
    await p.locator('.people-row', { hasText: 'Meera Joshi and their people' }).click();
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: 'Show results' }).click();
    check('filter: Meera and their people', p.url().includes('under'), p.url());
  } else {
    await p.getByRole('button', { name: 'Clear all' }).click({ timeout: 2000 }).catch(() => undefined);
    await p.locator('.dt-quick-btn').first().click();
    await p.waitForTimeout(400); await shot('filter');
    await p.locator('.people-row', { hasText: 'Meera Joshi and their people' }).click();
    await p.keyboard.press('Escape');
  }
  await p.waitForTimeout(800);
  check('filter shows Imran’s lead', await seen(p.getByText(`E2E Imran lead ${stamp}`)));
  check('filter hides Asha’s lead', !(await p.getByText(`E2E Asha lead ${stamp}`).count()));
  await fits('filtered leads'); await shot('filtered');
  if (!phone) await p.getByRole('button', { name: 'Clear all' }).click().catch(() => undefined);

  // A manager sees the people under them; not the other way round.
  const ravi = pages.Ravi;
  await go(ravi, `/app/leads/${imranLead.id}`);
  check('Ravi opens Imran’s lead', await seen(ravi.getByText(`E2E Imran lead ${stamp}`)));
  check('Ravi can’t open Asha’s', (await caller(ravi)('GET', `/api/leads/${ashaLead.id}`)).status === 404);
  await go(ravi, '/app/calendar'); await ravi.waitForTimeout(500); await shot('manager-calendar', ravi);
  if (!phone) check('Ravi’s calendar lists his people', await seen(ravi.locator('.gc-person', { hasText: 'Meera' })));
  await go(ravi, '/app/reports'); await fits('manager reports', ravi); await shot('manager-reports', ravi);
  await go(ravi, '/app/settings/users?tab=chart'); check('Ravi sees the chart', await seen(ravi.locator('.org-card')));

  // Other places with the picker.
  await go(p, '/app/tasks'); await p.waitForTimeout(500); await shot('tasks'); await fits('tasks');
  await go(p, '/app/pipeline'); await p.waitForTimeout(500);
  if (!phone) { await p.locator('.pd-toolbar .dt-quick-btn').click(); check('deal filter lists teams', await seen(p.locator('.people-row', { hasText: 'Pune sales' }))); }
  await shot('deals');
  await go(p, '/app/inbox'); await p.waitForTimeout(500); await shot('inbox');
  await go(p, `/app/leads/${imranLead.id}`); await p.waitForTimeout(500); await shot('lead');

  // Someone leaves: their open lead and people go to their manager.
  await go(p, '/app/settings/users');
  await p.locator(phone ? '.people-card' : 'tr', { has: p.locator('.cell-main, .person-opt-name', { hasText: 'Meera Joshi' }) }).first().click();
  await p.getByRole('button', { name: 'Deactivate' }).click();
  check('leaving suggests their manager', await seen(p.getByRole('dialog').getByText('Ravi Deshpande')));
  await p.waitForTimeout(300); await shot('leave');
  await p.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
  check('they can no longer log in', await seen(p.getByText('Meera Joshi can no longer log in')));
  check('Imran now reports to Ravi', (await members()).members.find((m) => m.name.startsWith('Imran')).managerId === id('Ravi'));
  for (const l of leads) await call('DELETE', `/api/leads/${l}`);
}
check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 400));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ` ${r.detail}`}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
