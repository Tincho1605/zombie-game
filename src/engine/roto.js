// Edificios que se rompen de verdad: cada modelo se reparte en una rejilla de celdas de menos de un metro y cada edificio dañado guarda la suya.
// Una textura 3D con las celdas que siguen en pie decide, píxel a píxel, qué se ve: el agujero queda donde cayó la bomba y no hay dos iguales.
import * as THREE from 'three'; import { A, entero } from './assets.js'; import { rotura } from './relief.js';
const H = Math.PI / 2, lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** Une varias geometrías del atlas con su altura. parts: [nombre, y]. */
function juntar(parts) {
  let nv = 0, ni = 0; for (const [n] of parts) { const g = A.geo[n]; nv += g.attributes.position.count; ni += entero(g).count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, k = 0;
  for (const [n, y] of parts) { const g = A.geo[n], p = g.attributes.position, m = g.attributes.normal, u = g.attributes.uv, q = entero(g); for (let i = 0; i < p.count; i++) { const j = v + i; P[j * 3] = p.getX(i); P[j * 3 + 1] = p.getY(i) + y; P[j * 3 + 2] = p.getZ(i); N[j * 3] = m.getX(i); N[j * 3 + 1] = m.getY(i); N[j * 3 + 2] = m.getZ(i); U[j * 2] = u.getX(i); U[j * 2 + 1] = u.getY(i); } for (let i = 0; i < q.count; i++) I[k++] = q.getX(i) + v; v += p.count; }
  return geo(P, N, I, U);
}
function geo(P, N, I, U, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }

/** Lo que hay dentro: forjados, pilares, tabiques con el color de cada cuarto y muebles. Solo se ve por los agujeros. */
class Cajas {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  caja(x, y, z, w, h, d, col, col2 = col) { const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const [a, b, c] of F) { const k = this.p.length / 3, u = [b, c, a], t = [c, a, b], q = a + b + c > 0 ? col : col2; for (const [s, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + (a + s * u[0] + r * t[0]) * w / 2, y + (b + s * u[1] + r * t[1]) * h / 2, z + (c + s * u[2] + r * t[2]) * d / 2); this.n.push(a, b, c); this.c.push(q[0], q[1], q[2]); } const o = a + b + c > 0; this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); if (o) { const L = this.i.length; [this.i[L - 5], this.i[L - 4]] = [this.i[L - 4], this.i[L - 5]]; [this.i[L - 2], this.i[L - 1]] = [this.i[L - 1], this.i[L - 2]]; } } }
  geo() { return geo(new Float32Array(this.p), new Float32Array(this.n), new Uint32Array(this.i), null, new Float32Array(this.c)); }
}
const PARED = ['#8fa39a', '#b59f86', '#a8787a', '#8c97ab', '#b5ab86', '#9c8f86', '#7f9688', '#b38f6f'].map(lin), SUELO = lin('#8a8176'), HORM = lin('#8b857b'), MADERA = lin('#6e4c30'), TELA = ['#7d3a34', '#3e5670', '#6d6a55', '#8a7b5c', '#4c5a44'].map(lin), BLANCO = lin('#b9b4a8'), OSC = lin('#4a4641'), SUELO_M = lin('#7a5a3e'), SUELO_B = lin('#9aa19c');
/** Interior de un edificio y su plano: muros y muebles por planta (en metros del modelo), escalera y huecos por los que se entra. */
function interior(W, D, niveles, techo, uso, R) {
  const b = new Cajas(), w = W, d = D, pick = (L) => L[R() * L.length | 0], plano = { w, d, uso, niv: niveles, pisos: [], esc: null, vanos: [] }, HOJA = lin('#6b3f26'), CRISTAL = lin('#8fb0bd');
  const puerta = (x, z, nx, nz, t) => { plano.vanos.push({ x, z, nx, nz, t }); const p = t === 'puerta', h = p ? 2.7 : 1.35, y = p ? 1.35 : 1.75, a = p ? 1.5 : 1.7; b.caja(x - nx * 0.13, y, z - nz * 0.13, nx ? 0.1 : a, h, nx ? a : 0.1, p ? HOJA : CRISTAL); b.caja(x - nx * 0.11, p ? 1.42 : y, z - nz * 0.11, nx ? 0.1 : a + 0.24, h + (p ? 0.14 : 0.24), nx ? a + 0.24 : 0.1, BLANCO); };
  niveles.forEach((y0, l) => {
    const y1 = niveles[l + 1] ?? techo, h = y1 - y0, m = y0 + h / 2, P = { y: y0 + (l ? 0.1 : 0.06), muros: [], muebles: [], cuartos: [] }; plano.pisos.push(P); if (l) b.caja(0, y0 - 0.02, 0, w, 0.24, d, SUELO, HORM); else b.caja(0, 0.0, 0, w, 0.1, d, SUELO, HORM);
    const muro = (x, z, a, c) => P.muros.push([x - a / 2, z - c / 2, x + a / 2, z + c / 2]), pared = (x, z, a, c, c1, c2 = c1) => { b.caja(x, m, z, a, h, c, c1, c2); muro(x, z, a, c); }, f = P.y, bulto = (t, x, z, a, c, partes) => { P.muebles.push({ t, x, z, w: a, d: c }); for (const [dx, y, dz, pw, ph, pd, col, c2] of partes) b.caja(x + dx, f + y + ph / 2, z + dz, pw, ph, pd, col, c2); };
    if (uso === 'nave') {
      for (let x = -w / 2 + 0.3; x <= w / 2; x += (w - 0.6) / Math.max(1, Math.round(w / 5))) for (const z of [-d / 2 + 0.3, d / 2 - 0.3]) { b.caja(x, m, z, 0.26, h, 0.26, OSC); muro(x, z, 0.26, 0.26); }
      const nx = Math.max(1, Math.floor((w - 1.4) / 2.9)), nz = Math.max(1, Math.floor((d - 1.4) / 3.3)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (R() < 0.3 || (Math.abs((i + 0.5) / nx - 0.5) < 0.5 / nx && (j === 0 || j === nz - 1))) continue; const x = -w / 2 + 0.7 + (i + 0.5) * (w - 1.4) / nx, z = -d / 2 + 0.7 + (j + 0.5) * (d - 1.4) / nz, s = 0.9 + R() * 0.7, q = pick([OSC, HORM, MADERA, TELA[1], TELA[2]]); bulto(R() < 0.45 ? 'estante' : 'caja', x, z, s + 0.3, s, [[0, 0, 0, s + 0.3, s, s, q], ...(R() < 0.5 ? [[0.1, s, 0, s * 0.6, s * 0.5, s * 0.6, pick([MADERA, HORM, TELA[3]])]] : [])]); }
      if (!l) { puerta(0, d / 2, 0, 1, 'puerta'); puerta(0, -d / 2, 0, -1, 'puerta'); } P.cuartos.push([-w / 2, -d / 2, w / 2, d / 2, 'nave']); return;
    }
    // cuartos: rejilla con pasillo central si el fondo da para ello
    const nx = Math.max(1, Math.round(w / 4.6)), nz = d > 8 ? 2 : 1, cw = w / nx, hall = nz > 1 ? 2.1 : 0, cd = (d - hall) / nz, vano = uso === 'oficina' || uso === 'cristal', V = 1.45, sube = niveles.length > 1 && nz > 1;
    for (let i = 0; i <= nx; i++) for (const z of nz > 1 ? [-hall / 2, hall / 2] : [0]) if (!vano || !(i % 2) || i === nx) { const x = -w / 2 + Math.min(nx * cw - 0.2, Math.max(0.2, i * cw)); if (nz > 1) pared(x, z, 0.36, 0.36, HORM); }
    if (hall) for (const s of [-1, 1]) pared(s * (w / 2 - 0.05), 0, 0.1, hall, HORM);
    if (sube) { // escalera en el fondo del pasillo
      const n = 7, L = 2.6, x0 = -w / 2 + 0.25; for (let k = 0; k < n; k++) b.caja(x0 + L * (k + 0.5) / n, f + (n - k) * 0.12, -0.52, L / n, (n - k) * 0.24, 0.95, MADERA, HORM); plano.esc = { x: x0 + L + 0.35, z: -0.45 }; P.muebles.push({ t: 'escalera', x: x0 + L / 2, z: -0.52, w: L, d: 1 });
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const c = pick(PARED), c2 = pick(PARED), x0 = -w / 2 + i * cw, z0 = nz > 1 ? (j ? hall / 2 : -d / 2) : -d / 2, cx = x0 + cw / 2, cz = z0 + cd / 2, out = j || nz === 1 ? 1 : -1, t = vano ? 1 : R(), tipo = vano ? 'oficina' : t < 0.36 ? 'dormitorio' : t < 0.62 ? 'salon' : t < 0.88 ? 'cocina' : 'bano'; P.cuartos.push([x0, z0, x0 + cw, z0 + cd, tipo]); if (!vano) b.caja(cx, f - 0.02, cz, cw - 0.1, 0.05, cd - 0.1, { dormitorio: SUELO_M, salon: SUELO_M, cocina: SUELO_B, bano: SUELO_B }[tipo]);
      // hoja interior de la fachada, tabique hacia el pasillo y tabique con el vecino
      pared(cx, out > 0 ? d / 2 - 0.05 : -d / 2 + 0.05, cw, 0.1, c); if (nz === 1) pared(cx, -d / 2 + 0.05, cw, 0.1, c); if (i === 0) pared(-w / 2 + 0.05, cz, 0.1, cd, c); if (i === nx - 1) pared(w / 2 - 0.05, cz, 0.1, cd, c);
      if (hall && !vano) { const min = sube && !i && !j ? 3.1 : 0.4, p = Math.min(cw - V - 0.2, min + R() * Math.max(0, cw - V - min - 0.4)), q = cw - p - V; pared(x0 + p / 2, out * hall / 2, p, 0.1, c, BLANCO); pared(x0 + p + V + q / 2, out * hall / 2, q, 0.1, c, BLANCO); b.caja(x0 + p + V / 2, y0 + h - 0.22, out * hall / 2, V, 0.44, 0.1, c, BLANCO); }
      if (i && (!vano || R() < 0.35)) { if (nz === 1) { const p = cd * (0.3 + R() * 0.3); pared(x0, z0 + p / 2, 0.12, p, c, c2); pared(x0, z0 + p + V + (cd - p - V) / 2, 0.12, cd - p - V, c, c2); } else pared(x0, cz, 0.12, cd - 0.1, c, c2); }
      const zf = out > 0 ? z0 + cd - 0.55 : z0 + 0.55, s = -out; // muebles contra la fachada; el centro y la puerta quedan libres
      if (vano) for (let k = 0; k < 2; k++) { const x = x0 + (k + 0.5) * cw / 2, z = cz + out * cd * (0.05 + R() * 0.2); bulto('escritorio', x, z, 1.5, 0.85, [[0, 0, 0, 1.5, 1.0, 0.85, MADERA], [0, 1.0, 0, 0.6, 0.45, 0.08, OSC]]); }
      else if (tipo === 'dormitorio') { bulto('cama', x0 + 1.15, zf + s * 0.75, 1.6, 2.5, [[0, 0, 0, 1.6, 0.6, 2.5, BLANCO, pick(TELA)], [0, 0.6, out * 0.9, 1.3, 0.16, 0.5, BLANCO]]); bulto('armario', x0 + cw - 0.95, zf + s * 0.02, 1.3, 0.8, [[0, 0, 0, 1.3, 2.1, 0.8, MADERA]]); }
      else if (tipo === 'salon') { bulto('sofa', cx - cw * 0.18, zf + s * 0.05, 2.1, 0.95, [[0, 0, 0, 2.1, 0.55, 0.95, pick(TELA)], [0, 0.55, out * 0.36, 2.1, 0.5, 0.24, pick(TELA)]]); bulto('estante', x0 + cw - 0.6, zf + s * 0.55, 0.6, 1.7, [[0, 0, 0, 0.6, 1.6, 1.7, MADERA]]); if (cd > 3.6) bulto('mesa', cx - cw * 0.18, zf + s * 1.7, 1.2, 0.7, [[0, 0, 0, 1.2, 0.5, 0.7, MADERA]]); }
      else if (tipo === 'cocina') { bulto('cocina', cx - cw * 0.16, zf - s * 0.05, cw * 0.55, 0.75, [[0, 0, 0, cw * 0.55, 1.1, 0.75, BLANCO, HORM], [0.2, 1.1, 0, 0.5, 0.08, 0.45, OSC]]); bulto('nevera', x0 + cw - 0.65, zf - s * 0.02, 0.9, 0.85, [[0, 0, 0, 0.9, 2.2, 0.85, BLANCO]]); }
      else { bulto('botiquin', cx - cw * 0.25, zf - s * 0.12, 1.0, 0.6, [[0, 0, 0, 1.0, 1.0, 0.6, BLANCO], [0, 1.5, out * 0.2, 0.7, 0.6, 0.2, CRISTAL]]); bulto('banera', x0 + cw - 1.0, zf + s * 0.3, 1.0, 1.9, [[0, 0, 0, 1.0, 0.7, 1.9, BLANCO, CRISTAL]]); }
      if (!l) { const dela = i === (nx >> 1); puerta(cx, out * d / 2, 0, out, dela ? 'puerta' : 'ventana'); if (nz === 1) puerta(cx, -d / 2, 0, -1, i === 0 ? 'puerta' : 'ventana'); }
    }
    if (!l && hall) puerta(w / 2, 0, 1, 0, 'ventana');
  });
  if (uso !== 'nave') b.caja(0, techo - 0.16, 0, w, 0.22, d, HORM); const g = b.geo(); g.userData.plano = plano; return g;
}

