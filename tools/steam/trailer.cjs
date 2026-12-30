// Escenas del tráiler de la tienda. Uso: PUERTO=8080 ANCHO=1920 ALTO=1080 FPS=30 node tools/video/escena.cjs tools/steam/trailer.cjs nombre salida.mp4
const M = require('./montajes.cjs'), entra = (f) => async (p) => { await M.prepara(p, undefined, false); await f(p); }, sinHud = `document.head.insertAdjacentHTML('beforeend', '<style>#hud>*,#ov,#tip{visibility:hidden!important}</style>');`;
const camara = (x0, z0, k0, x1, z1, k1, dura) => `(t) => { const u = Math.min(1, t / ${dura}), e = u * u * (3 - 2 * u), st = app.stage; st.shake *= 0.6; st.minZoom = 3; st.cerco = null; st.look(${x0} + (${x1} - (${x0})) * e, ${z0} + (${z1} - (${z0})) * e, true); st.zoom = st.zoomGoal = ${k0} + (${k1} - ${k0}) * e; }`;
const plano = (a, b, dura) => `() => { const A = ${JSON.stringify(a)}, B = ${JSON.stringify(b)}; window.PL = (t) => { const u = Math.min(1, t / ${dura}); return A.map((q, i) => q + (B[i] - q) * u); }; }`;
// el punto donde la tropa tiene más infectados encima
const foco = (k) => `const S = g.squads.filter((s) => s.alive && !s.d.air && !s.d.npc); let m = S[0], mv = -1; for (const s of S) { let v = 0; for (const z of g.zeds) { const d = Math.hypot(z.x - s.x, z.z - s.z); if (!z.dead && d < 26) v += 1 / (6 + d); } if (v > mv) { mv = v; m = s; } } const Z = g.zeds.filter((z) => !z.dead && Math.hypot(z.x - m.x, z.z - m.z) < 26), n = Z.length || 1, X = Z.length ? Z.reduce((a, z) => a + z.x, 0) / n : m.x, Y = Z.length ? Z.reduce((a, z) => a + z.z, 0) / n : m.z; window.H = [m.x * (1 - ${k}) + X * ${k}, m.z * (1 - ${k}) + Y * ${k}];`;
module.exports = {
  // la horda llega por la avenida, con el grandullón delante
  llegan: { dura: 5, entra: entra((p) => M.linea(p)), prep: plano([-10, -4.5, 1.5, 14, 0, 2.6, 40], [-7, -4.2, 1.3, 14, 0.8, 2.8, 40], 5) },
  // la escuadra aguanta
  linea: { dura: 5, entra: entra((p) => M.linea(p)), prep: plano([9, -4.4, 1.3, 14, 1.4, 2.8, 36], [7.6, -2.4, 1.3, 14, 1, 3, 36], 5) },
  // cara a cara con el grandullón
  grito: { dura: 3.4, entra: entra((p) => M.linea(p)), prep: plano([-5.5, 3.5, 0.9, 12, 1.8, 3.4, 44], [-5.2, 2.6, 0.8, 12, 2.2, 3.6, 36], 3.4) },
  base: { dura: 5.5, entra: entra(M.horda), prep: `() => { window.H = [g.hq.x - 24, g.hq.z - 24]; }`, cada: camara('H[0]', 'H[1]', 10, 'H[0] - 2', 'H[1] - 2', 17, 5.5) },
  rapida: { dura: 4.5, entra: entra(M.rapida), prep: `() => { ${foco(0.45)} }`, cada: camara('H[0]', 'H[1]', 11, 'H[0]', 'H[1]', 15, 4.5) },
  ciudad: { dura: 4.5, entra: entra((p) => M.ciudad(p, 'madrid')), prep: `() => { ${foco(0.5)} cerco(g, H[0], H[1], 3.93, 90, 7, 28, 1.6); sim(0.6); }`, cada: camara('H[0]', 'H[1]', 13, 'H[0]', 'H[1]', 24, 4.5) },
  tren: { dura: 5, entra: entra(M.tren), prep: `() => {}`, cada: `(t) => { const c = g.tren.cars[3].s, st = app.stage; st.shake *= 0.6; st.minZoom = 3; st.cerco = null; st.look(c.x, c.z, true); st.zoom = st.zoomGoal = 11 + t * 1.6; }` },
  // un misil de principio a fin
  misil: { dura: 10.6, entra: entra(async (p) => { await p.evaluate(() => { const g = window.g = app.playRapida(); app.primero = true; g.wave = 6; g.rap.t = 1e9; g.supply = 2000; const t = g.rap.tel; window.O = [t.x - 62, t.z - 42]; window.T0 = [t.x, t.z]; for (let i = 0; i < 150; i++) { const a = i * 2.4, d = Math.sqrt(i / 150) * 17, q = g.zed(i === 70 ? 'brute' : ['man', 'woman', 'man', 'runner'][i % 4], O[0] + Math.cos(a) * d, O[1] + Math.sin(a) * d, true); if (q) { q.sp *= 0.2; q.yaw = 1; } } sim(0.5); }); }), prep: `() => { ${sinHud} app.save.misCam = false; g.misil(O[0], O[1]); sim(1.8); }`, cada: `(t) => { const st = app.stage, b = t > 3.8; st.minZoom = 3; st.cerco = null; st.look(b ? O[0] : T0[0], b ? O[1] : T0[1], true); st.zoom = st.zoomGoal = b ? 21 + (t - 3.8) * 0.9 : 12 + t * 1.6; }` },
  caza: { dura: 5.6, entra: entra(async (p) => { await M.horda(p); await p.evaluate(() => { cerco(g, C0[0] - 26, C0[1] - 26, 3.93, 70, 2, 16, 3.1);  sim(0.3); }); }), prep: `() => { ${sinHud} }`, guion: [[0.05, () => { const a = Math.atan2(C0[1] - 26 - g.hq.z, C0[0] - 26 - g.hq.x) + Math.PI / 2; g.plane(C0[0] - 26, C0[1] - 26, Math.cos(a), Math.sin(a)); }]], cada: camara('C0[0] - 26', 'C0[1] - 26', 19, 'C0[0] - 26', 'C0[1] - 26', 23, 5.6) },
  noche: { dura: 5, entra: entra((p) => M.linea(p, 'noche')), prep: plano([13, 7, 4.2, 14, 0, 1.6, 44], [10.5, 3, 3, 14, 0, 1.8, 44], 5) },
};
