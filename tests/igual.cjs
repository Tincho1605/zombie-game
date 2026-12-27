// ¿Dos ordenadores distintos simulan exactamente la misma partida? Pantalla, calidad y cámara diferentes; mismas órdenes y mismas vistas.
// Uso: node tests/igual.cjs tropa|base|noche|mapa|carga [segundos]
// LUPA=desde,segundos localiza el primer paso y los primeros datos que difieren.
const abre = require('./navegador.cjs'); const caso = process.argv[2] || 'tropa', total = +process.argv[3] || 24, trozo = 4;
/** Se ejecuta en la página: monta el caso y deja lista la función que lo hace avanzar. */
function monta(o) {
  app.manual = true; const A = app.azar; if (o.q) { app.stage.setQuality(o.q); app.play(); app.cine = []; for (let i = 0; i < 60; i++) app.tick(0.05); app.toMenu(); }
  const abre = (seed) => { app.fresh = false; return window.g = app.open({ red: true, semilla: seed, diff: 'normal', perks: {}, modo: 'horda' }); }; abre(12345); window.nT = 0; const F = [{ n: 0, nombre: 'Ana', color: 0, pid: 'a' }, { n: 1, nombre: 'Leo', color: 1, pid: 'b' }], cerca = (x, z, n, r, T) => { for (let i = 0; i < n; i++) { const p = g.nav.free(x + Math.sin(i * 2.4) * (r + i * 0.3), z + Math.cos(i * 2.4) * (r + i * 0.3), 12); g.zed(T[i % T.length], p[0], p[1], true); } }, Z = ['man', 'woman', 'runner', 'man', 'brute', 'scream', 'bloat', 'woman'];
  A.paso(true, () => {
    F.forEach((q) => { g.eq[q.n] = q; }); if (/tropa|noche/.test(o.caso)) { const T = Object.keys(app.UNITS).filter((k) => !app.UNITS[k].npc && !app.UNITS[k].civil && !['claymore', 'turret', 'cram', 'miner'].includes(k)); T.forEach((k, i) => { const p = g.nav.free(70 + (i % 6) * 9, 60 + (i / 6 | 0) * 9, 12), s = g.squad(k, p[0], p[1]); s.due = i % 2; s.auto = i % 3 === 0; }); cerca(80, 80, 90, 30, Z); g.supply = 5000; g.startWaves(6); for (const s of g.sectors.slice(0, 6)) { s.own = true; s.p = 1; } }
    if (o.caso === 'noche') { g.t = 190; g.wave = 7; g.nextWave = g.t + 5; for (const k in g.pest || {}) void k; } if (/base|carga/.test(o.caso)) { g.desmonta(); g.desembarca('heli'); g.supply = 9000; for (const k in g.mats) g.mats[k] = 300; g.people = 14; { const p = g.sitio('puesto'); g.acaba(g.planta('puesto', p[0], p[1], 0, true), true); } for (let i = 0; i < 5; i++) g.squad('sap', 84 + i * 2, 90); g.squad('rifle', 90, 84); g.startWaves(9); } if (o.caso === 'mapa') { for (let i = 0; i < 6; i++) { const [x, z] = [[700, -300], [-268, -700], [-590, 90], [250, 236], [1100, 0], [60, 60]][i], p = g.nav.free(x, z, 30), s = g.squad(['op', 'rifle', 'tank', 'apache', 'sniper', 'mg'][i], p[0], p[1]); s.due = i % 2; s.auto = true; } g.startWaves(5); }
  }); app.state = 'play'; app.stage.look(o.cam[0], o.cam[1], true); app.stage.zoom = app.stage.zoomGoal = o.cam[2];
  const O = Object.keys(app.OBRAS), orden = (k) => {
    const n = k / 30 | 0;
    const L = g.squads.filter((s) => !s.d.npc && !s.d.fixed && s.alive), s = L[n % Math.max(1, L.length)]; if (n % 4 === 0) g.recruit(['rifle', 'flame', 'technical', 'at', 'blackhawk', 'mlrs'][(n / 4) % 6]); if (n % 4 === 1 && s && o.caso !== 'mapa') g.order([s], 40 + (n * 37) % 110, 30 + (n * 53) % 110); if (n % 4 === 2) { g.order(L.filter((q) => q.due === 1).slice(0, 5), 90 - n, 70 + n); const t = L.find((q) => q.d.arty && q.reload <= 0); if (t) g.fire(t, 20 + n, 20); g.power(['mortar', 'air', 'a10', 'reaper'][n % 4], 50, 50); } if (n === 3) g.setCmd(true);
    if (n === 7) g.smokeOut(L[0], L[0]?.members[0], 60, 60); if (/base|carga/.test(o.caso) && n > 1) { const id = O[(n - 2) % O.length]; if (app.OBRAS[id].campo) g.fortifica(id, { x: 60 + n, z: 60 }, { x: 74 + n, z: 66 }, 0); else if (app.OBRAS[id].s) { const p = g.sitio(id); if (p) g.planta(id, ...p); } if (n % 5 === 0) g.sendMiners(g.deps[n % g.deps.length]); if (n % 5 === 1) { g.research(['taladro', 'horno', 'gafas'][n % 3]); g.setSci(3); g.turnoKit('gauss'); g.callConvoy(); } }
  };
  window.corre = (seg) => {
    for (let i = 0; i < seg * 30; i++) {
      const k = window.nT++; g.vistas = o.caso === 'mapa' ? [{ x: 700, z: -300, r: 45 }, { x: -268, z: -700, r: 45 }] : [{ x: 70 + Math.sin(k / 200) * 40, z: 70, r: 45 }, { x: -20, z: 40 + k / 60, r: 40 }];
      if (/carga/.test(o.caso) && k === 330) { const sv = JSON.parse(JSON.stringify(app.copia(g))); abre(777); A.paso(true, () => { app.restore(g, sv); F.forEach((q) => g.entraJug(q, true)); }); app.state = 'play'; continue; }
      A.paso(true, () => { if (k % 30 === 0) orden(k); g.ofrece(); g.step(1 / 30); }); if (window.miraPaso) window.miraPaso(k); if (k % 45 === 0) { app.stage.look(o.cam[0] + Math.random() * 20, o.cam[1], true); app.fx.update(1.5); app.view(); g.draw(0); Math.random(); }
    }
    return { h: app.huella(g, true), z: g.zeds.length, s: g.squads.length, w: g.wave, t: Math.round(g.t), k: g.stats.kills, obras: g.obras.length + '/' + g.hechas.length };
  };
}
const corre = (p, s) => p.evaluate((s) => window.corre(s), s);
/** Estado simple de todo lo que se mueve, para comparar campo a campo. */
const lupa = () => { window.R = []; window.miraPaso = (k) => { const o = {}, pon = (n, q) => { const e = {}; for (const c in q) { const v = q[c]; if (c[0] === '_') continue; if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') e[c] = v; else if (v && c === 'an') e.an = v.clip + ':' + v.t; else if (v && c === 'tgt') e.tgt = v.s?.id ?? v.id ?? 1; else if (Array.isArray(v) && c === 'path') e.path = v.length; } o[n] = e; }; o.azar = { a: app.azar.semilla() }; pon('g', g); g.zeds.forEach((z, i) => pon('z' + i, z)); g.squads.forEach((s) => { pon('s' + s.id, s); s.members.forEach((m, i) => pon('s' + s.id + 'm' + i, m)); }); g.proj.forEach((q, i) => pon('p' + i, q)); window.R.push([k, o]); if (window.R.length > 200) window.R.shift(); }; };
(async () => {
  const [a, b] = await Promise.all([abre({ width: 900, height: 600 }), abre({ width: 1300, height: 760 })]); let mal = 0; await Promise.all([a.evaluate(monta, { caso, cam: [90, 90, 24] }), b.evaluate(monta, { caso, cam: [-40, 60, 44], q: 'low' })]);
  if (process.env.LUPA) {
    const [d, n] = process.env.LUPA.split(',').map(Number), una = async (p) => { if (d) await corre(p, d); await p.evaluate(lupa); await corre(p, n); return p.evaluate(() => window.R); }, [X, Y] = await Promise.all([una(a), una(b)]); let sin = true;
    for (let i = 0; i < X.length && sin; i++) { const [k, x] = X[i], y = Y[i][1], D = []; for (const q in x) for (const c in x[q]) if (!Object.is(x[q][c], y[q]?.[c]) && !/^(dt|ft|vT)$/.test(c)) D.push(`${q}.${c}: ${x[q][c]} / ${y[q]?.[c]}`); if (D.length) { sin = false; console.log('paso', k, D.length, 'diferencias'); console.log(D.slice(0, 20).join('\n')); const q = D.find((e) => /^[zsjp]/.test(e))?.split('.')[0]; if (q) { console.log(JSON.stringify(x[q]).slice(0, 900)); console.log('antes', JSON.stringify(X[i - 1]?.[1][q]).slice(0, 900)); } } } if (sin) console.log('sin diferencias'); process.exit(0);
  }
  for (let t = 0; t < total && !mal; t += trozo) { const [x, y] = await Promise.all([corre(a, trozo), corre(b, trozo)]), d = Object.keys(x.h).filter((k) => x.h[k] !== y.h[k]); console.log(`${t + trozo} s`, d.length ? 'DISTINTO: ' + d.join(' ') : 'igual', JSON.stringify({ ...x, h: 0 }), d.length ? JSON.stringify({ ...y, h: 0 }) : ''); mal = d.length; }
  const e = a.errs.length + b.errs.length; console.log(mal || e ? 'FALLO' : 'TODO BIEN'); await Promise.all([a.b.close(), b.b.close()]); process.exit(mal || e ? 1 : 0);
})().catch((e) => { console.log('EXC', e.message.slice(0, 700)); process.exit(1); });
