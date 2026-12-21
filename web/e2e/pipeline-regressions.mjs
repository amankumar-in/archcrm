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
  check('board hides weighted values when probability is off', (await p.locator('.dcol-head [aria-label="Weighted"]').count()) === 0 && (await p.locator('.dcol-head').count()) > 0);

  // ⋯ Duplicate pipeline, then delete the empty copy.
  await p.getByRole('button', { name: /Edit pipeline|Edit stages/ }).first().click();
  await p.getByRole('button', { name: 'More pipeline actions' }).click();
  await p.getByRole('menuitem', { name: 'Duplicate pipeline' }).click();
  await p.waitForTimeout(1000);
  const copy = (await call('GET', '/api/pipelines')).json.pipelines.find((x) => x.name === `${before.name} (copy)`);
  copyId = copy?.id ?? null;
  check('Duplicate pipeline makes "<name> (copy)" with the same stages', copy?.stages.length === after.stages.length);
  await p.getByRole('button', { name: 'Cancel' }).first().click();
} catch (e) {
  check('script ran to the end', false, String(e.message).split('\n')[0]);
} finally {
  if (copyId) await call('DELETE', `/api/pipelines/${copyId}`);
  const now = (await call('GET', '/api/pipelines')).json.pipelines.find((x) => x.id === before.id);
  const e2e = now.stages.find((s) => s.name === 'E2E stage');
  await call('PUT', `/api/pipelines/${before.id}`, { ...restore, stages: restore.stages.filter((s) => !e2e || s.id !== e2e.id) });
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
