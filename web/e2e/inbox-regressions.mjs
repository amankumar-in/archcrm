// Checks for the WhatsApp inbox: the menu item, the conversation list, a thread with sent messages, notes that stay
// in the team, and the phone layout (list, then the thread with a back button). Nothing is sent on WhatsApp: the check
// logs a WhatsApp message on a lead (as the composer does when a firm writes from its own phone) and a note.
// Usage: node e2e/inbox-regressions.mjs <app-url> <api-url> <storage-state.json> [dark]
import { chromium } from 'playwright-core';

const [APP, API, STATE, THEME] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: inbox-regressions.mjs <app-url> <api-url> <storage-state.json> [dark]');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE, colorScheme: THEME === 'dark' ? 'dark' : 'light' });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const shot = (n) => p.screenshot({ path: `/private/tmp/claude-501/s/438793199791/scratchpad/inbox-${n}${THEME === 'dark' ? '-dark' : ''}.png` });

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const seeded = await p.evaluate(async (API) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const h = { 'x-workspace-id': ws, 'content-type': 'application/json' };
  const leads = await (await fetch(`${API}/api/leads?pageSize=1`, { credentials: 'include', headers: h })).json();
  if (!leads.leads) throw new Error(JSON.stringify(leads).slice(0, 200));
  const l = leads.leads[0];
  const body = `Inbox check ${Date.now()}`;
  await fetch(`${API}/api/leads/${l.id}/activities`, { method: 'POST', credentials: 'include', headers: h, body: JSON.stringify({ type: 'whatsapp', body }) });
  return { id: l.id, name: l.name, body };
}, API);

const nav = p.locator('a', { hasText: /^Inbox/ }).first();
check('the menu has Inbox', await nav.isVisible());
await nav.click();
await p.waitForURL(/\/app\/inbox/);
const row = p.locator('.inbox-row', { hasText: seeded.name }).first();
await row.waitFor({ timeout: 15000 }).catch(() => {});
check('the lead messaged on WhatsApp is in the list', await row.isVisible(), seeded.name);
check('its last message shows with You:', (await row.textContent())?.includes(`You: ${seeded.body}`) ?? false, (await row.textContent()) ?? '');
await shot('list');
await row.click();
const msg = p.locator('.inbox-msg.is-out', { hasText: seeded.body });
await msg.waitFor({ timeout: 10000 }).catch(() => {});
check('the thread shows the sent message on the right', await msg.isVisible());
check('the thread links to the lead', (await p.getByRole('link', { name: 'Open lead' }).getAttribute('href')) === `/app/leads/${seeded.id}`);
await p.getByRole('tab', { name: 'Note' }).click();
const note = `Team note ${Date.now()}`;
await p.getByLabel('Write a note for your team…').fill(note);
await p.getByRole('button', { name: 'Add note' }).click();
await p.locator('.inbox-msg.is-note', { hasText: note }).waitFor({ timeout: 10000 }).catch(() => {});
check('a note shows in the thread, marked Note', await p.locator('.inbox-msg.is-note', { hasText: note }).isVisible());
await shot('thread');
const onLead = await p.evaluate(async ({ API, id, note }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await (await fetch(`${API}/api/leads/${id}`, { credentials: 'include', headers: { 'x-workspace-id': ws } })).json();
  return JSON.stringify(r).includes(note);
}, { API, id: seeded.id, note });
check('the note is on the lead’s timeline too', onLead);
const sb = await p.evaluate(() => { const el = document.querySelector('.inbox-messages'); return el ? el.scrollHeight - el.clientHeight - el.scrollTop : -1; });
check('the thread opens scrolled to the newest message', sb >= 0 && sb < 40, String(sb));
check('the page itself does not scroll', await p.evaluate(() => document.scrollingElement.scrollHeight <= window.innerHeight + 4));

// Phone: the list first, then the thread full width with a back button.
await p.setViewportSize({ width: 390, height: 844 });
await p.goto(`${APP}/app/inbox`);
const prow = p.locator('.inbox-row', { hasText: seeded.name }).first();
await prow.waitFor({ timeout: 15000 }).catch(() => {});
check('phone: the list fills the screen', await prow.isVisible());
await shot('phone-list');
await prow.click();
const back = p.getByRole('button', { name: 'Conversations' });
await back.waitFor({ timeout: 10000 }).catch(() => {});
check('phone: the thread opens with a back button', await back.isVisible());
check('phone: the list is hidden while reading', (await p.locator('.inbox-list').count()) === 0);
const fits = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
check('phone: nothing runs off the side', fits);
await shot('phone-thread');
await back.click();
await p.locator('.inbox-list').waitFor({ timeout: 10000 }).catch(() => {});
check('phone: back returns to the list', await p.locator('.inbox-list').isVisible());

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
