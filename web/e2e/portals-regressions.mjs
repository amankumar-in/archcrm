// The client's and vendor's own pages: photos chosen for the client, quotations in one place, the organization's look,
// and a vendor declining, accepting and posting progress on an order.
// Usage: node e2e/portals-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: portals-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const look = { viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light' };
const p = await (await b.newContext({ ...look, storageState: STATE })).newPage();
// The client and the vendor are not signed in.
const guest = await (await b.newContext(look)).newPage();
const errors = [];
for (const x of [p, guest]) x.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (x, n) => process.env.SHOTS && x.screenshot({ path: `${process.env.SHOTS}/pt-${n}-${tag}.png`, fullPage: true });
const fits = async (x, n) => check(`${n} fits the width`, await x.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const go = (x, path) => x.goto(`${APP}${path}`, { waitUntil: 'networkidle' });
const picture = async (colour, text) => {
  const data = await p.evaluate(
    ([c, s]) => {
      const cv = document.createElement('canvas');
      cv.width = 800;
      cv.height = 600;
      const g = cv.getContext('2d');
      g.fillStyle = c;
      g.fillRect(0, 0, 800, 600);
      g.fillStyle = 'white';
      g.font = '64px sans-serif';
      g.fillText(s, 60, 320);
      return cv.toDataURL('image/png').split(',')[1];
    },
    [colour, text],
  );
  return { name: `${text}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
};
await go(p, '/app');
const stamp = Date.now().toString().slice(-6);
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const wsId = await p.evaluate(() => localStorage.getItem('archcrm.workspaceId'));
const old = (await call('GET', '/api/me')).json.workspaces.find((w) => w.id === wsId)?.portal ?? {};
let client, vendor, proj, order, quote;
try {
  client = (await call('POST', '/api/contacts', { name: `E2E Client ${stamp}`, type: 'client', allowDuplicate: true })).json.contact;
  vendor = (await call('POST', '/api/contacts', { name: `E2E Vendor ${stamp}`, type: 'vendor', allowDuplicate: true })).json.contact;
  proj = (await call('POST', '/api/projects', { name: `E2E Portal flat ${stamp}`, clientName: 'E2E Client', jobType: 'custom', startDate: '2026-03-01', contractValue: 100000 })).json.project;

  // Settings
  await go(p, '/app/settings/portal');
  await p.locator('#ps-accent').focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name: 'Teal' }).click();
  await p.locator('#ps-welcome').fill('Thank you for choosing us.');
  await shot(p, 'settings');
  await fits(p, 'the settings page');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await seen(p.getByText('Saved', { exact: true }));
  await p.reload({ waitUntil: 'networkidle' });
  check('the colour and welcome line are kept', (await p.locator('#ps-welcome').inputValue()) === 'Thank you for choosing us.' && (await seen(p.getByText('Teal'))));

  // Photos chosen for the client
  await go(p, `/app/projects/${proj.id}/photos`);
  const add = p.locator('.gallery-panel input[type=file]');
  await add.setInputFiles([await picture('teal', 'Kitchen'), await picture('gray', 'Not for client')]);
  check('two photos are added', await p.locator('.gallery-cell').nth(1).waitFor({ timeout: 15000 }).then(() => true, () => false));
  await p.getByRole('button', { name: 'Choose photos for the client' }).click();
  await p.getByRole('button', { name: 'Kitchen.png' }).click();
  await shot(p, 'pick');
  await p.getByRole('button', { name: 'Show to client' }).click();
  check('the shared photo is marked', await seen(p.locator('.gallery-badge.is-shared')));
  check('only that one is', (await p.locator('.gallery-badge.is-shared').count()) === 1);
  await shot(p, 'gallery');
  await fits(p, 'the photos tab');
  const link = (await call('POST', `/api/projects/${proj.id}/client-link`)).json.token;
  await go(guest, `/p/${link}`);
  check('the client sees one photo', await seen(guest.locator('.gallery-thumb img')));
  check('and not the other', (await guest.locator('.gallery-thumb').count()) === 1);
  check('the photo loads', await guest.locator('.gallery-thumb img').evaluate(async (i) => { await i.decode().catch(() => undefined); return i.naturalWidth > 0; }));
  check('the welcome line shows', await seen(guest.getByText('Thank you for choosing us.')));
  await shot(guest, 'project');
  await fits(guest, 'the client’s project page');
  await guest.locator('.gallery-thumb').click();
  check('a tap opens it full screen', await seen(guest.locator('.lightbox-img')));
  await guest.keyboard.press('Escape');

  // The client's page, from their contact
  quote = (await call('POST', '/api/quotations', { contactId: client.id, clientName: client.name, title: `E2E Kitchen ${stamp}` })).json.quotation;
  await call('PUT', `/api/quotations/${quote.id}`, { ...quote, title: `E2E Kitchen ${stamp}`, items: [{ description: 'Modular kitchen', unit: 'sqft', quantity: 100, rate: 1500, gstRate: 18 }] });
  await call('POST', `/api/quotations/${quote.id}/share`, {});
  await call('POST', `/api/quotations/${quote.id}/status`, { status: 'sent' });
  await go(p, `/app/contacts/${client.id}`);
  if (phone) await p.getByRole('tab', { name: 'Associations' }).click();
  await p.getByRole('button', { name: 'Create the link' }).click();
  check('the contact has its page', await seen(p.getByRole('button', { name: 'Copy link' })));
  check('not opened yet', await seen(p.getByText('Not opened yet')));
  await shot(p, 'contact');
  const cp = (await call('GET', `/api/contacts/${client.id}/portal-messages`)).json.portal.token;
  await go(guest, `/portal/${cp}`);
  check('the client sees the quotation', await seen(guest.getByRole('link', { name: `E2E Kitchen ${stamp}` })));
  await shot(guest, 'client');
  await fits(guest, 'the client’s page');
  await p.reload({ waitUntil: 'networkidle' });
  if (phone) await p.getByRole('tab', { name: 'Associations' }).click();
  check('the contact says it was opened', await seen(p.getByText(/Last opened/)));

  // The vendor
  order = (await call('POST', '/api/purchase-orders', { vendorId: vendor.id, projectId: proj.id })).json.order;
  await call('PUT', `/api/purchase-orders/${order.id}`, { vendorId: vendor.id, vendorName: vendor.name, projectId: proj.id, orderDate: today, items: [{ description: 'Wardrobe shutters', unit: 'sqft', quantity: 100, rate: 300, gstRate: 18 }] });
  await call('POST', `/api/purchase-orders/${order.id}/status`, { status: 'sent' });
  await go(p, `/app/purchase/vendors/${vendor.id}`);
  if (phone) await p.getByRole('tab', { name: 'About' }).click();
  await p.getByRole('button', { name: 'Create the link' }).click();
  check('the vendor has a page', await seen(p.getByRole('button', { name: 'Copy link' })));
  await shot(p, 'vendor-record');
  const vp = (await call('GET', `/api/contacts/${vendor.id}/portal-messages`)).json.portal.token;
  await go(guest, `/portal/${vp}`);
  check('the vendor sees the order as new', await seen(guest.getByText('New: please accept')));
  await shot(guest, 'vendor');
  await fits(guest, 'the vendor’s page');
  await guest.locator('.tool-main a[href^="/po/"]').click();
  await guest.getByRole('button', { name: 'Can’t take this order' }).click();
  await guest.locator('#vd-name').fill('Ramesh');
  await guest.locator('#vd-reason').fill('No stock till March');
  await guest.getByRole('dialog').getByRole('button', { name: 'Can’t take this order' }).click();
  check('the vendor sees they said no', await seen(guest.getByText('You said you can’t take this order.')));
  await go(p, `/app/purchase/${order.id}`);
  check('the order says so, with the reason', (await seen(p.getByText('The vendor can’t take this order'))) && (await seen(p.getByText('No stock till March (Ramesh)'))));
  await shot(p, 'declined');
  await go(p, '/app/purchase');
  check('the list says so', await seen(p.getByText('Declined by vendor')));
  await guest.getByRole('button', { name: 'Accept it after all' }).click();
  await guest.locator('#ack-name').fill('Ramesh');
  await guest.locator('#ack-date').click();
  await guest.keyboard.type('1 Mar 2027');
  await guest.keyboard.press('Enter');
  await guest.getByRole('dialog').getByRole('button', { name: 'Acknowledge' }).last().click();
  await guest.getByRole('button', { name: 'Send progress' }).click();
  await guest.locator('#vu-percent').fill('60');
  await guest.locator('#vu-note').fill('Carcass ready, shutters next week');
  await guest.getByRole('dialog').locator('input[type=file]').setInputFiles([await picture('brown', 'Carcass')]);
  await guest.locator('#vu-name').fill('Ramesh');
  await shot(guest, 'update');
  await guest.getByRole('dialog').getByRole('button', { name: 'Send progress' }).click();
  check('the vendor’s progress shows on their link', await seen(guest.locator('.po-progress .vupdate img')));
  await shot(guest, 'order');
  await fits(guest, 'the vendor’s order');
  await go(p, `/app/purchase/${order.id}`);
  check('and on the order, with its photo', (await seen(p.getByText('Carcass ready, shutters next week'))) && (await p.locator('.vupdate img').evaluate(async (i) => { await i.decode().catch(() => undefined); return i.naturalWidth > 0; })));
  await p.locator('.vupdate').scrollIntoViewIfNeeded();
  await shot(p, 'po');
  await fits(p, 'the order');
} catch (e) {
  check('the run finished', false, String(e).slice(0, 400));
  await shot(p, 'crash');
  await shot(guest, 'crash-guest');
} finally {
  // Take back what the test made.
  await go(p, '/app').catch(() => undefined);
  if (order) await call('POST', `/api/purchase-orders/${order.id}/status`, { status: 'cancelled' });
  if (order) await call('DELETE', `/api/purchase-orders/${order.id}`);
  if (quote) await call('DELETE', `/api/quotations/${quote.id}`);
  if (proj) await call('DELETE', `/api/projects/${proj.id}`);
  for (const c of [client, vendor]) if (c) await call('DELETE', `/api/contacts/${c.id}`);
  await call('PUT', '/api/portal-settings', { accent: old.accent ?? null, welcome: old.welcome ?? null, hide: old.hide ?? [] });
}
check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 300));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : ` (${r.detail})`}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
