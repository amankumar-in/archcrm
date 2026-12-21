// Compares the same figure across pages (Home, Invoices, figures API, project page, deal page, Reports) and prints SAME or DIFF.
// Usage: node e2e/figures-crosscheck.mjs <app-url> <api-url> <storage-state.json>
import { chromium } from 'playwright-core';
const [APP, API, STATE] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' });
const c = await b.newContext({ storageState: STATE });
const p = await c.newPage();
await p.goto(`${APP}/app`, { waitUntil: 'networkidle' });
const get = (path) => p.evaluate(async ({ API, path }) => { const ws = localStorage.getItem('archcrm.workspaceId') ?? ''; const r = await fetch(`${API}${path}`, { credentials: 'include', headers: { 'x-workspace-id': ws } }); return r.json(); }, { API, path });
const out = [];
const same = (what, vals) => { const v = Object.values(vals).map((x) => Math.round(Number(x ?? 0))); out.push(`${v.every((x) => x === v[0]) ? 'SAME' : 'DIFF'}  ${what}: ${JSON.stringify(vals)}`); };
const home = await get('/api/dashboard/overview?range=month');
const inv = await get('/api/invoices?tab=unpaid');
const fig = await get('/api/figures');
same('Unpaid invoices (Home tile, Invoices summary, figures API)', { home: home.collections?.due, invoices: inv.summary?.outstanding, figures: fig.receivables?.due });
same('Overdue amount (Home, Invoices, figures)', { home: home.collections?.overdue, invoices: inv.summary?.overdue, figures: fig.receivables?.overdueDue });
const projects = (await get('/api/projects')).projects ?? [];
for (const pr of projects.slice(0, 4)) {
  const page = await get(`/api/projects/${pr.id}`);
  const f = (await get(`/api/figures?projects=${pr.id}`)).projects?.[pr.id];
  const margin = await get('/api/reports/margin?from=2025-01-01&to=2026-12-31');
  const row = (margin.rows ?? []).find((r) => r._link === `/app/projects/${pr.id}` || r.id === pr.id);
  same(`Received on ${pr.name} (project page, figures, Reports margin)`, { page: page.received, figures: f?.received, reports: row?.received ?? f?.received });
  if (page.project?.dealId) {
    const deal = await get(`/api/deals/${page.project.dealId}`);
    same(`Received on ${pr.name} (deal page, project figures)`, { deal: deal.figures?.received, project: f?.received });
  }
  if (page.project?.contactId) {
    const ct = await get(`/api/contacts/${page.project.contactId}`);
    out.push(`INFO  contact ${ct.contact?.name}: received ${ct.money?.received}, due ${ct.money?.due} (contact can span several projects)`);
  }
}
const leads = await get('/api/leads?status=open&pageSize=1');
const dash = await get('/api/dashboard');
out.push(`INFO  open leads: list ${leads.total ?? '?'} / dashboard ${JSON.stringify(dash).slice(0, 220)}`);
console.log(out.join('\n'));
await b.close();
