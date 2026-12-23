// Edificios que se rompen de verdad: cada modelo se reparte en una rejilla de celdas de menos de un metro y cada edificio dañado guarda la suya.
// Una textura 3D con las celdas que siguen en pie decide, píxel a píxel, qué se ve: el agujero queda donde cayó la bomba y no hay dos iguales.
import * as THREE from 'three'; import { A } from './assets.js'; import { rotura } from './relief.js';
const H = Math.PI / 2, lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** Une varias geometrías del atlas con su altura. parts: [nombre, y]. */
function juntar(parts) {
  let nv = 0, ni = 0; for (const [n] of parts) { const g = A.geo[n]; nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, k = 0;
  for (const [n, y] of parts) { const g = A.geo[n], p = g.attributes.position, m = g.attributes.normal, u = g.attributes.uv, q = g.index; for (let i = 0; i < p.count; i++) { const j = v + i; P[j * 3] = p.getX(i); P[j * 3 + 1] = p.getY(i) + y; P[j * 3 + 2] = p.getZ(i); N[j * 3] = m.getX(i); N[j * 3 + 1] = m.getY(i); N[j * 3 + 2] = m.getZ(i); U[j * 2] = u.getX(i); U[j * 2 + 1] = u.getY(i); } for (let i = 0; i < q.count; i++) I[k++] = q.getX(i) + v; v += p.count; }
  return geo(P, N, I, U);
}
function geo(P, N, I, U, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }

/** Lo que hay dentro: forjados, pilares, tabiques con el color de cada cuarto y muebles. Solo se ve por los agujeros. */
class Cajas {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  caja(x, y, z, w, h, d, col, col2 = col) { const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const [a, b, c] of F) { const k = this.p.length / 3, u = [b, c, a], t = [c, a, b], q = a + b + c > 0 ? col : col2; for (const [s, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + (a + s * u[0] + r * t[0]) * w / 2, y + (b + s * u[1] + r * t[1]) * h / 2, z + (c + s * u[2] + r * t[2]) * d / 2); this.n.push(a, b, c); this.c.push(q[0], q[1], q[2]); } const o = a + b + c > 0; this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); if (o) { const L = this.i.length; [this.i[L - 5], this.i[L - 4]] = [this.i[L - 4], this.i[L - 5]]; [this.i[L - 2], this.i[L - 1]] = [this.i[L - 1], this.i[L - 2]]; } } }
  geo() { return geo(new Float32Array(this.p), new Float32Array(this.n), new Uint32Array(this.i), null, new Float32Array(this.c)); }
}
const PARED = ['#8fa39a', '#b59f86', '#a8787a', '#8c97ab', '#b5ab86', '#9c8f86', '#7f9688', '#b38f6f'].map(lin), SUELO = lin('#8a8176'), HORM = lin('#8b857b'), MADERA = lin('#6e4c30'), TELA = ['#7d3a34', '#3e5670', '#6d6a55', '#8a7b5c', '#4c5a44'].map(lin), BLANCO = lin('#b9b4a8'), OSC = lin('#4a4641');
function interior(W, D, niveles, techo, uso, R) {
  const b = new Cajas(), w = W, d = D, pick = (L) => L[R() * L.length | 0];
  niveles.forEach((y0, l) => {
    const y1 = niveles[l + 1] ?? techo, h = y1 - y0, m = y0 + h / 2; if (l) b.caja(0, y0 - 0.02, 0, w, 0.24, d, SUELO, HORM);
    if (uso === 'nave') { for (let x = -w / 2 + 0.3; x <= w / 2; x += (w - 0.6) / Math.max(1, Math.round(w / 5))) for (const z of [-d / 2 + 0.3, d / 2 - 0.3]) b.caja(x, m, z, 0.26, h, 0.26, OSC); for (let i = 0; i < w * d / 16; i++) { const s = 0.8 + R() * 1.6; b.caja((R() - 0.5) * (w - 2), y0 + s / 2, (R() - 0.5) * (d - 2), s, s, s * (0.6 + R()), pick([OSC, HORM, MADERA, TELA[1], TELA[2]])); } return; }
    // cuartos: rejilla con pasillo central si el fondo da para ello
    const nx = Math.max(1, Math.round(w / 4.4)), nz = d > 8 ? 2 : 1, cw = w / nx, hall = nz > 1 ? 1.5 : 0, cd = (d - hall) / nz, vano = uso === 'oficina' || uso === 'cristal';
    for (let i = 0; i <= nx; i++) for (const z of nz > 1 ? [-hall / 2, hall / 2] : [0]) b.caja(-w / 2 + Math.min(nx * cw - 0.2, Math.max(0.2, i * cw)), m, z, 0.36, h, 0.36, HORM);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const c = pick(PARED), c2 = pick(PARED), x0 = -w / 2 + i * cw, z0 = nz > 1 ? (j ? hall / 2 : -d / 2) : -d / 2, cx = x0 + cw / 2, cz = z0 + cd / 2, out = j || nz === 1 ? 1 : -1;
      // hoja interior de la fachada, tabique hacia el pasillo y tabique con el vecino
      b.caja(cx, m, out > 0 ? d / 2 - 0.05 : -d / 2 + 0.05, cw, h, 0.1, c); if (nz === 1) b.caja(cx, m, -d / 2 + 0.05, cw, h, 0.1, c); if (i === 0) b.caja(-w / 2 + 0.05, m, cz, 0.1, h, cd, c); if (i === nx - 1) b.caja(w / 2 - 0.05, m, cz, 0.1, h, cd, c);
      if (hall && !vano) { const p = 0.5 + R() * (cw - 2); b.caja(x0 + p / 2, m, out * hall / 2, p, h, 0.1, c, BLANCO); b.caja(x0 + p + 0.95 + (cw - p - 0.95) / 2, m, out * hall / 2, cw - p - 0.95, h, 0.1, c, BLANCO); b.caja(x0 + p + 0.47, y0 + h - 0.35, out * hall / 2, 0.95, 0.7, 0.1, c, BLANCO); }
      if (i && (!vano || R() < 0.35)) b.caja(x0, m, cz, 0.12, h, cd - 0.1, c, c2);
      { const f = y0 + 0.1; if (vano) for (let k = 0; k < 2; k++) { const x = x0 + (k + 0.5) * cw / 2, z = cz + (R() - 0.5) * cd * 0.4; b.caja(x, f + 0.37, z, 1.3, 0.74, 0.7, MADERA); b.caja(x, f + 0.95, z, 0.5, 0.36, 0.06, OSC); } else { const t = R(); if (t < 0.4) { b.caja(cx - cw * 0.2, f + 0.28, cz, 1.5, 0.5, 2.0, BLANCO, pick(TELA)); b.caja(cx + cw * 0.3, f + 0.95, z0 + 0.5, 1.1, 1.9, 0.55, MADERA); } else if (t < 0.75) { b.caja(cx, f + 0.36, cz + cd * 0.2, 2.0, 0.72, 0.85, pick(TELA)); b.caja(cx, f + 0.22, cz - cd * 0.12, 1.1, 0.44, 0.6, MADERA); b.caja(cx - cw * 0.34, f + 0.6, z0 + 0.4, 0.5, 1.2, 1.2, MADERA); } else { b.caja(cx - cw * 0.25, f + 0.45, z0 + 0.4, cw * 0.45, 0.9, 0.6, BLANCO); b.caja(cx + cw * 0.28, f + 0.9, z0 + 0.4, 0.7, 1.8, 0.7, BLANCO); b.caja(cx, f + 0.38, cz, 1.0, 0.76, 1.0, MADERA); } } }
    }
  });
  if (uso !== 'nave') b.caja(0, techo - 0.16, 0, w, 0.22, d, HORM); return b.geo();
}

