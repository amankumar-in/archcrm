// Checks for the project page from the click-through review [26][27]. Read-only.
// Usage: node e2e/project-page-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: project-page-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE })).newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

await p.goto(`${APP}/app`);
const id = await p.evaluate(async (API) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await (await fetch(`${API}/api/projects`, { credentials: 'include', headers: { 'x-workspace-id': ws } })).json();
  return (r.projects.find((x) => x.stageName || x.currentStage) ?? r.projects[0])?.id;
}, API);
await p.goto(`${APP}/app/projects/${id}`);
await p.locator('.hs-tabs').first().waitFor({ timeout: 20000 });
const rows = await p.evaluate(() => {
  const tabs = [...document.querySelector('.hs-tabs').querySelectorAll('.hs-tab')];
  return new Set(tabs.map((t) => Math.round(t.getBoundingClientRect().top))).size;
});
check('the project tabs sit on one row', rows === 1, `${rows} rows`);
const more = p.locator('.hs-tabs .hs-tab', { hasText: 'More tabs' });
await more.click();
await p.waitForTimeout(500);
const items = await p.locator('[role="menuitemradio"]').allInnerTexts();
check('More tabs opens a menu of the other sections', items.length >= 3, items.slice(0, 4).join(', '));
await p.locator('[role="menuitemradio"]').first().click();
await p.waitForTimeout(1000);
check('picking a section shows its name on the More tab', (await p.locator('.hs-tabs .hs-tab.is-on').innerText()).trim() === items[0].replace(/\s*\(\d+\)$/, ''), await p.locator('.hs-tabs .hs-tab.is-on').innerText());
check('there is no second row of tabs', (await p.locator('nav.stage-tabs').count()) === 0);
await p.goto(`${APP}/app/projects/${id}`);
await p.locator('.path-step').first().waitFor({ timeout: 20000 }).catch(() => {});
if (await p.locator('.path-step').count()) {
  check('every stage name is there in full on hover', (await p.locator('.path-step [title]').count()) === (await p.locator('.path-step').count()));
  await p.locator('.path-step button').nth(1).click();
  await p.waitForTimeout(800);
  check('clicking a stage opens the schedule', p.url().endsWith('/schedule'), p.url());
}

await b.close();
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
