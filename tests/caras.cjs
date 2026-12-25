// Rostros de cerca: que se carguen, que cada cual tenga siempre el suyo, que no haya más de la cuenta y que la cabeza cortada o lejana no lo lleve.
// Uso: node tests/caras.cjs [high|mid|low]     Con FOTO=carpeta guarda capturas.
const nav = require('./navegador.cjs'), cal = process.argv[2] || 'high'; const ok = (t, c, x = '') => console.log(c ? '  ok ' : 'FALLO', t, x === '' ? '' : JSON.stringify(x));
(async () => {
  const p = await nav(cal === 'low' ? { width: 1280, height: 720 } : { width: 1120, height: 630 }), ev = (f, a) => p.evaluate(f, a), foto = (n) => process.env.FOTO && p.screenshot({ path: `${process.env.FOTO}/caras_${cal}_${n}.png` }), gl = []; p.on('console', (m) => { if (/Shader Error|INVALID_|Sin rostros/.test(m.text())) gl.push(m.text().slice(0, 200)); });
  await ev((cal) => {
    app.manual = true; app.save.tut = true; app.save.inicio = 'base'; app.play(); app.cine = []; app.levelUp = () => {}; app.ctl.enabled = false; const g = window.g = app.game, st = window.st = app.stage; st.setQuality(cal); g.launchWave = () => {}; g.nextWave = 1e9; g.ambushT = 1e9; g.zeds = []; g.thinkZed = (q) => { q.think = 1e9; };
    [window.X, window.Z] = g.nav.free(g.hq.x + 40, g.hq.z + 34, 8); window.pon = (n) => { g.zeds = []; for (let i = 0; i < n; i++) { const q = g.zed(i % 3 ? 'man' : 'woman', X + (i % 10 - 5) * 0.9, Z + (i / 10 | 0) * 0.9, true); q.think = 1e9; q.dx = q.dz = 0; q.hunt = q.wander = false; } };
    window.mira = (z, n = 3) => { for (let i = 0; i < n; i++) { st.zoom = st.zoomGoal = z; st.look(X, Z, true); app.tick(1 / 60); st.look(X, Z, true); } st.render(); }; window.ros = () => Object.values(g.crowd).flatMap((c) => [c, ...(c.otros || [])]).reduce((a, c) => a + (c.ro?.n || 0), 0);
    pon(12); mira(3.2);
  }, cal);
  await p.waitForFunction(() => { mira(3.2, 1); return ros() > 0; }, null, { timeout: 25000, polling: 700 }).catch(() => {}); let r = await ev(() => { mira(3.2); return { rostros: ros(), gente: new Set(g.zeds.map((q) => q.an.per)).size, per: g.zeds.map((q) => q.an.per ?? '') }; }); await foto('cerca');
  ok('de cerca se ven los rostros', r.rostros > 0, r.rostros); ok('hay caras distintas', r.gente >= 3, r.gente); const antes = r.per;
  r = await ev(() => { mira(60); const lejos = ros(); mira(3.2); return { lejos, per: g.zeds.map((q) => q.an.per ?? '') }; }); ok('de lejos no se dibujan', r.lejos === 0, r.lejos); ok('cada cual conserva su cara', antes.every((k, i) => k === '' || k === r.per[i]));
  r = await ev(() => { const n = ros(); for (const q of g.zeds) q.mask |= 1 << 3 | 1 << 15; mira(3.2); const sin = ros(); for (const q of g.zeds) q.mask = 0; return { n, sin }; }); ok('sin cabeza no hay rostro', r.n > 0 && r.sin <= r.n - 1 && r.sin === 0, r);
  r = await ev((tope) => { pon(100); mira(3.2, 60); return { n: ros(), tope }; }, { high: 40, mid: 20, low: 8 }[cal]); await foto('muchos'); ok('con una multitud encima no se pasa del tope', r.n > 0 && r.n <= r.tope * 1.35, r);
  // la cabeza busca lo que tiene delante
  r = await ev(() => { g.zeds = []; const s = g.squad('rifle', X, Z), m = s.members[0]; for (let i = 0; i < 40; i++) app.tick(1 / 60); const v = m.an.vis, dibuja = g.crowd.s_rifle, o = { x: m.x + Math.sin(m.yaw + 0.7) * 9, z: m.z + Math.cos(m.yaw + 0.7) * 9, y: 0 }; m.an.fijo = false; m.an.play('idle'); app.tick(1 / 60); const a0 = v.oy; m.an.ojo = o; for (let i = 0; i < 120; i++) m.an.vis.mira(m.an, m.x, m.y || 0, m.z, m.yaw, 0); return { antes: +a0.toFixed(2), despues: +m.an.vis.oy.toFixed(2), tipo: !!dibuja }; }); ok('la cabeza gira hacia lo que mira, sin pasarse', Math.abs(r.despues) > 0.15 && Math.abs(r.despues) <= 1, r);
  ok('sin errores de dibujo', !gl.length && !p.errs.length, gl.concat(p.errs).slice(0, 3)); await p.b.close();
})().catch((e) => { console.log('FALLO', e.message.slice(0, 600)); process.exit(1); });
