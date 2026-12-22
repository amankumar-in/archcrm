// Checks for the wardrobe planner and version compare: a wardrobe planned for a room becomes one line, planning it
// again updates that line, the plan is kept on the quotation, and Compare versions lists what changed.
// Usage: node e2e/wardrobe-versions-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: wardrobe-versions-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, storageState: STATE, colorScheme: modes.includes('dark') ? 'dark' : 'light' })).newPage();
const results = [];
const crashes = [];
p.on('pageerror', (e) => crashes.push(e.message));
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = (name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/wv-${name}${modes.map((m) => `-${m}`).join('')}.png` });
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const saveDraft = async (id) => {
  const res = p.waitForResponse((r) => r.url().endsWith(`/api/quotations/${id}`) && r.request().method() === 'PUT', { timeout: 15000 });
  await p.getByRole('button', { name: 'Save draft' }).last().click();
  return (await res).status();
};
const wardrobes = async (id) => (await call('GET', `/api/quotations/${id}`)).json.items.filter((i) => i.material === 'Wardrobe');
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
let q = null;
let v2 = null;
try {
  q = (await call('POST', '/api/quotations', { clientName: 'E2E Wardrobe client' })).json.quotation;
  await p.goto(`${APP}/app/quotations/${q.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Plan wardrobe' }).click();
  const d = p.getByRole('dialog');
  await d.locator('#wd-room').fill('Guest bedroom');
  await d.locator('#wd-width').fill("8'");
  check('the front area includes the loft', await seen(d.getByText('Front area 72 sq ft, loft included')));
  await d.getByRole('combobox', { name: 'Inside of unit 1' }).selectOption('drawers');
  await d.locator('.kitchen-drawing').scrollIntoViewIfNeeded();
  await shot('planner');
  check('no sideways scroll in the planner', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await d.getByRole('button', { name: 'Add to quotation' }).click();
  check('it says the wardrobe was added', await seen(p.getByText('Wardrobe added to the quotation')));
  check('the draft saves', (await saveDraft(q.id)) === 200);
  let w = await wardrobes(q.id);
  check('one line under the room', w.length === 1 && w[0].section === 'Guest bedroom' && Number(w[0].quantity) === 72, JSON.stringify(w.map((x) => [x.section, x.quantity])));
  check('the line lists the inside', /Hanging and drawers 900/.test(w[0]?.details ?? ''), w[0]?.details ?? '');
  // Another day, another device: the plan opens from the quotation and updates its line.
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Plan wardrobe' }).click();
  check('the plan opens again', (await d.locator('#wd-width').inputValue()) === "8'" && (await d.getByRole('combobox', { name: 'Inside of unit 1' }).inputValue()) === 'drawers');
  await d.locator('#wd-width').fill("10'");
  await d.getByRole('button', { name: 'Update quotation' }).click();
  await seen(p.getByText('Guest bedroom updated on the quotation'));
  await saveDraft(q.id);
  w = await wardrobes(q.id);
  check('planning again updates the same line', w.length === 1 && Number(w[0].quantity) === 90, JSON.stringify(w.map((x) => x.quantity)));
  // A new version with a changed rate, a removed line and an added one.
  v2 = (await call('POST', `/api/quotations/${q.id}/revise`)).json.quotation;
  const full = (await call('GET', `/api/quotations/${v2.id}`)).json;
  check('the new version keeps the plan', full.quotation.plans?.wardrobes?.length === 1);
  const { quotation: h } = full;
  const header = { title: h.title, quoteDate: h.quoteDate, validUntil: h.validUntil, clientName: h.clientName, placeOfSupply: h.placeOfSupply };
  const one = full.items[0];
  const item = { section: one.section, description: one.description, material: one.material, unit: one.unit, quantity: Number(one.quantity), rate: Number(one.rate) + 100, gstRate: Number(one.gstRate), details: one.details };
  const put = await call('PUT', `/api/quotations/${v2.id}`, { ...header, items: [item, { section: 'Foyer', description: 'Shoe rack', unit: 'nos', quantity: 1, rate: 12000, gstRate: 18 }] });
  check('version 2 is saved', put.status === 200, JSON.stringify(put.json).slice(0, 160));
  await p.goto(`${APP}/app/quotations/${v2.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Compare versions' }).click();
  const c = p.getByRole('dialog');
  check('an added line shows', await seen(c.locator('.quote-change', { hasText: 'Shoe rack' }).getByText('Added')));
  const ch = c.locator('.quote-change', { hasText: 'Changed' });
  check('a changed rate shows before and after', (await ch.count()) === 1 && /Rate/.test(await ch.innerText()), (await ch.innerText().catch(() => '')).replace(/\n/g, ' '));
  check('the change is totalled', /\+₹21,000/.test((await c.locator('.quote-compare-totals').innerText()).replace(/\s/g, '')), (await c.locator('.quote-compare-totals').innerText()).split('\n').slice(4, 9).join(' '));
  await p.waitForTimeout(600);
  await shot("compare");
  await p.goto(`${APP}/app/quotations/${q.id}`, { waitUntil: 'networkidle' });
  check('the older version offers it too', await seen(p.getByRole('button', { name: 'Compare versions' })));
} catch (e) {
  check('the run finished', false, String(e).slice(0, 400));
  await shot('failed');
} finally {
  if (v2) await call('DELETE', `/api/quotations/${v2.id}`);
  if (q) await call('DELETE', `/api/quotations/${q.id}`);
  check('no page crashed', crashes.length === 0, crashes[0] ?? '');
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
if (results.some((r) => !r.ok)) process.exit(1);
