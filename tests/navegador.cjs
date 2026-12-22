const { chromium } = require('playwright');
module.exports = async (vp, opt = {}) => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); const c = await b.newContext({ viewport: vp, ...opt }); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', (e.stack || e.message).slice(0, 500)); }); p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) console.log(m.type(), m.text().slice(0, 400)); });
  await p.goto('http://localhost:8080/'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  p.adv = (sec, dt = 0.033) => p.evaluate(([s, d]) => { app.manual = true; const t = performance.now(); for (let i = 0; i < s / d; i++) app.tick(d); app.stage.render(); app.overlay.draw(app.game, app.ctl, d, app.tut?.at); return performance.now() - t; }, [sec, dt]);
  p.shot = (n) => p.screenshot({ path: __dirname + '/captura_' + n + '.png' }); p.errs = errs; p.b = b; return p; };
