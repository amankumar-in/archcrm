// Checks for DXF drawing preview: a DXF uploaded to Documents is drawn in the page (a canvas, no error), and a DWG
// says how to get a preview.
// Usage: node e2e/dxf-regressions.mjs <app-url> <api-url> <storage-state.json>
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: dxf-regressions.mjs <app-url> <api-url> <storage-state.json>');
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, storageState: STATE })).newPage();
const results = [];
const logs = [];
p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
p.on('pageerror', (e) => logs.push(e.message));
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
// A square room 4000 x 3000 with a text label, in minimal DXF.
const dxf = ['0', 'SECTION', '2', 'ENTITIES',
  ...[[0, 0, 4000, 0], [4000, 0, 4000, 3000], [4000, 3000, 0, 3000], [0, 3000, 0, 0]].flatMap(([x1, y1, x2, y2]) => ['0', 'LINE', '8', '0', '10', String(x1), '20', String(y1), '30', '0', '11', String(x2), '21', String(y2), '31', '0']),
  '0', 'TEXT', '8', '0', '10', '1500', '20', '1400', '30', '0', '40', '200', '1', 'BEDROOM',
  '0', 'ENDSEC', '0', 'EOF'].join('\n');
const upload = (name, body) =>
  p.evaluate(
    async ({ API, name, body }) => {
      const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
      const f = new FormData();
      f.append('title', name);
      f.append('category', 'drawing');
      f.append('file', new File([typeof body === 'string' ? body : new Uint8Array(body)], name, { type: 'application/octet-stream' }));
      const r = await fetch(`${API}/api/documents`, { method: 'POST', credentials: 'include', headers: { 'x-workspace-id': ws }, body: f });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    { API, name, body },
  );
const del = (id) => p.evaluate(async ({ API, id }) => { const ws = localStorage.getItem('archcrm.workspaceId') ?? ''; await fetch(`${API}/api/documents/${id}`, { method: 'DELETE', credentials: 'include', headers: { 'x-workspace-id': ws } }); }, { API, id });
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const made = [];
try {
  const d1 = await upload('E2E room.dxf', dxf);
  if (d1.status >= 300) throw new Error(`upload ${d1.status} ${JSON.stringify(d1.json)}`);
  made.push(d1.json.document.id);
  await p.goto(`${APP}/app/documents/${d1.json.document.id}`, { waitUntil: 'networkidle' });
  await p.locator('.dxf-canvas canvas').waitFor({ timeout: 15000 });
  await p.getByText('Opening the drawing…').waitFor({ state: 'detached', timeout: 15000 });
  check('the DXF is drawn', (await p.getByText('This drawing could not be shown').count()) === 0);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  // A DWG is converted on the server and drawn by the same viewer. DWG=<file> tries another drawing.
  const dwg = [...readFileSync(process.env.DWG ?? new URL('../../api/test/fixtures/sample.dwg', import.meta.url))];
  const d2 = await upload('E2E plan.dwg', dwg);
  made.push(d2.json.document.id);
  await p.goto(`${APP}/app/documents/${d2.json.document.id}`, { waitUntil: 'networkidle' });
  await p.locator('.dxf-canvas canvas').waitFor({ timeout: 60000 });
  await p.getByText('Opening the drawing…').waitFor({ state: 'detached', timeout: 60000 });
  check('a DWG is drawn', (await p.getByText('This drawing could not be shown').count()) === 0);
  await p.waitForTimeout(500);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-dwg.png') });
  const d3 = await upload('E2E broken.dwg', 'AC1032 not a real dwg');
  made.push(d3.json.document.id);
  await p.goto(`${APP}/app/documents/${d3.json.document.id}`, { waitUntil: 'networkidle' });
  check('a broken DWG says to download it', await p.getByText('This drawing could not be shown').waitFor({ timeout: 60000 }).then(() => true, () => false));
} catch (e) {
  check('flow finished', false, String(e).slice(0, 220));
  if (process.env.SHOT) { console.log(logs.slice(0, 8).join('\n')); await p.screenshot({ path: process.env.SHOT }); }
} finally {
  for (const id of made) await del(id);
  await b.close();
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
if (results.some((r) => !r.ok)) process.exit(1);
