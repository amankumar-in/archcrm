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
} finally {
  for (const l of made) {
    const ts = (await call('GET', `/api/tasks?leadId=${l.id}`)).json?.tasks ?? [];
    for (const t of ts) await call('DELETE', `/api/tasks/${t.id}`);
    await call('DELETE', `/api/leads/${l.id}`);
  }
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
