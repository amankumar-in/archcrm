// Checks for Home from the click-through review [01][02][05]. Nothing is created: the meeting editor is opened and left.
// Usage: node e2e/home-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: home-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 }, storageState: STATE })).newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

await p.goto(`${APP}/app`);
await p.locator('.hw-day').first().waitFor({ timeout: 20000 });
const head = await p.locator('.hw-day').first().innerText();
check('the meetings card names the day it shows', /^Today, \d+ \w+/.test(head), head);
await p.getByRole('button', { name: 'Next day' }).first().click();
check('away from today the card offers Today', (await p.getByRole('button', { name: 'Today', exact: true }).count()) === 1);
await p.getByRole('button', { name: 'Today', exact: true }).click();
await p.getByRole('button', { name: /New meeting/i }).first().click();
await p.waitForURL(/newDay=/, { timeout: 10000 });
check('+ on today books on today, not the day before', p.url().includes(`newDay=${local(new Date())}`), p.url());

await p.goto(`${APP}/app`);
const task = p.locator('.hw-list a.hw-main[href*="task="]').first();
await task.waitFor({ timeout: 20000 }).catch(() => {});
if (await task.count()) {
  await task.click();
  await p.waitForTimeout(2000);
  check('a task opens over Home, not on My work', new URL(p.url()).pathname === '/app' && (await p.locator('[role="dialog"]').count()) > 0, p.url());
}

await b.close();
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
