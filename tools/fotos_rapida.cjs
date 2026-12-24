// Dibujos de los botones y cartas de Partida rápida: escenas montadas con los propios modelos del juego.
// Uso: PUERTO=8080 node tools/fotos_rapida.cjs carpeta [id…]   (con el juego compilado y servido)
const nav = require('../tests/navegador.cjs'), out = process.argv[2], solo = process.argv.slice(3);
// id: [zoom, segundos antes de cada foto, preparación(g, P, H)]. P: centro de la escena.
const E = {
  rifle: [3.1, [1.6, 1.7, 1.8, 1.9, 2, 2.1], (g, P, H) => { H.tropa('rifle'); H.blancos(20, 0); }],
  mg: [3, [2.6, 2.7, 2.8, 2.9], (g, P, H) => { H.tropa('mg'); H.blancos(22, 0); }],
  turret: [3.3, [1.2, 1.3, 1.4, 1.5], (g, P, H) => { H.tropa('turret', 1.2); H.blancos(20, 4); }],
  technical: [4.4, [1.2, 1.3, 1.4, 1.5], (g, P, H) => { H.tropa('technical', 1.1); H.blancos(22, 4); }],
  tank: [6, [1.25, 1.35, 1.45, 1.55], (g, P, H) => { const s = H.tropa('tank', 1.2); s.gcd = 1.3; H.blancos(24, 5, 9); }],
  apache: [7.4, [7, 7.15, 7.3, 7.45], (g, P, H) => { P[0] += 13; P[1] += 13; const s = H.tropa('apache', 1.2); s.alt = 15; s.rev = 1; s.pad = { x: P[0], z: P[1] + 400 }; s.path = [{ x: P[0], z: P[1] }]; H.mira(P[0] - 11.8, P[1] - 11.8); H.blancos(26, 10); }],
  mortar: [11, [1.5, 1.8, 2.1, 2.4, 2.7, 3], (g, P, H) => { H.horda(26, 7); g.power('mortar', ...P); }],
  air: [30, [3.9, 4.1, 4.3, 4.5], (g, P, H) => { H.horda(30, 10); g.power('air', ...P); }],
  misil: [10, [1.6, 2, 2.3, 2.6, 2.8, 3], (g, P, H) => { const s = g.squad('tel', P[0], P[1], 1.2); s.d = { ...s.d, min: 1 }; g.fire(s, P[0] + 60, P[1] - 60); H.mira(P[0] - 6, P[1] - 6); }],
  dmg: [2, [1.6, 1.66, 1.72, 1.78, 1.84, 1.9, 2.1, 2.2], (g, P, H) => { H.tropa('rifle').members.splice(1); H.blancos(18, 0); }],
  rate: [2.3, [2.6, 2.66, 2.72, 2.78], (g, P, H) => { H.tropa('mg').members.splice(1); H.blancos(22, 0); }],
  hp: [1.9, [0.8, 1.2, 1.6, 2], (g, P, H) => { H.tropa('medic', 0.5).members.splice(1); }],
  range: [2.1, [2.6, 3, 3.4, 3.8, 4.2, 4.6], (g, P, H) => { H.tropa('sniper').members.splice(1); H.blancos(30, 0); }],
  fire: [4.2, [1, 1.2, 1.4, 1.6], (g, P, H) => { H.horda(9, 2.6); for (const z of g.zeds) z.burn = 9; }],
  boom: [6.5, [0.95, 1.05, 1.15, 1.3], (g, P, H) => { H.horda(14, 3.5); g.after(0.75, () => g.explode(P[0], P[1], 5, 400, { medium: 0.75, fuel: true })); }],
  blast: [30, [1.6, 1.8, 2.1, 2.4], (g, P, H) => { H.horda(40, 14); g.after(0.7, () => g.explode(P[0], P[1], 21, 3000, { huge: 0.95 })); }],
  mirv: [40, [2.1, 2.3, 2.6, 2.9], (g, P, H) => { [[-24, 12], [16, -20], [18, 16]].forEach(([x, z], i) => g.after(0.7 + i * 0.22, () => g.explode(P[0] + x, P[1] + z, 14, 3000, { huge: 0.62 }))); }],
  twin: [26, [3.1, 3.25, 3.4, 3.6], (g, P, H) => { g.mod.planes = 2; g.power('air', ...P); H.mira(P[0] - 14, P[1] - 14); }],
  hq: [13.5, [0.5, 0.7], (g, P, H) => { H.mira(g.hq.x - 3, g.hq.z - 3); }],
  inc: [5, [0.6, 1.2], (g, P, H) => { H.tropa('logi', 1.1); g.cratePool.m.count = 3; [[-3.4, 3.2, 0.4], [-1, 5, 1.2], [-4.6, 5.6, 2]].forEach(([x, z, a], i) => g.cratePool.set(i, P[0] + x, 0, P[1] + z, a, 1.1)); }],
  cash: [2.6, [0.4], (g, P, H) => { g.cratePool.m.count = 3; [[0, 0, 0.4], [1.9, -1.5, 1.2], [-1.6, 1.8, 2]].forEach(([x, z, a], i) => g.cratePool.set(i, P[0] + x, 0, P[1] + z, a, 1.6)); }],
};
(async () => {
  const p = await nav({ width: 600, height: 500 }); for (const id of Object.keys(E)) {
    if (solo.length && !solo.includes(id)) continue; const [zoom, T, f] = E[id]; let t = 0;
    await p.evaluate(([zoom, f]) => {
      app.manual = true; app.save.rap = { nivel: 1, guia: true, mejor: 0, ganadas: 0 }; const g = app.playRapida(), P = [58, 104], st = app.stage; app.ctl.enabled = false; app.overlay.hide = true; document.querySelector('#hud').style.display = 'none'; g.rap.t = 1e9; for (const s of [...g.squads]) { g.squads.splice(g.squads.indexOf(s), 1); if (s.obj) g.scene.remove(s.obj); } g.forma = () => {}; g.t = 40;
      const H = { mira: (x, z) => { H.m = [x, z]; }, m: P, tropa: (t, yaw = 1.1) => { const s = g.squad(t, P[0], P[1], yaw); if (!s.veh) { for (const m of s.members) m.yaw = yaw; H.sq = s; } return s; }, blancos: (d, dz, n = 5) => { for (let i = 0; i < n; i++) { const z = g.zed('man', P[0] + d + i, P[1] - 4 + dz + i * 2 - n, true); z.hp = z.max = 1e6; z.sp = 0.01; } }, horda: (n, r) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * r, z = g.zed(['man', 'woman', 'runner'][i % 3], P[0] + Math.cos(a) * d, P[1] + Math.sin(a) * d, true); z.sp *= 0.12; } } };
      app.ctl.follow = null; app.primero = true; eval('(' + f + ')')(g, P, H); st.minZoom = 1; st.cerco = null; app.listo = () => { if (H.sq) { const L = H.sq.members; H.m = [L.reduce((q, m) => q + m.x, 0) / L.length - 0.7, L.reduce((q, m) => q + m.z, 0) / L.length - 0.7]; } st.zoom = st.zoomGoal = zoom; st.goal.set(H.m[0], 0, H.m[1]); st.target.copy(st.goal); st.shake = 0; g.slow = 0; }; app.listo();
    }, [zoom, f.toString()]);
    for (const [i, k] of T.entries()) { await p.evaluate(([n]) => { for (let i = 0; i < n; i++) { app.listo(); app.tick(1 / 60); } app.listo(); app.stage.update(0); app.stage.render(); }, [Math.round((k - t) * 60)]); t = k; await p.screenshot({ path: `${out}/${id}_${i}.png` }); }
  } await p.b.close();
})();
