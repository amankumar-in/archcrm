const { chromium } = require('playwright-core');
const PW = process.env.SITE_DEMO_PASSWORD, [KAVYA, VISIT] = process.argv.slice(2); // ids printed by seed-demo-firm.mjs
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  const open = async (who, vp, path, mobile = false) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: mobile ? 3 : 2, isMobile: mobile, hasTouch: mobile });
    await ctx.addInitScript({ path: __dirname + '/hidenav.js' }); const p = await ctx.newPage(); await p.goto('http://localhost:5174/login');
    await p.evaluate(async ([e, PW]) => { await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: PW }) }); }, [who, PW]);
    await p.goto('http://localhost:5174' + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); return { ctx, p };
  };
  const R = 'rahul@kaarigar.example', M = 'meera@kaarigar.example';
  // Hero: Rahul's home, whole page so it ends cleanly.
  { const { ctx, p } = await open(R, { width: 1440, height: 820 }, '/app'); await p.screenshot({ path: 'out/home.png', clip: { x: 0, y: 0, width: 1440, height: 560 } }); await ctx.close(); }
  { const { ctx, p } = await open(R, { width: 390, height: 844 }, '/app', true); await p.screenshot({ path: 'out/home-phone.png' }); await ctx.close(); } { const { ctx, p } = await open(M, { width: 390, height: 844 }, '/app/pipeline', true); await p.screenshot({ path: 'out/pipeline-phone.png' }); await ctx.close(); } { const { ctx, p } = await open(M, { width: 390, height: 844 }, '/app/site-visits/' + VISIT, true); await p.screenshot({ path: 'out/visit-phone.png' }); await ctx.close(); } { const { ctx, p } = await open(M, { width: 390, height: 844 }, '/app/leads/' + KAVYA, true); await p.screenshot({ path: 'out/lead-detail-phone.png' }); await ctx.close(); }
  { const { ctx, p } = await open(R, { width: 390, height: 844 }, '/app/leads', true); await p.screenshot({ path: 'out/leads-phone.png' }); await ctx.close(); }
  // Cropped feature shots: main content only, no side menu.
  const crop = async (who, path, name, sel, pad = 0, vp = { width: 1440, height: 900 }) => {
    const { ctx, p } = await open(who, vp, path);
    const el = p.locator(sel).first(); const bb = await el.boundingBox();
    await p.screenshot({ path: `out/${name}.png`, clip: { x: Math.max(0, bb.x - pad), y: Math.max(0, bb.y - pad), width: Math.min(vp.width - bb.x + pad, bb.width + pad * 2), height: Math.min(bb.height + pad * 2, 1400) }, fullPage: true });
    await ctx.close(); console.log(name, bb);
  };
  await crop(M, '/app/leads', 'leads', '.page', 0);
  await crop(M, '/app/pipeline', 'pipeline', '.page', 0, { width: 1680, height: 900 });
  await crop(M, '/app/site-visits/' + VISIT, 'visit', '.page', 0);
  { const { ctx, p } = await open(M, { width: 1440, height: 1000 }, '/app/leads/' + KAVYA);
    const act = p.locator('section.panel').filter({ hasText: 'How did the call go?' }).first();
    const ab = await act.boundingBox();
    await p.screenshot({ path: 'out/lead-detail.png', fullPage: true, clip: { x: ab.x - 16, y: ab.y - 16, width: ab.width + 32, height: Math.min(ab.height + 32, 760) } }); await ctx.close(); }
  await crop(M, '/app/tasks', 'tasks', '.page', 0);
  await crop(M, '/app/settings/roles', 'roles', '.page', 0);
  { const { ctx, p } = await open(M, { width: 1600, height: 900 }, '/app/pipeline'); await p.screenshot({ path: 'out/hero.png', clip: { x: 0, y: 0, width: 1600, height: 640 } }); await ctx.close(); }
  { const { ctx, p } = await open(M, { width: 390, height: 844 }, '/app/tasks', true); await p.screenshot({ path: 'out/tasks-phone.png' }); await ctx.close(); }
  await b.close();
})();
