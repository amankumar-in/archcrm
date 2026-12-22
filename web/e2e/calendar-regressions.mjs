// Regression checks for calendar review 4 (21 Dec 2026). Runs against a signed-in browser state.
// Usage: node e2e/calendar-regressions.mjs <app-url> <api-url> <storage-state.json>
//   local:  node e2e/calendar-regressions.mjs http://localhost:5173 http://localhost:5173 state.json
//   live:   node e2e/calendar-regressions.mjs https://archcrm.valy.in https://archcrm-api.valy.in live-state.json
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: calendar-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

await p.goto(`${APP}/app/calendar`, { waitUntil: 'networkidle' });
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'content-type': 'application/json', 'x-workspace-id': ws }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );

// A test meeting the day after tomorrow, 11:00 to 12:00 India time.
const day = new Date(Date.now() + 2 * 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);
const iso = (d, hh) => new Date(`${d}T${String(hh).padStart(2, '0')}:00:00+05:30`).toISOString();
const contacts = (await call('GET', '/api/contacts?pageSize=1')).json?.contacts ?? [];
const made = await call('POST', '/api/calendar/events', { title: 'REGRESSION check', type: 'internal', startAt: iso(day, 11), endAt: iso(day, 12), reminders: [30], guestContacts: contacts.slice(0, 1).map((c) => c.id) });
const id = made.json?.event?.id;
check('created test meeting', made.status === 201, String(made.status));

try {
  // 1. The card shows contact guests and the notification.
  await p.goto(`${APP}/app/calendar?view=day&date=${day}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  await p.locator('.gc-event', { hasText: 'REGRESSION check' }).first().click();
  await p.waitForTimeout(600);
  const card = await p.locator('.gc-pop[role=dialog]').first().innerText();
  check('card shows the contact guest', !contacts[0] || card.includes(contacts[0].name), contacts[0]?.name ?? 'no contacts in firm');
  check('card shows the notification', card.includes('30 minutes before'));
  // 2. Open the editor once (the app caches it), close it, move the meeting (as a drag does), then open it again
  //    in the same page: it must show the new time, not the cached old one (review 4: saving wrote the old time back).
  await p.locator('.gc-pop[role=dialog]').first().getByRole('button', { name: 'Edit', exact: true }).last().click();
  await p.waitForTimeout(1200);
  await p.locator('.ev-page').getByRole('button', { name: 'Close' }).first().click();
  await p.waitForTimeout(500);
  await call('POST', '/api/calendar/move', { kind: 'event', id, start: iso(day, 15) });
  await p.getByRole('button', { name: 'Next' }).first().click();
  await p.getByRole('button', { name: 'Previous' }).first().click();
  await p.waitForTimeout(1500);
  await p.locator('.gc-event', { hasText: 'REGRESSION check' }).first().click();
  await p.waitForTimeout(600);
  await p.locator('.gc-pop[role=dialog]').first().getByRole('button', { name: 'Edit', exact: true }).last().click();
  await p.waitForTimeout(1500);
  const startShown = (await p.locator('.ev-daterow').innerText()).replace(/\s+/g, ' ');
  check('editor opens a moved meeting at its new time', /Start 3:00/.test(startShown), startShown);

  // 2b. × with unsaved edits asks before discarding them.
  await p.locator('.ev-title').fill('REGRESSION check edited');
  await p.locator('.ev-page').getByRole('button', { name: 'Close' }).first().click();
  await p.waitForTimeout(400);
  check('closing with edits asks to discard', (await p.getByText('Discard unsaved changes?').count()) === 1);
  await p.getByRole('button', { name: 'Cancel' }).last().click();
  await p.locator('.ev-title').fill('REGRESSION check');

  // 3. Find a time: clicking the 5 PM slot starts the meeting at 5 PM.
  await p.getByRole('tab', { name: 'Find a time' }).click();
  await p.waitForTimeout(800);
  await p.locator('.ev-findcol').first().locator('.ev-findslot').nth((17 - 7) * 4).click();
  await p.waitForTimeout(300);
  await p.getByRole('tab', { name: 'Event details' }).click();
  const afterPick = await p.locator('.ev-daterow').innerText();
  check('Find a time sets the clicked slot', /5:00/.test(afterPick), afterPick.replace(/\s+/g, ' '));
  await p.keyboard.press('Escape');
  // An empty week ten weeks out, so the click lands on free time.
  const far = new Date(Date.parse(`${day}T12:00:00Z`) + 70 * 86_400_000).toISOString().slice(0, 10);
  await p.goto(`${APP}/app/calendar?view=week&date=${far}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);

  // 4. Quick create stays on a 900-px screen after a guest is added; 5. one save shows one toast.
  const col = p.locator('.gc-col').nth(2);
  const box = await col.boundingBox();
  const view = await p.locator('.gc-scroll').boundingBox();
  // Click inside the visible part of the scrolling grid, low on the screen (where the popover has least room).
  await p.mouse.click(box.x + box.width / 2, Math.min(view.y + view.height - 40, 860));
  await p.waitForTimeout(700);
  if (contacts[0]) {
    await p.locator('.gc-quick').getByRole('combobox', { name: 'Add guests' }).click();
    await p.keyboard.type(contacts[0].name.slice(0, 4));
    await p.waitForTimeout(1200);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
  }
  const quick = await p.locator('.gc-quick').boundingBox();
  check('quick create fits a 900-px screen', Boolean(quick) && quick.y + Math.min(quick.height, 900) <= 900 + 1, quick ? `${Math.round(quick.y)}+${Math.round(quick.height)}` : 'no popover');
  await p.locator('.gc-quick input[placeholder="Add title"]').fill('REGRESSION quick');
  await p.locator('.gc-quick').getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(1200);
  const toasts = await p.locator('[role="alert"], [data-testid*="flag"]').allInnerTexts();
  const saved = toasts.filter((x) => /saved|scheduled/i.test(x)).length;
  check('one toast per save', saved === 1, toasts.join(' | ').slice(0, 120));
} catch (e) {
  // A step that throws is a failed check; the checks before it still print.
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  // Clean up both test meetings.
  const list = (await call('GET', `/api/calendar?from=${encodeURIComponent(iso(day, 0))}&to=${encodeURIComponent(new Date(Date.parse(iso(day, 0)) + 80 * 86_400_000).toISOString())}&kinds=event`)).json?.items ?? [];
  for (const it of list.filter((x) => x.title.startsWith('REGRESSION'))) await call('DELETE', `/api/calendar/events/${it.id}`);
}

