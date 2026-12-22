// Regression: something logged on a lead after its page opened shows on the timeline straight away (the timeline's
// clock was fixed at first render, so new entries stayed hidden until a reload), with one toast, not two.
// Uses Open WhatsApp without a connected number: the WhatsApp window is closed, nothing is sent.
// Usage: node e2e/timeline-refresh-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: timeline-refresh-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

await p.goto(`${APP}/app`);
await p.waitForLoadState('networkidle');
const lead = await p.evaluate(async (API) => {
  const ws = localStorage.getItem('archcrm.workspaceId');
  return (await (await fetch(`${API}/api/leads?pageSize=1`, { credentials: 'include', headers: { 'x-workspace-id': ws } })).json()).leads[0];
}, API);
await p.goto(`${APP}/app/leads/${lead.id}`, { waitUntil: 'networkidle' });
// Wait a moment so the entry is clearly later than the page opening.
await p.waitForTimeout(2000);
await p.getByRole('button', { name: 'Note' }).first().click();
const text = `Timeline refresh check ${Date.now()}`;
const box = p.getByRole('dialog').locator('textarea').first();
const inline = await box.isVisible().catch(() => false);
if (inline) {
  await box.fill(text);
  await p.getByRole('dialog').getByRole('button', { name: /Save|Add note/ }).last().click();
} else {
  const field = p.getByPlaceholder(/note/i).first();
  await field.fill(text);
  await p.getByRole('button', { name: /^Save( note)?$/ }).first().click();
}
await p.getByText(text).first().waitFor({ timeout: 8000 }).catch(() => {});
check('a note added after the page opened shows on the timeline without a reload', await p.getByText(text).first().isVisible().catch(() => false));
await p.waitForTimeout(800);
check('one toast, not two', (await p.getByText('Activity logged').count()) + (await p.getByText('Note added').count()) + (await p.getByText('Logged on the record.').count()) <= 1);

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