const LAD = { res: '#7d4a36', house_a: '#8a6242', house_b: '#8a6242', hut: '#7d5736', apt_a: '#8d7a63', apt_b: '#8d7a63', esq: '#9c7a58', pan: '#8b867c', ofi: '#8f897f', vid: '#6f7276' }, cache = new Map();
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Modelo repartido en celdas; se comparte entre todos los edificios iguales. parts: [[malla, y]…]; W, D: planta; niveles: alturas de los suelos; techo: altura de la azotea. */
export function molde(key, parts, W, D, niveles, techo, uso, dentro = [W - 1.15, D - 1.15]) {
  if (cache.has(key)) return cache.get(key);
  const piel = parts.length === 1 && !parts[0][1] ? A.geo[parts[0][0]] : juntar(parts), g0 = A.geo[parts[0][0]], bb = piel.boundingBox || (piel.computeBoundingBox(), piel.boundingBox), sx = bb.max.x - bb.min.x, sy = Math.max(1, bb.max.y), sz = bb.max.z - bb.min.z;
  const c = Math.max(0.45, Math.min(1.1, Math.cbrt(W * D * Math.max(3, techo || sy) / 9000))), nx = Math.ceil(sx / c / 2) * 2 + 2, ny = Math.ceil(sy / c) + 1, nz = Math.ceil(sz / c) + 2, x0 = (bb.max.x + bb.min.x) / 2 - nx * c / 2, z0 = (bb.max.z + bb.min.z) / 2 - nz * c / 2, T = nx * ny * nz, top = new Float32Array(nx * nz).fill(-1), P = piel.attributes.position, I = piel.index, nt = I.count / 3, tb = new Float32Array(nt * 6);
  // silueta vista desde arriba: hasta dónde llega cada columna de celdas; de paso, la caja de cada triángulo para poder sacar trozos
  for (let t = 0; t < nt; t++) { const a = I.getX(t * 3), b = I.getX(t * 3 + 1), e = I.getX(t * 3 + 2), ax = P.getX(a), az = P.getZ(a), bx = P.getX(b), bz = P.getZ(b), ex = P.getX(e), ez = P.getZ(e), y = Math.max(P.getY(a), P.getY(b), P.getY(e)), o = t * 6; tb[o] = Math.min(ax, bx, ex); tb[o + 1] = Math.min(P.getY(a), P.getY(b), P.getY(e)); tb[o + 2] = Math.min(az, bz, ez); tb[o + 3] = Math.max(ax, bx, ex); tb[o + 4] = y; tb[o + 5] = Math.max(az, bz, ez);
    const D2 = (bz - ez) * (ax - ex) + (ex - bx) * (az - ez); if (Math.abs(D2) < 1e-6) continue; for (let i = Math.max(0, Math.floor((tb[o] - x0) / c)); i <= Math.min(nx - 1, Math.floor((tb[o + 3] - x0) / c)); i++) for (let k = Math.max(0, Math.floor((tb[o + 2] - z0) / c)); k <= Math.min(nz - 1, Math.floor((tb[o + 5] - z0) / c)); k++) { const x = x0 + (i + 0.5) * c, z = z0 + (k + 0.5) * c, u = ((bz - ez) * (x - ex) + (ex - bx) * (z - ez)) / D2, v = ((ez - az) * (x - ex) + (ax - ex) * (z - ez)) / D2; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; const h = u * P.getY(a) + v * P.getY(b) + (1 - u - v) * P.getY(e), q = k * nx + i; if (h > top[q]) top[q] = h; } }
  const src = new Int32Array(T).fill(-1), occ = []; for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) if (top[k * nx + i] > (j + 0.4) * c) { const v = (j * nz + k) * nx + i; src[v] = v; occ.push(v); }
  // las celdas vacías que rodean al edificio (balcones, antenas, toldos) siguen la suerte de la celda llena más cercana
  { const Q = [...occ], S = [1, -1, nx, -nx, nx * nz, -nx * nz]; for (let h = 0; h < Q.length; h++) { const v = Q[h], i = v % nx, k = (v / nx | 0) % nz, j = v / (nx * nz) | 0; for (let s = 0; s < 6; s++) { if ((s === 0 && i === nx - 1) || (s === 1 && !i) || (s === 2 && k === nz - 1) || (s === 3 && !k) || (s === 4 && j === ny - 1) || (s === 5 && !j)) continue; const u = v + S[s]; if (src[u] < 0) { src[u] = src[v]; Q.push(u); } } } }
  let seed = 7; for (const ch of key) seed = seed * 31 + ch.charCodeAt(0) | 0; const cap = new Int32Array(ny); for (const v of occ) cap[v / (nx * nz) | 0]++;
  const M = { key, piel, mat: g0.userData.mat, dentro: uso ? interior(dentro[0], dentro[1], niveles, techo, uso, rng(seed)) : null, c, nx, ny, nz, T, x0, z0, src, occ: Int32Array.from(occ), N: occ.length, cap, top, tb, W, D, H: techo || sy, hueco: !!uso && uso !== 'nave', col: lin(LAD[key.split(':')[0]] || '#7d7468'), size: new THREE.Vector3(1 / (nx * c), 1 / (ny * c), 1 / (nz * c)), min: new THREE.Vector3(x0, 0, z0) }; cache.set(key, M); return M;
}

