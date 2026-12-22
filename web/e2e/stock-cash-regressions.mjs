// Warehouses, a request met from one, cash with people, expense approval and a vendor's rate card.
// Usage: node e2e/stock-cash-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: stock-cash-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light', storageState: STATE })).newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/sc-${n}-${tag}.png`, fullPage: false });
const fits = async (n) => check(`${n} fits the width`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const choose = async (id, text) => {
  await p.locator(`#${id}`).focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option').filter({ hasText: text }).first().click();
};
const dialog = p.getByRole('dialog');
const go = (path) => p.goto(`${APP}${path}`, { waitUntil: 'networkidle' });
await go('/app');
const stamp = Date.now().toString().slice(-6);
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const ply = `E2E ply ${stamp}`;
const before = (await call('GET', '/api/me')).json.workspaces;
const wsId = await p.evaluate(() => localStorage.getItem('archcrm.workspaceId'));
const oldLimit = before.find((w) => w.id === wsId)?.expenseApprovalLimit ?? null;
const oldPo = before.find((w) => w.id === wsId)?.poApprovalLimit ?? null;
let proj, vendor, wh, order;
const expenses = [];
const entries = [];
try {
  vendor = (await call('POST', '/api/contacts', { name: `E2E Vendor ${stamp}`, type: 'vendor', allowDuplicate: true })).json.contact;
  proj = (await call('POST', '/api/projects', { name: `E2E Stock flat ${stamp}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2026-03-01', contractValue: 100000 })).json.project;
  // The same warehouse is used again on each run, since one that has held stock is closed, not deleted.
  const have = (await call('GET', '/api/stock/locations')).json.locations.find((l) => l.name === 'E2E godown');
  await go('/app/purchase/stock');
  if (have) {
    await call('PATCH', `/api/stock/locations/${have.id}`, { closed: false });
    wh = have;
  } else {
    await p.getByRole('button', { name: 'Add warehouse' }).first().click();
    await p.locator('#wh-name').fill('E2E godown');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await dialog.waitFor({ state: 'hidden' });
    wh = (await call('GET', '/api/stock/locations')).json.locations.find((l) => l.name === 'E2E godown');
  }
  check('a warehouse can be added', Boolean(wh));
  await go(`/app/purchase/stock?place=${wh.id}`);
  await p.getByRole('button', { name: 'Record material' }).click();
  await choose('wm-kind', 'Already in the warehouse');
  await p.locator('#wm-new').fill(ply);
  await choose('wm-unit', 'sheet');
  await p.locator('#wm-qty').fill('20');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'hidden' });
  check('what is there shows', await seen(p.getByText('20 sheet')));
  await shot('stock');
  await fits('warehouse stock');

  await call('PUT', `/api/stock/locations/${wh.id}/minimum`, { material: ply, unit: 'sheet', minimum: 15 });
  const mr = (await call('POST', '/api/material-requests', { projectId: proj.id, items: [{ description: ply, unit: 'sheet', quantity: 8 }, { description: 'Fevicol', unit: 'kg', quantity: 2 }] })).json.request;
  await call('PATCH', `/api/material-requests/${mr.id}`, { action: 'approve' });
  await go(`/app/projects/${proj.id}/materials`);
  await p.getByRole('button', { name: 'Send from warehouse' }).click();
  if (await p.locator('#is-from').count()) await choose('is-from', 'E2E godown');
  check('the same material is matched', (await p.locator('#is-qty-0').inputValue({ timeout: 8000 }).catch(() => '')) === '8');
  await shot('issue');
  await dialog.getByRole('button', { name: 'Send from warehouse' }).click();
  await dialog.waitFor({ state: 'hidden' });
  check('the request says what was sent', await seen(p.getByText('8 sheet sent', { exact: false })));
  check('it is on the site', await seen(p.getByText(/^8 sheet/)));
  await go(`/app/purchase/stock?place=${wh.id}`);
  check('the warehouse says it is low', await seen(p.getByText('below its minimum').or(p.getByText('below their minimum'))));
  await shot('low');
  if (phone) check('the list footer stays on screen', await p.locator('.dt-bottom').evaluate((el) => [...el.querySelectorAll('button')].every((x) => x.getBoundingClientRect().right <= innerWidth)));

  await call('PUT', '/api/purchase-settings', { expenseApprovalLimit: 500 });
  await go('/app/purchase/expenses');
  await p.getByRole('button', { name: 'Give or take back cash' }).click();
  const me = (await call('GET', '/api/cash-advances')).json;
  const mine = me.members.find((m) => m.id === me.me);
  const start = me.people.find((x) => x.id === me.me)?.balance ?? 0;
  await choose('ca-person', mine.name);
  await p.locator('#ca-amount').fill('5000');
  await p.locator('#ca-note').fill(`E2E ${stamp}`);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'hidden' });
  const after = (await call('GET', '/api/cash-advances')).json;
  entries.push(...after.entries.filter((e) => e.note === `E2E ${stamp}`).map((e) => e.id));
  check('cash given shows with the person', after.people.find((x) => x.id === me.me)?.balance === start + 5000 && (await seen(p.getByText('Cash with people'))));
  await shot('cash');
  await fits('expenses');
  await p.getByRole('button', { name: 'Record expense' }).first().click();
  await p.locator('#ex-what').fill(`E2E unloading ${stamp}`);
  await p.locator('#ex-amt').fill('300');
  await choose('ex-holder', 'Mine');
  await shot('expense');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'hidden' });
  const spent = (await call('GET', '/api/cash-advances')).json;
  check('spending from it lowers what they hold', spent.people.find((x) => x.id === me.me)?.balance === start + 4700, JSON.stringify(spent.people));
  expenses.push(...(await call('GET', '/api/expenses')).json.expenses.filter((e) => e.description.endsWith(stamp)).map((e) => e.id));

  await go(`/app/contacts/${vendor.id}`);
  await go(`/app/purchase/vendors/${vendor.id}?tab=rates`);
  await p.getByRole('button', { name: 'Paste a list' }).click();
  await p.locator('#vr-paste').fill(`Material\tUnit\tRate\tGST\n${ply}\tsheet\t₹2,950\t18%\nHettich hinge, nos, 1,180, 18\nTransport as actual`);
  check('a pasted list is read, and what has no rate is named', (await seen(dialog.getByRole('button', { name: 'Add 2 rates' }))) && (await seen(dialog.getByText('Transport as actual', { exact: false }).last())));
  await shot('paste');
  await dialog.getByRole('button', { name: 'Add 2 rates' }).click();
  await dialog.waitFor({ state: 'hidden' });
  check('the rate card lists them', await seen(p.getByText('₹2,950', { exact: false })));
  await shot('rates');
  await fits('rate card');

  order = (await call('POST', '/api/purchase-orders', { vendorId: vendor.id, locationId: wh.id, items: [{ description: ply, unit: 'sheet', quantity: 10 }] })).json.order;
  await go(`/app/purchase/${order.id}`);
  check('the order shows the agreed rate', await seen(p.getByRole('button', { name: 'Use agreed rate' })));
  await p.getByRole('button', { name: 'Use agreed rate' }).first().click();
  check('using it fills the line', await p.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => /^2,?950(\.00)?$/.test(i.value)), null, { timeout: 5000 }).then(() => true, () => false));
  check('the order is for the warehouse', await seen(p.getByText('E2E godown')));
  await shot('order');
  await fits('the order');
  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 300));
} catch (e) {
  check('the run finished', false, String(e).slice(0, 400));
  await shot('failed');
} finally {
  await call('PUT', '/api/purchase-settings', { expenseApprovalLimit: oldLimit, poApprovalLimit: oldPo });
  if (order) await call('DELETE', `/api/purchase-orders/${order.id}`);
  for (const id of expenses) await call('DELETE', `/api/expenses/${id}`);
  for (const id of entries) await call('DELETE', `/api/cash-advances/${id}`);
  if (wh) {
    const left = (await call('GET', `/api/stock/locations/${wh.id}`)).json?.stock ?? [];
    for (const s of left) {
      await call('PUT', `/api/stock/locations/${wh.id}/minimum`, { material: s.material, unit: s.unit, minimum: null });
      if (s.inStock) await call('POST', `/api/stock/locations/${wh.id}/moves`, { kind: 'adjust', material: s.material, unit: s.unit, quantity: -s.inStock });
    }
    await call('PATCH', `/api/stock/locations/${wh.id}`, { closed: true });
  }
  if (proj) await call('DELETE', `/api/projects/${proj.id}`);
  if (vendor) await call('DELETE', `/api/contacts/${vendor.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
if (results.some((r) => !r.ok)) process.exit(1);
