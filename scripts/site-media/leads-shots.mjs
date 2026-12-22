// The Leads pictures of the website (web/public/site/home: ui-lead, ui-board and ui-hero-board), from a running local copy.
// Uses its own demo firm, filled the first time. Nothing is sent: no invitations, messages or calls.
//   LINK=<login link from api/src/scripts/test-login.ts> BASE=http://localhost:5190 CH=<chrome-headless-shell> node leads-shots.mjs
// The firm: --firm "TEST DATA - Kaarigar Interiors" --email meera.kaarigar@example.com --name "Meera Kulkarni"
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(new URL('../../web/', import.meta.url))('@playwright/test');
const { LINK, BASE = 'http://localhost:5190', CH } = process.env;
const OUT = new URL('../../web/public/site/home/', import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), 'leads-shots-'));
const browser = await chromium.launch({ executablePath: CH });
const base = { colorScheme: 'light', timezoneId: 'Asia/Kolkata', locale: 'en-IN' };
const first = await browser.newContext(base);
const p0 = await first.newPage();
await p0.goto(LINK);
await p0.waitForURL(/\/app/);
const storageState = await first.storageState();
const call = async (path, json, method = json ? 'POST' : 'GET') => {
  const r = await first.request.fetch(BASE + path, { method, data: json, headers: { origin: BASE } });
  if (!r.ok()) throw new Error(`${path} ${r.status()} ${(await r.text()).slice(0, 200)}`);
  return r.json();
};
const day = (d, h = 11) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.toISOString(); };

// The clients of seed-demo-firm.mjs. stage: null is before the pipeline.
const clients = [
  ['Aditi Kulkarni', 'Pune', 'Aundh', 'instagram', 'full_home', 'apartment', '3bhk', 1380, '20_35l', 'contacted', 'hot', 1, 'Wants the kitchen and wardrobes first', null],
  ['Sneha Patil', 'Pune', 'Kharadi', 'website', 'modular_kitchen', 'apartment', '2bhk', 980, '5_10l', 'new', 'warm', 1, null, null],
  ['Ishita Banerjee', 'Kolkata', 'New Town', 'instagram', 'full_home', 'apartment', '2bhk', 1050, '10_20l', 'new', 'warm', 2, null, null],
  ['Karthik Subramanian', 'Chennai', 'OMR', '99acres', 'full_home', 'apartment', '3bhk', 1500, '20_35l', 'attempting', 'warm', 1, null, null],
  ['Siddharth Rao', 'Bengaluru', 'Sarjapur Road', 'justdial', 'modular_kitchen', 'apartment', '3bhk', 1300, '5_10l', 'contacted', 'warm', 2, null, ['Site visit', 850000]],
  ['Manish Agarwal', 'Jaipur', 'Vaishali Nagar', 'walk_in', 'architecture', 'plot', null, 2700, '50l_1cr', 'contacted', 'warm', 3, null, ['Site visit', 6500000]],
  ['Divya Menon', 'Kochi', 'Kakkanad', 'whatsapp', 'renovation', 'independent_house', null, 2400, '10_20l', 'contacted', 'warm', 3, null, ['Design brief', 1600000]],
  ['Rohan Mehta', 'Pune', 'Baner', 'google_ads', 'full_home', 'apartment', '3bhk', 1450, '20_35l', 'contacted', 'hot', 2, null, ['Concept and 3D', 2600000]],
  ['Pooja Reddy', 'Hyderabad', 'Gachibowli', 'google_ads', 'full_home', 'villa', '4bhk', 3800, 'a1cr', 'contacted', 'warm', 1, null, ['Concept and 3D', 11000000]],
  ['Arjun Kapoor', 'Gurugram', 'Sector 54', 'referral', 'commercial', 'office', null, 4200, '50l_1cr', 'contacted', 'warm', 2, null, ['Quotation sent', 7500000]],
  ['Kavya Iyer', 'Bengaluru', 'Whitefield', 'instagram', 'full_home', 'villa', '4bhk', 3200, '50l_1cr', 'contacted', 'warm', 4, null, ['Quotation sent', 4800000]],
];
let { leads, pipelines } = await call('/api/lead-path');
if (!leads.length) {
  for (const [i, [name, city, locality, source, service, propertyType, configuration, carpetArea, budget, status, priority, next, requirements, stage]] of [...clients.entries()].reverse()) {
    const { lead } = await call('/api/leads', { name, phone: `98450${String(12300 + i * 7)}`, city, locality, source, service, propertyType, configuration, carpetArea, budget, status, priority, requirements, nextFollowUpAt: day(next, 11 + (i % 5)) });
    if (stage) await call(`/api/leads/${lead.id}/convert`, { stageId: pipelines[0].stages.find((s) => s.name === stage[0]).id, value: stage[1] });
    if (name === 'Aditi Kulkarni') await call(`/api/leads/${lead.id}/activities`, { type: 'call', outcome: 'connected', body: 'Possession in March, wants kitchen and wardrobes ready before moving in.', nextFollowUpAt: day(1, 14) });
  }
  ({ leads } = await call('/api/lead-path'));
}
const aditi = leads.find((x) => x.name === 'Aditi Kulkarni').id;

const shoot = async (name, path, { w, h, phone = false, from, clip, ready, before }) => {
  const ctx = await browser.newContext({ ...base, storageState, viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(() => localStorage.setItem('archcrm.colorMode', 'light'));
  const p = await ctx.newPage();
  await p.goto(BASE + path);
  await p.locator(ready).first().waitFor();
  await p.waitForLoadState('networkidle').catch(() => {});
  await before?.(p);
  await p.waitForTimeout(900);
  const box = await p.locator(from).first().boundingBox();
  const x = phone ? 0 : Math.round(box.x - 16);
  const y = Math.round(box.y - 12);
  const png = join(tmp, `${name}.png`);
  await p.screenshot({ path: png, clip: { x, y, width: clip[0], height: clip[1] } });
  await ctx.close();
  const to = (suffix, width) => execFileSync('cwebp', ['-quiet', '-q', '86', '-resize', String(width), '0', png, '-o', `${OUT}ui-${name.replace('-phone', '')}-${suffix}.webp`]);
  if (phone) to('phone', clip[0] * 2);
  else { to('1x', clip[0]); to('2x', clip[0] * 2); }
  console.log(name);
};
// The stages where a lead has a value, from Site visit on.
const fromVisit = (p) => p.locator('.lead-board').evaluate((b) => { b.scrollLeft = [...b.children].find((c) => c.getAttribute('aria-label') === 'Site visit').offsetLeft - b.offsetLeft; });
await shoot('lead', `/app/leads/${aditi}`, { w: 1204, h: 900, from: '.rec-head', clip: [972, 600], ready: '.stage-card' });
await shoot('board', '/app/leads?view=board', { w: 1204, h: 900, from: '.page-header, h1', clip: [972, 600], ready: '.lead-board .dcard', before: fromVisit });
await shoot('hero-board', '/app/leads?view=board', { w: 1204, h: 900, from: '.lead-path', clip: [820, 442], ready: '.lead-board .dcard', before: fromVisit });
await shoot('lead-phone', `/app/leads/${aditi}`, { w: 390, h: 844, phone: true, from: '.rec-top', clip: [390, 560], ready: '.stage-card' });
await shoot('board-phone', '/app/leads?view=board', { w: 390, h: 844, phone: true, from: '.ph-page', clip: [390, 560], ready: '.lead-card2', before: (p) => p.locator('.ph-pickers select').first().selectOption({ label: 'Concept and 3D (2)' }) });
await browser.close();
