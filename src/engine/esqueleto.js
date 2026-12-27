// Esqueleto vivo de los cuerpos que se ven de cerca. La multitud lee posturas ya hechas de una textura y las mezcla a bulto en la tarjeta gráfica: de lejos
// no se nota, pero de cerca brazos y piernas se encogían al pasar de un movimiento a otro. Aquí se mezclan giros, no matrices: los huesos miden siempre lo mismo,
// la mano no suelta el arma, el pie se queda donde pisa, y el tronco se dobla en vez de escurrirse. La postura acabada viaja en una fila de otra textura.
// Junto a cada postura va la misma con retraso, movida por un muelle: es lo que persiguen la tela, la mochila y las bolsas.
import * as THREE from 'three'; import { MOV } from './mueve.js';
const PADRE = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 2, 3], ANCHO = 96, PASO = ANCHO * 4;
/** Filas que se reparten de nuevo en cada fotograma y, detrás, las que guarda cada cuerpo tendido con física. */
export const FILAS = 160, MUNECOS = 512;
const D = new Float32Array(PASO * (FILAS + MUNECOS)), tex = new THREE.DataTexture(D, ANCHO, FILAS + MUNECOS, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
export const VIVO = { tex, D, u: { value: tex }, n: 0, cuadro: -1, viento: 0, tela: true };
const Q = new Float64Array(64), X = new Float64Array(48), M = new Float64Array(192), v1 = new Float64Array(3), v2 = new Float64Array(3), v3 = new Float64Array(3), T = new Float64Array(3);
/** Piel de siempre en el sombreador, de dos huesos: los cuerpos detallados cambian esta línea por la suya. */
export const PIEL = 'bone(a,aSkin.z); if(aSkin.z<.997) bone(int(aSkin.y),1.-aSkin.z); vec4 v=vec4(position,1.); p=vec3(dot(K0,v),dot(K1,v),dot(K2,v));';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Giros de cada fotograma y lo que hace falta para mezclarlos: cadera, tobillos, y dónde está el arma respecto a cada mano. Se calcula la primera vez que el tipo se ve de cerca. */
function datos(c) {
  if (c.mat.viv) return c.mat.viv; const F = c.mat.length / 192, A = c.mat, J = c.J, q = new Float32Array(F * 64), P = new Float32Array(F * 3), To = new Float32Array(F * 6), GR = new Float32Array(F * 3), RG = new Float32Array(F * 3), LG = new Float32Array(F * 3), p = c.palmas, PL = p?.L?.[0], PR = p?.R?.[0];
  const pt = (f, b, v, o, i) => { const u = (f * 16 + b) * 12; for (let k = 0; k < 3; k++) o[i + k] = (A[u + k * 4] * v[0] + A[u + k * 4 + 1] * v[1] + A[u + k * 4 + 2] * v[2]) / 32767 + A[u + k * 4 + 3] / 4096; }, inv = (f, b, x, y, z, o, i) => { const u = (f * 16 + b) * 12; for (let k = 0; k < 3; k++) o[i + k] = (A[u + k] * x + A[u + 4 + k] * y + A[u + 8 + k] * z) / 32767; };
  const g = new Float64Array(3), h = new Float64Array(3), e = new Float64Array(3);
  for (let f = 0; f < F; f++) {
    for (let b = 0; b < 16; b++) {
      const u = (f * 16 + b) * 12, o = (f * 16 + b) * 4, a = A[u] / 32767, b1 = A[u + 1] / 32767, c1 = A[u + 2] / 32767, d = A[u + 4] / 32767, E = A[u + 5] / 32767, k = A[u + 6] / 32767, l = A[u + 8] / 32767, m = A[u + 9] / 32767, n = A[u + 10] / 32767, t = a + E + n; let x, y, z, w;
      if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (m - k) / s; y = (c1 - l) / s; z = (d - b1) / s; } else if (a > E && a > n) { const s = Math.sqrt(1 + a - E - n) * 2; w = (m - k) / s; x = s / 4; y = (b1 + d) / s; z = (c1 + l) / s; } else if (E > n) { const s = Math.sqrt(1 + E - a - n) * 2; w = (c1 - l) / s; x = (b1 + d) / s; y = s / 4; z = (k + m) / s; } else { const s = Math.sqrt(1 + n - a - E) * 2; w = (d - b1) / s; x = (c1 + l) / s; y = (k + m) / s; z = s / 4; }
      const r = 1 / Math.hypot(x, y, z, w); q[o] = x * r; q[o + 1] = y * r; q[o + 2] = z * r; q[o + 3] = w * r;
    }
    pt(f, 0, J[0], P, f * 3); pt(f, 10, J[10], To, f * 6); pt(f, 13, J[13], To, f * 6 + 3);
    if (PR) { pt(f, 14, J[14], g, 0); pt(f, 7, J[7], h, 0); inv(f, 7, g[0] - h[0], g[1] - h[1], g[2] - h[2], GR, f * 3); pt(f, 7, PR, e, 0); inv(f, 14, e[0] - g[0], e[1] - g[1], e[2] - g[2], RG, f * 3); pt(f, 5, PL, e, 0); inv(f, 14, e[0] - g[0], e[1] - g[1], e[2] - g[2], LG, f * 3); }
  }
  const L = (a, b) => Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]), l = (b, v) => (v ? Math.hypot(v[0] - J[b][0], v[1] - J[b][1], v[2] - J[b][2]) : 0);
  return (c.mat.viv = { q, P, To, GR, RG, LG, PL, PR, H: J[3][1] / 1.53, mus: [L(8, 9), L(11, 12)], pan: [L(9, 10), L(12, 13)], bra: [L(4, 5), L(6, 7)], ant: [l(5, PL), l(7, PR)] });
}
const mez = (A, a, b, k, C, d) => { let x = A[a], y = A[a + 1], z = A[a + 2], w = A[a + 3]; const X = A[b], Y = A[b + 1], Z = A[b + 2], W = A[b + 3], s = x * X + y * Y + z * Z + w * W < 0 ? -k : k, j = 1 - k; x = x * j + X * s; y = y * j + Y * s; z = z * j + Z * s; w = w * j + W * s; const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w); C[d] = x * n; C[d + 1] = y * n; C[d + 2] = z * n; C[d + 3] = w * n; };
/** Gira el hueso `b` por delante (en ejes del cuerpo) con el cuaternión dado, sin normalizar de más: los que llegan ya son unitarios. */
const por = (b, x, y, z, w) => { const o = b * 4, a = Q[o], c = Q[o + 1], d = Q[o + 2], e = Q[o + 3]; Q[o] = w * a + x * e + y * d - z * c; Q[o + 1] = w * c - x * d + y * e + z * a; Q[o + 2] = w * d + x * c - y * a + z * e; Q[o + 3] = w * e - x * a - y * c - z * d; };
/** Lo mismo con un giro pequeño dado como vector (eje por ángulo). */
const incl = (b, x, y, z) => { const a = Math.sqrt(x * x + y * y + z * z); if (a < 1e-5) return; const s = Math.sin(a / 2) / a; por(b, x * s, y * s, z * s, Math.cos(a / 2)); };
/** Lleva un vector del reposo a la postura del hueso `b`. */
const lleva = (b, x, y, z, o) => { const i = b * 4, qx = Q[i], qy = Q[i + 1], qz = Q[i + 2], w = Q[i + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + w * tx + qy * tz - qz * ty; o[1] = y + w * ty + qz * tx - qx * tz; o[2] = z + w * tz + qx * ty - qy * tx; };
export const cuelga = (b, J) => { const p = PADRE[b], j = J[b], i = J[p]; lleva(p, j[0] - i[0], j[1] - i[1], j[2] - i[2], v1); X[b * 3] = X[p * 3] + v1[0]; X[b * 3 + 1] = X[p * 3 + 1] + v1[1]; X[b * 3 + 2] = X[p * 3 + 2] + v1[2]; };
/** Giro mínimo que lleva un vector a otro, aplicado al hueso `b`. */
const apunta = (b, ax, ay, az, bx, by, bz) => { const la = 1 / Math.sqrt(ax * ax + ay * ay + az * az), lb = 1 / Math.sqrt(bx * bx + by * by + bz * bz); ax *= la; ay *= la; az *= la; bx *= lb; by *= lb; bz *= lb; const w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-4) return; const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, n = 1 / Math.sqrt(x * x + y * y + z * z + w * w); por(b, x * n, y * n, z * n, w * n); };
/**
 * Dobla un brazo o una pierna para que la punta (`pw`, en reposo respecto a la articulación `b`) llegue a `T`. El codo o la rodilla conservan el lado hacia el que ya miraban.
 */
