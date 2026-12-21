// Checks for files on invoices: Add file on an invoice uploads a PDF, it is listed and opens, and Remove takes it off.
// Usage: node e2e/money-files-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: money-files-regressions.mjs <app-url> <api-url> <storage-state.json>');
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
let inv = null;
try {
  inv = (await call('POST', '/api/invoices', {})).json?.invoice;
  await p.goto(`${APP}/app/invoices/${inv.id}`, { waitUntil: 'networkidle' });
  await p.locator('input[type=file][aria-label="Add file"]').setInputFiles({ name: 'Signed work order.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e work order') });
  const link = p.getByRole('link', { name: 'Signed work order.pdf' });
  await link.waitFor({ timeout: 10000 });
  check('the file is listed on the invoice', true);
  const href = await link.getAttribute('href');
  const body = await p.evaluate(async (u) => (await fetch(u, { credentials: 'include' })).text(), href);
  check('the file opens', body.includes('e2e work order'), body.slice(0, 40));
  await p.getByRole('button', { name: 'Remove' }).first().click();
  await p.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await link.waitFor({ state: 'detached', timeout: 8000 });
  check('Remove takes it off', true);
} catch (e) {
  check('flow finished', false, String(e).slice(0, 200));
} finally {
  if (inv) await call('DELETE', `/api/invoices/${inv.id}`);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
