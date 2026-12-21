// Checks for Leads and Contacts features (research: docs/research/leads-contacts.md). Signed-in browser state required.
// Usage: node e2e/leads-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: leads-regressions.mjs <app-url> <api-url> <storage-state.json>');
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

await p.goto(`${APP}/app/leads`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1000);
const stamp = Date.now().toString().slice(-6);
const made = [];
const madeContacts = [];
for (const n of [1, 2]) made.push((await call('POST', '/api/leads', { name: `E2E Bulk ${stamp}-${n}`, phone: `98${stamp}0${n}`.slice(0, 10), source: 'website' })).json?.lead);

try {
  // All filters: groups joined by OR.
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'All filters' }).click();
  await p.waitForTimeout(300);
  check('All filters panel opens', (await p.locator('.dt-allfilters').count()) === 1);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  check('Esc closes the All filters panel', (await p.locator('.dt-allfilters').count()) === 0);

  // Bulk Create tasks: one task per selected lead, linked to it.
  await p.getByPlaceholder('Search leads').last().fill(`E2E Bulk ${stamp}`);
  await p.waitForTimeout(800);
  const rows = p.getByRole('checkbox', { name: 'Select row' });
  await rows.nth(0).dispatchEvent('click');
  await rows.nth(1).dispatchEvent('click');
  await p.getByRole('button', { name: 'Create tasks' }).click();
  await p.waitForTimeout(400);
  await p.getByLabel('Task title').fill(`E2E follow-up ${stamp}`);
  await p.getByRole('button', { name: 'Create 2 tasks' }).click();
  await p.waitForTimeout(1200);
  const tasks = await Promise.all(made.map((l) => call('GET', `/api/tasks?leadId=${l.id}`)));
  check('bulk Create tasks links one task to each lead', tasks.every((r) => r.json?.tasks?.some((t) => t.title === `E2E follow-up ${stamp}`)));

  // Import wizard: Type, Upload (paste), Map, Details, duplicate review, finish. Row 1 matches an existing lead.
  await p.goto(`${APP}/app/leads`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Import', exact: true }).click();
  const wiz = p.locator('.imp-page');
  await wiz.getByRole('button', { name: 'Next', exact: true }).click();
  const csv = `Full name\tMobile\tCity\nE2E Bulk ${stamp}-1\t${made[0].phone}\tNashik\nE2E Import ${stamp}\t97${stamp}55\tThane`;
  await p.getByLabel('Or paste directly from your spreadsheet').fill(csv);
  await wiz.getByRole('button', { name: 'Next', exact: true }).click();
  const mappedTicks = await p.locator('.imp-tick').count();
  check('import guesses the column mapping', mappedTicks === 3, String(mappedTicks));
  await wiz.getByRole('button', { name: 'Next', exact: true }).click();
  await p.getByLabel(/expect to hear from us/).check({ force: true });
  await wiz.getByRole('button', { name: 'Check for duplicates', exact: true }).click();
  await p.waitForTimeout(1200);
  const summary = await p.locator('.imp-summary').innerText();
  check('import preview finds 1 new and 1 duplicate', /1\s*new records/.test(summary) && /1\s*rows match/.test(summary), summary.replace(/\s+/g, ' '));
  await p.locator('.imp-group-head').first().click();
  check('duplicate group compares ArchCRM and the file', (await p.locator('.imp-compare').count()) === 1);
  await wiz.getByRole('button', { name: 'Finish import', exact: true }).click();
  await p.waitForTimeout(1500);
  const done = await p.locator('.imp-page').innerText();
  check('import creates 1 and updates 1', /1 leads created, 1 updated/.test(done), done.slice(0, 80));
  const updated = (await call('GET', `/api/leads/${made[0].id}`)).json?.lead;
  check('merge filled the empty city', updated?.city === 'Nashik', updated?.city);
  await wiz.getByRole('button', { name: 'Done', exact: true }).click();
  const imported = (await call('GET', `/api/leads?q=${encodeURIComponent(`E2E Import ${stamp}`)}`)).json?.leads ?? [];
  made.push(...imported);

  // Duplicates manager: a pair by phone, review side by side, pick a value, merge, then the merged number finds the kept record.
  const c1 = (await call('POST', '/api/contacts', { name: `E2E Dup ${stamp} A`, phone: `96${stamp}11`, city: 'Pune', type: 'client', allowDuplicate: true })).json?.contact;
  const c2 = (await call('POST', '/api/contacts', { name: `E2E Dup ${stamp} B`, phone: `96${stamp}11`, email: `dup${stamp}@example.com`, city: 'Thane', type: 'client', allowDuplicate: true })).json?.contact;
  madeContacts.push(c1, c2);
  await p.goto(`${APP}/app/contacts/duplicates`, { waitUntil: 'networkidle' });
  const row = p.locator('tr', { hasText: `E2E Dup ${stamp} A` });
  check('duplicates manager lists the pair', (await row.count()) === 1);
  await row.getByRole('button', { name: 'Review' }).click();
  await p.waitForTimeout(1200);
  const modal = p.getByRole('dialog');
  check('review shows both records and a merged preview', (await modal.locator('.dup-card').count()) === 2 && (await modal.locator('.dup-preview').count()) === 1);
  await modal.locator('fieldset', { hasText: 'City' }).getByText('Thane').click();
  check('picking a value updates the preview', (await modal.locator('.dup-preview').innerText()).includes('Thane'));
  await modal.getByRole('button', { name: 'Merge and review next' }).click();
  await p.waitForTimeout(1500);
  // The review keeps the pair's first record (pairs are ordered by id), so look at both.
  const both = await Promise.all([c1, c2].map(async (x) => (await call('GET', `/api/contacts/${x.id}`)).json?.contact));
  const kept = both.find((x) => x && !x.archivedAt);
  const gone = both.find((x) => x && x.archivedAt);
  check('merge keeps the chosen city and the other e-mail', kept?.city === 'Thane' && kept?.email === `dup${stamp}@example.com`, `${kept?.city} ${kept?.email}`);
  const byOld = (await call('GET', `/api/contacts?q=C-${String(gone?.number).padStart(4, '0')}`)).json?.contacts ?? [];
  check('the merged C-number finds the kept contact', byOld.some((x) => x.id === kept?.id));

  // Contact composer: log a call with an outcome on the contact itself; it shows on the timeline.
  await p.goto(`${APP}/app/contacts/${kept.id}?log=call`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const comp = p.locator('#contact-composer');
  check('contact page opens the composer on Call', (await comp.getByRole('tab', { name: 'Log call' }).getAttribute('aria-selected')) === 'true');
  await comp.getByRole('button', { name: 'No answer' }).click();
  await comp.getByRole('textbox').first().fill(`E2E call ${stamp}`);
  await comp.getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(1200);
  check('the logged call shows on the contact timeline', (await p.getByText(`E2E call ${stamp}`).count()) > 0);

  // A meeting with the person as a guest shows on their contact page (calendar ↔ contact).
  const meetAt = new Date(Date.now() + 2 * 86_400_000);
  meetAt.setHours(11, 0, 0, 0);
  const meet = (await call('POST', '/api/calendar/events', { title: `E2E meet ${stamp}`, type: 'client_meeting', startAt: meetAt.toISOString(), endAt: new Date(meetAt.getTime() + 3600_000).toISOString(), guestContacts: [kept.id] })).json?.event;
  await p.goto(`${APP}/app/contacts/${kept.id}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  check('a meeting with the contact shows on their page', (await p.getByText(`E2E meet ${stamp}`).count()) > 0);
  if (meet) await call('DELETE', `/api/calendar/events/${meet.id}`);

  // Property history: change a contact's city, then see it with the old value; Restore puts it back.
  await call('PATCH', `/api/contacts/${kept.id}`, { city: 'Nagpur' });
  await p.goto(`${APP}/app/contacts/${kept.id}`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'More' }).last().click().catch(async () => p.locator('.hs-more button, [aria-label="More"]').first().click());
  await p.getByRole('menuitem', { name: 'View property history' }).click();
  const hist = p.locator('.rh-panel');
  await hist.locator('tbody tr').first().waitFor();
  const histText = await hist.innerText();
  check('property history shows the change with the old value', histText.includes('Nagpur') && histText.includes('was Thane'), histText.replace(/\s+/g, ' ').slice(0, 120));
  await hist.locator('tr', { hasText: 'Nagpur' }).getByRole('button', { name: 'Restore' }).click();
  await p.waitForTimeout(800);
  check('Restore puts the earlier value back', (await call('GET', `/api/contacts/${kept.id}`)).json?.contact?.city === 'Thane');

  // Restore deleted: delete a lead, bring it back from the list's ⋮ menu.
  const deletedLead = made[made.length - 1];
  await call('DELETE', `/api/leads/${deletedLead.id}`);
  await p.goto(`${APP}/app/leads`, { waitUntil: 'networkidle' });
  await p.locator('.page-header button[aria-haspopup], .quick-actions button[aria-haspopup]').last().click();
  await p.getByRole('menuitem', { name: 'Restore deleted' }).click();
  const rp = p.locator('.rh-panel');
  await rp.getByRole('checkbox', { name: `Select ${deletedLead.name}` }).dispatchEvent('click');
  await rp.getByRole('button', { name: /^Restore/ }).click();
  await p.waitForTimeout(1000);
  check('Restore deleted brings a deleted lead back', ((await call('GET', `/api/leads?status=all&q=${encodeURIComponent(deletedLead.name)}`)).json?.leads ?? []).some((x) => x.id === deletedLead.id));

  // Export dialog: view name, row count, file name and columns.
  await p.getByRole('button', { name: 'Export', exact: true }).last().click();
  const ex = p.locator('[role=dialog]').filter({ hasText: 'Export view' });
  const exText = await ex.innerText();
  check('Export opens a dialog with the row count and column choice', /rows? in 1 file/.test(exText) && exText.includes('Columns in this view'), exText.replace(/\s+/g, ' ').slice(0, 80));
  await ex.getByRole('button', { name: 'Cancel' }).click();

  // Phone: swiping a lead card left reveals Call, WhatsApp, Log call and Task; Log call opens the lead on the call composer.
  const phone = await b.newContext({ viewport: { width: 390, height: 844 }, storageState: STATE, hasTouch: true });
  const pp = await phone.newPage();
  await pp.goto(`${APP}/app/leads`, { waitUntil: 'networkidle' });
  await pp.waitForTimeout(800);
  const swipe = async (el) =>
    el.evaluate((li) => {
      const r = li.getBoundingClientRect();
      const y = r.top + r.height / 2;
      const ev = (type, x) => li.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true }));
      ev('pointerdown', r.right - 20);
      for (const x of [r.right - 40, r.right - 90, r.right - 160, r.right - 220]) ev('pointermove', x);
      ev('pointerup', r.right - 220);
    });
  const first = pp.locator('.swipe-row').first();
  await swipe(first);
  await pp.waitForTimeout(400);
  const labelsShown = await first.locator('.swipe-label').allInnerTexts();
  check('phone swipe opens the row actions', (await first.getAttribute('class')).includes('is-open') && labelsShown.join(',') === 'Call,WhatsApp,Log call,Task', labelsShown.join(','));
  await first.getByRole('button', { name: 'Log call' }).click();
  await pp.waitForURL(/\/app\/leads\/[0-9a-f-]+/);
  await pp.waitForTimeout(1200);
  check('Log call opens the lead on the call composer', (await pp.locator('#lead-composer').count()) === 1 && !pp.url().includes('log='), pp.url());
  await phone.close();
} catch (e) {
  // A step that throws is a failed check; the checks before it still print.
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  // Leads made here also made contacts (imported people join Contacts): remove every E2E contact too.
  const e2e = (await call('GET', '/api/contacts?pageSize=200&q=E2E')).json?.contacts ?? [];
  for (const c of [...madeContacts, ...e2e.filter((x) => x.name.startsWith('E2E '))]) await call('DELETE', `/api/contacts/${c.id}`).catch(() => undefined);
  for (const l of made) {
    const ts = (await call('GET', `/api/tasks?leadId=${l.id}`)).json?.tasks ?? [];
    for (const t of ts) await call('DELETE', `/api/tasks/${t.id}`);
    await call('DELETE', `/api/leads/${l.id}`);
  }
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