// 5b. Click-through review [13]: in month view a week with several project stages shows one "N project stages" bar,
// not one bar per stage pushing every day behind "+N more".
await p.goto(`${APP}/app/calendar?view=month`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
{
  const weeks = await p.evaluate(() =>
    [...document.querySelectorAll('.gc-mweek')].map((w) => ({ sums: w.querySelectorAll('.gc-stage-sum').length, bars: w.querySelectorAll('.gc-mbar.cal-kind-stage:not(.gc-stage-sum)').length })),
  );
  check('month view shows at most one project-stage bar per week', weeks.every((w) => w.sums <= 1 && (w.sums === 0 || w.bars === 0)), JSON.stringify(weeks));
  const sum = p.locator('.gc-stage-sum').first();
  if (await sum.count()) {
    await sum.click();
    await p.waitForTimeout(1000);
    check('the stage bar opens that week with the stages listed', p.url().includes('view=week') && (await p.locator('.gc-stage-bar:not(.gc-stage-sum)').count()) > 1, p.url());
  }
}

// 6. On a phone the calendar shows one + (its floating button), not a second one in the top bar.
const phone = await b.newContext({ viewport: { width: 390, height: 844 }, storageState: STATE });
const pp = await phone.newPage();
await pp.goto(`${APP}/app/calendar`, { waitUntil: 'networkidle' });
await pp.waitForTimeout(1200);
check('phone calendar has one + button', (await pp.locator('.ph-fab').count()) === 1 && (await pp.locator('.top-create button:visible').count()) === 0);
await phone.close();

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
