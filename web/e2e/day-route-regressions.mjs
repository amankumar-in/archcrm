// Checks for the site visit day route: a person's visits for a day in order, the travel time warning between them, and
// the Google Maps route through every address. Usage: node e2e/day-route-regressions.mjs <app-url> <api-url> <state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: day-route-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
// A day far ahead, so the check never mixes with real visits.
const day = '2030-03-12';
const me = (await call('GET', '/api/me')).json?.user?.id;
const ids = [];
try {
  for (const [name, t, addr] of [['E2E Morning', '10:00', 'Baner, Pune'], ['E2E Noon', '11:15', 'Aundh, Pune']]) {
    const r = await call('POST', '/api/site-visits', { contactName: name, scheduledAt: new Date(`${day}T${t}:00+05:30`).toISOString(), durationMinutes: 60, assignedTo: me, address: addr });
    ids.push(r.json?.visit?.id);
  }
  await p.goto(`${APP}/app/site-visits/route?day=${day}`, { waitUntil: 'networkidle' });
  const names = await p.locator('.route-stop .site-list-head a').allInnerTexts();
  check('the day’s visits are listed in order', names.join('|') === 'E2E Morning|E2E Noon', names.join('|'));
  check('a short gap between sites is flagged', (await p.getByText('Only 15 min to reach the next site').count()) > 0);
  const href = await p.getByRole('link', { name: 'Open the route in Google Maps' }).getAttribute('href');
  check('the Google Maps route goes through both sites in order', Boolean(href && href.includes('destination=Aundh') && href.includes('waypoints=Baner')), href ?? '');
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  for (const id of ids) if (id) await call('DELETE', `/api/site-visits/${id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
