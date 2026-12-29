// Capturas de 1920 × 1080 para la tienda, jugadas de verdad.
// Uso: PUERTO=8080 node tools/steam/capturas.cjs carpeta escena [fotos]   ·   escena: peli:zona|ciudad|noche|bandidos|hielo|selva|huida, rapida, ciudad, tren, horda
const path = require('path'), nav = require('../../tests/navegador.cjs'), M = require('./montajes.cjs'), [, , out, que, n = '8'] = process.argv, [modo, id] = que.split(':');
(async () => {
  const p = await nav({ width: 1920, height: 1080 }), ev = (f, a) => p.evaluate(f, a), t0 = Date.now(); p.setDefaultTimeout(0);
  await M.prepara(p); if (modo === 'peli') { await M.peli(p, id); await ev(() => sim(4)); } else await M[modo](p, id);
  console.log(`montada · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  for (let i = 0; i < +n; i++) {
    await ev(([modo, i]) => { const g = app.game, st = app.stage; if (modo !== 'peli') { // al sitio con más infectados a tiro de la tropa
      const S = g.squads.filter((s) => s.alive && !s.d.air && !s.d.npc); let m = null, mv = -1; for (const s of S) { let v = 0; for (const z of g.zeds) { const d = Math.hypot(z.x - s.x, z.z - s.z); if (!z.dead && d < 26) v += 1 / (6 + d); } if (v > mv) { mv = v; m = s; } } const Z = g.zeds.filter((z) => !z.dead && Math.hypot(z.x - m.x, z.z - m.z) < 26), X = Z.length ? Z.reduce((a, z) => a + z.x, 0) / Z.length : m.x, Y = Z.length ? Z.reduce((a, z) => a + z.z, 0) / Z.length : m.z; const k = (modo === 'ciudad' ? [17, 23, 13, 30] : [11, 15, 9, 20])[i % 4]; if (window.C0) { m = { x: C0[0], z: C0[1] }; } st.minZoom = 4; st.cerco = null; st.zoom = st.zoomGoal = k; st.look(m.x * 0.6 + X * 0.4, m.z * 0.6 + Y * 0.4, true); sim(0.9); st.shake = 0; } else { sim(1.3); if (app.peli.v) app.stage.toma({ ...app.peli.v, barra: 0 }); } st.update(0); st.render(); app.overlay.draw?.(g, app.ctl, 0.01); }, [modo, i]); await p.screenshot({ path: path.join(out, `${que.replace(':', '_')}_${i}.jpg`), type: 'jpeg', quality: 95 }); console.log(i, ((Date.now() - t0) / 1000).toFixed(0));
  }
  if (p.errs.length) console.log('errores', p.errs.slice(0, 3)); await p.b.close(); process.exit(0);
})().catch((e) => { console.log('EXC', e.message.slice(0, 500)); process.exit(1); });
