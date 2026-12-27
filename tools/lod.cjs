// Versiones ligeras de los modelos para verlos de lejos y para sus sombras: usan los mismos vértices con menos triángulos, así que solo se guarda otro índice.
// Uso: node build.mjs --dev && node serve.mjs 8091 &   →   node tools/lod.cjs [puerto]   →   escribe assets/lod.json
const { chromium } = require('playwright'), { buildSync } = require('esbuild'), fs = require('fs'), path = require('path'), { gzipSync } = require('zlib');
/** Por nivel: metros que puede moverse la superficie, parte de los triángulos que se conserva como poco (los alambres finos no deben desaparecer), peso de la normal y peso del dibujo de la textura. */
const NIVEL = [[0.05, 0.36, 0.2, 0.8], [0.16, 0.13, 0.12, 0.5]];
/** Vista aérea: un modelo mide entre dos y veinte píxeles. Parte de los triángulos que se conserva, con un mínimo y un máximo. Al juntar vértices el dibujo de la textura ya no vale, así que cada uno lleva el color medio de lo que había a su alrededor. */
const AIRE = [0.06, 44, 190];
/** Los depósitos llevan una tapa a dos centímetros de otra: al simplificarla asomaba la de abajo. */
const SIN = ['fuel'];
(async () => {
  const raiz = path.join(__dirname, '..'), js = buildSync({ stdin: { contents: "import { MeshoptSimplifier as M } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'; import { loadAll, A } from './src/engine/assets.js'; window.lod = { M, loadAll, A };", resolveDir: raiz }, bundle: true, write: false, format: 'iife' }).outputFiles[0].text;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
  const U = `http://localhost:${process.argv[2] || 8091}/vacia.html`; await p.route(U, (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>lod</title>' })); await p.goto(U); await p.addScriptTag({ content: js });
  const R = await p.evaluate(async ([NIVEL, SIN, AIRE]) => {
    const { M, loadAll, A } = window.lod; await M.ready; M.useExperimentalFeatures = true; await loadAll(() => {}); const h = {}, D = [], COL = []; let T = [0, 0, 0, 0];
    const pix = new Map(), lee = (g) => { const m = g.userData.mat; if (!pix.has(m)) { const i = m.map.source.data, W = Math.min(1024, i.width), H = Math.min(1024, i.height), c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, W, H); pix.set(m, { W, H, d: x.getImageData(0, 0, W, H).data }); } return pix.get(m); };
    /** Color medio, en luz lineal, de los triángulos que quedaron en cada vértice. */
    const tinta = (g, I, pos, at, R) => {
      const { W, H, d } = lee(g), S = new Map(), lin = (v) => (v / 255) ** 2.2, u = [0, 0, 0], v = [0, 0, 0]; for (let q = 0; q < I.length; q += 3) {
        const t = [I[q], I[q + 1], I[q + 2]], e = [0, 1, 2].map((k) => pos[t[1] * 3 + k] - pos[t[0] * 3 + k]), f = [0, 1, 2].map((k) => pos[t[2] * 3 + k] - pos[t[0] * 3 + k]), a = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) + 1e-6; t.forEach((i, k) => { u[k] = at[i * 5 + 3]; v[k] = at[i * 5 + 4]; });
        t.forEach((i, k) => { let o = S.get(R(i)); if (!o) S.set(R(i), o = [0, 0, 0, 0]); for (const b of [0.34, 0.6, 0.82]) { const c = (1 - b) / 2, x = u[k] * b + (u[(k + 1) % 3] + u[(k + 2) % 3]) * c, y = v[k] * b + (v[(k + 1) % 3] + v[(k + 2) % 3]) * c, p = (Math.min(H - 1, Math.max(0, (y - Math.floor(y)) * H | 0)) * W + Math.min(W - 1, Math.max(0, (x - Math.floor(x)) * W | 0))) * 4; for (let n = 0; n < 3; n++) o[n] += lin(d[p + n]) * a; o[3] += a; } });
      } return (i) => { const o = S.get(i) || [0.1, 0.1, 0.1, 1]; return [0, 1, 2].map((n) => Math.max(0, Math.min(255, Math.round((o[n] / o[3]) ** (1 / 2.2) * 255)))); };
    };
    /** Junta los vértices por casillas y se queda en cada una con el que más asoma, para que la silueta no encoja. Prueba casillas hasta acercarse a `meta` triángulos. */
    const bulto = (I, pos, meta) => {
      const V = pos.length / 3, a = [9e9, 9e9, 9e9], b = [-9e9, -9e9, -9e9]; for (const i of I) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], pos[i * 3 + k]); b[k] = Math.max(b[k], pos[i * 3 + k]); }
      const m = a.map((v, k) => (v + b[k]) / 2), r = a.map((v, k) => Math.max(0.05, (b[k] - v) / 2)), F = (i) => { let s = 0; for (let k = 0; k < 3; k++) s += ((pos[i * 3 + k] - m[k]) / r[k]) ** 2; return s; };
      const junta = (c) => { const M = new Map(), R = new Int32Array(V).fill(-1), de = (i) => { let s = ''; for (let k = 0; k < 3; k++) { const n = Math.max(1, Math.round(2 * r[k] / c)); s += Math.min(n - 1, Math.floor((pos[i * 3 + k] - a[k]) / (2 * r[k]) * n)) + '|'; } return s; }; for (const i of I) if (R[i] < 0) { const q = de(i), o = M.get(q); R[i] = i; if (o === undefined || F(i) > F(o)) M.set(q, i); } const L = [], ya = new Set(); for (let q = 0; q < I.length; q += 3) { const t = [M.get(de(I[q])), M.get(de(I[q + 1])), M.get(de(I[q + 2]))]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const s = [...t].sort((x, y) => x - y).join(); if (ya.has(s)) continue; ya.add(s); L.push(...t); } L.R = (i) => M.get(de(i)); return L; };
      let mejor = null, dif = 9e9; const t0 = Math.max(...r) * 2; for (let c = t0 / 1.5; c > t0 / 26; c /= 1.13) { const L = junta(c), n = L.length / 3, d = Math.abs(Math.log(Math.max(1, n) / meta)); if (n >= 8 && d < dif) { dif = d; mejor = L; } if (n > meta * 3) break; } return mejor && mejor.length < I.length * 0.8 ? mejor : [];
    };
    for (const n of Object.keys(A.geo).sort()) {
      const g = A.geo[n], P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; if (!g.index || !N || !U || P.count > 65535 || g.index.count < 150) continue; const poco = g.index.count < 360 || SIN.includes(n);
      const V = P.count, I = new Uint32Array(g.index.array), pos = new Float32Array(V * 3), at = new Float32Array(V * 5); for (let i = 0; i < V; i++) { pos.set([P.getX(i), P.getY(i), P.getZ(i)], i * 3); at.set([N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i)], i * 5); }
      let s3 = 0, s2 = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], v = (p, q, k) => pos[q * 3 + k] - pos[p * 3 + k], w = (p, q, k) => at[q * 5 + 3 + k] - at[p * 5 + 3 + k]; s3 += Math.hypot(v(a, b, 1) * v(a, c, 2) - v(a, b, 2) * v(a, c, 1), v(a, b, 2) * v(a, c, 0) - v(a, b, 0) * v(a, c, 2), v(a, b, 0) * v(a, c, 1) - v(a, b, 1) * v(a, c, 0)); s2 += Math.abs(w(a, b, 0) * w(a, c, 1) - w(a, b, 1) * w(a, c, 0)); }
      const mu = Math.min(60, Math.sqrt(s3 / Math.max(1e-9, s2))); // metros que cubre la lámina entera: pasa un error de textura a metros
      const L = poco ? [[], []] : NIVEL.map(([e, q, k, u]) => M.simplifyWithAttributes(I, pos, 3, at, 5, [e * k, e * k, e * k, mu * u, mu * u], null, Math.ceil(I.length / 3 * q) * 3, e, ['ErrorAbsolute', 'Prune', 'Permissive', 'LockBorder'])[0]);
      { const t = I.length / 3; const l = bulto(I, pos, Math.min(t, Math.max(AIRE[1], Math.min(AIRE[2], t * AIRE[0])))); if (l.length) { const c = tinta(g, I, pos, at, l.R); for (const i of [...new Set(l)].sort((a, b) => a - b)) COL.push(...c(i)); } L.push(l); }
      h[n] = [V, I.length, ...L.map((l) => l.length)]; for (const l of L) { let a = 0; for (const i of l) { const d = i - a; D.push(d & 65535); a = i; } } T[0] += I.length / 3; L.forEach((l, i) => { T[i + 1] += (l.length || I.length) / 3; });
    }
    const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }; return { h, d: b64(new Uint8Array(new Uint16Array(D).buffer)), c: b64(new Uint8Array(COL)), T };
  }, [NIVEL, SIN, AIRE]);
  fs.writeFileSync(path.join(raiz, 'assets/lod.json'), JSON.stringify({ h: R.h, ...Object.fromEntries(['d', 'c'].map((k) => [k, gzipSync(Buffer.from(R[k], 'base64'), { level: 9 }).toString('base64')])) })); console.log(Object.keys(R.h).length, 'modelos; triángulos', R.T.map(Math.round).join(' → '), '·', (fs.statSync(path.join(raiz, 'assets/lod.json')).size / 1024 | 0) + ' KB'); await b.close();
})();
