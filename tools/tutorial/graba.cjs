// Graba las escenas del tutorial jugándolas de verdad: el ratón y las teclas son eventos reales y el cursor se dibuja encima.
// Uso: PUERTO=8080 node tools/tutorial/graba.cjs escena carpeta [fotos]   ·   con «fotos» guarda solo esa cantidad de imágenes sueltas.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), nav = require('../../tests/navegador.cjs'), { prepara, conduce, cursor, monta, W, H, escenas: E } = require('./comun.cjs');
const [, , id, out, fotos] = process.argv, FPS = 25, S = E[id];
(async () => {
  const p = await nav({ width: W, height: H }); await prepara(p); await monta(p, S);
  const N = Math.round(S.dura * FPS), va = conduce(p, S, 1 / FPS); let f = null, k = 0; await p.evaluate(`window.cursor = ${cursor}`);
  if (!fotos) { f = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', `fade=t=in:d=0.2,fade=t=out:st=${(S.dura - 0.22).toFixed(2)}:d=0.22`, '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', path.join(out, id + '.mp4')]); }
  for (let i = 0; i < N; i++) {
    const q = await va(i / FPS);
    await p.evaluate(([q, n, ve]) => { for (let i = 0; i < n; i++) { window.paso?.(0.02); app.tick(0.02); } window.cam?.(); cursor(q); if (ve) { app.stage.update?.(0); app.stage.render(); app.overlay.draw(app.game, app.ctl, 0.04); } }, [q, 2, !fotos || i % Math.ceil(N / fotos) === 0]);
    if (fotos) { if (i % Math.ceil(N / fotos) === 0) await p.screenshot({ path: path.join(out, `${id}_${k++}.jpg`), type: 'jpeg', quality: 85 }); } else { const b = await p.screenshot({ type: 'jpeg', quality: 94 }); if (!f.stdin.write(b)) await new Promise((r) => f.stdin.once('drain', r)); }
  }
  if (f) { f.stdin.end(); await new Promise((r) => f.on('close', r)); } console.log(id, 'listo'); await p.b.close();
})();
