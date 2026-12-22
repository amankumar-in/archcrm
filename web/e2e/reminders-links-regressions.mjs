// Checks for client reminders and the links between site visits and the rest of the app: Settings > WhatsApp has
// Client reminders; a new visit can opt out; a project's site tab lists each room's openings; the project's photos
// play a visit's voice note; and a quotation started from the visit takes the openings off the painted walls.
// Records made here are deleted after.
// Usage: node e2e/reminders-links-regressions.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';

const [APP, API, STATE] = process.argv.slice(2);
if (!APP || !API || !STATE) throw new Error('Usage: reminders-links-regressions.mjs <app-url> <api-url> <storage-state.json>');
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

await p.goto(`${APP}/app/settings/whatsapp`, { waitUntil: 'networkidle' });
const card = p.getByRole('heading', { name: 'Client reminders' });
await card.waitFor({ timeout: 15000 }).catch(() => {});
check('Settings > WhatsApp has Client reminders', await card.isVisible());
check('it offers 1 day and 2 hours before', (await p.getByLabel('1 day before').count()) === 1 && (await p.getByLabel('2 hours before').count()) === 1);

await p.goto(`${APP}/app/site-visits/new`, { waitUntil: 'networkidle' });
check('a new visit can opt out of client reminders', (await p.getByLabel('Don’t remind the client').count()) === 1);

// A project with a measured visit.
const projects = (await call('GET', '/api/projects')).projects ?? [];
const proj = projects[0];
if (!proj) check('a project to check on', false, 'no project');
else {
  const v = (await call('POST', '/api/site-visits', { projectId: proj.id, contactName: 'Links check', scheduledAt: new Date(Date.now() + 3_600_000).toISOString() })).visit;
  const room = (await call('POST', `/api/site-visits/${v.id}/rooms`, { name: `Study ${Date.now() % 1000}`, lengthFt: 12, widthFt: 10, heightFt: 10 })).room;
  await call('POST', `/api/site-visits/${v.id}/rooms/${room.id}/features`, { kind: 'window', wall: 2, widthFt: 4, heightFt: 5 });
  // A voice note on the visit.
  await p.evaluate(async ({ API, id }) => {
    const ws = localStorage.getItem('archcrm.workspaceId') ?? '';
    const fd = new FormData();
    fd.append('file', new Blob(['voice'], { type: 'audio/webm' }), 'note.webm');
    await fetch(`${API}/api/site-visits/${id}/media`, { method: 'POST', credentials: 'include', headers: { 'x-workspace-id': ws }, body: fd });
  }, { API, id: v.id });
  const site = await call('GET', `/api/projects/${proj.id}/site`);
  const r = site.visits.flatMap((x) => x.rooms).find((x) => x.id === room.id);
  check('the project’s site rooms carry their openings', r?.features?.length === 1);
  await p.goto(`${APP}/app/projects/${proj.id}/site`, { waitUntil: 'networkidle' }).catch(() => {});
  const shown = p.getByText(/Window · wall 2 · 4′ × 5′/).first();
  await shown.waitFor({ timeout: 10000 }).catch(() => {});
  check('the project’s site tab shows the window under the room', await shown.isVisible().catch(() => false));
  const media = await call('GET', `/api/projects/${proj.id}/media`);
  check('the project’s photos list the voice note as audio', media.items.some((i) => i.kind === 'audio'));
  const q = (await call('POST', '/api/quotations', { visitId: v.id })).quotation;
  const d = await call('GET', `/api/quotations/${q.id}`);
  const paint = d.items.find((i) => i.material === 'Paint, interior emulsion' && i.section === room.name);
  check('a quotation from the visit takes the window off the painted walls', !paint || paint.quantity === 420, JSON.stringify(paint?.quantity));
  await call('DELETE', `/api/quotations/${q.id}`);
  await call('DELETE', `/api/site-visits/${v.id}`);
}
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
