const { chromium } = require('playwright-core');
const fs = require('fs');
const PW = process.argv[2], ONLY = process.argv[4];
const W = 1600, H = 900;
const cursorJs = `
addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.id='__cur';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#172B4D" stroke="#fff" stroke-width="1.5"/></svg>';
  Object.assign(c.style,{position:'fixed',left:'0',top:'0',zIndex:2147483647,pointerEvents:'none',transform:'translate(-3px,-2px)',transition:'none'});
  document.body.appendChild(c);
  const r = document.createElement('div'); r.id='__ring';
  Object.assign(r.style,{position:'fixed',width:'36px',height:'36px',borderRadius:'50%',border:'3px solid #0C66E4',zIndex:2147483646,pointerEvents:'none',opacity:0,transform:'translate(-18px,-18px)',transition:'opacity .35s'});
  document.body.appendChild(r);
  addEventListener('mousemove', e => { c.style.left=e.clientX+'px'; c.style.top=e.clientY+'px'; }, true);
  addEventListener('mousedown', e => { r.style.left=e.clientX+'px'; r.style.top=e.clientY+'px'; r.style.opacity=1; setTimeout(()=>r.style.opacity=0,350); }, true);
});`;
async function ctxFor(b, name, vp = { width: W, height: H }, mobile = false) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: false, recordVideo: { dir: 'video/raw/' + name, size: vp } });
  await ctx.addInitScript(cursorJs);
  const p = await ctx.newPage();
  await p.goto('http://localhost:5174/login');
  await p.evaluate(async (PW) => { await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'meera@kaarigar.example', password: PW }) }); }, PW);
  return { ctx, p };
}
let mx = W / 2, my = H / 2;
async function move(p, x, y, steps = 25) { await p.mouse.move(x, y, { steps }); mx = x; my = y; }
async function moveTo(p, loc, steps = 25) { await loc.scrollIntoViewIfNeeded({timeout:5000}).catch(()=>{}); const bb = await loc.boundingBox(); await move(p, bb.x + Math.min(bb.width / 2, 60), bb.y + bb.height / 2, steps); }
async function clickLoc(p, loc) { await moveTo(p, loc); await p.waitForTimeout(250); await p.mouse.down(); await p.mouse.up(); const tag = await loc.evaluate(e => e.tagName).catch(() => ''); if (tag === 'INPUT' || tag === 'TEXTAREA') await loc.focus(); }
async function typeSlow(p, text, d = 70) { await p.keyboard.type(text, { delay: d }); }
async function select(p, id, text) { const lab = p.locator('label[for="' + id + '"]').first(); await lab.scrollIntoViewIfNeeded(); const bb = await lab.boundingBox(); await move(p, bb.x + 140, bb.y + bb.height + 22); await p.waitForTimeout(200); await p.mouse.down(); await p.mouse.up(); await p.locator('#' + id).focus(); await p.keyboard.press('ArrowDown'); const opt = p.locator('[role=option]', { hasText: text }).first(); await opt.waitFor({ timeout: 4000 }); await p.waitForTimeout(400); await clickLoc(p, opt); await p.waitForTimeout(400); }
async function field(p, id, text, d) { const loc = p.locator('#' + id); await clickLoc(p, loc); await loc.fill(''); await typeSlow(p, text, d); }

