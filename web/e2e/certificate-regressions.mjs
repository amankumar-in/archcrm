// Checks for the approval certificate: a client approves a drawing through its link, the document's history offers
// Approval certificate, and the certificate names the file, who approved, how they were checked and the file's SHA-256.
// The document made for the check is deleted for good after.
// Usage: node e2e/certificate-regressions.mjs <app-url> <api-url> <storage-state.json>
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: certificate-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const stamp = Date.now();
const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF ${stamp}`;

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const made = await p.evaluate(async ({ API, pdf, stamp }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const h = { 'x-workspace-id': ws };
  const lead = (await (await fetch(`${API}/api/leads?pageSize=1`, { credentials: 'include', headers: h })).json()).leads[0];
  const fd = new FormData();
  fd.append('title', `Certificate check ${stamp}`);
  fd.append('category', 'drawing');
  fd.append('leadId', lead.id);
  fd.append('file', new Blob([pdf], { type: 'application/pdf' }), 'plan.pdf');
  const doc = (await (await fetch(`${API}/api/documents`, { method: 'POST', credentials: 'include', headers: h, body: fd })).json()).document;
  const { token } = await (await fetch(`${API}/api/documents/${doc.id}/request-approval`, { method: 'POST', credentials: 'include', headers: h })).json();
  await fetch(`${API}/api/documents/${doc.id}/mark-sent`, { method: 'POST', credentials: 'include', headers: h });
  const r = await fetch(`${API}/api/public/documents/${token}/respond`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'approved', name: 'Certificate Check', phoneLast4: lead.phone.slice(-4) }) });
  return { id: doc.id, status: r.status };
}, { API, pdf, stamp });
check('the client approves through the link', made.status === 200, String(made.status));

await p.goto(`${APP}/app/documents/${made.id}`, { waitUntil: 'networkidle' });
const link = p.getByRole('link', { name: 'Approval certificate' });
check('the history offers Approval certificate', await link.isVisible());
await link.click();
await p.getByRole('heading', { name: 'Certificate of approval' }).waitFor({ timeout: 15000 }).catch(() => {});
const text = (await p.locator('.cert-sheet').textContent()) ?? '';
check('it names who approved and the file', text.includes('Certificate Check') && text.includes('plan.pdf') && text.includes('Approved'));
check('it says how they were checked', text.includes('last four digits'));
check('it gives the file’s SHA-256', text.includes(createHash('sha256').update(pdf).digest('hex')));
await p.screenshot({ path: '/private/tmp/claude-501/s/438793199791/scratchpad/certificate.png', fullPage: true });

await p.evaluate(async ({ API, id }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  for (let i = 0; i < 2; i++) await fetch(`${API}/api/documents/${id}`, { method: 'DELETE', credentials: 'include', headers: { 'x-workspace-id': ws } });
}, { API, id: made.id });
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
