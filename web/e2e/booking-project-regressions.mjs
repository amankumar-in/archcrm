// Booking a deal starts its project from the board, the deal and an accepted quotation; commission, approvals, e-mail-only
// leads and the ad on a lead.
// Usage: node e2e/booking-project-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: booking-project-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const look = { viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light' };
const p = await (await b.newContext({ ...look, storageState: STATE })).newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/bp-${n}-${tag}.png`, fullPage: true });
const fits = async (n) => check(`${n} fits the width`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const go = (x, path) => x.goto(`${APP}${path}`, { waitUntil: 'networkidle' });
// On a phone the menu holds hidden links to the same records.
const linked = (to) => seen(p.locator(`a[href="${to}"]:visible`));
const field = (sel, text) => p.locator(sel).click().then(() => p.keyboard.type(text)).then(() => p.keyboard.press('Enter'));
await go(p, '/app');
const stamp = Date.now().toString().slice(-6);
const live = APP.startsWith('https');
// On the live app no advance is taken, so no numbered receipt or tax invoice is made.
const advance = live ? 0 : 40000;
const made = { contacts: [], leads: [], deals: [], quotes: [], projects: [] };
const deal = async (n, extra = {}) => {
  const lead = (await call('POST', '/api/leads', { name: `E2E ${n} ${stamp}`, phone: `98${stamp}${String(made.leads.length).padStart(2, '0')}`, source: 'referral', ...extra })).json.lead;
  made.leads.push(lead.id);
  const d = (await call('POST', `/api/leads/${lead.id}/convert`, {})).json.deal;
  made.deals.push(d.id);
  return { lead, deal: d };
};
const quote = async (dealId, status) => {
  const q = (await call('POST', '/api/quotations', { dealId })).json.quotation;
  made.quotes.push(q.id);
  await call('PUT', `/api/quotations/${q.id}`, { ...q, paymentTerms: '40% booking advance\n60% on handover', items: [{ section: 'Kitchen', description: 'Base cabinets', unit: 'sqft', quantity: 100, rate: 1500, gstRate: 18 }] });
  await call('POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
  if (status) await call('POST', `/api/quotations/${q.id}/status`, { status });
  return q;
};
const projectOf = async (dealId) => (await call('GET', `/api/projects?dealId=${dealId}`)).json.projects;
const onProject = async (name, dealId) => {
  await p.waitForURL(/\/app\/projects\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => undefined);
  const list = await projectOf(dealId);
  if (list[0]) made.projects.push(list[0].id);
  check(name, list.length === 1 && p.url().includes(list[0].id), p.url());
};
const dialog = p.getByRole('dialog');
let partner;
try {
  partner = (await call('POST', '/api/contacts', { name: `E2E Partner ${stamp}`, type: 'channel_partner', commissionPercent: 5, allowDuplicate: true })).json.contact;
  made.contacts.push(partner.id);

  // Booked on the board (which opens the deal with the dialog up), with an accepted quotation.
  const one = await deal('Board', { referredById: partner.id });
  // Sent quotations are kept for the record, so the live app gets none.
  if (!live) await quote(one.deal.id, 'accepted');
  await go(p, `/app/pipeline/${one.deal.id}?book=1`);
  check('dropping a card on Booked opens the dialog', await seen(dialog));
  check('it says where the plan comes from', live || await seen(dialog.getByText('the quotation the client accepted')));
  check('starting the project is on', await dialog.getByRole('checkbox', { name: 'Start the project' }).isChecked());
  await p.locator('#b-value').fill('150000');
  await p.locator('#bk-adv').fill(String(advance));
  await field('#bk-start', '4 Jan 2027');
  await shot('book');
  await fits('the booking dialog');
  await dialog.getByRole('button', { name: 'Book and start project' }).click();
  await onProject('booking from the board opens the new project', one.deal.id);
  const full = (await call('GET', `/api/projects/${made.projects[0]}`)).json;
  check('it starts on the date chosen', full.project.startDate === '2027-01-04', full.project.startDate);
  if (!live) check('its payment plan is the quotation’s', full.milestones.map((m) => Number(m.percent)).join() === '40,60');
  await shot('project');
  await fits('the project');

  // The chain is linked on all three records.
  if (phone) await p.getByRole('tab', { name: 'Associations' }).click().catch(() => undefined);
  check('the project links to its deal', await linked(`/app/pipeline/${one.deal.id}`));
  check('and to its lead', await linked(`/app/leads/${one.lead.id}`));
  await go(p, `/app/pipeline/${one.deal.id}`);
  if (phone) await p.getByRole('tab', { name: 'Associations' }).click().catch(() => undefined);
  check('the deal links to its project', await linked(`/app/projects/${made.projects[0]}`));
  check('and to its lead', await linked(`/app/leads/${one.lead.id}`));
  check('the deal shows the referral commission', await seen(p.getByText('Referral commission')));
  check('a booked deal with a project has no Start banner', (await p.getByText('has no project yet').count()) === 0);
  await shot('deal');
  await fits('the deal');
  await go(p, `/app/leads/${one.lead.id}`);
  if (phone) await p.getByRole('tab', { name: 'Associations' }).click().catch(() => undefined);
  check('the lead links to its project', await linked(`/app/projects/${made.projects[0]}`));
  await shot('lead');
  await fits('the lead');

  // Booked from the deal without a project, then started from the banner.
  const two = await deal('Deal page');
  await go(p, `/app/pipeline/${two.deal.id}`);
  await p.locator('.pd-won-btn').first().click();
  await p.locator('#b-value').fill('500000');
  await p.locator('#bk-adv').fill('0');
  await dialog.getByText('Start the project').click();
  await dialog.getByRole('button', { name: 'Mark booked' }).click();
  check('a booked deal without a project says so', await seen(p.getByText('This deal is booked, but has no project yet')));
  await shot('banner');
  await fits('the deal with the banner');
  await p.getByRole('button', { name: 'Start project' }).first().click();
  check('no accepted quotation is explained', await seen(dialog.getByText('There is no accepted quotation')));
  await shot('start');
  await dialog.getByRole('button', { name: 'Start project' }).click();
  await onProject('Start project opens the new project', two.deal.id);

  // An accepted quotation.
  if (!live) {
  const three = await deal('Quotation');
  const q = await quote(three.deal.id);
  await go(p, `/app/quotations/${q.id}`);
  await p.getByRole('button', { name: 'Client accepted' }).first().click();
  await p.locator('#bk-adv').fill('0');
  await shot('quote');
  await dialog.getByRole('button', { name: 'Book and start project' }).click();
  await onProject('accepting a quotation books the deal and opens the project', three.deal.id);
  const after = (await call('GET', `/api/deals/${three.deal.id}`)).json;
  check('and the deal is booked', after.pipeline.stages.find((s) => s.id === after.deal.stageId)?.kind === 'won');
  }

  // Commission list
  await go(p, '/app/purchase/commissions');
  check('the commission is to pay', await seen(p.getByText(`E2E Partner ${stamp}`)));
  await shot('commissions');
  await fits('the commission list');
  await p.getByRole('button', { name: 'Record bill' }).first().click();
  check('it is 5% of the value', await seen(dialog.getByText('Commission: ₹7,500')), await dialog.innerText().catch(() => ''));
  await shot('commission');
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // The approval banner and list, shown with sample answers because one signed-in owner needs no approval.
  const held = await deal('Held');
  await p.route(`**/api/deals/${held.deal.id}`, async (r) => {
    const res = await r.fetch();
    const json = await res.json();
    await r.fulfill({ response: res, json: { ...json, approval: { stageName: 'Booked', byName: 'Meera Nair', at: new Date().toISOString(), canDecide: true, mine: false, approvers: ['Asha Rao'] } } });
  });
  await go(p, `/app/pipeline/${held.deal.id}`);
  check('a held deal shows who asked, with Approve', (await seen(p.getByText('Asked by Meera Nair'))) && (await seen(p.getByRole('button', { name: 'Approve' }))));
  await shot('held');
  await fits('the held deal');
  await p.route('**/api/approvals', (r) => r.fulfill({ json: { approvals: [{ kind: 'deal', id: held.deal.id, number: 12, title: 'Held Client', detail: 'Booked', amount: 300000, byName: 'Meera Nair', at: new Date().toISOString(), link: `/app/pipeline/${held.deal.id}` }, { kind: 'expense', id: 'x', number: 4, title: 'Tempo for plywood', detail: null, amount: 8500, byName: 'Ravi', at: new Date().toISOString(), link: '/app/purchase/expenses' }] }, headers: { 'access-control-allow-origin': APP, 'access-control-allow-credentials': 'true' } }));
  await go(p, '/app/tasks?scope=approvals');
  check('the Approvals list shows them', await seen(p.getByText('Held Client')));
  await shot('approvals');
  await fits('the approvals list');

  // A lead with only an e-mail.
  const mail = (await call('POST', '/api/leads', { name: `E2E Mail ${stamp}`, email: `e2e${stamp}@example.com`, source: 'website', message: 'x' })).json.lead;
  made.leads.push(mail.id);
  await go(p, `/app/leads/${mail.id}`);
  check('an e-mail-only lead opens', await seen(p.getByText(`e2e${stamp}@example.com`)));
  await shot('mail');
  await fits('the e-mail-only lead');

  // The ad on a lead, with a sample answer.
  await p.route(`**/api/leads/${mail.id}`, async (r) => {
    const res = await r.fetch();
    const json = await res.json();
    await r.fulfill({ response: res, json: { ...json, lead: { ...json.lead, campaign: 'Diwali kitchens', adName: 'Kitchen video', ad: { headline: 'Modular kitchens from ₹2.5 lakh', body: 'Free design visit this month.\nPune and Mumbai.', url: 'https://fb.me/x', image: 'x' } } } });
  });
  await p.route('**/ad-image*', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="628"><rect width="1200" height="628" fill="teal"/></svg>' }));
  await go(p, `/app/leads/${mail.id}`);
  if (phone) await p.getByRole('tab', { name: 'Details' }).click().catch(() => undefined);
  if (phone) await p.getByRole('tab', { name: 'About' }).click().catch(() => undefined);
  const ad = p.locator('.lead-ad');
  check('the ad’s words and picture show on the lead', (await seen(ad.getByText('Modular kitchens from ₹2.5 lakh'))) && (await seen(ad.locator('img'))));
  await ad.scrollIntoViewIfNeeded().catch(() => undefined);
  await shot('ad');
  await p.route('**/api/ad-labels', (r) => r.fulfill({ json: { items: [{ kind: 'campaign', name: 'Campaign 21055512345', leads: 14, service: null }, { kind: 'form', name: 'Free design consultation', leads: 6, service: 'modular_kitchen' }] }, headers: { 'access-control-allow-origin': APP, 'access-control-allow-credentials': 'true' } }));
  await go(p, '/app/settings/lead-sources');
  check('campaigns, ads and forms are listed in settings', await seen(p.getByText('Campaign 21055512345')));
  await p.getByRole('button', { name: 'Edit Campaign 21055512345' }).scrollIntoViewIfNeeded();
  await shot('adlabels');
  await fits('lead sources');
  await p.getByRole('button', { name: 'Edit Campaign 21055512345' }).click();
  await shot('adlabel');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
} catch (e) {
  check('the run finished', false, String(e).slice(0, 400));
  await shot('crash');
} finally {
  await p.unrouteAll({ behavior: 'ignoreErrors' });
  await go(p, '/app').catch(() => undefined);
  const gone = [];
  for (const [kind, ids] of [['projects', made.projects], ['quotations', made.quotes], ['deals', made.deals], ['leads', made.leads], ['contacts', made.contacts]]) for (const id of ids) { const r = await call('DELETE', `/api/${kind}/${id}`); if (r.status >= 300) gone.push(`${kind} ${r.status} ${r.json?.message ?? ''}`); }
  if (gone.length) console.log('Left behind:', gone.join(' | '));
}
check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 300));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : ` (${r.detail})`}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
