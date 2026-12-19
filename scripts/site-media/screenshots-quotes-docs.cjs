const { chromium } = require('playwright-core');
const PW = process.env.SITE_DEMO_PASSWORD, [Q, QT, D, DT] = process.argv.slice(2); // quotation id and client token, document id and client token
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  const open = async (vp, path, mobile = false, login = true) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: mobile ? 3 : 2, isMobile: mobile, hasTouch: mobile, permissions: ['notifications'] }); await ctx.addInitScript(require('fs').readFileSync(__dirname + '/fakedate.js', 'utf8').replace('__FAKE_NOW__', process.env.FAKE_NOW));
    const p = await ctx.newPage();
    if (login) { await p.goto('http://localhost:5174/login'); await p.evaluate(async (PW) => { await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'meera@kaarigar.example', password: PW }) }); }, PW); }
    await p.goto('http://localhost:5174' + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); return { ctx, p };
  };
  const pageShot = async (name, path, vp = { width: 1600, height: 900 }, maxH = 840) => { const { ctx, p } = await open(vp, path); const dis = p.getByText('Dismiss', { exact: true }).first(); if (await dis.isVisible().catch(() => false)) { await dis.click(); await p.waitForTimeout(400); } const pg = (await p.locator('.page').first().boundingBox({ timeout: 3000 }).catch(() => null)) || (await p.locator('#main-content').first().boundingBox()); await p.screenshot({ path: `out/${name}.png`, fullPage: true, clip: { x: pg.x, y: pg.y, width: pg.width, height: Math.min(pg.height, maxH) } }); await ctx.close(); console.log(name); };
  { const { ctx, p } = await open({ width: 1600, height: 1000 }, '/app/quotations/' + Q);
    const sec = p.getByText('Item and specification').first(); await sec.scrollIntoViewIfNeeded(); const pg = await p.locator('#main-content').boundingBox(); const sb = await sec.boundingBox();
    await p.screenshot({ path: 'out/quotation.png', fullPage: true, clip: { x: pg.x + 16, y: sb.y - 70, width: pg.width - 32, height: 860 } }); await ctx.close(); console.log('quotation'); }
  { const { ctx, p } = await open({ width: 1600, height: 900 }, '/app/leads'); await p.addStyleTag({ content: 'table th:last-child, table td:last-child { display: none !important; }' }); await p.waitForTimeout(300); const pg = await p.locator('.page').first().boundingBox(); await p.screenshot({ path: 'out/leads.png', clip: { x: pg.x, y: pg.y, width: pg.width, height: Math.min(pg.height, 840) } }); await ctx.close(); console.log('leads'); }
  await pageShot('quotations', '/app/quotations');
  await pageShot('calendar', '/app/calendar', { width: 1600, height: 1000 }, 960);
  await pageShot('documents', '/app/documents');
  await pageShot('document', '/app/documents/' + D, { width: 1600, height: 1000 }, 960);
  { const { ctx, p } = await open({ width: 1240, height: 1754 }, '/app/quotations/' + Q + '/print'); await p.screenshot({ path: 'out/quotation-pdf.png' }); await ctx.close(); console.log('pdf'); }
  { const { ctx, p } = await open({ width: 390, height: 844 }, '/q/' + QT, true, false); await p.screenshot({ path: 'out/client-quote-phone.png' }); await p.screenshot({ path: 'out/client-quote-phone-full.png', fullPage: true }); await ctx.close(); console.log('cq'); }
  { const { ctx, p } = await open({ width: 390, height: 844 }, '/d/' + DT, true, false); await p.screenshot({ path: 'out/client-doc-phone.png' }); await p.screenshot({ path: 'out/client-doc-phone-full.png', fullPage: true }); await ctx.close(); console.log('cd'); }
  { const { ctx, p } = await open({ width: 390, height: 844 }, '/app/calendar', true); { const dis = p.getByText('Dismiss', { exact: true }).first(); if (await dis.isVisible().catch(() => false)) { await dis.click(); await p.waitForTimeout(400); } } await p.screenshot({ path: 'out/calendar-phone.png' }); await ctx.close(); }
  { const { ctx, p } = await open({ width: 390, height: 844 }, '/app/quotations/' + Q, true); await p.screenshot({ path: 'out/quotation-phone.png' }); await ctx.close(); }
  await b.close();
})();