function dobla(a, b, L1, L2, pw) {
  const s = a * 3, e = b * 3, sx = X[s], sy = X[s + 1], sz = X[s + 2], ex = X[e], ey = X[e + 1], ez = X[e + 2]; lleva(b, pw[0], pw[1], pw[2], v2); const wx = v2[0], wy = v2[1], wz = v2[2];
  let ux = T[0] - sx, uy = T[1] - sy, uz = T[2] - sz, d = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1e-4; ux /= d; uy /= d; uz /= d; d = cl(d, Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.0015); let px = ex - sx, py = ey - sy, pz = ez - sz; const c = px * ux + py * uy + pz * uz; px -= ux * c; py -= uy * c; pz -= uz * c; const l = Math.sqrt(px * px + py * py + pz * pz); if (l < 1e-4) return; px /= l; py /= l; pz /= l;
  const A = (L1 * L1 + d * d - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - A * A)), nx = sx + ux * A + px * h, ny = sy + uy * A + py * h, nz = sz + uz * A + pz * h, tx = sx + ux * d, ty = sy + uy * d, tz = sz + uz * d;
  apunta(a, ex - sx, ey - sy, ez - sz, nx - sx, ny - sy, nz - sz); apunta(b, wx, wy, wz, tx - nx, ty - ny, tz - nz); X[e] = nx; X[e + 1] = ny; X[e + 2] = nz;
}
const rA = new Float64Array(3), rB = new Float64Array(3);
const lin = (A, a, b, k, o) => { for (let i = 0; i < 3; i++) o[i] = A[a * 3 + i] * (1 - k) + A[b * 3 + i] * k; };
const mezcla3 = (A, m, w, o) => { lin(A, m.fa, m.fb, m.mix, o); if (w > 0) { lin(A, m.fc, m.fd, m.mix2, rB); for (let i = 0; i < 3; i++) o[i] += (rB[i] - o[i]) * w; } };

