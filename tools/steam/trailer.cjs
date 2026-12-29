// Escenas del tráiler de la tienda. Uso: PUERTO=8080 ANCHO=1920 ALTO=1080 FPS=30 node tools/video/escena.cjs tools/steam/trailer.cjs nombre salida.mp4
const M = require('./montajes.cjs'), entra = (f) => async (p) => { await M.prepara(p, undefined, false); await f(p); }, sinHud = `document.head.insertAdjacentHTML('beforeend', '<style>#hud>*,#ov,#tip{visibility:hidden!important}</style>');`;
const camara = (x0, z0, k0, x1, z1, k1, dura) => `(t) => { const u = Math.min(1, t / ${dura}), e = u * u * (3 - 2 * u), st = app.stage; st.shake *= 0.6; st.minZoom = 3; st.cerco = null; st.look(${x0} + (${x1} - (${x0})) * e, ${z0} + (${z1} - (${z0})) * e, true); st.zoom = st.zoomGoal = ${k0} + (${k1} - ${k0}) * e; }`;
const plano = (a, b, dura) => `() => { const A = ${JSON.stringify(a)}, B = ${JSON.stringify(b)}; window.PL = (t) => { const u = Math.min(1, t / ${dura}); return A.map((q, i) => q + (B[i] - q) * u); }; }`;
module.exports = {
  // la horda llega por la avenida, con el grandullón delante
  llegan: { dura: 5, entra: entra((p) => M.linea(p)), prep: plano([-10, -4.5, 1.5, 14, 0, 2.6, 40], [-7, -4.2, 1.3, 14, 0.8, 2.8, 40], 5) },
  // la escuadra aguanta
  linea: { dura: 5, entra: entra((p) => M.linea(p)), prep: plano([9, -4.4, 1.3, 14, 1.4, 2.8, 36], [7.6, -2.4, 1.3, 14, 1, 3, 36], 5) },
  // cara a cara con el grandullón
  grito: { dura: 3.4, entra: entra((p) => M.linea(p)), prep: plano([-5.5, 3.5, 0.9, 12, 1.8, 3.4, 44], [-5.2, 2.6, 0.8, 12, 2.2, 3.6, 36], 3.4) },
  base: { dura: 5.5, entra: entra(M.horda), prep: `() => { window.H = [g.hq.x - 24, g.hq.z - 24]; }`, cada: camara('H[0]', 'H[1]', 10, 'H[0] - 2', 'H[1] - 2', 17, 5.5) },
  rapida: { dura: 4.5, entra: entra(M.rapida), prep: `() => { window.H = [g.hq.x - 17, g.hq.z - 16]; }`, cada: camara('H[0]', 'H[1]', 12, 'H[0] - 3', 'H[1] - 3', 15, 4.5) },
  ciudad: { dura: 4.5, entra: entra((p) => M.ciudad(p)), prep: `() => {}`, cada: camara('C0[0]', 'C0[1]', 14, 'C0[0]', 'C0[1]', 27, 4.5) },
  tren: { dura: 5, entra: entra(M.tren), prep: `() => {}`, cada: `(t) => { const c = g.tren.cars[3].s, st = app.stage; st.shake *= 0.6; st.minZoom = 3; st.cerco = null; st.look(c.x, c.z, true); st.zoom = st.zoomGoal = 11 + t * 1.6; }` },
  // un misil de principio a fin
  misil: { dura: 7, entra: entra(async (p) => { await p.evaluate(() => { const g = window.g = app.playRapida(); app.primero = true; g.wave = 6; g.rap.t = 1e9; g.supply = 2000; const t = g.rap.tel; window.O = [t.x - 44, t.z - 24]; window.T0 = [t.x, t.z]; for (let i = 0; i < 150; i++) { const a = i * 2.4, d = Math.sqrt(i / 150) * 17, q = g.zed(i === 70 ? 'brute' : ['man', 'woman', 'man', 'runner'][i % 4], O[0] + Math.cos(a) * d, O[1] + Math.sin(a) * d, true); if (q) { q.sp *= 0.2; q.yaw = 1; } } sim(0.5); }); }), prep: `() => { ${sinHud} app.save.misCam = false; }`, guion: [[0.5, () => { g.misil(O[0], O[1]); }]], cada: `(t) => { const st = app.stage, u = Math.max(0, Math.min(1, (t - 2) / 1.6)), e = u * u * (3 - 2 * u); st.minZoom = 3; st.cerco = null; st.look(T0[0] + (O[0] - T0[0]) * e, T0[1] + (O[1] - T0[1]) * e, true); st.zoom = st.zoomGoal = 13 + 11 * e; }` },
  caza: { dura: 5, entra: entra(async (p) => { await M.horda(p); await p.evaluate(() => { cerco(g, C0[0] - 26, C0[1] - 26, 3.93, 70, 2, 16, 3.1); g.powers.caza = 0; sim(0.3); }); }), prep: `() => { ${sinHud} }`, guion: [[0.4, () => { g.pasada(C0[0] - 26, C0[1] - 26); }]], cada: camara('C0[0] - 20', 'C0[1] - 20', 19, 'C0[0] - 24', 'C0[1] - 24', 24, 5) },
  noche: { dura: 5, entra: entra((p) => M.linea(p, 'noche')), prep: plano([13, 7, 4.2, 14, 0, 1.6, 44], [10.5, 3, 3, 14, 0, 1.8, 44], 5) },
};
