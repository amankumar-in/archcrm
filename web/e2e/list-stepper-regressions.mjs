// Checks for stepping through a list from a record: open the first contact from the Contacts list, the record shows
// "1 of N", and the next arrow opens the second contact.
// Usage: node e2e/list-stepper-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, , STATE] = process.argv.slice(2);
if (!APP || !STATE) throw new Error('Usage: list-stepper-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE })).newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
try {
  await p.goto(`${APP}/app/contacts`, { waitUntil: 'networkidle' });
  await p.locator('tbody tr.is-clickable').first().click();
  await p.waitForURL(/\/app\/contacts\/[0-9a-f-]+$/, { timeout: 8000 });
  const first = p.url();
  const count = await p.locator('.hs-step-count').first().innerText({ timeout: 8000 });
  check('the record shows its place in the list', /^1 of \d+$/.test(count), count);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.getByRole('link', { name: 'Next record in the list' }).first().click();
  await p.waitForURL((u) => u.toString() !== first, { timeout: 8000 });
  await p.locator('.hs-step-count', { hasText: /^2 of / }).first().waitFor({ timeout: 8000 });
  check('next opens the second record', true);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
