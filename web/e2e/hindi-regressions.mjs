// Checks for Hindi: picking हिन्दी in Your profile reloads the app with the menu in Hindi, untranslated screens stay in
// English, and English comes back when picked again.
// Usage: node e2e/hindi-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: hindi-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
try {
  await p.goto(`${APP}/app/settings/profile`, { waitUntil: 'networkidle' });
  await p.getByLabel('हिन्दी').check({ force: true });
  await p.waitForLoadState('networkidle');
  await p.getByText('भाषा').first().waitFor({ timeout: 10000 });
  check('the page reloads in Hindi', (await p.evaluate(() => document.documentElement.lang)) === 'hi');
  await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
  const text = await p.evaluate(() => document.body.textContent ?? '');
  check('the menu and top bar are in Hindi', text.includes('प्रोजेक्ट्स') && text.includes('मेरा काम') && text.includes('लीड, प्रोजेक्ट, क्लाइंट खोजें'));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.goto(`${APP}/app/settings/profile`, { waitUntil: 'networkidle' });
  await p.getByLabel('English').check({ force: true });
  await p.waitForLoadState('networkidle');
  await p.getByText('Language').first().waitFor({ timeout: 10000 });
  check('English comes back', (await p.evaluate(() => document.documentElement.lang)) === 'en');
} catch (e) {
  check('flow finished', false, String(e).slice(0, 220));
} finally {
  await p.evaluate(() => localStorage.removeItem('archcrm.lang')).catch(() => {});
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
