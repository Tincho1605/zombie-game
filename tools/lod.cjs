// Versiones ligeras de los modelos para verlos de lejos y para sus sombras: usan los mismos vértices con menos triángulos, así que solo se guarda otro índice.
// Uso: node build.mjs --dev && node serve.mjs 8091 &   →   node tools/lod.cjs [puerto]   →   escribe assets/lod.json
const { chromium } = require('playwright'), { buildSync } = require('esbuild'), fs = require('fs'), path = require('path'), { gzipSync } = require('zlib');
/** Por nivel: metros que puede moverse la superficie, parte de los triángulos que se conserva como poco (los alambres finos no deben desaparecer), peso de la normal y peso del dibujo de la textura. */
const NIVEL = [[0.05, 0.36, 0.2, 0.8], [0.16, 0.13, 0.12, 0.5]];
/** Los depósitos llevan una tapa a dos centímetros de otra: al simplificarla asomaba la de abajo. */
const SIN = ['fuel'];
(async () => {
  const raiz = path.join(__dirname, '..'), js = buildSync({ stdin: { contents: "import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'; import { loadAll, A } from './src/engine/assets.js'; window.lod = { M, loadAll, A };", resolveDir: raiz }, bundle: true, write: false, format: 'iife' }).outputFiles[0].text;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
  const U = `http://localhost:${process.argv[2] || 8091}/vacia.html`; await p.route(U, (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>lod</title>' })); await p.goto(U); await p.addScriptTag({ content: js });
  const R = await p.evaluate(async ([NIVEL, SIN]) => {
    const { M, loadAll, A } = window.lod; await M.ready; M.useExperimentalFeatures = true; await loadAll(() => {}); const h = {}, D = []; let T = [0, 0, 0];
    for (const n of Object.keys(A.geo).sort()) {
      const g = A.geo[n], P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; if (!g.index || !N || !U || P.count > 65535 || g.index.count < 360 || SIN.includes(n)) continue;
      const V = P.count, I = new Uint32Array(g.index.array), pos = new Float32Array(V * 3), at = new Float32Array(V * 5); for (let i = 0; i < V; i++) { pos.set([P.getX(i), P.getY(i), P.getZ(i)], i * 3); at.set([N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i)], i * 5); }
      let s3 = 0, s2 = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], v = (p, q, k) => pos[q * 3 + k] - pos[p * 3 + k], w = (p, q, k) => at[q * 5 + 3 + k] - at[p * 5 + 3 + k]; s3 += Math.hypot(v(a, b, 1) * v(a, c, 2) - v(a, b, 2) * v(a, c, 1), v(a, b, 2) * v(a, c, 0) - v(a, b, 0) * v(a, c, 2), v(a, b, 0) * v(a, c, 1) - v(a, b, 1) * v(a, c, 0)); s2 += Math.abs(w(a, b, 0) * w(a, c, 1) - w(a, b, 1) * w(a, c, 0)); }
      const mu = Math.min(60, Math.sqrt(s3 / Math.max(1e-9, s2))); // metros que cubre la lámina entera: pasa un error de textura a metros
      const L = NIVEL.map(([e, q, k, u]) => M.simplifyWithAttributes(I, pos, 3, at, 5, [e * k, e * k, e * k, mu * u, mu * u], null, Math.ceil(I.length / 3 * q) * 3, e, ['ErrorAbsolute', 'Prune', 'Permissive', 'LockBorder'])[0]);
      h[n] = [V, I.length, L[0].length, L[1].length]; for (const l of L) { let a = 0; for (const i of l) { const d = i - a; D.push(d & 65535); a = i; } } T[0] += I.length / 3; T[1] += L[0].length / 3; T[2] += L[1].length / 3;
    }
    const u = new Uint8Array(new Uint16Array(D).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { h, d: btoa(s), T };
  }, [NIVEL, SIN]);
  fs.writeFileSync(path.join(raiz, 'assets/lod.json'), JSON.stringify({ h: R.h, d: gzipSync(Buffer.from(R.d, 'base64'), { level: 9 }).toString('base64') })); console.log(Object.keys(R.h).length, 'modelos; triángulos', R.T.map(Math.round).join(' → '), '·', (fs.statSync(path.join(raiz, 'assets/lod.json')).size / 1024 | 0) + ' KB'); await b.close();
})();
