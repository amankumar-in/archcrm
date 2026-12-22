// Checks for warranties and contracts. A finished project gets a warranty; the client reports a problem with a photo on
// their page; the claim shows on My work and opens the project's Warranty tab; its visit is booked and it is closed.
// A contract is made from a ready-made template, reworded into R1, and its link is ended. Records are deleted after.
// Usage: node e2e/warranty-contracts-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...MODES] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: warranty-contracts-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = MODES.includes('phone');
const dark = MODES.includes('dark');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, storageState: STATE, colorScheme: dark ? 'dark' : 'light' });
const p = await ctx.newPage();
const crashes = [];
p.on('pageerror', (e) => crashes.push(e.message));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const shot = (page, n) => page.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/wc-${n}${phone ? '-phone' : ''}${dark ? '-dark' : ''}.png` });
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const seen = (l) => l.waitFor({ timeout: 15000 }).then(() => true, () => false);
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const me = (await call('GET', '/api/me')).user.id;
const proj = (await call('POST', '/api/projects', { name: `Warranty check ${Date.now()}`, clientName: 'Rohit Deshpande', clientPhone: '9822044444', contractValue: 1250000, siteAddress: 'Baner, Pune', managerId: me })).project;
const { token } = await call('POST', `/api/projects/${proj.id}/client-link`);
let docId = null;
try {
  await call('POST', `/api/projects/${proj.id}/complete`, { checklist: [], finishStages: true });
  await p.goto(`${APP}/app/projects/${proj.id}/warranty`);
  await p.getByRole('button', { name: 'Add warranty' }).click();
  await p.getByRole('button', { name: 'Modular woodwork' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  check('a warranty is added with its suggested months', await seen(p.getByRole('button', { name: 'Modular woodwork' })));

  // The client, without signing in.
  const guest = await (await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? 'dark' : 'light' })).newPage();
  await guest.goto(`${APP}/p/${token}`);
  if (!(await seen(guest.getByRole('button', { name: 'Report a problem' })))) check('the client page opens', false, guest.url());
  await guest.getByRole('button', { name: 'Report a problem' }).click();
  await guest.getByLabel(/What is wrong/).fill('Wardrobe door does not close');
  await guest.getByLabel(/Your name/).fill('Rohit Deshpande');
  await guest.locator('input[type=file]').setInputFiles({ name: 'door.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await shot(guest, 'portal');
  await guest.getByRole('button', { name: 'Send' }).click();
  check('the client is told the claim number', await seen(guest.getByText(/We have received your report \(W-1\)/)));
  check('the client page fits a phone', await fits(guest));

  await p.goto(`${APP}/app/tasks?view=board`);
  const card = p.locator('.tcard', { hasText: 'Wardrobe door does not close' }).first();
  check('the claim is on My work', await seen(card));
  await card.click();
  check('it opens the project’s Warranty tab', await p.waitForURL(/\/projects\/.*warranty/, { timeout: 10000 }).then(() => true, () => false), p.url());
  await p.goto(`${APP}/app/projects/${proj.id}/warranty`);
  check('the claim names the client', await seen(p.getByText(/Reported by Rohit Deshpande/)));
  check('the warranty tab fits', await fits(p));
  if (phone) check('the phone section menu names the tab', await p.getByText('Showing: Warranty').isVisible());
  if (phone) {
    // Sections under More were not in the phone's menu, so they could not be opened.
    await p.getByText('Showing: Warranty').click();
    await p.getByRole('dialog').getByRole('button', { name: /Snag list/ }).click();
    check('the phone menu opens a section kept under More', await seen(p.getByText('Showing: Snag list')));
    await p.getByText('Showing: Snag list').click();
    await shot(p, 'sections');
    await p.keyboard.press('Escape');
    await p.goto(`${APP}/app/projects/${proj.id}/warranty`);
    await seen(p.getByText('Showing: Warranty'));
  }
  await shot(p, 'tab');
  await p.getByRole('link', { name: 'Schedule visit' }).click();
  check('the visit already knows the client', await seen(p.getByText('Rohit Deshpande').first()));
  await p.getByRole('button', { name: 'Schedule site visit' }).click();
  await p.waitForURL(/site-visits\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  check('the visit is a warranty service', /[0-9a-f-]{36}$/.test(p.url()) && await seen(p.getByText('Warranty service').first()));
  await p.goto(`${APP}/app/projects/${proj.id}/warranty`);
  check('the claim shows its visit', await seen(p.locator('.tool-row a', { hasText: 'SV-' })) && await p.locator('.tool-row').getByText('Visit scheduled').isVisible());
  await shot(p, 'scheduled');
  await p.getByRole('button', { name: 'Close claim' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Close claim' }).click();
  check('the claim closes as fixed', await seen(p.getByText('Fixed under warranty')));

  // A contract from the project's documents.
  await p.goto(`${APP}/app/projects/${proj.id}/documents`);
  await p.getByRole('button', { name: 'New contract' }).click();
  await p.locator('#ct-template').focus();
  await p.keyboard.press('ArrowDown');
  await p.locator('.modal-select__option, [role=option]').filter({ hasText: 'Interior design and execution agreement' }).first().click();
  await p.getByRole('button', { name: 'Fill in' }).click();
  const text = p.getByRole('textbox', { name: 'Wording' });
  await seen(text);
  const filled = await text.inputValue();
  check('the contract fills in the client and the value in words', filled.includes('**Rohit Deshpande**') && filled.includes('₹12,50,000') && filled.includes('Twelve Lakh Fifty Thousand'), filled.slice(0, 200));
  check('what is not recorded is listed', await p.getByText(/These are left blank:/).isVisible());
  await p.getByRole('tab', { name: 'Preview' }).click();
  await shot(p, 'contract');
  await p.getByRole('button', { name: 'Create PDF' }).click();
  await p.waitForURL(/documents\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  docId = p.url().split('/').pop().split('?')[0];
  await p.getByRole('button', { name: 'Edit wording' }).click();
  await text.fill(`${filled}\n\n## 11. Extra\nOne more line.`);
  await p.getByRole('button', { name: 'Save as new revision' }).click();
  check('rewording makes R1', await seen(p.getByText(/^R1 · /).first()));
  const link = (await call('POST', `/api/documents/${docId}/request-approval`)).token;
  await call('POST', `/api/documents/${docId}/mark-sent`);
  await p.reload();
  await p.locator('#doc-expiry').click();
  await p.keyboard.type('1/1/2025');
  await p.keyboard.press('Enter');
  check('the page says the link has ended', await seen(p.getByText('The client’s link has ended. Change the date to open it again.')));
  await guest.goto(`${APP}/d/${link}`);
  check('the client sees the link has expired', await seen(guest.getByText(/This link has expired/)));
  check('the document page fits', await fits(p));

  await p.goto(`${APP}/app/settings/contracts`);
  await p.getByRole('button', { name: 'Use as a start' }).first().click();
  await p.getByLabel('Insert a field').selectOption('client_gstin');
  check('a field is inserted from the list', (await text.inputValue()).includes('{{client_gstin}}'));
  check('the template page fits', await fits(p));
  await shot(p, 'template');
  if (!phone) {
    await p.goto(`${APP}/app/documents?view=storage`);
    check('storage shows used against the plan', await seen(p.getByText(/ of .* used/).first()));
    await shot(p, 'storage');
  }
} catch (e) {
  check('the run finished', false, e.message.slice(0, 700));
  await shot(p, 'failed');
}
check('no page crashed', crashes.length === 0, crashes.join(' | ').slice(0, 300));
for (const v of ((await call('GET', `/api/projects/${proj.id}/site`)).visits ?? [])) await call('DELETE', `/api/site-visits/${v.id}`);
if (docId) for (let i = 0; i < 2; i++) await call('DELETE', `/api/documents/${docId}`);
await call('DELETE', `/api/projects/${proj.id}`);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