const LAD = { res: '#7d4a36', house_a: '#8a6242', house_b: '#8a6242', hut: '#7d5736', apt_a: '#8d7a63', apt_b: '#8d7a63', esq: '#9c7a58', pan: '#8b867c', ofi: '#8f897f', vid: '#6f7276', urbe: '#8b6a52' }, cache = new Map();
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Modelo repartido en celdas; se comparte entre todos los edificios iguales. parts: [[malla, y]…]; W, D: planta; niveles: alturas de los suelos; techo: altura de la azotea. */
export function molde(key, parts, W, D, niveles, techo, uso, dentro = [W - 1.15, D - 1.15], hecha = null) {
  if (cache.has(key)) return cache.get(key);
  const piel = hecha ? hecha() : parts.length === 1 && !parts[0][1] ? A.geo[parts[0][0]] : juntar(parts), g0 = hecha ? piel : A.geo[parts[0][0]], bb = piel.boundingBox || (piel.computeBoundingBox(), piel.boundingBox), sx = bb.max.x - bb.min.x, sy = Math.max(1, bb.max.y), sz = bb.max.z - bb.min.z;
  const c = Math.max(0.45, Math.min(1.1, Math.cbrt(W * D * Math.max(3, techo || sy) / 9000))), nx = Math.ceil(sx / c / 2) * 2 + 2, ny = Math.ceil(sy / c) + 1, nz = Math.ceil(sz / c) + 2, x0 = (bb.max.x + bb.min.x) / 2 - nx * c / 2, z0 = (bb.max.z + bb.min.z) / 2 - nz * c / 2, T = nx * ny * nz, top = new Float32Array(nx * nz).fill(-1), P = piel.attributes.position, I = entero(piel), nt = I.count / 3, tb = new Float32Array(nt * 6);
  // silueta vista desde arriba: hasta dónde llega cada columna de celdas; de paso, la caja de cada triángulo para poder sacar trozos
  for (let t = 0; t < nt; t++) { const a = I.getX(t * 3), b = I.getX(t * 3 + 1), e = I.getX(t * 3 + 2), ax = P.getX(a), az = P.getZ(a), bx = P.getX(b), bz = P.getZ(b), ex = P.getX(e), ez = P.getZ(e), y = Math.max(P.getY(a), P.getY(b), P.getY(e)), o = t * 6; tb[o] = Math.min(ax, bx, ex); tb[o + 1] = Math.min(P.getY(a), P.getY(b), P.getY(e)); tb[o + 2] = Math.min(az, bz, ez); tb[o + 3] = Math.max(ax, bx, ex); tb[o + 4] = y; tb[o + 5] = Math.max(az, bz, ez);
    const D2 = (bz - ez) * (ax - ex) + (ex - bx) * (az - ez); if (Math.abs(D2) < 1e-6) continue; for (let i = Math.max(0, Math.floor((tb[o] - x0) / c)); i <= Math.min(nx - 1, Math.floor((tb[o + 3] - x0) / c)); i++) for (let k = Math.max(0, Math.floor((tb[o + 2] - z0) / c)); k <= Math.min(nz - 1, Math.floor((tb[o + 5] - z0) / c)); k++) { const x = x0 + (i + 0.5) * c, z = z0 + (k + 0.5) * c, u = ((bz - ez) * (x - ex) + (ex - bx) * (z - ez)) / D2, v = ((ez - az) * (x - ex) + (ax - ex) * (z - ez)) / D2; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; const h = u * P.getY(a) + v * P.getY(b) + (1 - u - v) * P.getY(e), q = k * nx + i; if (h > top[q]) top[q] = h; } }
  const src = new Int32Array(T).fill(-1), occ = []; for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) if (top[k * nx + i] > (j + 0.4) * c) { const v = (j * nz + k) * nx + i; src[v] = v; occ.push(v); }
  // las celdas vacías que rodean al edificio (balcones, antenas, toldos) siguen la suerte de la celda llena más cercana
  { const Q = [...occ], S = [1, -1, nx, -nx, nx * nz, -nx * nz]; for (let h = 0; h < Q.length; h++) { const v = Q[h], i = v % nx, k = (v / nx | 0) % nz, j = v / (nx * nz) | 0; for (let s = 0; s < 6; s++) { if ((s === 0 && i === nx - 1) || (s === 1 && !i) || (s === 2 && k === nz - 1) || (s === 3 && !k) || (s === 4 && j === ny - 1) || (s === 5 && !j)) continue; const u = v + S[s]; if (src[u] < 0) { src[u] = src[v]; Q.push(u); } } } }
  let seed = 7; for (const ch of key) seed = seed * 31 + ch.charCodeAt(0) | 0; const cap = new Int32Array(ny); for (const v of occ) cap[v / (nx * nz) | 0]++;
  const M = { key, piel, mat: g0.userData.mat, dentro: uso ? interior(dentro[0], dentro[1], niveles, techo, uso, rng(seed)) : null, c, nx, ny, nz, T, x0, z0, src, occ: Int32Array.from(occ), N: occ.length, cap, top, tb, W, D, H: techo || sy, hueco: !!uso && uso !== 'nave', col: lin(LAD[hecha ? 'urbe' : key.split(':')[0]] || '#7d7468'), size: new THREE.Vector3(1 / (nx * c), 1 / (ny * c), 1 / (nz * c)), min: new THREE.Vector3(x0, 0, z0) }; M.plano = M.dentro?.userData.plano || null; cache.set(key, M); return M;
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
  add(gp, M.mat, false); if (M.dentro) add(M.dentro, null, true); g.userData = { U, t: mk.t, tira() { for (const m of mats) m.dispose(); mk.t.dispose(); } }; return g;
}
/** Triángulos de la piel que tocan una caja (en coordenadas del modelo). */
export function recorte(M, a, b) { const t = M.tb, I = entero(M.piel), n = t.length / 6, out = []; for (let i = 0, o = 0; i < n; i++, o += 6) if (t[o] < b[0] && t[o + 3] > a[0] && t[o + 1] < b[1] && t[o + 4] > a[1] && t[o + 2] < b[2] && t[o + 5] > a[2]) out.push(I.getX(i * 3), I.getX(i * 3 + 1), I.getX(i * 3 + 2)); return new Uint32Array(out); }
export const olvida = () => cache.clear();
