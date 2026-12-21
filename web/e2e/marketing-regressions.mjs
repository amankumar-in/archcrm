// Checks for Settings, Ad conversions: Meta's Conversions API for CRM is connected and disconnected (the token is never
// shown again), and the Google Ads offline conversions file downloads.
// Usage: node e2e/marketing-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: marketing-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE, acceptDownloads: true });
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
let connected = false;
try {
  await p.goto(`${APP}/app/settings/ad-conversions`, { waitUntil: 'networkidle' });
  connected = Boolean((await call('GET', '/api/ad-conversions')).json?.meta);
  if (connected) {
    check('a firm already connected to Meta is left as it is', true);
  } else {
    await p.locator('#ac-dataset').fill('123456789012');
    await p.locator('#ac-token').fill('E2E-not-a-real-token-0000000000000000');
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await p.getByText(/sent so far/).waitFor({ timeout: 8000 });
    check('Meta conversions connect with a dataset ID and token', true);
    check('the token is not shown again', (await p.locator('#ac-token').inputValue()) === '' && (await p.getByText('Saved. Paste a new token only to change it.').count()) > 0);
    await p.getByRole('button', { name: 'Disconnect' }).click();
    await p.waitForTimeout(1000);
    check('disconnecting removes it', !(await call('GET', '/api/ad-conversions')).json?.meta);
  }
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.getByText('Download for Google Ads').click()]);
  const path = await dl.path();
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(path, 'utf8');
  check('the Google Ads file downloads in Google’s upload format', text.startsWith('Parameters:TimeZone=Asia/Kolkata') && text.includes('Google Click ID,Conversion Name'));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
