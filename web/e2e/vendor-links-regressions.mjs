// A vendor's page lists the warranties they back, and search finds snags, RFIs and claims by words.
// Usage: node e2e/vendor-links-regressions.mjs <app-url> <api-url> <storage-state.json> [phone]
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: vendor-links-regressions.mjs <app-url> <api-url> <storage-state.json> [phone]');
const phone = modes.includes('phone');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, storageState: STATE })).newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const stamp = Date.now().toString().slice(-6);
let proj, vendor;
try {
  vendor = (await call('POST', '/api/contacts', { name: `E2E Vendor ${stamp}`, type: 'vendor', allowDuplicate: true })).json.contact;
  proj = (await call('POST', '/api/projects', { name: `E2E Vendor flat ${stamp}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2026-03-01', contractValue: 0 })).json.project;
  await call('POST', `/api/projects/${proj.id}/warranties`, { item: 'Modular woodwork', months: 60, startsOn: '2026-03-01', vendorId: vendor.id });
  await call('POST', `/api/projects/${proj.id}/punch`, { title: `Zebrano panel ${stamp}` });
  await p.goto(`${APP}/app/contacts/${vendor.id}`, { waitUntil: 'networkidle' });
  if (phone) {
    await p.getByText(/^Showing: /).click();
    await p.getByRole('dialog').getByRole('button', { name: /Warranties/ }).click();
  } else await p.getByRole('tab', { name: /Warranties/ }).or(p.getByRole('button', { name: /Warranties/ })).first().click();
  check("the vendor's page lists their warranty", await seen(p.getByText('Modular woodwork')));
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/vl-vendor${phone ? '-phone' : ''}.png` });
  if (!phone) {
    await p.keyboard.press('Escape');
    await p.locator('body').press('/');
    await p.keyboard.type(`Zebrano panel ${stamp}`);
    check('search finds the snag', await seen(p.getByText(`· Zebrano panel ${stamp}`)));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/vl-search.png` });
    await p.getByText(`· Zebrano panel ${stamp}`).first().click();
    await p.waitForURL(/\/punch$/, { timeout: 10000 }).catch(() => undefined);
    check('it opens on the project', p.url().endsWith(`/app/projects/${proj.id}/punch`), p.url());
  }
} catch (e) {
  check('the run finished', false, String(e).slice(0, 300));
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/vl-failed.png` });
} finally {
  if (proj) await call('DELETE', `/api/projects/${proj.id}`);
  if (vendor) await call('DELETE', `/api/contacts/${vendor.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
if (results.some((r) => !r.ok)) process.exit(1);
