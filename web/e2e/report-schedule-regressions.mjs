// Checks for report e-mail schedules: Reports has Schedule e-mail, a weekly schedule can be added for yourself and is
// listed, and Stop removes it. Nothing is e-mailed (Send now is not pressed).
// Usage: node e2e/report-schedule-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: report-schedule-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

await p.goto(`${APP}/app/reports?report=sources`, { waitUntil: 'networkidle' });
const open = p.getByRole('button', { name: 'Schedule e-mail' });
check('Reports offers Schedule e-mail', await open.isVisible());
await open.click();
const dialog = p.getByRole('dialog');
await dialog.waitFor({ timeout: 10000 });
check('the dialog names the report', (await dialog.textContent())?.includes('E-mail “Lead sources”') ?? false);
const before = await dialog.locator('.schedule-row').count();
await dialog.getByRole('button', { name: 'Add schedule' }).click();
await dialog.locator('.schedule-row').nth(before).waitFor({ timeout: 10000 }).catch(() => {});
const row = dialog.locator('.schedule-row').nth(before);
check('the new schedule is listed, weekly by default', (await row.textContent())?.includes('Every Monday, for the last 7 days') ?? false, (await row.textContent()) ?? '');
await p.screenshot({ path: '/private/tmp/claude-501/s/438793199791/scratchpad/schedule.png' });
await row.getByRole('button', { name: 'Stop' }).click();
await p.waitForTimeout(1500);
check('Stop removes it', (await dialog.locator('.schedule-row').count()) === before);

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
