// Checks for the leads list from the click-through review [14][15][16]. Read-only.
// Usage: node e2e/leads-list-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: leads-list-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

// A first visit (nothing kept in this browser) lands on open leads.
await p.goto(`${APP}/app`);
await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('archcrm.table.leads')).forEach((k) => localStorage.removeItem(k)));
await p.goto(`${APP}/app/leads`);
await p.locator('.dt-view.is-active').waitFor({ timeout: 20000 });
check('the leads list opens on open leads', (await p.locator('.dt-view.is-active').innerText()).trim() === 'All open leads', await p.locator('.dt-view.is-active').innerText());
await p.reload();
await p.locator('.dt-view.is-active').waitFor({ timeout: 20000 });
check('after a reload the same tab is shown', (await p.locator('.dt-view.is-active').innerText()).trim() === 'All open leads');

// Icon and word in the Table / Board switch keep a gap.
const gap = await p.evaluate(() => getComputedStyle(document.querySelector('.seg button')).columnGap);
check('Table and Board buttons keep a gap between icon and word', gap !== 'normal' && parseFloat(gap) >= 4, gap);

// Budget sorts by amount.
await p.locator('.dt-view', { hasText: /^All leads$/ }).click();
const head = p.locator('button.th-sort', { hasText: /^Budget$/ });
await head.click();
await p.waitForTimeout(500);
await head.click();
await p.waitForTimeout(500);
const order = ['Under ₹5 lakh', '₹5–10 lakh', '₹10–20 lakh', '₹20–35 lakh', '₹35–50 lakh', '₹50 lakh–1 crore', 'Above ₹1 crore'];
const shown = (await p.locator('tbody tr').evaluateAll((rows) => rows.map((r) => r.textContent ?? ''))).map((t) => order.findIndex((o) => t.includes(o))).filter((i) => i >= 0);
const sortedDesc = shown.every((v, i) => i === 0 || shown[i - 1] >= v);
const sortedAsc = shown.every((v, i) => i === 0 || shown[i - 1] <= v);
if (shown.length > 1) check('budget sorts by amount, not by text', sortedDesc || sortedAsc, JSON.stringify(shown));

// A view with nothing in it says so and offers to clear the filters.
await p.locator('.dt-view', { hasText: 'Overdue follow-ups' }).click();
await p.waitForTimeout(800);
if ((await p.locator('tbody tr').count()) === 0) check('an empty view has a heading and Clear all', (await p.getByText('Nothing in this view').count()) === 1 && (await p.locator('.dt-empty').getByRole('button', { name: 'Clear all' }).count()) === 1);

// Click-through review [22]: a list opened from a link with filters doesn't keep them for the sidebar link.
await p.goto(`${APP}/app/leads?dt=${encodeURIComponent(JSON.stringify({ filters: [{ col: 'city', op: 'contains', value: 'zzz-drill-down' }] }))}`);
await p.waitForTimeout(1500);
await p.goto(`${APP}/app/leads`);
await p.locator('.dt-view.is-active').waitFor({ timeout: 20000 });
check('filters from a drill-down link do not stick to the main list', !(await p.evaluate(() => Object.entries(localStorage).some(([k, v]) => k.startsWith('archcrm.table.leads') && v.includes('zzz-drill-down')))));

// Lead record [17]: the stage bar is named, the WhatsApp number says so, the lead score is out of 100.
await p.goto(`${APP}/app/leads`);
await p.locator('.dt-view', { hasText: /^All open leads$/ }).click();
await p.locator('tbody tr a').first().click();
await p.locator('.hs-segcap').waitFor({ timeout: 20000 }).catch(() => {});
check('the lead stage bar names the step and the next one', /^Step \d+ of \d+: /.test((await p.locator('.hs-segcap').first().innerText().catch(() => '')) ?? ''));
check('the WhatsApp number is labelled WhatsApp', (await p.locator('.cc-tag', { hasText: 'WhatsApp' }).count()) > 0);
check('the lead score shows out of 100 with how it is worked out', (await p.locator('.lkpi.is-wide[title*="Out of 100"]').count()) === 1);

await b.close();
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
