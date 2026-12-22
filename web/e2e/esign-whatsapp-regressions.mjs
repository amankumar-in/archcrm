// Checks for e-signatures and the organization's own WhatsApp number. Nothing is sent: the signature window is opened
// and closed, and Connect WhatsApp is checked to open Meta's signup window with ArchCRM's configuration.
// Usage: node e2e/esign-whatsapp-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: esign-whatsapp-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

await p.goto(`${APP}/app/settings/whatsapp`);
const connect = p.getByRole('button', { name: 'Connect WhatsApp' });
await connect.waitFor({ timeout: 20000 }).catch(() => {});
check('Settings > WhatsApp offers Connect WhatsApp', await connect.isVisible());
if (await connect.isVisible()) {
  const popup = ctx.waitForEvent('page', { timeout: 20000 }).catch(() => null);
  await connect.click();
  const w = await popup;
  await w?.waitForURL(/facebook\.com/, { timeout: 20000 }).catch(() => {});
  const url = w ? decodeURIComponent(decodeURIComponent(w.url())) : '';
  check('Connect WhatsApp opens Meta’s signup with ArchCRM’s configuration', /facebook\.com/.test(url) && /config_id=2048531729156761/.test(url), url.slice(0, 120));
  await w?.close();
}

// A PDF document offers Send for signature, with the client prefilled.
const doc = await p.evaluate(async (API) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const leads = await (await fetch(`${API}/api/leads?pageSize=1`, { credentials: 'include', headers: { 'x-workspace-id': ws } })).json();
  const fd = new FormData();
  fd.append('title', 'E-sign check (delete me)');
  fd.append('category', 'agreement');
  if (leads.leads?.[0]) fd.append('leadId', leads.leads[0].id);
  fd.append('file', new Blob(['%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF'], { type: 'application/pdf' }), 'check.pdf');
  const r = await fetch(`${API}/api/documents`, { method: 'POST', credentials: 'include', headers: { 'x-workspace-id': ws }, body: fd });
  return { status: r.status, id: (await r.json()).document?.id, lead: leads.leads?.[0]?.name ?? '' };
}, API);
check('PDF uploaded for the check', doc.status === 201, String(doc.status));
await p.goto(`${APP}/app/documents/${doc.id}`);
const send = p.getByRole('button', { name: 'Send for signature' });
await send.waitFor({ timeout: 20000 }).catch(() => {});
// Click-through review [34]: the breadcrumb leads back to Documents.
check('a document page has Documents in its breadcrumb', (await p.locator('nav a, .crumbs a, [aria-label*="readcrumb"] a').filter({ hasText: /^Documents$/ }).count()) > 0);
await send.waitFor({ timeout: 20000 }).catch(() => {});
check('A PDF document shows Send for signature', await send.isVisible());
if (await send.isVisible()) {
  await send.click();
  const name = p.locator('#sg-name');
  await name.waitFor({ timeout: 10000 });
  check('The signer is prefilled from the client', (await name.inputValue()) === doc.lead, `${await name.inputValue()} / ${doc.lead}`);
  await p.getByRole('button', { name: 'Cancel' }).click();
}
await p.evaluate(async ({ API, id }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  await fetch(`${API}/api/documents/${id}`, { method: 'DELETE', credentials: 'include', headers: { 'x-workspace-id': ws } });
}, { API, id: doc.id });

// A lead source's setup steps read as full lines, not one word per line (the Home checklist's grid had leaked in).
const sourceId = await p.evaluate(async (API) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await (await fetch(`${API}/api/lead-sources`, { credentials: 'include', headers: { 'x-workspace-id': ws } })).json();
  return (r.sources ?? r.leadSources ?? [])[0]?.id ?? null;
}, API);
if (sourceId) {
  await p.goto(`${APP}/app/settings/lead-sources/${sourceId}`);
  await p.locator('.source-steps li').first().waitFor({ timeout: 20000 }).catch(() => {});
  const w = await p.evaluate(() => Math.round(document.querySelector('.source-steps li')?.getBoundingClientRect().width ?? 0));
  check('lead source setup steps use the full width', w > 300, `${w}px`);
}

await b.close();
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
