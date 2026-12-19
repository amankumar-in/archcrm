const { chromium } = require('playwright-core');
const [PW, LEAD, DEAL, VISIT] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  const shoot = async (name, vp, scale, path, mobile = false) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile });
    const p = await ctx.newPage();
    await p.goto('http://localhost:5174/login');
    await p.evaluate(async (PW) => { await fetch('/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'meera@kaarigar.example', password: PW }) }); }, PW);
    await p.goto('http://localhost:5174' + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(1800);
    await p.screenshot({ path: `app2/${name}.png` }); await ctx.close(); console.log('shot', name);
  };
  const D = { width: 1440, height: 900 }, M = { width: 390, height: 844 };
  for (const [n, path] of [['home', '/app'], ['leads', '/app/leads'], ['lead-detail', '/app/leads/' + LEAD], ['pipeline', '/app/pipeline'], ['deal', '/app/pipeline/' + DEAL], ['visits', '/app/site-visits'], ['visit', '/app/site-visits/' + VISIT], ['tasks', '/app/tasks'], ['roles', '/app/settings/roles']]) await shoot(n + '-desktop', D, 2, path);
  for (const [n, path] of [['home', '/app'], ['leads', '/app/leads'], ['lead-detail', '/app/leads/' + LEAD], ['pipeline', '/app/pipeline'], ['visit', '/app/site-visits/' + VISIT], ['visits', '/app/site-visits'], ['tasks', '/app/tasks']]) await shoot(n + '-mobile', M, 3, path, true);
  await b.close();
})();
