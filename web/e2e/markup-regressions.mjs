// Checks for drawing mark-up: a PDF opens in Mark up and is drawn, a click places a pin with a comment, the pin is
// numbered on the page and in the list, a reply and Resolve work, and the button counts open pins.
// The PDF made for the check is deleted for good after.
// Usage: node e2e/markup-regressions.mjs <app-url> <api-url> <storage-state.json> [phone]
import { chromium } from 'playwright-core';

const [APP, API, STATE, MODE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: markup-regressions.mjs <app-url> <api-url> <storage-state.json>');
const phone = MODE === 'phone';
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const stamp = Date.now();

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const pdf = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';
const doc = await p.evaluate(async ({ API, pdf, stamp }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const fd = new FormData();
  fd.append('title', `Markup check ${stamp}`);
  fd.append('category', 'drawing');
  fd.append('file', new Blob([pdf], { type: 'application/pdf' }), 'plan.pdf');
  const r = await fetch(`${API}/api/documents`, { method: 'POST', credentials: 'include', headers: { 'x-workspace-id': ws }, body: fd });
  return (await r.json()).document;
}, { API, pdf, stamp });

await p.goto(`${APP}/app/documents/${doc.id}`, { waitUntil: 'networkidle' });
await p.getByRole('button', { name: 'Mark up' }).click();
const canvas = p.locator('canvas.markup-page');
await canvas.waitFor({ timeout: 15000 }).catch(() => {});
await p.waitForFunction(() => (document.querySelector('canvas.markup-page')?.width ?? 0) > 0, null, { timeout: 15000 }).catch(() => {});
check('the PDF page is drawn for mark-up', await canvas.evaluate((c) => c.width > 0).catch(() => false));
const box = await p.locator('.markup-sheet').boundingBox();
await p.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
await p.getByLabel('What should change?').fill('Wardrobe 50 mm deeper');
await p.getByRole('button', { name: 'Pin it' }).click();
const pin = p.locator('.markup-pin', { hasText: '1' });
await pin.waitFor({ timeout: 10000 }).catch(() => {});
check('the pin shows on the page as 1', await pin.isVisible());
const placed = await pin.boundingBox();
const sheet = await p.locator('.markup-sheet').boundingBox();
// Where it sits as a share of the page, which is what is saved.
const fx = (placed.x + placed.width / 2 - sheet.x) / sheet.width;
const fy = (placed.y + placed.height / 2 - sheet.y) / sheet.height;
check('it sits where the click was', Math.abs(fx - 0.3) < 0.02 && Math.abs(fy - 0.4) < 0.05, `${fx.toFixed(3)}, ${fy.toFixed(3)}`);
check('the list shows the comment', await p.locator('.markup-item', { hasText: 'Wardrobe 50 mm deeper' }).isVisible());
await p.screenshot({ path: `/private/tmp/claude-501/s/438793199791/scratchpad/markup${phone ? '-phone' : ''}.png` });
await p.locator('.markup-item-main', { hasText: 'Wardrobe' }).click();
await p.getByLabel('Reply…').fill('Agreed');
await p.getByRole('button', { name: 'Reply', exact: true }).click();
await p.locator('.markup-reply', { hasText: 'Agreed' }).waitFor({ timeout: 10000 }).catch(() => {});
check('a reply shows in the thread', await p.locator('.markup-reply', { hasText: 'Agreed' }).isVisible());
await p.getByRole('dialog').getByRole('button', { name: 'Close' }).last().click();
const btn = p.getByRole('button', { name: 'Mark up · 1 open' });
await btn.waitFor({ timeout: 10000 }).catch(() => {});
check('the button counts 1 open pin', await btn.isVisible());
await btn.click();
await p.locator('.markup-item-main', { hasText: 'Wardrobe' }).click();
await p.getByRole('button', { name: 'Resolve' }).click();
await p.locator('.markup-item').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
check('Resolve hides it unless resolved pins are shown', (await p.locator('.markup-item').count()) === 0);

await p.evaluate(async ({ API, id }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  for (let i = 0; i < 2; i++) await fetch(`${API}/api/documents/${id}`, { method: 'DELETE', credentials: 'include', headers: { 'x-workspace-id': ws } });
}, { API, id: doc.id });
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
