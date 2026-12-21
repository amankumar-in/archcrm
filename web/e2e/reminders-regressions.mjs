// Checks for automatic payment reminders: an owner picks the reminder days in firm settings and they are saved.
// Usage: node e2e/reminders-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: reminders-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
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
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const before = (await call('GET', '/api/workspace')).json?.workspace?.reminderDays ?? [];
try {
  await call('PATCH', '/api/workspace', { reminderDays: [] });
  await p.goto(`${APP}/app/settings/firm`, { waitUntil: 'networkidle' });
  await p.getByText('Payment reminders').first().scrollIntoViewIfNeeded();
  await p.getByLabel('7 days after').click({ force: true });
  await p.getByText('Reminders saved.').waitFor({ timeout: 8000 });
  const days = (await call('GET', '/api/workspace')).json?.workspace?.reminderDays;
  check('picking a reminder day saves it', JSON.stringify(days) === '[7]', JSON.stringify(days));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  await call('PATCH', '/api/workspace', { reminderDays: before });
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