/** Calcula la postura del cuerpo `m` (un «Cuerpo» de mueve.js) en Q y X. */
export function postura(c, m) {
  const V = datos(c), J = c.J, w = m.b ? m.peso : 0, H = V.H, a = m.fa * 64, b = m.fb * 64, e = m.fc * 64, f = m.fd * 64;
  for (let k = 0; k < 64; k += 4) { mez(V.q, a + k, b + k, m.mix, Q, k); if (w > 0) { mez(V.q, e + k, f + k, m.mix2, tmp, 0); const x = Q[k], y = Q[k + 1], z = Q[k + 2], W = Q[k + 3], s = x * tmp[0] + y * tmp[1] + z * tmp[2] + W * tmp[3] < 0 ? -w : w, j = 1 - w; let p = x * j + tmp[0] * s, q = y * j + tmp[1] * s, r = z * j + tmp[2] * s, t = W * j + tmp[3] * s; const n = 1 / Math.sqrt(p * p + q * q + r * r + t * t); Q[k] = p * n; Q[k + 1] = q * n; Q[k + 2] = r * n; Q[k + 3] = t * n; } }
  mezcla3(V.P, m, w, rA); X[0] = rA[0]; X[1] = rA[1]; X[2] = rA[2];
  const li = m.li, lf = m.lf, gx = m.gx, gz = m.gz, tw = m.tw, incla = Math.abs(li) + Math.abs(lf) > 0.004;
  // cabeza: lo que mira, antes de girar el tronco
  if (m.oy || m.op || m.ol) for (const h of [3, 15]) { incl(h, -m.op, 0, 0); incl(h, 0, 0, m.ol); incl(h, 0, m.oy, 0); }
  // el golpe del arma llega al hombro y a la cabeza
  const ko = m.ko > 0.004 ? m.ko : 0; if (ko) { for (const h of [2, 3, 15]) incl(h, -0.035 * ko, 0, 0); }
  // cintura: el tronco vuelve hacia donde apunta aunque las piernas vayan a otro lado
  if (Math.abs(tw) > 0.004) { incl(1, 0, -tw * 0.5, 0); for (const h of [2, 3, 4, 5, 6, 7, 14, 15]) incl(h, 0, -tw, 0); }
  if (gx || gz) { incl(1, gz * 1.1, 0, -gx * 1.1); for (const h of [2, 4, 5, 6, 7, 14]) incl(h, gz * 1.45, 0, -gx * 1.45); incl(3, gz * 1.75, 0, -gx * 1.75); incl(15, gz * 1.75, 0, -gx * 1.75); }
  if (incla) { X[0] += li * X[1]; X[2] += lf * X[1]; for (const h of [0, 1, 2, 3, 4, 5, 6, 7, 14, 15]) incl(h, lf, 0, -li); }
  for (const h of ORDEN) cuelga(h, J);
  // piernas: en una mezcla o en una inclinación el pie sigue donde lo ponen los dos movimientos
  if (w > 0 || incla) { lin2(V.To, m, w); for (let k = 0; k < 2; k++) { const h = k ? 11 : 8, i = k * 3; T[0] = tob[i] + li * tob[i + 1]; T[1] = tob[i + 1]; T[2] = tob[i + 2] + lf * tob[i + 1]; const p = J[h + 2], r = J[h + 1]; v3[0] = p[0] - r[0]; v3[1] = p[1] - r[1]; v3[2] = p[2] - r[2]; dobla(h, h + 1, V.mus[k], V.pan[k], v3); cuelga(h + 2, J); } }
  // el arma va en la mano derecha y la izquierda la busca
  if (V.PR) {
    mezcla3(V.GR, m, w, rA); lleva(7, rA[0], rA[1], rA[2], v1); X[42] = X[21] + v1[0]; X[43] = X[22] + v1[1]; X[44] = X[23] + v1[2];
    if (ko) { const s = Math.sin(-tw), C = Math.cos(tw); X[42] -= 0.05 * ko * s * H; X[44] -= 0.05 * ko * C * H; incl(14, -0.045 * ko * C, 0, 0.045 * ko * s); mezcla3(V.RG, m, w, rA); lleva(14, rA[0], rA[1], rA[2], v1); T[0] = X[42] + v1[0]; T[1] = X[43] + v1[1]; T[2] = X[44] + v1[2]; v3[0] = V.PR[0] - J[7][0]; v3[1] = V.PR[1] - J[7][1]; v3[2] = V.PR[2] - J[7][2]; dobla(6, 7, V.bra[1], V.ant[1], v3); }
    if ((ko || w > 0) && !c.zombie) { mezcla3(V.LG, m, w, rA); lleva(14, rA[0], rA[1], rA[2], v1); T[0] = X[42] + v1[0]; T[1] = X[43] + v1[1]; T[2] = X[44] + v1[2]; v3[0] = V.PL[0] - J[5][0]; v3[1] = V.PL[1] - J[5][1]; v3[2] = V.PL[2] - J[5][2]; dobla(4, 5, V.bra[0], V.ant[0], v3); }
  }
  return V;
}
const ORDEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], tmp = new Float64Array(4), tob = new Float64Array(6);
const lin2 = (A, m, w) => { for (let i = 0; i < 6; i++) { const a = A[m.fa * 6 + i], b = A[m.fb * 6 + i]; let v = a + (b - a) * m.mix; if (w > 0) { const c = A[m.fc * 6 + i], d = A[m.fd * 6 + i]; v += (c + (d - c) * m.mix2 - v) * w; } tob[i] = v; } };

