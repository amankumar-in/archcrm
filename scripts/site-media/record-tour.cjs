// One continuous recording of the real app for the website tour. Logs scene marks and focus boxes.
const { chromium } = require('playwright-core');
const fs = require('fs');
const PW = process.env.SITE_DEMO_PASSWORD, KAVYA = process.argv[2], VISIT = process.argv[3];
const DUR = JSON.parse(fs.readFileSync('durations.json', 'utf8'));
const W = 1600, H = 900;
const cursorJs = fs.readFileSync(__dirname + '/cursor.js', 'utf8');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  // Sign in first in a separate context, then reuse its cookies so the recording starts on the app.
  const login = await b.newContext(); const lp = await login.newPage(); await lp.goto('http://localhost:5174/login');
  await lp.evaluate(async (PW) => { await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'meera@kaarigar.example', password: PW }) }); }, PW);
  const state = await login.storageState(); await login.close();
  // Real 2x pixels: a 3200x1800 viewport with the page zoomed to 200%, so the layout is the 1600x900 desktop one.
  const ctx = await b.newContext({ storageState: state, viewport: { width: W * 2, height: H * 2 } });
  await ctx.addInitScript(() => { const z = () => { if (document.documentElement) document.documentElement.style.setProperty('zoom', '2'); }; z(); document.addEventListener('DOMContentLoaded', z); });
  await ctx.addInitScript(cursorJs); await ctx.addInitScript({ path: __dirname + '/hidenav.js' });
  const p = await ctx.newPage();
  // Capture real device pixels (2x) with the DevTools screencast; Playwright's recordVideo is limited to CSS pixels.
  const startCast = async (page, dir, w, h) => { fs.mkdirSync(dir, { recursive: true }); const cdp = await page.context().newCDPSession(page); const idx = []; let n = 0;
    cdp.on('Page.screencastFrame', async (f) => { const name = `${dir}/${String(n++).padStart(6, '0')}.jpg`; fs.writeFileSync(name, Buffer.from(f.data, 'base64')); idx.push([name, f.metadata.timestamp]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
    return async () => { await cdp.send('Page.stopScreencast').catch(() => {}); fs.writeFileSync(dir + '.json', JSON.stringify(idx)); }; };
  const stop = await startCast(p, 'frames', W * 2, H * 2); const t0 = Date.now();
  const marks = [];
  let mx = W, my = H;
  const move = async (x, y, steps = 25) => { await p.mouse.move(x, y, { steps }); mx = x; my = y; };
  const moveTo = async (loc, steps = 25) => { await loc.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {}); const bb = await loc.boundingBox(); await move(bb.x + Math.min(bb.width / 2, 120), bb.y + bb.height / 2, steps); };
  const click = async (loc) => { await moveTo(loc); await p.waitForTimeout(200); await p.mouse.down(); await p.mouse.up(); const tag = await loc.evaluate((e) => e.tagName).catch(() => ''); if (tag === 'INPUT' || tag === 'TEXTAREA') await loc.focus(); };
  const type = (t, d = 55) => p.keyboard.type(t, { delay: d });
  const field = async (id, t) => { const l = p.locator('#' + id); await click(l); await l.fill(''); await type(t); };
  const select = async (id, text) => { const lab = p.locator(`label[for="${id}"]`).first(); await lab.scrollIntoViewIfNeeded(); const bb = await lab.boundingBox(); await move(bb.x + 280, bb.y + bb.height + 44); await p.mouse.down(); await p.mouse.up(); await p.locator('#' + id).focus(); await p.keyboard.press('ArrowDown'); const o = p.locator('[role=option]', { hasText: text }).first(); await o.waitFor({ timeout: 4000 }); await p.waitForTimeout(250); await click(o); await p.waitForTimeout(250); };
  const box = async (sel) => { const l = typeof sel === 'string' ? p.locator(sel).first() : sel; return await l.boundingBox().catch(() => null); };
  let cur = null;
  const scene = async (name, focus, fn) => {
    const start = Date.now(); const f = focus ? await box(focus) : null;
    cur = { name, t: start / 1000, focus: f }; marks.push(cur);
    await fn();
    const need = (DUR[name] ?? 5) + 0.6 - (Date.now() - start) / 1000; if (need > 0) await p.waitForTimeout(need * 1000);
    cur.end = Date.now() / 1000;
  };
  const go = async (path) => { await p.goto('http://localhost:5174' + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); };

  await go('/app'); await move(1600, 320, 1);
  await scene('home', '.page', async () => {
    await p.waitForTimeout(800); await moveTo(p.getByText('Overdue follow-ups').last(), 30); await p.waitForTimeout(1500);
    await moveTo(p.getByText('Follow-ups due today').first(), 30); await p.waitForTimeout(1500);
    await moveTo(p.getByText('New, not contacted').first(), 25); await p.waitForTimeout(1500);
  });
  await go('/app/leads');
  await scene('leads', 'table', async () => {
    await move(1800, 400, 10); await moveTo(p.getByText('Lead source').first(), 30); await p.waitForTimeout(900);
    await moveTo(p.getByText('Instagram').first(), 20); await p.waitForTimeout(700); await moveTo(p.getByText('JustDial').first(), 20); await p.waitForTimeout(700);
    await moveTo(p.getByText('Owner', { exact: true }).first(), 25); await p.waitForTimeout(800); await moveTo(p.getByText('Next follow-up').first(), 25);
  });
  await scene('add', null, async () => {
    await click(p.getByRole('button', { name: 'Add lead' }).or(p.getByRole('link', { name: 'Add lead' })).first()); await p.waitForTimeout(900);
    await field('name', 'Nikhil Sawant'); await field('phone', '9850012347'); await field('locality', 'Kothrud');
    await p.mouse.wheel(0, 760); await p.waitForTimeout(300);
    await select('service', 'Full home'); await select('configuration', '3 BHK'); await select('budget', '₹20–35 lakh');
    await p.mouse.wheel(0, 1000); await p.waitForTimeout(300);
    await select('source', 'Instagram'); await select('priority', 'Hot');
    const save = p.getByRole('button', { name: 'Save' }).last(); await save.scrollIntoViewIfNeeded(); await click(save); await p.waitForTimeout(1600);
  });
  await go('/app/leads/' + KAVYA);
  const actPanel = p.locator('section.panel').filter({ hasText: 'How did the call go?' }).first();
  await scene('call', actPanel, async () => {
    await moveTo(p.getByText('Log call', { exact: true }).first(), 25); await p.waitForTimeout(300);
    const lab = p.getByText('How did the call go?').first(); const bb = await lab.boundingBox(); await move(bb.x + 240, bb.y + bb.height + 44); await p.mouse.down(); await p.mouse.up();
    const o = p.locator('[role=option]', { hasText: 'Connected' }).first(); await o.waitFor({ timeout: 4000 }).catch(async () => { await p.keyboard.press('ArrowDown'); await o.waitFor({ timeout: 3000 }); });
    await click(o); await click(actPanel.locator('textarea').first()); await type('Will share the kitchen quote on Monday.', 30);
    await click(actPanel.getByRole('button', { name: 'Save' }).first()); await p.waitForTimeout(1200);
  });
  await go('/app/pipeline');
  await scene('pipe', '.page', async () => {
    await moveTo(p.getByText('Design brief', { exact: true }).first(), 25); await p.waitForTimeout(500);
    const card = p.getByText('Divya Menon').first(); const cb = await card.boundingBox(); const tb = await p.getByText('Concept and 3D', { exact: true }).first().boundingBox();
    await move(cb.x + 80, cb.y + 20, 20); await p.waitForTimeout(300); await p.mouse.down(); await move(cb.x + 120, cb.y + 40, 5); await move(tb.x + 120, tb.y + 600, 35); await p.waitForTimeout(250); await p.mouse.up(); await p.waitForTimeout(1200);
    await moveTo(p.getByText(/weighted/).nth(2), 25);
  });
  await go('/app/site-visits/' + VISIT);
  await scene('visit', '.page', async () => {
    await move(2400, 600, 10); await moveTo(p.getByText('Photos and videos').first(), 25); await p.waitForTimeout(900);
    await moveTo(p.getByText('Living and dining').first(), 25); await p.waitForTimeout(700); await moveTo(p.getByText('Kitchen', { exact: true }).first(), 20); await p.waitForTimeout(600);
    await moveTo(p.getByText(/Total floor area/).first(), 25);
  });
  await go('/app/tasks');
  await scene('tasks', '.page', async () => {
    await moveTo(p.getByText('Send GST invoice for Ananya booking advance').first(), 25); await p.waitForTimeout(600);
    const row = p.getByText('Check site photos from Divya visit').first(); const rb = await row.boundingBox(); await move(rb.x - 44, rb.y + 16, 25); await p.waitForTimeout(250); await p.mouse.down(); await p.mouse.up();
  });
  await p.mouse.move(mx + 1, my + 1); await p.waitForTimeout(300); await stop(); await ctx.close();
  fs.writeFileSync('marks.json', JSON.stringify(marks, null, 1));
  // Phone: its own recording at phone size.
  const pc = await b.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: false });
  await pc.addInitScript(cursorJs); await pc.addInitScript({ path: __dirname + '/hidenav.js' });
  const q = await pc.newPage(); await q.goto('http://localhost:5174/app', { waitUntil: 'networkidle' }); await q.waitForTimeout(500); const stopP = await startCast(q, 'frames-phone', 1170, 2532); const qs = Date.now() / 1000;
  await q.waitForTimeout(1800); await q.getByRole('link', { name: 'Site visits' }).last().click(); await q.waitForTimeout(2000);
  await q.getByText('Kavya Iyer').first().click(); await q.waitForTimeout(2200); await q.getByRole('link', { name: 'Leads' }).last().click(); await q.waitForTimeout(2200);
  await stopP(); fs.writeFileSync('marks-phone.json', JSON.stringify({ start: qs, end: Date.now() / 1000 }));
  await pc.close(); await b.close(); console.log('done');
})();
