// Branches: adding the second office, people and records in it, its address and tax on a document, filters and exports.
// Usage: node e2e/branches-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
// On the live app it only looks: nothing is made there. Locally it removes what it made.
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: branches-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const live = APP.startsWith('https');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light', storageState: STATE })).newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/branches-${n}-${tag}.png` });
const fits = async (n) => check(`${n} fits the width`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const go = (path) => p.goto(`${APP}${path}`, { waitUntil: 'networkidle' });
const pick = async (id, name) => {
  await p.locator(`#${id}`).focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name }).first().click();
};
const branches = async () => (await call('GET', '/api/branches')).json.branches;
await go('/app');

if (live) {
  await go('/app/settings/branches');
  check('the Branches page opens', await seen(p.getByRole('button', { name: 'Add branch' })));
  await fits('branches');
  await shot('page');
  if (phone) {
    await go('/app/settings');
    check('every settings page is listed on a phone', (await p.locator('.link-list-item').count()) > 15);
  }
} else {
  // Start clean if an earlier run stopped halfway.
  const wipe = async () => {
    for (const x of (await branches()).sort((a, c) => Number(a.isPrimary) - Number(c.isPrimary))) {
      if (!x.isPrimary) {
        const main = (await branches()).find((y) => y.isPrimary).id;
        for (const m of (await call('GET', '/api/members')).json.members.filter((y) => y.branchId === x.id)) await call('PATCH', `/api/members/${m.id}`, { branchId: main });
      }
      const r = await call('DELETE', `/api/branches/${x.id}`);
      if (r.status !== 204) check(`the test branch ${x.name} is removed`, false, JSON.stringify(r.json));
    }
  };
  await wipe();
  if (phone) {
    await go('/app/settings');
    check('every settings page is listed on a phone', (await p.locator('.link-list-item').count()) > 15);
    await shot('settings');
  }
  await go('/app/leads');
  await p.getByText('E2E').or(p.getByText('L-0')).first().waitFor({ timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(1000);
  check('nothing about branches shows with one office', (await p.getByText('Branch', { exact: true }).count()) === 0);

  await go('/app/settings/branches');
  check('the page says there is one office', await seen(p.getByText('You have one office')));
  await p.getByRole('button', { name: 'Add branch' }).click();
  await p.fill('#br-name', 'Bengaluru');
  await p.fill('#br-code', 'blr');
  await p.fill('#br-address', '12 MG Road');
  await p.fill('#br-city', 'Bengaluru');
  await p.fill('#br-pincode', '560001');
  await p.getByRole('button', { name: 'Save' }).click();
  check('a branch without a state is refused beside the field', await seen(p.getByText('Choose the state.')));
  await pick('br-state', /^Karnataka/);
  check('the message goes once a state is chosen', (await p.getByText('Choose the state.').count()) === 0);
  check('it says another state needs its own GSTIN', await seen(p.getByText('needs its own GSTIN')));
  await shot('panel');
  await p.fill('#br-gstin', '27AAPFU0939F1ZV');
  await p.getByRole('button', { name: 'Save' }).click();
  check('a GSTIN from another state is refused', await seen(p.getByText('One registered there starts with 29')));
  await p.fill('#br-gstin', '29AAGCB7383J1Z4');
  await p.getByRole('button', { name: 'Save' }).click();
  check('the branch is added', await seen(p.locator('.people-card', { hasText: 'Bengaluru' })));
  check('the head office is there with the organization’s records', await seen(p.locator('.people-card', { hasText: 'Head office' })));
  await fits('branches');
  await shot('page');
  const [main, blr] = await branches();

  // A person gets a branch in Users and teams.
  const team = (await call('GET', '/api/members')).json.members;
  const someone = team.find((m) => m.name === 'Ravi Deshpande' && m.status === 'active') ?? team.find((m) => m.roleKey !== 'owner' && m.status === 'active');
  await go('/app/settings/users');
  await (phone ? p.locator('.people-card', { has: p.locator('.person-opt-name', { hasText: someone.name }) }) : p.locator('td .cell-main', { hasText: someone.name })).first().click();
  await pick('mem-branch', /^Bengaluru/);
  await shot('person');
  await p.getByRole('button', { name: 'Save' }).click();
  await p.locator('.create-panel').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  check('the person works from Bengaluru', (await call('GET', '/api/members')).json.members.find((m) => m.id === someone.id).branchId === blr.id);

  // Their new lead is in Bengaluru; it is shown, filtered and moved.
  const stamp = Date.now().toString().slice(-6);
  const lead = (await call('POST', '/api/leads', { name: `E2E Branch ${stamp}`, phone: `98${stamp}11`, source: 'referral', ownerId: someone.userId, allowDuplicate: true })).json.lead;
  check('their lead starts in their branch', lead.branchId === blr.id);
  await go(`/app/leads/${lead.id}`);
  if (phone) await p.getByRole('tab', { name: 'About' }).click().catch(() => {});
  const line = p.locator('select[aria-label="Branch"]:visible');
  check('the lead shows its branch', (await seen(line)) && (await line.first().locator('option:checked').innerText()) === 'Bengaluru');
  await shot('lead');
  await line.first().selectOption(main.id);
  check('the lead moves to the head office', await seen(p.getByText('Moved to Head office')));
  await call('PUT', `/api/branches/of/lead/${lead.id}`, { branchId: blr.id });
  if (!phone) {
    await go(`/app/leads?dt=${encodeURIComponent(JSON.stringify({ filters: [{ col: 'branch', op: 'is', value: 'Bengaluru' }] }))}`);
    check('the list can be cut to one branch', (await seen(p.locator('tbody tr', { hasText: lead.name }))) && (await p.locator('tbody tr').count()) === 1, `${await p.locator('tbody tr').count()} rows`);
    check('the list has a Branch column', await seen(p.locator('thead th', { hasText: 'Branch' })));
    await shot('list');
  }

  // A document from it carries its address and tax.
  const inv = (await call('POST', '/api/invoices', { kind: 'tax', clientName: `E2E Branch ${stamp}` })).json.invoice;
  await call('PUT', `/api/invoices/${inv.id}`, { clientName: `E2E Branch ${stamp}`, placeOfSupply: 'KA', invoiceDate: new Date().toISOString().slice(0, 10), items: [{ description: 'Design fee', unit: 'lumpsum', quantity: 1, rate: 1000, discountPercent: 0, gstRate: 18 }] });
  await go(`/app/invoices/${inv.id}`);
  if (phone) await p.getByRole('tab', { name: 'About' }).click().catch(() => {});
  await seen(line);
  await line.first().selectOption(blr.id);
  await seen(p.getByText('Moved to Bengaluru'));
  const moved = (await call('GET', `/api/invoices/${inv.id}`)).json;
  check('the draft is taxed from Karnataka', !moved.interState && Number(moved.invoice.cgst) === 90, JSON.stringify([moved.interState, moved.invoice.cgst]));
  await shot('invoice');
  await go(`/app/invoices/${inv.id}/print`);
  check('it prints the branch’s address and GSTIN', (await seen(p.getByText('12 MG Road'))) && (await seen(p.getByText('29AAGCB7383J1Z4'))));
  await shot('print');
  await go('/app/invoices');
  const more = p.getByRole('button', { name: 'Sales register (CSV)' });
  if (!phone && (await more.count())) {
    await more.first().click();
    check('the export can be for one branch', await seen(p.locator('#ex-branch')));
    await shot('export');
  }

  // A people filter offers the branch.
  if (!phone) {
    await go('/app/leads');
    await p.locator('.dt-quick-btn', { hasText: /owner/i }).first().click();
    check('the owner filter offers the branches', await seen(p.locator('.people-row', { hasText: 'Bengaluru' })));
    await p.keyboard.press('Escape');
  }

  await call('DELETE', `/api/invoices/${inv.id}`);
  const gone = await call('DELETE', `/api/leads/${lead.id}`);
  check('the test lead is removed', gone.status < 300);
  await call('DELETE', `/api/trash/lead/${lead.id}`);
  await call('PUT', `/api/branches/of/lead/${lead.id}`, { branchId: main.id });
  await wipe();
}
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await b.close();
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail && !r.ok ? `: ${r.detail}` : ''}`);
const bad = results.filter((r) => !r.ok).length;
console.log(`${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
