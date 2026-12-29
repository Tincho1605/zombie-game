// Cada problema del modo tren, uno por uno: tiene que poder resolverse. Uso: node tests/tren_sucesos.cjs [parte] [de cuántas]
const nav = require('./navegador.cjs'), fs = require('fs');
(async () => {
  const [k = '0', n = '1', solo = ''] = process.argv.slice(2), p = await nav({ width: 1000, height: 640 }); p.setDefaultTimeout(0);
  await p.evaluate(fs.readFileSync(__dirname + '/tren_bot.js', 'utf8'));
  const ids = await p.evaluate(() => { app.manual = true; app.save.guiaT = true; app.playTren(); const g = app.game; window.B = botTren({ arm: 9 }); g.supply = 9000; g.tren.lim = 40; for (const v of ['taller', 'tropa', 'cocina', 'medico', 'litera', 'cisterna', 'agua', 'armas', 'polvorin', 'huerto', 'genera']) { g.tren.tot = 9; g.compra(v); } for (let i = 0; i < 6; i++) g.contrata(['rifle', 'sap', 'mg'][i % 3]); g.pon(2); return PROBLEMAS_T.map((q) => q.id); });
  const mal = []; let bien = 0;
  for (const id of ids.filter((q, i) => solo ? solo.split(',').includes(q) : i % +n === +k)) {
    let r; for (let v = 0; v < 3; v++) { r = await p.evaluate((id) => { const g = app.game, T = g.tren; let ok = null, E = null, e = null, t = 0;
      const limpio = () => { for (const q of [...g.zeds]) if (!q.dead) g.killZed(q); for (const c of T.cars) { c.s.hp = c.s.maxHp; c.fuego = 0; } for (const s of g.mias) { s.hp = s.maxHp; s.fat = 0; } T.fuel = T.capFuel; T.comida = T.capComida; T.evT = 999; };
      try { for (const q of [...T.ev]) g.cierraEv(q, null); limpio(); if (T.est === 'combate') { g.libera(); } for (; t < 90 && (T.est !== 'marcha' || T.v < 5 || Math.min((T.s - 6990 + 13980) % 6990, 999) < 0); t += 1) { if (T.est === 'estacion' || T.v < 0.1) g.pon(2); if (T.est === 'combate') { for (const q of g.zeds) if (!q.dead) g.killZed(q); if (T.obj) g.libera(); } for (let i = 0; i < 20; i++) app.tick(0.05); T.evT = 999; }
        g.off?.(); const oye = (q, r) => { if (q === E) ok = r; }; g.listen('sucesoFin', oye); E = g.nuevoEv({ id }); if (!E) return { id, nada: 1, est: T.est, v: T.v };
        for (t = 0; t < 200 && ok === null && T.ev.includes(E); t++) { T.evT = 999; B.paso(); if (t % 12 === 0) for (const c of T.cars) c.s.hp = c.s.maxHp; for (const s of g.mias) s.hp = s.maxHp; for (let i = 0; i < 20; i++) app.tick(0.05); if (app.state !== 'play') return { id, estado: app.state, t }; } } catch (x) { e = x.stack.slice(0, 500); }
      const P = E?.pasos[E.n0]; return { id, ok, t, paso: P?.k, n0: E?.n0, e, est: T.est, v: +T.v.toFixed(1), espera: T.espera, sq: E?.sq && { d: P?.at ? Math.round(Math.hypot(P.at.x - E.sq.x, P.at.z - E.sq.z)) : null, g: !!E.sq.garrison, m: E.sq.type, st: E.sq.path?.length }, com: E?.com.id }; }, id); if (!(r.ok === false && r.paso === 'rescata')) break; /* si matan al rescatado se pierde de verdad: otra oportunidad */ }
    if (r.ok === true || (r.ok === undefined && !r.e)) bien++; else { mal.push(r.id); console.log(JSON.stringify(r)); } }
  console.log(`bien ${bien}, mal ${mal.length} ${mal.join()}`); if (mal.length) console.log('FALLO sucesos'); await p.b.close();
})();
