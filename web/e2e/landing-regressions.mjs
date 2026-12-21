// Checks for landing pages: a website form is turned into a page with a headline, points and project photos from
// Settings, the public page shows them beside the form, and turning it off goes back to the plain form.
// Usage: node e2e/landing-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: landing-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const made = (await call('POST', '/api/lead-sources', { kind: 'website_form', name: `E2E landing ${Date.now().toString().slice(-5)}` })).json?.source;
try {
  await p.goto(`${APP}/app/settings/lead-sources/${made.id}`, { waitUntil: 'networkidle' });
  await p.getByLabel('Show this form as a landing page').check({ force: true });
  await p.locator('#landing-headline').fill('Homes designed around you');
  await p.locator('#landing-points').fill('45-day handover\n10-year warranty');
  await p.waitForTimeout(1000);
  const picks = p.locator('.landing-pick');
  const photoCount = await picks.count();
  if (photoCount) await picks.first().click();
  await p.getByRole('button', { name: 'Save', exact: true }).first().click();
  await p.waitForTimeout(1200);
  const page = await ctx.newPage();
  await page.goto(`${APP}/f/${made.token}`, { waitUntil: 'networkidle' });
  check('the public page shows the headline and points', (await page.getByRole('heading', { name: 'Homes designed around you' }).count()) > 0 && (await page.getByText('10-year warranty').count()) > 0);
  check('the form is on the page', (await page.locator('form').count()) > 0);
  if (photoCount) check('the chosen project photo shows', (await page.locator('.landing-photos img').count()) === 1 && (await page.locator('.landing-photos img').first().evaluate((i) => i.complete && i.naturalWidth > 0)));
  await page.close();
  await call('PATCH', `/api/lead-sources/${made.id}`, { form: { page: { enabled: false } } });
  const plain = await ctx.newPage();
  await plain.goto(`${APP}/f/${made.token}`, { waitUntil: 'networkidle' });
  check('turned off, it is the plain form again', (await plain.locator('.landing').count()) === 0);
  await plain.close();
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (made) await call('DELETE', `/api/lead-sources/${made.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
