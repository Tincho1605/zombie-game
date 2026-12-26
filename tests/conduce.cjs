// Conducción: los vehículos van entre edificios sin dar vueltas, sin meterse en las paredes y sin quedarse atascados; también en grupo y con el coche de Supervivencia.
const abre = require('./navegador.cjs'), ok = (c, t, x) => console.log(c ? '  ok ' : 'FALLO', t, x === undefined ? '' : JSON.stringify(x));
(async () => {
  const p = await abre({ width: 900, height: 560 }); await p.guerra(); await p.adv(0.5);
  await p.evaluate(() => {
    const g = app.game; app.manual = true; g.zeds.length = 0; g.bands.length = 0; g.launchWave = () => {}; for (const s of [...g.squads]) { if (s.obj) g.scene.remove(s.obj); s.alive = false; } g.squads.length = 0; let k = 7;
    window.R = () => { k = (k * 1664525 + 1013904223) >>> 0; return k / 4294967296; }; window.gira = (d) => Math.atan2(Math.sin(d), Math.cos(d));
    window.dentro = (s, w = 1.4, l = 2.6) => { const S = Math.sin(s.yaw), C = Math.cos(s.yaw); return g.map.buildings.some((q) => q.alive && !q.oculta && Math.abs(q.x - s.x) < 30 && Math.abs(q.z - s.z) < 30 && [-l, 0, l].some((f) => [-w, w].some((o) => Math.abs(s.x + S * f + C * o - q.x) < q.w / 2 - 0.15 && Math.abs(s.z + C * f - S * o - q.z) < q.d / 2 - 0.15))); };
    window.lleva = (L, T) => { const M = L.map((s) => ({ s, y: s.yaw, giro: 0, sig: 0, mx: 0, den: 0 })); let t = 0; for (; t < T && L.some((s) => s.path.length); t += 0.033) { g.t += 0.033; for (const s of L) g.stepVeh(s, 0.033); g.stepCuerpos(0.033); for (const m of M) { const d = gira(m.s.yaw - m.y); m.y = m.s.yaw; m.giro += Math.abs(d); if (m.sig * d < 0 && Math.abs(d) > 0.004) m.sig = 0; m.sig += d; m.mx = Math.max(m.mx, Math.abs(m.sig)); if (dentro(m.s)) m.den += 0.033; } } return { t, M }; };
  });
  console.log('RUTAS ENTRE EDIFICIOS');
  const r = await p.evaluate(() => {
    const g = app.game, n = g.nav, Z = {}; for (const b of g.map.buildings) if (b.alive && b.w > 5 && b.h > 1) (Z[`${Math.round(b.x / 120)},${Math.round(b.z / 120)}`] ||= []).push(b); const D = Object.values(Z).filter((l) => l.length > 5).sort((a, b) => b.length - a.length).slice(0, 14), T = ['technical', 'apc', 'bradley', 'tank', 'mlrs', 'tel', 'logi', 'dumper'], out = [];
    for (let v = 0; out.length < 120 && v < 200; v++) {
      const L = D[v % D.length], a = L[R() * L.length | 0], b = L[R() * L.length | 0], P = n.free(a.x + (R() - 0.5) * (a.w + 16), a.z + (R() - 0.5) * (a.d + 16), 14, true), s = g.squad(T[v % 8], P[0], P[1], R() * 6.28); g.squads.length = 0; g.squads.push(s); s.gas = s.mun = 1; const enc = v % 3 === 0, x = enc ? b.x : b.x + (R() < 0.5 ? -1 : 1) * (b.w / 2 + 6), z = enc ? b.z : b.z + (R() - 0.5) * b.d;
      if (Math.hypot(x - s.x, z - s.z) > 14) { if (s.d.npc) g.sendTo(s, x, z); else g.order([s], x, z); let d = 0, u = s; for (const q of s.path) { d += Math.hypot(q.x - u.x, q.z - u.z); u = q; } const { t, M: [m] } = lleva([s], 120); out.push({ tipo: s.type, d, k: t / (d / s.d.speed + 2), giro: m.giro, mx: m.mx, den: m.den / (t || 1), at: t >= 120 }); } g.scene.remove(s.obj);
    } return out;
  });
  const m = (f) => r.reduce((a, q) => a + f(q), 0) / r.length, peor = Math.max(...r.map((q) => q.mx)); ok(r.length >= 100 && !r.some((q) => q.at), `llegan los ${r.length} viajes`, r.filter((q) => q.at)); ok(m((q) => q.giro) < 7, 'giro medio por viaje, en radianes', +m((q) => q.giro).toFixed(2)); ok(peor < 9, 'nadie se queda dando vueltas (la mayor vuelta seguida)', +peor.toFixed(1)); ok(m((q) => q.den) < 0.03, 'tiempo con el casco dentro de un edificio', +m((q) => q.den).toFixed(4)); ok(m((q) => q.k) < 1.2, 'tarda lo que debe', +m((q) => q.k).toFixed(2));
  console.log('EN GRUPO');
  const q = await p.evaluate(() => {
    const g = app.game, n = g.nav, H = g.map.buildings.filter((b) => b.alive && b.w > 8 && b.h > 3 && Math.hypot(b.x - 104, b.z - 100) > 60), out = [];
    for (let v = 0; v < 8; v++) { const b = H[R() * H.length | 0], o = n.free(b.x + 60 * (v % 2 ? 1 : -1), b.z + 45, 20, true); g.squads.length = 0; const L = ['tank', 'bradley', 'technical', 'apc', 'mlrs', 'technical'].map((t, i) => { const c = n.free(o[0] + (i % 3) * 8, o[1] + (i / 3 | 0) * 9, 12, true), s = g.squad(t, c[0], c[1], 0); s.gas = s.mun = 1; return s; }); g.order(L, b.x, v < 4 ? b.z : b.z + b.d / 2 + 5); const { t, M } = lleva(L, 70); out.push({ t: Math.round(t), mx: +Math.max(...M.map((e) => e.mx)).toFixed(1), lejos: Math.round(Math.max(...L.map((s) => Math.hypot(s.x - b.x, s.z - b.z)))) }); for (const s of L) { g.scene.remove(s.obj); s.alive = false; } } g.squads.length = 0; return out;
  });
  ok(q.every((e) => e.t < 70), 'el grupo entero llega', q.map((e) => e.t)); ok(q.every((e) => e.mx < 9), 'nadie da vueltas alrededor del edificio', q.map((e) => e.mx)); ok(q.every((e) => e.lejos < 55), 'aparcan juntos', q.map((e) => e.lejos));
  console.log('CAMIONETAS BANDIDAS');
  const c = await p.evaluate(() => { const g = app.game, n = g.nav, s = g.squad('tank', ...n.free(700, 300, 20, true), 0), B = g.band('hq', g.camps[0], 0, 3).men; s.maxHp = s.hp = 1e7; B.forEach((e, i) => { const o = n.free(s.x + 34, s.z + i * 7 - 7, 14, true); e.x = o[0]; e.z = o[1]; e.hp = e.max = 1e7; }); const M = B.map((e) => ({ e, y: e.yaw, giro: 0, d: 0, x: e.x, z: e.z, den: 0 })); for (let i = 0; i < 900; i++) { app.tick(0.033); for (const m of M) { m.giro += Math.abs(gira(m.e.yaw - m.y)); m.y = m.e.yaw; m.d += Math.hypot(m.e.x - m.x, m.e.z - m.z); m.x = m.e.x; m.z = m.e.z; if (dentro(m.e, 1, 2.2)) m.den++; } } return M.map((m) => ({ giro: +m.giro.toFixed(1), d: Math.round(m.d), den: m.den, D: Math.round(Math.hypot(m.x - s.x, m.z - s.z)) })); });
  ok(c.every((e) => e.giro < 40 && e.den < 60 && e.D < 70), 'cambian de puesto sin rodear edificios', c);
  if (p.errs.length) console.log('FALLO errores', p.errs); await p.b.close();
})();
