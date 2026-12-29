// Imágenes para la portada de la tienda: una escuadra aguanta en una avenida y la horda llega. Todo con el motor y los modelos del juego.
// Uso: PUERTO=8080 ANCHO=1920 ALTO=1080 node tools/steam/cartel.cjs carpeta [escenario] [planos a,b,c…]
const path = require('path'), nav = require('../../tests/navegador.cjs'), M = require('./montajes.cjs'), [, , out, donde = 'ciudad', cuales = 'a,b,c,d'] = process.argv, W = +process.env.ANCHO || 1920, H = +process.env.ALTO || 1080;
// plano: [atrás, lado, alto, mira adelante, mira lado, mira alto, ángulo]  respecto a la escuadra; delante es hacia la horda
const P = { a: [7.5, 2.6, 1.5, 14, -1.5, 2.6, 46], b: [-13, -3.5, 1.7, 0, 0, 1.9, 40], c: [5.5, -5.5, 0.7, 12, 2, 3, 52], d: [17, 6, 9, 12, 0, 1, 42], e: [-30, 5, 6.5, 0, 0, 1.5, 34], f: [4.2, 1.7, 2.7, 16, -0.6, 2.2, 38], g: [-6.5, -4.5, 1.2, 9, 1, 2.4, 50], h: [9, 0.4, 1.1, 14, 0, 3.1, 40], i: [6, 5, 1.9, 13, -4, 2.3, 44], j: [-5.5, 3.5, 0.9, 12, 1.5, 3.4, 44], k: [-4.5, -7, 1.6, 14, 4, 3, 46], m: [-6.5, -4.5, 1.5, 12, 0, 2.6, 30], n: [-5.2, 3.2, 0.9, 12, 2.2, 3.5, 46], o: [-6.5, 1, 1.1, 14, 2, 3.2, 40], l: [8, -3.2, 1.3, 14, 1.4, 3.4, 34] };
(async () => {
  const p = await nav({ width: W, height: H }), ev = (f, a) => p.evaluate(f, a); p.setDefaultTimeout(0);
  await M.prepara(p); await M.linea(p, donde, +process.env.HORA || 0);
  for (let k = 0; k < (+process.env.TOMAS || 2); k++) { await ev((s) => { for (let i = 0; i < s / 0.04; i++) { app.tick(0.04); app.peli.pinta(0.04); } }, k ? 0.5 : 0.7);
    for (const c of cuales.split(',')) { await ev((q) => { window.PL = q; app.tick(0.001); app.peli.pinta(0.001); app.stage.update(0); app.stage.render(); }, P[c]); await p.screenshot({ path: path.join(out, `${process.env.NOMBRE || 'cartel'}_${donde}_${c}${k}.png`) }); console.log(c, k); } }
  if (p.errs.length) console.log(p.errs.slice(0, 3)); await p.b.close(); process.exit(0);
})().catch((e) => { console.log('EXC', e.message.slice(0, 600)); process.exit(1); });
