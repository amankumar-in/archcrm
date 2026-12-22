// Checks for debit notes: Raise debit note from an issued tax invoice's More menu, the draft explains itself and offers
// debit reasons, an issued debit note can take a payment and prints as a Debit Note, and the invoice lists it.
// The invoice and debit note are made for the check and voided after (issued numbers stay used, as GST requires).
// Usage: node e2e/debit-note-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: debit-note-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const inv = (await call('POST', '/api/invoices', {})).invoice;
await call('PUT', `/api/invoices/${inv.id}`, { clientName: 'Debit note check (void me)', invoiceDate: today, items: [{ description: 'Carpentry', quantity: 1, rate: 1000, gstRate: 0 }] });
const issued = await call('POST', `/api/invoices/${inv.id}/issue`, {});
check('test invoice issued', Boolean(issued.invoice?.number), JSON.stringify(issued).slice(0, 120));

await p.goto(`${APP}/app/invoices/${inv.id}`, { waitUntil: 'networkidle' });
await p.locator('#main-content').getByRole('button', { name: 'More', exact: true }).click();
const raise = p.getByRole('menuitem', { name: 'Raise debit note' });
await raise.waitFor({ timeout: 10000 }).catch(() => {});
check('an issued tax invoice offers Raise debit note', await raise.isVisible());
await raise.click();
await p.waitForURL((u) => !u.pathname.endsWith(inv.id), { timeout: 15000 }).catch(() => {});
const dnId = p.url().split('/').pop();
check('it opens the debit note draft', dnId !== inv.id);
await p.getByText(/A debit note adds to an issued tax invoice/).waitFor({ timeout: 15000 }).catch(() => {});
await p.screenshot({ path: '/private/tmp/claude-501/s/438793199791/scratchpad/dn-draft.png' });
check('the draft explains what a debit note is for', await p.getByText(/A debit note adds to an issued tax invoice/).isVisible());
check('the draft says which invoice it adds to', await p.getByText(`Adds to invoice ${issued.invoice.number}`).isVisible());

await call('PUT', `/api/invoices/${dnId}`, { clientName: 'Debit note check (void me)', invoiceDate: today, items: [{ description: 'Extra shutter', quantity: 1, rate: 500, gstRate: 0 }], creditReason: 'extra_work' });
const dn = await call('POST', `/api/invoices/${dnId}/issue`, {});
check('the debit note issues with a DN number', /^DN\//.test(dn.invoice?.number ?? ''), dn.invoice?.number ?? JSON.stringify(dn).slice(0, 120));
await p.goto(`${APP}/app/invoices/${dnId}`, { waitUntil: 'networkidle' });
check('an issued debit note offers Record payment', (await p.getByRole('button', { name: 'Record payment' }).count()) > 0);
await p.goto(`${APP}/app/invoices/${dnId}/print`, { waitUntil: 'networkidle' });
check('it prints as a Debit Note', await p.getByRole('heading', { name: 'Debit Note' }).isVisible());
await p.goto(`${APP}/app/invoices/${inv.id}`, { waitUntil: 'networkidle' });
check('the invoice lists its debit note', await p.getByText(dn.invoice?.number ?? 'DN/').first().isVisible());

await call('POST', `/api/invoices/${dnId}/void`, { reason: 'Automated check' });
await call('POST', `/api/invoices/${inv.id}/void`, { reason: 'Automated check' });
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
