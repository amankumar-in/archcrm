// Page layouts and shared views: a field dragged into another card and one taken off the page show so on the lead; a deal
// pipeline has its own layout; a list view is saved, shared and opened by its name.
// Usage: node e2e/layouts-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]
// On the live app it only looks: nothing is changed there. Locally it puts back what it changed.
import { chromium } from 'playwright-core';

const [APP, API, STATE, ...modes] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: layouts-regressions.mjs <app-url> <api-url> <storage-state.json> [phone] [dark]');
const phone = modes.includes('phone');
const live = APP.startsWith('https');
const tag = modes.join('-') || 'desktop';
const b = await chromium.launch({ channel: 'chrome' });
const context = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 }, colorScheme: modes.includes('dark') ? 'dark' : 'light', storageState: STATE });
const p = await context.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const seen = (l) => l.first().waitFor({ timeout: 10000 }).then(() => true, () => false);
const shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/lay-${n}-${tag}.png` });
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
  await p.getByRole('option', { name, exact: true }).first().click();
};
const card = (name) => p.locator(`section.lay-card[aria-label="${name}"]`);
const field = (name) => p.locator('.lay-field', { has: p.locator('.lay-name', { hasText: new RegExp(`^${name}$`) }) });
/** Moves the mouse in steps, as a hand does. */
const drag = async (from, to) => {
  await from.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await p.waitForTimeout(200);
  const a = await from.boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  await p.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 4 });
  const z = await to.boundingBox();
  await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 15 });
  await p.waitForTimeout(250);
  await shot('drag');
  await p.mouse.up();
  await p.waitForTimeout(300);
};
const saveLayout = async () => {
  const done = p.waitForResponse((r) => r.url().includes('/api/layouts/') && r.request().method() === 'PUT');
  await p.locator('.form-actions-sticky').getByRole('button', { name: 'Save', exact: true }).click();
  return (await done).status();
};
await go('/app');

if (live) {
  await go('/app/settings/layouts');
  check('the page layout editor opens', await seen(card('About this lead')));
  check('fields can be dragged', await seen(p.getByRole('button', { name: 'Drag Budget' })));
  await fits('page layouts');
  await shot('editor');
  // Phones list cards, not tables: views are made on a wider screen.
  if (!phone) {
    await go('/app/quotations');
    await p.getByRole('button', { name: 'Add view' }).first().click();
    check('a view can be shared', await seen(p.getByText('Teams and people I choose')));
    await fits('share dialog');
    await shot('share');
  }
} else {
  const me = (await call('GET', '/api/me')).json;
  const kept = { lead: (await call('GET', '/api/layouts?object=lead')).json.layouts, deal: (await call('GET', '/api/layouts?object=deal')).json.layouts };
  const wipe = async () => {
    for (const o of ['lead', 'deal']) for (const l of (await call('GET', `/api/layouts?object=${o}`)).json.layouts) await call('DELETE', `/api/layouts/${o}/${encodeURIComponent(l.roleKey)}${l.pipelineId ? `?pipelineId=${l.pipelineId}` : ''}`);
    for (const v of (await call('GET', '/api/views?module=leads')).json.views.filter((x) => x.name.startsWith('E2E'))) await call('DELETE', `/api/views/${v.id}`);
  };
  await wipe();
  const lead = (await call('POST', '/api/leads', { name: `Layout Lead ${Date.now()}`, phone: `95${String(Date.now()).slice(-8)}`, source: 'walk_in' })).json.lead;

  // A new card, a field moved into it, and one taken off the page.
  await go('/app/settings/layouts');
  await seen(card('About this lead'));
  await p.getByRole('button', { name: 'Add card' }).click();
  await p.getByRole('textbox', { name: 'Card name' }).fill('Site facts');
  await p.getByRole('textbox', { name: 'Card name' }).press('Enter');
  check('a card is added by name', await seen(card('Site facts')));
  if (phone) {
    await field('Location').getByRole('button', { name: 'Move Location' }).click();
    await p.getByRole('menuitem', { name: 'Move to Site facts' }).click();
    await field('Budget').getByRole('button', { name: 'Move Budget' }).click();
    await p.getByRole('menuitem', { name: 'Take off the page' }).click();
  } else {
    await card('Site facts').getByRole('button', { name: /^Drag Site facts/ }).scrollIntoViewIfNeeded();
    // The new card goes up beside the first one, so both are in view.
    for (let i = 0; i < 12 && (await p.locator('.lay-page .lay-card').nth(1).getAttribute('aria-label')) !== 'Site facts'; i++) {
      await card('Site facts').getByRole('button', { name: 'Options for Site facts' }).click();
      await p.getByRole('menuitem', { name: 'Move up' }).click();
    }
    // Tall enough that nothing scrolls under the pointer.
    await p.setViewportSize({ width: 1400, height: 1400 });
    await drag(field('Location').locator('.lay-grip'), card('Site facts').locator('.lay-empty'));
    await drag(field('Carpet area').locator('.lay-grip'), card('Site facts').locator('.lay-field').first());
    await drag(field('Budget').locator('.lay-grip'), card('Not on the page').locator('.lay-empty'));
    await p.setViewportSize({ width: 1400, height: 900 });
  }
  check('the field is in the new card', (await card('Site facts').locator('.lay-field', { hasText: 'Location' }).count()) === 1);
  check('the other field is off the page', (await card('Not on the page').locator('.lay-field', { hasText: 'Budget' }).count()) === 1);
  await p.evaluate(() => scrollTo(0, 0));
  await shot('editor');
  await fits('page layouts');
  check('the layout saves', (await saveLayout()) === 200);
  check('it says who sees it', await seen(p.getByText('Everyone sees this layout.')));
  await p.reload({ waitUntil: 'networkidle' });
  check('it is kept after a reload', await seen(card('Site facts').locator('.lay-field', { hasText: 'Location' })));

  await go(`/app/leads/${lead.id}`);
  if (phone) await p.getByRole('tab', { name: 'About' }).click();
  const hs = (title) => p.locator('.hs-card', { has: p.locator('.hs-card-title', { hasText: new RegExp(`^${title}$`) }) });
  check('the lead has the new card', await seen(hs('Site facts').locator('dt', { hasText: /^Location$/ })));
  check('the field left its old card', (await hs('About this lead').locator('dt', { hasText: /^Location$/ }).count()) === 0);
  check('the lead has no Budget row', (await p.locator('.hs-props dt', { hasText: /^Budget$/ }).count()) === 0);
  await hs('Site facts').scrollIntoViewIfNeeded();
  await shot('lead');
  await fits('lead');

  // One pipeline with its own layout; other pipelines and the standard page stay as they are.
  const lines = (await call('GET', '/api/pipelines')).json.pipelines;
  const some = (await call('GET', '/api/deals')).json.deals.find((d) => !d.closedAt);
  const deal = some && (await call('GET', `/api/deals/${some.id}`)).json.deal;
  if (deal) {
    await go(`/app/pipeline/${deal.id}`);
    if (phone) await p.getByRole('tab', { name: 'About' }).click();
    const value = p.locator('.hs-props dt', { hasText: /^Deal value/ });
    check('the deal shows its value', await seen(value));
    await shot('deal');
    await fits('deal');
    await call('PUT', '/api/layouts/deal/*', { pipelineId: deal.pipelineId, hidden: ['value'], sections: null });
    await p.reload({ waitUntil: 'networkidle' });
    if (phone) await p.getByRole('tab', { name: 'About' }).click();
    await seen(p.locator('.hs-props'));
    check('its pipeline’s layout takes the value off', await value.first().waitFor({ state: 'detached', timeout: 8000 }).then(() => true, () => false));
    if (lines.length > 1) {
      await go('/app/settings/layouts');
      await p.getByRole('tab', { name: 'Deal', exact: true }).click();
      await pick(p.locator('#layout-pipeline'), lines.find((l) => l.id === deal.pipelineId).name);
      check('settings show that pipeline’s layout', await seen(card('Not on the page').locator('.lay-field', { hasText: 'Deal value' })));
    }
  }

  // A shared view, from the list.
  if (!phone) {
    await go('/app/leads');
    await p.getByRole('button', { name: 'Priority' }).first().click();
    await p.getByRole('menuitemcheckbox', { name: 'Hot' }).click();
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Save view' }).click();
    await p.locator('#view-name').fill(`E2E hot ${tag}`);
    await p.getByText('Everyone in the organization').click();
    await shot('share');
    await p.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    check('the view has its own tab', await seen(p.getByRole('tab', { name: `E2E hot ${tag}` })));
    await p.waitForTimeout(500);
    const made = (await call('GET', '/api/views?module=leads')).json.views.find((v) => v.name === `E2E hot ${tag}`);
    check('it is shared with everyone', made?.shared === true);
    await p.getByRole('button', { name: 'Rename or share' }).click();
    await p.getByText('Teams and people I choose').click();
    await p.locator('#view-people').focus();
    await p.keyboard.press('ArrowDown');
    await p.locator('.person-opt-name').first().click();
    await p.keyboard.press('Escape');
    if (!(await p.getByRole('dialog').count())) await p.getByRole('button', { name: 'Rename or share' }).click();
    else {
      await p.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
      await p.getByRole('dialog').waitFor({ state: 'detached' });
    }
    const now = (await call('GET', '/api/views?module=leads')).json.views.find((v) => v.id === made.id);
    check('it can be shared with chosen people instead', now.shared === false && now.sharedWith.length === 1, JSON.stringify(now));
    await shot('views');
  } else {
    await call('POST', '/api/views', { module: 'leads', name: 'E2E phone hot', shared: true, query: `v=${encodeURIComponent(JSON.stringify({ filters: [{ col: 'priority', op: 'in', value: 'Hot', quick: true }], match: 'all', sort: null, cols: null }))}` });
    await go('/app/leads');
    await p.getByRole('tab', { name: 'E2E phone hot' }).click();
    check('a shared view opens on the phone', await p.waitForURL(/priority=hot/, { timeout: 8000 }).then(() => true, () => false));
    await shot('views');
  }
  await wipe();
  for (const o of ['lead', 'deal']) for (const l of kept[o]) await call('PUT', `/api/layouts/${o}/${encodeURIComponent(l.roleKey)}`, { pipelineId: l.pipelineId, sections: l.sections, hidden: l.hidden });
  await call('DELETE', `/api/leads/${lead.id}`);
  void me;
}
check('no page errors', errors.length === 0, errors.join(' | '));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ` ${r.detail}`}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