/** Textura 3D con lo que queda (rojo) y el hollín (verde), suavizada para que el borde salga mellado. */
export class Mascara {
  constructor(M) { this.M = M; this.d = new Uint8Array(M.T * 2); this.t = new THREE.Data3DTexture(this.d, M.nx, M.nz, M.ny); this.t.format = THREE.RGFormat; this.t.type = THREE.UnsignedByteType; this.t.minFilter = this.t.magFilter = THREE.LinearFilter; this.t.unpackAlignment = 4; /* nx es par: cada fila ocupa un múltiplo de 4 bytes */ this.t.generateMipmaps = false; }
  /** viva: 1 por celda llena que sigue en pie; tizne: 0 a 255 por celda. */
  pinta(viva, tizne) {
    const { T, nx, ny, nz, src } = this.M, a = Mascara.a = Mascara.a?.length >= T ? Mascara.a : new Uint16Array(T), b = Mascara.b = Mascara.b?.length >= T ? Mascara.b : new Uint16Array(T), d = this.d, L = nx * nz; for (let v = 0; v < T; v++) a[v] = viva[src[v]] ? 28 : 0;
    for (let v = 0; v < T; v++) { const i = v % nx; b[v] = a[v] + a[i ? v - 1 : v] + a[i < nx - 1 ? v + 1 : v]; }
    for (let v = 0; v < T; v++) { const k = (v / nx | 0) % nz; a[v] = b[v] + b[k ? v - nx : v] + b[k < nz - 1 ? v + nx : v]; }
    for (let v = 0; v < T; v++) { const j = v / L | 0; d[v * 2] = Math.min(255, (a[v] + a[j ? v - L : v] + a[j < ny - 1 ? v + L : v]) * 255 / 756); d[v * 2 + 1] = tizne[src[v]]; }
    this.t.needsUpdate = true;
  }
}
/** Malla (piel e interior) con su propia máscara. `idx` limita los triángulos de la piel a los de un trozo. */
export function casco(M, mk, seed, ero = 0, idx = null) {
  const U = { uMask: { value: mk.t }, uM0: { value: M.min }, uM1: { value: M.size }, uRo: { value: new THREE.Vector4(seed, ero, M.hueco ? 1 : 0, 0) }, uLad: { value: new THREE.Vector3(...M.col) } }, g = new THREE.Group(), mats = [];
  const add = (geom, base, inside) => { const u = inside ? { ...U, uLad: { value: new THREE.Vector3(...HORM) } } : U, m = rotura(base, u, inside), z = rotura(null, u), o = new THREE.Mesh(geom, m); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = z; mats.push(m, z); g.add(o); return o; };
  let gp = M.piel; if (idx) { gp = new THREE.BufferGeometry(); for (const k in M.piel.attributes) gp.setAttribute(k, M.piel.attributes[k]); gp.setIndex(new THREE.BufferAttribute(idx, 1)); gp.boundingSphere = M.piel.boundingSphere; }
  add(gp, M.mat, false); if (M.dentro) add(M.dentro, null, true); g.userData = { U, tira() { for (const m of mats) m.dispose(); mk.t.dispose(); } }; return g;
}
/** Triángulos de la piel que tocan una caja (en coordenadas del modelo). */
export function recorte(M, a, b) { const t = M.tb, I = M.piel.index, n = t.length / 6, out = []; for (let i = 0, o = 0; i < n; i++, o += 6) if (t[o] < b[0] && t[o + 3] > a[0] && t[o + 1] < b[1] && t[o + 4] > a[1] && t[o + 2] < b[2] && t[o + 5] > a[2]) out.push(I.getX(i * 3), I.getX(i * 3 + 1), I.getX(i * 3 + 2)); return new Uint32Array(out); }
export const olvida = () => cache.clear();
