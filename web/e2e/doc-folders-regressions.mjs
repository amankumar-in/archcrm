// Checks for document folders: New folder, open it, upload two files at once into it, the tile counts them, move one
// to the top level from the table, delete the folder (its file moves up). Files made here are deleted for good after.
// Usage: node e2e/doc-folders-regressions.mjs <app-url> <api-url> <storage-state.json> [phone]
import { chromium } from 'playwright-core';

const [APP, API, STATE, MODE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: doc-folders-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE });
const p = await ctx.newPage();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
const call = (method, path, json) => p.evaluate(async ({ API, method, path, json }) => {
  const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
  const r = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'x-workspace-id': ws, ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return r.status === 204 ? null : r.json();
}, { API, method, path, json });
const stamp = Date.now();
const name = `Folder check ${stamp}`;

await p.goto(`${APP}/app/documents`, { waitUntil: 'networkidle' });
await p.getByRole('button', { name: 'New folder' }).click();
await p.getByLabel('Folder name').fill(name);
await p.getByRole('button', { name: 'Create folder' }).click();
const tile = p.locator('.folder-tile', { hasText: name });
await tile.waitFor({ timeout: 10000 }).catch(() => {});
check('New folder adds a folder tile', await tile.isVisible());
await tile.click();
await p.waitForURL(/folder=/, { timeout: 10000 }).catch(() => {});
await p.locator('.folder-crumb.is-here', { hasText: name }).waitFor({ timeout: 10000 }).catch(() => {});
check('opening it shows where you are', await p.locator('.folder-crumb.is-here', { hasText: name }).isVisible());

await p.getByRole('button', { name: 'Upload' }).first().click();
const pdf = (n) => ({ name: `${n}-${stamp}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') });
await p.locator('input[type=file]').setInputFiles([pdf('elevation'), pdf('section')]);
check('two files chosen at once', await p.getByText('2 files chosen').isVisible());
await p.getByRole('dialog').getByRole('button', { name: 'Upload' }).click();
await p.getByText(`elevation-${stamp}`).first().waitFor({ timeout: 20000 }).catch(() => {});
check('both files land in the folder', (await p.getByText(`elevation-${stamp}`).count()) > 0 && (await p.getByText(`section-${stamp}`).count()) > 0);

await p.locator('.folder-crumb', { hasText: /^Documents$/ }).click();
await tile.waitFor({ timeout: 10000 }).catch(() => {});
check('the tile counts 2 files', (await tile.textContent())?.includes('2 files') ?? false, (await tile.textContent()) ?? '');
check('the top level does not list them', (await p.getByText(`elevation-${stamp}`).count()) === 0);
await p.screenshot({ path: '/private/tmp/claude-501/s/438793199791/scratchpad/folders.png' });

await tile.click();
await p.locator('tr', { hasText: `section-${stamp}` }).first().waitFor({ timeout: 10000 }).catch(() => {});
await p.screenshot({ path: '/private/tmp/claude-501/s/438793199791/scratchpad/folders-in.png' });
const row = p.locator('tr', { hasText: `section-${stamp}` }).first();
await row.waitFor({ timeout: 10000 });
await row.locator('input[type=checkbox]').check();
await p.getByRole('button', { name: 'Move to folder' }).click();
await p.getByRole('dialog').getByRole('button', { name: 'Move to folder' }).click();
await p.getByText('Moved 1 document').waitFor({ timeout: 10000 }).catch(() => {});
await p.locator('tr', { hasText: `section-${stamp}` }).first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
check('Move to folder moves it to the top level', (await p.locator('tr', { hasText: `section-${stamp}` }).count()) === 0);

await p.getByRole('button', { name: 'Delete folder' }).click();
await p.getByRole('dialog').getByRole('button', { name: 'Delete folder' }).click();
await p.waitForURL((u) => !u.search.includes('folder='), { timeout: 10000 }).catch(() => {});
await p.getByText(`elevation-${stamp}`).first().waitFor({ timeout: 10000 }).catch(() => {});
check('deleting the folder keeps its file, one level up', (await p.getByText(`elevation-${stamp}`).count()) > 0 && (await p.locator('.folder-tile', { hasText: name }).count()) === 0);

const docs = (await call('GET', `/api/documents?q=${stamp}`)).documents ?? [];
for (const d of docs) {
  await call('DELETE', `/api/documents/${d.id}`);
  await call('DELETE', `/api/documents/${d.id}`);
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
