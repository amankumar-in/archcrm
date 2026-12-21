// Checks for Settings, Setup templates: the industry setups are listed, and the firm's setup downloads as a file that
// ArchCRM can read back. Adding a setup is checked only with APPLY=1, as it adds pipelines to the firm.
// Usage: [APPLY=1] node e2e/setup-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: setup-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE, acceptDownloads: true });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
try {
  await p.goto(`${APP}/app/settings/setup`, { waitUntil: 'networkidle' });
  check('the industry setups are listed', (await p.getByText('Modular kitchens and wardrobes').count()) > 0 && (await p.getByText('Architecture practice').count()) > 0);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.getByText('Download my setup').click()]);
  const file = JSON.parse(await readFile(await dl.path(), 'utf8'));
  check('the firm’s setup downloads as a file', file.version === 1 && Array.isArray(file.pipelines) && file.pipelines.length > 0);
  if (process.env.APPLY === '1') {
    const item = p.locator('.site-list-item', { hasText: 'Modular kitchens and wardrobes' });
    await item.getByRole('button', { name: 'Add to my firm' }).click();
    await p.getByRole('dialog').getByRole('button', { name: 'Add to my firm' }).click();
    await p.getByText(/^Added |You already have everything/).first().waitFor({ timeout: 8000 });
    check('adding a setup says what was added', true);
  }
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
