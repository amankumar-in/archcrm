// Checks for Pipeline and Deals (research: docs/research/pipeline-deals.md). Signed-in browser state required.
// Usage: node e2e/pipeline-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: pipeline-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, body) =>
  p.evaluate(
    async ({ API, method, path, body }) => {
      const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
      const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'content-type': 'application/json', 'x-workspace-id': ws }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, method, path, body },
  );

await p.goto(`${APP}/app/pipeline`, { waitUntil: 'networkidle' });
const before = (await call('GET', '/api/pipelines')).json.pipelines[0];
const restore = { name: before.name, probabilityEnabled: before.probabilityEnabled, stages: before.stages.map((s) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind, rottingDays: s.rottingDays })) };
let copyId = null;
let dealId = null;
// Click-through review [19][20]: plain stage totals, "+ Add deal" always visible, the page itself does not scroll.
{
  await p.waitForSelector('.dcol-head');
  const board = await p.evaluate(() => {
    const main = document.getElementById('main-content');
    return {
      metas: [...document.querySelectorAll('.dcol-head .dcol-meta:not(.dcol-weighted)')].map((m) => m.textContent ?? ''),
      addOpacity: [...document.querySelectorAll('.dcol-add.is-top')].map((a) => getComputedStyle(a).opacity),
      pageScroll: main ? main.scrollHeight - main.clientHeight : -1,
      count: document.querySelector('.pd-count')?.textContent ?? '',
    };
  });
  check('stage header shows the plain total and count, weighted only on its own labelled line', board.metas.length > 0 && board.metas.every((m) => /₹.* · \d+ deals?$/.test(m)), board.metas.join(' | '));
  check('"+ Add deal" is visible in every open column without hovering', board.addOpacity.length > 0 && board.addOpacity.every((o) => o === '1'), board.addOpacity.join(','));
  check('the deals page does not scroll; columns scroll on their own', board.pageScroll <= 1, String(board.pageScroll));
  check('the count says open deals while won and lost are hidden', /open deals?/.test(board.count), board.count);
}
try {
  // Pipeline editor: insert a stage with "+" (defaults to 100%), turn Deal probability off, save.
  await p.getByRole('button', { name: /Edit pipeline|Edit stages/ }).first().click();
  await p.waitForTimeout(600);
  const second = p.locator('.pe-stage').nth(1);
  await second.hover();
  await second.locator('.pe-insert').click();
  const inserted = p.locator('.pe-stage').nth(1);
  check('"+" inserts a New stage at 100%', (await inserted.locator('input').first().inputValue()) === 'New stage' && (await inserted.locator('input[type=number]').first().inputValue()) === '100');
  await inserted.locator('input').first().fill(`E2E stage`);
  await p.locator('#pe-prob').click({ force: true });
  await p.getByRole('button', { name: 'Save changes' }).click();
  await p.waitForTimeout(1200);
  const after = (await call('GET', '/api/pipelines')).json.pipelines.find((x) => x.id === before.id);
  check('editor saves the new stage in place and probability off', after.stages[1]?.name === 'E2E stage' && after.probabilityEnabled === false, after.stages.map((s) => s.name).join(','));
  check('board hides weighted values when probability is off', (await p.locator('.dcol-head [aria-label="Likely to win"]').count()) === 0 && (await p.locator('.dcol-head').count()) > 0);

  // ⋯ Duplicate pipeline, then delete the empty copy.
  await p.getByRole('button', { name: /Edit pipeline|Edit stages/ }).first().click();
  await p.getByRole('button', { name: 'More pipeline actions' }).click();
  await p.getByRole('menuitem', { name: 'Duplicate pipeline' }).click();
  await p.waitForTimeout(1000);
  const copy = (await call('GET', '/api/pipelines')).json.pipelines.find((x) => x.name === `${before.name} (copy)`);
  copyId = copy?.id ?? null;
  check('Duplicate pipeline makes "<name> (copy)" with the same stages', copy?.stages.length === after.stages.length);
  await p.getByRole('button', { name: 'Cancel' }).first().click();

  // Add deal dialog: a new person, title prefilled from the name, stage picked on the chevron bar.
  const stamp = Date.now().toString().slice(-6);
  await p.goto(`${APP}/app/pipeline`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Deal', exact: true }).click();
  const dlg = p.getByRole('dialog');
  await dlg.locator('#ad-person').fill(`E2E Person ${stamp}`);
  await p.waitForTimeout(900);
  await p.getByText(`Add "E2E Person ${stamp}" as a new person`).click();
  check('choosing the person prefills the title', (await dlg.locator('#ad-title').inputValue()) === `E2E Person ${stamp} interiors`);
  await dlg.locator('.ad-step').nth(1).click();
  await dlg.locator('#ad-phone').fill(`97${stamp}88`);
  await dlg.locator('#ad-source').click();
  await p.keyboard.type('Website');
  await p.keyboard.press('Enter');
  await dlg.getByRole('button', { name: 'Save', exact: true }).click();
  await p.waitForTimeout(1500);
  const made = ((await call('GET', `/api/deals?pipelineId=${before.id}`)).json?.deals ?? []).find((x) => x.name === `E2E Person ${stamp} interiors`);
  check('Add deal creates the deal in the picked stage', made?.stageId === after.stages[1].id, made ? made.stageId : 'not created');
  dealId = made?.id ?? null;

  // Mark as lost with a comment: the comment shows on the deal as a note.
  if (dealId) {
    await p.goto(`${APP}/app/pipeline/${dealId}`, { waitUntil: 'networkidle' });
    await p.locator('.pd-lost-btn').click();
    await p.waitForTimeout(600);
    const lostDlg = p.locator('[role=dialog]').filter({ hasText: 'Why was it lost?' });
    check('Mark as lost dialog has the reasons link and a red Mark as lost', (await lostDlg.getByText('Manage lost reasons').count()) === 1 && (await lostDlg.getByRole('button', { name: 'Mark as lost' }).count()) === 1);
    await lostDlg.getByText('Choose', { exact: true }).click();
    await p.keyboard.press('Enter');
    await lostDlg.locator('#lost-comment').fill(`E2E lost note ${stamp}`);
    await lostDlg.getByRole('button', { name: 'Mark as lost' }).click();
    await p.waitForTimeout(1500);
    check('the lost comment shows as a note on the deal', (await p.getByText(`E2E lost note ${stamp}`).count()) > 0);
  }

  // List view: hover card, pencil edit of the value, archive and back, delete and restore.
  if (dealId) {
    await call('POST', '/api/deals/archive', { ids: [dealId], archived: false });
    await call('PATCH', `/api/deals/${dealId}`, { stageId: after.stages[1].id });
    await p.goto(`${APP}/app/pipeline?view=list&q=${encodeURIComponent(`E2E Person ${stamp}`)}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    await p.locator('.dhc-trigger').first().hover();
    await p.waitForTimeout(700);
    check('list title shows a hover card with Pipeline → Stage', (await p.locator('.dhc-path').count()) === 1);
    const row = p.locator('tbody tr').first();
    await row.hover();
    await row.getByRole('button', { name: 'Edit value' }).click();
    await p.locator('.ie-form input').fill('450000');
    await p.locator('.ie-form').getByRole('button', { name: 'Save' }).click();
    await p.waitForTimeout(1000);
    const v = (await call('GET', `/api/deals/${dealId}`)).json?.deal?.value;
    check('pencil edits the value in place', Number(v) === 450000, String(v));
    check('saving the pencil edit stays on the list', p.url().includes('view=list'), p.url());
    await p.waitForTimeout(500);
    await p.getByRole('checkbox', { name: 'Select row' }).first().dispatchEvent('click', undefined, { timeout: 5000 });
    await p.locator('.bulkbar').getByRole('button', { name: 'Archive', exact: true }).click();
    await p.locator('[role=dialog]').filter({ hasText: 'Archive these deals?' }).getByRole('button', { name: 'Archive', exact: true }).click();
    await p.waitForTimeout(1200);
    const archivedIds = ((await call('GET', `/api/deals?pipelineId=${before.id}&archived=1`)).json?.deals ?? []).map((x) => x.id);
    check('Archive moves the deal to the Archive view', archivedIds.includes(dealId));
    await call('POST', '/api/deals/archive', { ids: [dealId], archived: false });
    await call('DELETE', `/api/deals/${dealId}`);
    await p.goto(`${APP}/app/pipeline?view=list`, { waitUntil: 'networkidle' });
    await p.getByRole('button', { name: 'Restore deleted deals' }).first().click();
    await p.locator('.side-panel').getByText(`E2E Person ${stamp} interiors`).click();
    await p.locator('.side-panel').getByRole('button', { name: /Restore deals/ }).click();
    await p.waitForTimeout(1200);
    check('Restore deleted deals brings the deal back', (await call('GET', `/api/deals/${dealId}`)).status === 200);
  }

  // Customise deal cards: add Deal number to the cards (this person, this pipeline), then put the default back.
  await p.goto(`${APP}/app/pipeline`, { waitUntil: 'networkidle' });
  await p.locator('.pd-toolbar').getByRole('button', { name: /Residential|Commercial|pipeline/i }).first().click();
  await p.getByRole('menuitem', { name: 'Customise deal cards' }).click();
  const panel = p.locator('.cf-panel');
  check('Customise deal cards says it applies only to you', (await panel.innerText()).includes('only to you'));
  await panel.getByLabel('Deal number').check({ force: true });
  await panel.getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(500);
  check('cards show the added field', (await p.locator('.dcard-extra', { hasText: /^D-\d+/ }).count()) > 0);
  await p.evaluate((id) => localStorage.removeItem(`archcrm.cardFields.${id}`), before.id);

  // Phone deal page: stage stepper, Timeline | Details, floating pill.
  const phone = await b.newContext({ viewport: { width: 390, height: 844 }, storageState: STATE, hasTouch: true });
  const pp = await phone.newPage();
  const anyDeal = ((await call('GET', `/api/deals?pipelineId=${before.id}`)).json?.deals ?? [])[0];
  if (anyDeal) {
    await pp.goto(`${APP}/app/pipeline/${anyDeal.id}`, { waitUntil: 'networkidle' });
    await pp.waitForTimeout(1000);
    check('phone deal shows the stage stepper', (await pp.locator('.pd-stepper').count()) === 1);
    check('the deal page uses the shared record shell', (await pp.locator('.hs-phone').count()) === 1);
    check('phone deal has the floating add pill', (await pp.locator('.pd-phone-pill').count()) === 1);
    // The deal uses the same record shell as leads and contacts: Activity, Associations, About on a phone.
    await pp.getByRole('tab', { name: 'About' }).click();
    check('phone About shows the deal summary', (await pp.getByText('Expected booking date').count()) > 0);
  }
  await phone.close();
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (copyId) await call('DELETE', `/api/pipelines/${copyId}`);
  if (dealId) await call('DELETE', `/api/deals/${dealId}`);
  const e2eContacts = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of e2eContacts.filter((x) => x.name.startsWith('E2E '))) await call('DELETE', `/api/contacts/${c.id}`);
  const e2eLeads = (await call('GET', '/api/leads?status=all&pageSize=50&q=E2E%20Person')).json?.leads ?? [];
  for (const l of e2eLeads) await call('DELETE', `/api/leads/${l.id}`);
  const now = (await call('GET', '/api/pipelines')).json.pipelines.find((x) => x.id === before.id);
  const e2e = now.stages.find((s) => s.name === 'E2E stage');
  await call('PUT', `/api/pipelines/${before.id}`, { ...restore, stages: restore.stages.filter((s) => !e2e || s.id !== e2e.id) });
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