const KAVYA = process.argv[3]; // id of the lead "Kavya Iyer" printed by seed-demo-firm.mjs
const go = async (b, name, path, vp, mob) => { const { ctx, p } = await ctxFor(b, name, vp, mob); await p.goto('http://localhost:5174' + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(400); return { ctx, p }; };
const scenes = {
  async v_home(b) { const { ctx, p } = await go(b, 'v_home', '/app'); await move(p, 700, 140, 1); await p.waitForTimeout(1500);
    await moveTo(p, p.getByText('Overdue follow-ups').last(), 35); await p.waitForTimeout(2500);
    await moveTo(p, p.getByText('Meghna Das').first(), 30); await p.waitForTimeout(2200);
    await moveTo(p, p.getByText('Follow-ups due today').first(), 35); await p.waitForTimeout(2200);
    await moveTo(p, p.getByText('New, not contacted').first(), 30); await p.waitForTimeout(2200);
    await moveTo(p, p.getByText('Leads by status').first(), 35); await p.waitForTimeout(4200); return ctx; },
  async v_leads(b) { const { ctx, p } = await go(b, 'v_leads', '/app/leads'); await move(p, 900, 160, 1); await p.waitForTimeout(1200);
    await moveTo(p, p.getByText('Lead source').first(), 35); await p.waitForTimeout(1500);
    await moveTo(p, p.getByText('Facebook').first(), 25); await p.waitForTimeout(1300); await moveTo(p, p.getByText('JustDial').first(), 25); await p.waitForTimeout(1300);
    await moveTo(p, p.getByText('Owner', { exact: true }).first(), 30); await p.waitForTimeout(1500);
    await moveTo(p, p.getByText('Budget', { exact: true }).first(), 25); await p.waitForTimeout(1500);
    await moveTo(p, p.getByText(/Yesterday/).first(), 30); await p.waitForTimeout(3800); return ctx; },
  async v_add(b) { const { ctx, p } = await ctxFor(b, 'v_add'); await p.goto('http://localhost:5174/app/leads', { waitUntil: 'networkidle' }); await move(p, 1100, 300, 1); await p.waitForTimeout(800);
    await clickLoc(p, p.getByRole('link', { name: 'Add lead' }).or(p.getByRole('button', { name: 'Add lead' })).first()); await p.waitForTimeout(1200);
    await field(p,'name','Aditi Kulkarni');
    await field(p,'phone','9823011456',55);
    await field(p,'city','Pune');
    await field(p,'locality','Aundh');
    await p.mouse.wheel(0, 380); await p.waitForTimeout(500);
    await select(p, 'service', 'Full home'); await select(p, 'propertyType', 'Apartment'); await select(p, 'configuration', '3 BHK'); await select(p, 'budget', '₹20–35 lakh');
    await p.mouse.wheel(0, 500); await p.waitForTimeout(500);
    await select(p, 'source', 'Instagram'); await select(p, 'priority', 'Hot');
    await p.waitForTimeout(600);
    const save = p.getByRole('button', { name: /Save|Add lead/ }).last(); await save.scrollIntoViewIfNeeded(); await clickLoc(p, save); await p.waitForTimeout(3000); fs.writeFileSync('video/newlead.txt', p.url()); return ctx; },
  async v_call(b) { const { ctx, p } = await go(b, 'v_call', '/app/leads/' + KAVYA); await move(p, 800, 300, 1); await p.waitForTimeout(900);
    await moveTo(p, p.getByRole('link', { name: /Call \+91/ }).or(p.getByRole('button', { name: /Call \+91/ })).first(), 30); await p.waitForTimeout(1100);
    await moveTo(p, p.getByText('WhatsApp', { exact: true }).first(), 20); await p.waitForTimeout(800);
    await clickLoc(p, p.getByText('Log call', { exact: true }).first()); await p.waitForTimeout(300);
    const lab = p.getByText('How did the call go?').first(); await lab.scrollIntoViewIfNeeded(); const bb = await lab.boundingBox(); await move(p, bb.x + 120, bb.y + bb.height + 22); await p.mouse.down(); await p.mouse.up();
    const sel = p.locator('input[id*="outcome"], input[id^="react-select"]').last(); 
    const opt = p.locator('[role=option]', { hasText: 'Connected' }).first(); await opt.waitFor({ timeout: 4000 }).catch(async () => { await p.keyboard.press('ArrowDown'); await opt.waitFor({ timeout: 3000 }); });
    await clickLoc(p, opt); await p.waitForTimeout(300);
    await clickLoc(p, p.locator('textarea').first()); await typeSlow(p, 'Liked the 3D views. Wants a quote for kitchen and wardrobes first.', 32);
    await clickLoc(p, p.getByRole('button', { name: 'Save' }).first()); await p.waitForTimeout(2600); return ctx; },
  async v_pipe(b) { const { ctx, p } = await go(b, 'v_pipe', '/app/pipeline'); await move(p, 700, 200, 1); await p.waitForTimeout(1200);
    await moveTo(p, p.getByText('Site visit', { exact: true }).first(), 30); await p.waitForTimeout(1000);
    await moveTo(p, p.getByText('Design brief', { exact: true }).first(), 25); await p.waitForTimeout(1000);
    const card = p.getByText('Rohan Mehta').first(); const cb = await card.boundingBox();
    const target = p.getByText('Concept and 3D', { exact: true }).first(); const tb = await target.boundingBox();
    await move(p, cb.x + 40, cb.y + 10, 25); await p.waitForTimeout(500); await p.mouse.down(); await move(p, cb.x + 60, cb.y + 20, 5);
    await move(p, tb.x + 60, tb.y + 200, 40); await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(1500);
    await moveTo(p, p.getByText(/weighted/).first(), 30); await p.waitForTimeout(3500); return ctx; },
  async v_visit(b) { const { ctx, p } = await go(b, 'v_visit', '/app/site-visits'); await move(p, 700, 250, 1); await p.waitForTimeout(1400);
    await moveTo(p, p.getByText('Kavya Iyer').first(), 30); await p.waitForTimeout(1200); await moveTo(p, p.getByText('Rohan Mehta').first(), 25); await p.waitForTimeout(1000);
    await clickLoc(p, p.getByText('Past', { exact: true }).first()); await p.waitForTimeout(1200);
    await clickLoc(p, p.getByText('Divya Menon').first()); await p.waitForTimeout(1600);
    await moveTo(p, p.getByText('Living and dining').first(), 30); await p.waitForTimeout(1200); await moveTo(p, p.getByText('Kitchen', { exact: true }).first(), 20); await p.waitForTimeout(1000);
    await moveTo(p, p.getByText(/Total floor area/).first(), 30); await p.waitForTimeout(3200); return ctx; },
  async v_tasks(b) { const { ctx, p } = await go(b, 'v_tasks', '/app/tasks'); await move(p, 700, 250, 1); await p.waitForTimeout(1400);
    await moveTo(p, p.getByText('Check site photos from Divya visit').first(), 30); await p.waitForTimeout(1300);
    await moveTo(p, p.getByText('Send GST invoice for Ananya booking advance').first(), 25); await p.waitForTimeout(1300);
    const row = p.getByText('Call Harsh about the villa plan').first(); const rb = await row.boundingBox(); await move(p, rb.x - 22, rb.y + 8, 30); await p.waitForTimeout(400); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(1800);
    await clickLoc(p, p.getByText('Overdue', { exact: false }).first()); await p.waitForTimeout(3500); return ctx; },
  async v_phone(b) { const { ctx, p } = await ctxFor(b, 'v_phone', { width: 390, height: 844 }, true); await p.goto('http://localhost:5174/app', { waitUntil: 'networkidle' }); await p.waitForTimeout(1600);
    await clickLoc(p, p.getByRole('link', { name: 'Site visits' }).last()); await p.waitForTimeout(2000);
    await clickLoc(p, p.getByRole('link', { name: 'Leads' }).last()); await p.waitForTimeout(1600);
    await p.mouse.move(200, 600); await p.mouse.wheel(0, 400); await p.waitForTimeout(1800); return ctx; },
};
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  for (const [k, fn] of Object.entries(scenes)) { if (ONLY && !ONLY.split(',').includes(k)) continue; try { const ctx = await fn(b); await ctx.close(); console.log('rec', k); } catch (e) { console.log('FAIL', k, e.message.split('\n')[0]); } }
  await b.close();
})();
