// Checks for consent: the words on a form, the offers tick, the card on a lead, and the log; then the WhatsApp
// notification settings, with answers made up here so nothing goes to WhatsApp. The records made are deleted after.
// Usage: node e2e/consent-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]
import { readFileSync } from 'node:fs';
import { chromium, request } from 'playwright-core';

const [APP, API, STATE, MODE = 'phone', SHOTS] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: consent-regressions.mjs <app-url> <api-url> <storage-state.json> [phone|desktop] [shots-dir]');
const phone = MODE === 'phone';
const state = JSON.parse(readFileSync(STATE, 'utf8'));
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const api = await request.newContext({ storageState: STATE, extraHTTPHeaders: { origin: APP } });
const wsId = state.origins.flatMap((o) => o.localStorage).find((x) => x.name === 'archcrm.workspaceId')?.value ?? (await (await api.get(`${API}/api/me`)).json()).workspaces[0].id;
const call = async (method, path, data) => {
  const r = await api.fetch(`${API}${path}`, { method, data, headers: { 'x-workspace-id': wsId } });
  if (!r.ok()) throw new Error(`${method} ${path}: ${r.status()} ${(await r.text()).slice(0, 200)}`);
  return r.status() === 204 ? null : r.json();
};
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ storageState: STATE, viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: process.env.DARK ? 'dark' : 'light' });
await ctx.addInitScript((id) => localStorage.setItem('archcrm.workspaceId', id), wsId);
const page = await ctx.newPage();
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => check('no script errors', false, e.message));
const shot = async (n) => {
  if (!SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/consent-${n}-${MODE}.png` });
};
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const stamp = Date.now().toString().slice(-6);
const name = `Consent check ${stamp}`;
let source;
let lead;
try {
  source = (await call('POST', '/api/lead-sources', { kind: 'website_form', name: `Consent form ${stamp}` })).source;
  await page.goto(`${APP}/app/settings/lead-sources/${source.id}`);
  await page.getByRole('button', { name: 'Use suggested wording' }).click();
  await page.locator('#form-consent').scrollIntoViewIfNeeded();
  await shot('builder');
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await page.getByText('Saved', { exact: true }).first().waitFor();
  check('the form maker offers wording and saves it', true);

  const token = source.links.formUrl.split('/f/')[1];
  await page.goto(`${APP}/f/${token}`);
  const box = page.getByRole('checkbox', { name: /Send me offers/ });
  await box.waitFor();
  check('the offers box starts empty', !(await box.isChecked()));
  await page.getByText('We use your details only').waitFor();
  await page.locator('#hf-name').fill(name);
  await page.locator('#hf-phone').fill(`96${stamp}44`);
  await page.getByText('Send me offers and news').click();
  await shot('form');
  check('the form fits the screen', await fits());
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.getByText('Thank you').waitFor();

  lead = (await call('GET', `/api/leads?q=${encodeURIComponent(name)}`)).leads[0];
  await page.goto(`${APP}/app/leads/${lead.id}`);
  const card = page.locator('.hs-card', { has: page.getByRole('button', { name: 'Record consent' }) });
  // On a phone the cards are on their own tab.
  if (phone) await page.getByRole('tab', { name: 'Associations' }).click();
  await card.getByText(`Website form (Consent form ${stamp})`).first().waitFor();
  check('the lead shows both answers and the form they came from', (await card.getByText('Agreed', { exact: true }).count()) === 2);
  await card.scrollIntoViewIfNeeded();
  await shot('card');

  await card.getByRole('button', { name: 'Record consent' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.getByText('Write what you told them').waitFor();
  check('a yes needs the words they agreed to', true);
  await dialog.locator('#cs-purpose').press('ArrowDown');
  await page.getByRole('option', { name: 'Contact about their enquiry' }).click();
  await dialog.getByRole('button', { name: 'They said no' }).click();
  await shot('record');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'detached' });
  if (phone) await page.getByRole('tab', { name: 'Activity', exact: true }).click();
  await page.getByText('Asked not to be contacted').first().waitFor();
  if (phone) await page.getByRole('tab', { name: 'Associations' }).click();
  check('a no to contact is shown at the top and turns offers off', !(await card.getByRole('checkbox', { name: /Send offers on WhatsApp/ }).isChecked()));
  await card.getByRole('button', { name: /See all/ }).click();
  await dialog.getByText('Send me offers and news').waitFor();
  check('the history keeps the exact words', true);
  await shot('history');
  await dialog.getByRole('button', { name: 'Close' }).first().click();

  await page.goto(`${APP}/app/settings/privacy`);
  await page.getByRole('textbox', { name: 'Search name, phone or form' }).fill(name);
  const rows = page.getByRole('list', { name: 'Consent log' }).getByRole('listitem');
  await page.waitForFunction((n) => [...document.querySelectorAll('ul[aria-label="Consent log"] li')].every((x) => x.textContent.includes(n)), name);
  check('the log finds the person', (await rows.count()) === 4, `${await rows.count()} entries`);
  await rows.first().scrollIntoViewIfNeeded();
  await shot('log');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download log' }).click()]);
  check('the log downloads', file.suggestedFilename().endsWith('.csv'));
  check('the privacy page fits the screen', await fits());

  // ---------- WhatsApp notifications to the team ----------
  let team = { connected: true, on: false, problem: null, problemAt: null, template: { state: 'none', reason: null, marketing: false }, templateError: null, people: 0, team: 4 };
  await page.route('**/api/whatsapp', (r) => r.fulfill({ json: { account: { displayPhone: '+91 98000 00000', phoneNumberId: '1', verifiedName: 'Check', createdAt: new Date().toISOString() }, signup: null } }));
  await page.route('**/api/whatsapp/templates', (r) => r.fulfill({ json: { templates: [] } }));
  await page.route('**/api/team-whatsapp**', (r) => {
    if (r.request().method() === 'POST') team = { ...team, template: { ...team.template, state: 'waiting' } };
    else if (r.request().method() === 'PUT') team = { ...team, on: r.request().postDataJSON().on };
    else if (team.template.state === 'waiting') team = { ...team, template: { ...team.template, state: 'approved' } };
    return r.fulfill({ json: team });
  });
  await page.goto(`${APP}/app/settings/whatsapp`);
  await page.getByRole('button', { name: 'Ask WhatsApp to approve the message' }).click();
  await page.getByText('WhatsApp is checking the message').waitFor();
  await page.getByRole('button', { name: 'Check again' }).click();
  await page.locator('label[for="team-wa"]').click();
  await page.getByRole('link', { name: 'Turn it on for me' }).waitFor();
  check('the firm goes from asking for approval to on', true);
  await page.getByRole('link', { name: 'Turn it on for me' }).scrollIntoViewIfNeeded();
  await shot('wa-firm');
  const kinds = ['assignments', 'mentions', 'comments', 'moves', 'quotations', 'payments', 'enquiries', 'following'];
  let mine = { settings: Object.fromEntries(kinds.map((k) => [k, { bell: true, push: true, email: false, whatsapp: k === 'assignments' }])), channels: { push: true, email: true, whatsapp: true }, whatsapp: { on: false, phone: null }, vapidKey: null };
  await page.route('**/api/notifications/settings', (r) => {
    const b = r.request().method() === 'PUT' ? r.request().postDataJSON() : null;
    if (b?.whatsapp !== undefined) mine = { ...mine, whatsapp: { on: b.whatsapp, phone: b.whatsapp ? '+919800000001' : mine.whatsapp.phone } };
    return r.fulfill({ json: mine });
  });
  await page.getByRole('link', { name: 'Turn it on for me' }).click();
  await page.locator('#nset-phone').fill('98000 00001');
  await page.getByRole('button', { name: 'Turn on', exact: true }).click();
  await page.getByRole('button', { name: 'Send me a test' }).waitFor();
  check('a person turns it on with their number and gets the WhatsApp column', (await page.getByText('WhatsApp', { exact: true }).last().boundingBox()).x + 40 < page.viewportSize().width);
  await shot('wa-mine');
  check('the notification settings fit the screen', await fits());
} catch (e) {
  check('the run finished', false, e.message.split('\n')[0]);
  await shot('stuck');
} finally {
  if (lead) await call('DELETE', `/api/leads/${lead.id}`).catch(() => undefined);
  if (source) await call('DELETE', `/api/lead-sources/${source.id}`).catch(() => undefined);
  await browser.close();
}
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
