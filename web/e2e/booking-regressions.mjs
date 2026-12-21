// Checks for booking links (Calendly-style): a link is made from the calendar, a client books a free time on the
// public page, and the meeting lands on the calendar with the client's lead.
// Usage: node e2e/booking-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: booking-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
const stamp = Date.now().toString().slice(-5);
const name = `E2E consult ${stamp}`;
const client = `E2E Client ${stamp}`;
let page = null;
// Leftovers from an earlier run that stopped half way.
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
for (const old of (await call('GET', '/api/booking-pages')).json?.pages ?? []) if (old.name.startsWith('E2E consult ')) await call('DELETE', `/api/booking-pages/${old.id}`);
try {
  await p.goto(`${APP}/app/calendar`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Booking links' }).first().click();
  await p.getByRole('button', { name: 'New booking link' }).click();
  await p.locator('#bl-name').fill(name);
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByText(name, { exact: true }).first().waitFor({ timeout: 8000 });
  page = (await call('GET', '/api/booking-pages')).json.pages.find((x) => x.name === name);
  check('a booking link is made from the calendar', Boolean(page));
  const pub = await ctx.newPage();
  await pub.goto(`${APP}/book/${page.token}`, { waitUntil: 'networkidle' });
  check('the public page shows the link’s name', (await pub.getByRole('heading', { name }).count()) > 0);
  const firstTime = pub.locator('.booking-slots button').first();
  await firstTime.waitFor({ timeout: 8000 });
  await firstTime.click();
  await pub.locator('#bk-name').fill(client);
  await pub.locator('#bk-phone').fill(`98765${stamp}`);
  await pub.getByRole('button', { name: 'Confirm booking' }).click();
  await pub.getByText('You’re booked').waitFor({ timeout: 8000 });
  check('the client books a free time', true);
  const leads = (await call('GET', `/api/leads?q=${encodeURIComponent(client)}`)).json;
  const lead = (leads.leads ?? leads.items ?? []).find((x) => x.name === client);
  check('the client becomes a lead', Boolean(lead));
  if (lead) {
    const d = (await call('GET', `/api/leads/${lead.id}`)).json;
    check('the lead shows the booking', JSON.stringify(d).includes(`Booked “${name}” online`));
    await call('DELETE', `/api/leads/${lead.id}`);
  }
  await pub.close();
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (page) {
    const ev = (await call('GET', `/api/calendar?from=${encodeURIComponent(new Date().toISOString())}&to=${encodeURIComponent(new Date(Date.now() + 30 * 86400000).toISOString())}&kinds=event`)).json;
    for (const it of ev?.items ?? []) if (String(it.title ?? '').startsWith(`${name}:`)) await call('DELETE', `/api/calendar/events/${String(it.id).split(':').pop()}`);
    await call('DELETE', `/api/booking-pages/${page.id}`);
  }
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