/** Arma las dieciséis matrices (reposo → postura) en M. */
export function arma(J) {
  for (let b = 0; b < 16; b++) { const i = b * 4, x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3], u = b * 12, j = J[b]; M[u] = 1 - 2 * (y * y + z * z); M[u + 1] = 2 * (x * y - z * w); M[u + 2] = 2 * (x * z + y * w); M[u + 4] = 2 * (x * y + z * w); M[u + 5] = 1 - 2 * (x * x + z * z); M[u + 6] = 2 * (y * z - x * w); M[u + 8] = 2 * (x * z - y * w); M[u + 9] = 2 * (y * z + x * w); M[u + 10] = 1 - 2 * (x * x + y * y); for (let k = 0; k < 3; k++) { const o = u + k * 4; M[o + 3] = X[b * 3 + k] - M[o] * j[0] - M[o + 1] * j[1] - M[o + 2] * j[2]; } }
  return M;
}
export const POSE = { Q, X, M };

/** Muelle de la tela: cada elemento de la matriz persigue al suyo. Como un punto de la piel es lineal en ellos, equivale a colgar cada punto de un muelle. */
// tronco y cadera, blandos: ahí van la mochila, las bolsas y los faldones; brazos y piernas, firmes: una manga no se queda atrás más de un dedo
const K = new Float32Array(192), C = new Float32Array(192); [300, 260, 260, 500, 650, 800, 650, 800, 600, 850, 900, 600, 850, 900, 900, 500].forEach((k, b) => { for (let i = 0; i < 12; i++) { K[b * 12 + i] = k; C[b * 12 + i] = 0.62 * Math.sqrt(k); } });
export function retraso(m, dt, yaw, s) {
  let L = m.L, V = m.LV; const nuevo = !L || m.Ln !== MOV.n - 1; if (!L) { L = m.L = new Float32Array(192); V = m.LV = new Float32Array(192); } m.Ln = MOV.n;
  if (nuevo || !VIVO.tela) { for (let i = 0; i < 192; i++) { L[i] = M[i]; V[i] = 0; } m.Ly = yaw; m.Lx = m.vx; m.Lz = m.vz; return L; }
  if (dt < 1e-4) return L; const h = Math.min(dt, 0.05) / 2, S = Math.sin(yaw), Co = Math.cos(yaw), ax = cl((m.vx - m.Lx) / dt, -14, 14), az = cl((m.vz - m.Lz) / dt, -14, 14), ix = -(ax * Co - az * S) / s * 0.45, iz = -(ax * S + az * Co) / s * 0.45; m.Lx = m.vx; m.Lz = m.vz;
  let g = yaw - m.Ly; m.Ly = yaw; if (g > Math.PI) g -= 2 * Math.PI; else if (g < -Math.PI) g += 2 * Math.PI; if (Math.abs(g) > 1e-4 && Math.abs(g) < 1) { const a = g * 0.55, sn = Math.sin(a), cs = Math.cos(a); for (let b = 0; b < 192; b += 12) for (let k = 0; k < 4; k++) { const x = L[b + k], z = L[b + 8 + k]; L[b + k] = x * cs - z * sn; L[b + 8 + k] = x * sn + z * cs; } }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 192; i++) { const u = i % 12, f = u === 3 ? ix : u === 11 ? iz : 0; V[i] += ((M[i] - L[i]) * K[i] - V[i] * C[i] + f) * h; L[i] += V[i] * h; }
  return L;
}
/** Escribe la postura en una fila de la textura. */
export function escribe(fila, L) { const o = fila * PASO; for (let i = 0; i < 192; i++) { D[o + i] = M[i]; D[o + 192 + i] = L[i]; } tex.addUpdateRange(o, PASO); tex.needsUpdate = true; }
/** Fila libre para este fotograma, o -1 si ya no quedan. */
export function fila() { if (VIVO.cuadro !== MOV.n) { VIVO.cuadro = MOV.n; VIVO.n = 0; } return VIVO.n < FILAS ? VIVO.n++ : -1; }
/** Postura de cerca del individuo: devuelve su fila, o -1. */
export function vive(c, m, yaw, s) { const r = fila(); if (r < 0) return -1; postura(c, m); arma(c.J); escribe(r, retraso(m, MOV.dt, yaw, s)); return r; }
