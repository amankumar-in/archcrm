// Link, file and location fields, and validation rules: made in Settings, used on a lead, seen from the other side.
// Usage: node e2e/field-types-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
// On the live app it only looks: nothing is made there. Locally it removes what it made.
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: field-types-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const live = APP.startsWith('https');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const context = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light', storageState: STATE, geolocation: { latitude: 18.5204, longitude: 73.8567 }, permissions: ['geolocation'] });
const p = await context.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/fields-${n}-${tag}.png` });
const fits = async (n) => check(`${n} fits the width`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { ...(body ? { 'content-type': 'application/json' } : {}), 'x-workspace-id': localStorage.getItem('archcrm.workspaceId') ?? '' }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );
const go = (path) => p.goto(`${APP}${path}`, { waitUntil: 'networkidle' });
const pick = async (locator, name) => {
  await locator.focus();
  await p.keyboard.press('ArrowDown');
  await p.getByRole('option', { name, exact: typeof name === 'string' }).first().click();
};
await go('/app');

if (live) {
  await go('/app/settings/validation');
  check('the Validation rules page opens', await seen(p.getByRole('button', { name: 'Create rule' })));
  await fits('validation rules');
  await shot('rules');
  await go('/app/settings/fields');
  await p.getByRole('button', { name: 'Create field' }).click();
  await p.locator('#cf-type').focus();
  await p.keyboard.press('ArrowDown');
  for (const n of ['Link to a record', 'File', 'Location']) check(`${n} is a field type`, await seen(p.getByRole('option', { name: n, exact: true })));
} else {
  const mark = `E2E ${tag}`;
  const wipe = async () => {
    for (const f of (await call('GET', '/api/custom-fields?object=lead')).json.fields.filter((x) => x.label.startsWith('E2E'))) await call('DELETE', `/api/custom-fields/${f.id}`);
    for (const r of (await call('GET', '/api/validation-rules')).json.rules.filter((x) => x.name.startsWith('E2E'))) await call('DELETE', `/api/validation-rules/${r.id}`);
  };
  await wipe();
  const stamp = String(Date.now()).slice(-8);
  const person = (await call('POST', '/api/contacts', { name: `Broker ${stamp}`, type: 'referrer', phone: `97${stamp}` })).json.contact;
  const lead = (await call('POST', '/api/leads', { name: `Field Lead ${stamp}`, phone: `96${stamp}`, source: 'walk_in' })).json.lead;

  // The fields are made in Settings.
  for (const [label, type] of [[`${mark} referrer`, 'Link to a record'], [`${mark} plan`, 'File'], [`${mark} plot`, 'Location']]) {
    await go('/app/settings/fields');
    await p.getByRole('button', { name: 'Create field' }).click();
    await p.locator('#cf-label').fill(label);
    await pick(p.locator('#cf-type'), type);
    if (type === 'Link to a record') {
      check('a link field asks what it links to', await seen(p.getByText('Links to', { exact: true })));
      await shot('create');
      await fits('create field');
    }
    await p.locator('.create-panel-foot button[type=submit]').click();
    await p.locator('#cf-label').waitFor({ state: 'detached' });
  }
  check('three new fields are made', (await call('GET', '/api/custom-fields?object=lead')).json.fields.filter((x) => x.label.startsWith(mark)).length === 3);

  // Filled on a lead.
  const open = async () => {
    await go(`/app/leads/${lead.id}`);
    if (phone) await p.getByRole('tab', { name: 'About' }).click();
  };
  const edit = (label) => p.getByRole('button', { name: `Edit ${label}` }).click();
  const save = async () => {
    await p.locator('.cf-edit button[type=submit]').click();
    await p.locator('.cf-edit').waitFor({ state: 'detached' });
    await p.getByRole('button', { name: 'Dismiss' }).first().click({ timeout: 2000 }).catch(() => undefined);
    await p.locator('[role=alert]').first().waitFor({ state: 'detached', timeout: 15000 }).catch(() => undefined);
  };
  await open();
  await edit(`${mark} referrer`);
  await p.locator('.cf-edit input').first().fill(`Broker ${stamp}`);
  await p.getByRole('option', { name: new RegExp(`Broker ${stamp}`) }).click();
  await save();
  check('the link shows the person and opens them', (await p.getByRole('link', { name: `Broker ${stamp}` }).first().getAttribute('href')) === `/app/contacts/${person.id}`);
  await edit(`${mark} plan`);
  await p.locator('.cf-edit input[type=file]').setInputFiles({ name: 'floor-plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await seen(p.locator('.cf-file-list'));
  await save();
  const href = await p.getByRole('link', { name: 'floor-plan.pdf' }).first().getAttribute('href');
  check('the file opens', (await p.evaluate(async (u) => (await fetch(u, { credentials: 'include' })).status, href)) === 200);
  await edit(`${mark} plot`);
  await p.locator('.cf-edit input').first().fill('Survey 42, Mulshi');
  await p.getByRole('button', { name: 'Use my location' }).click();
  check('the exact point is kept beside the address', await seen(p.getByText('Exact point: 18.5204, 73.8567')));
  await shot('edit');
  await save();
  check('the place opens Google Maps', (await p.getByRole('link', { name: 'Survey 42, Mulshi' }).first().getAttribute('href'))?.includes('18.5204'));
  await p.getByRole('link', { name: 'floor-plan.pdf' }).first().scrollIntoViewIfNeeded();
  await shot('lead');
  await fits('lead');

  // The other side of the link.
  await go(`/app/contacts/${person.id}`);
  const back = p.getByRole('link', { name: `Field Lead ${stamp}` });
  if (phone) await p.getByRole('tab', { name: 'Associations' }).click();
  check('the person shows the lead that links to them', await seen(back));
  await back.first().scrollIntoViewIfNeeded().catch(() => undefined);
  await shot('other-side');

  // As a column in the list.
  if (!phone) {
    const list = await call('GET', '/api/leads?status=all&pageSize=5');
    check('the lead list carries the linked name', list.json.leads.find((x) => x.id === lead.id)?.custom && Object.values(list.json.leads.find((x) => x.id === lead.id).custom).some((v) => v?.label === `Broker ${stamp}`));
  }

  // A validation rule, made in Settings, stops the save with its message.
  await go('/app/settings/validation');
  await p.getByRole('button', { name: 'Create rule' }).click();
  await p.locator('#vr-name').fill(`${mark} hot needs budget`);
  const row = (i) => p.locator('.create-form .test-row').nth(i);
  await p.getByRole('button', { name: 'Add condition' }).click();
  await pick(row(0).getByLabel('Field'), 'Priority');
  await pick(row(0).getByLabel('Value'), /hot/i);
  await p.getByRole('button', { name: 'Add condition' }).click();
  await pick(row(1).getByLabel('Field'), 'Budget');
  await pick(row(1).getByLabel('Test'), 'is empty');
  await p.locator('#vr-message').fill('Add a budget before marking a lead hot.');
  await shot('rule');
  await fits('rule panel');
  await p.locator('.create-panel-foot button[type=submit]').click();
  await p.locator('#vr-name').waitFor({ state: 'detached' });
  check('the rule reads as a sentence', await seen(p.getByText(/Priority is Hot.* and Budget is empty/)));
  await shot('rules');
  await fits('validation rules');
  const stopped = await call('PATCH', `/api/leads/${lead.id}`, { priority: 'hot' });
  check('the save is stopped with the message', stopped.status === 400 && stopped.json.message === 'Add a budget before marking a lead hot.', JSON.stringify(stopped));
  check('other changes still save', (await call('PATCH', `/api/leads/${lead.id}`, { city: 'Pune' })).status === 200);

  await wipe();
  await call('DELETE', `/api/leads/${lead.id}`);
  await call('DELETE', `/api/contacts/${person.id}`);
}
check('no page errors', errors.length === 0, errors.join(' | '));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ` ${r.detail}`}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
