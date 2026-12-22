// Checks for the invoices list from the click-through review [35][36]. Read-only.
// Usage: node e2e/invoices-list-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: invoices-list-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE })).newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

await p.goto(`${APP}/app/invoices`);
const overdue = p.locator('button.kpi-button', { hasText: 'Overdue' });
await overdue.waitFor({ timeout: 20000 });
check('Waiting to be paid says it counts tax invoices only', (await p.getByText('On tax invoices, not proformas').count()) === 1);
await overdue.click();
await p.waitForTimeout(800);
check('the Overdue tile shows it is the filter in use', (await overdue.getAttribute('aria-pressed')) === 'true');
if ((await p.locator('tbody tr').count()) === 0) {
  check('an empty Overdue list says so and offers all invoices', (await p.getByText('No invoices under overdue').count()) === 1 && (await p.getByRole('button', { name: 'Show all invoices' }).count()) === 1);
}
await overdue.click();
await p.waitForTimeout(500);
check('pressing the tile again clears the filter', (await overdue.getAttribute('aria-pressed')) === 'false');

await p.goto(`${APP}/app/invoices/ageing`);
await p.locator('table.budget-table').waitFor({ timeout: 20000 }).catch(() => {});
check('ageing always shows the bucket columns', (await p.locator('table.budget-table thead th').count()) >= 6);
check('the ageing tab keeps the Invoices title', (await p.locator('h1').first().innerText()).trim() === 'Invoices');

await b.close();
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
