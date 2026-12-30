// Ciudad real: levanta miles de edificios distintos a partir de su planta y su altura de verdad. Las fachadas se componen con vanos (ventanas, puertas, locales) que el sombreador
// reparte casilla a casilla; cornisas, balcones, toldos, pretiles y depósitos son geometría. Azoteas, patios y plazas llevan la foto aérea real.
import * as THREE from 'three'; import { A, bytes } from './assets.js'; import { relief, veil } from './relief.js'; import { grano, granoSuelo } from './grano.js'; import { HUE } from './huellas.js'; import { VE, RUIDO } from './vejez.js'; import FA from '../game/fachadas.json' with { type: 'json' }; import { alzaEmblema, ponEmblemas } from './emblemas.js';
/** Unidades del juego por metro real. */
export const ESC = 1.25; const U = ESC / 10, F = FA.n, NF = Object.keys(F).length, PX = FA.px, FOTO = 255;
/** Lado de las parcelas en que se agrupan los edificios: lo que se dibuja o no de una vez. */
const PAR = 96, ALR = 210;
// fuera del barrio la ciudad sigue, reflejada y en penumbra: ahí no se juega
const FUERA = (p) => `float fue = max(abs(${p}.x-uFo.x),abs(${p}.y-uFo.y))*uFo.z; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.92,1.,1.08), smoothstep(.499,.512,fue)*.45)*mix(1.,mix(.50,.16,smoothstep(.50,.60,fue)),smoothstep(.499,.503,fue));`;

// ---------- láminas ----------
/** Descodifica un plano gris o de color sin pasar por el alfa, que el navegador estropea. */
async function pixeles(url, w, h) { const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await createImageBitmap(await r.blob()); w ||= b.width; h ||= b.height; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); b.close(); return { c, g, w, h, lee: (x, y, a, e) => g.getImageData(x, y, a, e).data, fin: () => { c.width = c.height = 1; } }; }
let laminas = null;
/** Las casillas de fachada: color con lo pintable en el alfa, y relieve, rugosidad y clase. */
export function pideFachadas(calidad = 'high') {
  return (laminas ||= (async () => {
    const [C, P] = await Promise.all([pixeles('assets/fachadas.webp'), pixeles('assets/pbr/fachadas.webp')]), H = C.h / 2, HP = P.h / 4, dc = new Uint8Array(PX * PX * 4 * NF), dp = new Uint8Array(PX * PX * 4 * NF);
    for (let n = 0; n < NF; n++) { const x = n % FA.nc * PX, y = (n / FA.nc | 0) * PX, o = n * PX * PX * 4, a = C.lee(x, y, PX, PX), b = C.lee(x, y + H, PX, PX), q = [0, 1, 2, 3].map((k) => P.lee(x, y + k * HP, PX, PX));
      // las láminas se leen de arriba abajo y las texturas de abajo arriba
      for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) { const s = (j * PX + i) * 4, d = o + ((PX - 1 - j) * PX + i) * 4; dc[d] = a[s]; dc[d + 1] = a[s + 1]; dc[d + 2] = a[s + 2]; dc[d + 3] = b[s]; for (let k = 0; k < 4; k++) dp[d + k] = q[k][s]; } if (n % 12 === 11) await new Promise((f) => setTimeout(f, 0)); }
    C.fin(); P.fin(); const T = (d, srgb) => { const t = new THREE.DataArrayTexture(d, PX, PX, NF); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = calidad === 'low' ? 2 : 6; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }; return { col: T(dc, true), fis: T(dp, false) };
  })());
}
/** Abre el paquete de un barrio (tools/ciudad/barrio.py): datos y láminas propias. */
export async function abre(n, calidad = 'high', base = 'assets/mvd/') {
  const J = typeof n === 'object' ? n : await (await fetch(`${base}${n}.json`)).json(), Z = async (k) => new Int16Array(await bytes(J[k])), [e, c, a, f, p] = await Promise.all(['e', 'c', 'a', 'f', 'p'].map(Z)), D = { ...J, L: J.m * 2 * ESC };
  let o = 0; D.e = []; for (let i = 0; i < J.ne; i++) { const b = { est: e[o] & 15, teja: e[o] >> 4, sem: e[o + 1], com: e[o + 2] / 255, nota: e[o + 3], ar: e[o + 4], P: [] }; for (let k = e[o + 5], q = (o += 6); k > 0; k--) { q = o; const P = { h: e[q] / 10, R: [] }, m = e[q + 1]; o += 2; for (let r = 0; r < m; r++) { const v = e[o++], L = []; for (let j = 0; j < v; j++, o += 3) L.push([e[o] / 10, e[o + 1] / 10, e[o + 2] >> 12, (e[o + 2] & 4095) / 10]); P.R.push(L); } b.P.push(P); } D.e.push(b); }
  o = 0; D.c = []; for (let i = 0; i < J.nc; i++) { const v = { n: J.cn[c[o]], t: c[o + 1], h: c[o + 2] / 10, P: [] }; for (let k = c[o + 3], q = (o += 4); k > 0; k--, o += 2) v.P.push([c[o] / 10, c[o + 1] / 10]); D.c.push(v); }
  const de = (A, k) => { const L = []; for (let i = 0; i < A.length; i += k) L.push([A[i] / 10, A[i + 1] / 10, ...A.subarray(i + 2, i + k)]); return L; }; D.a = de(a, 4); D.f = de(f, 2); D.p = de(p, 2); if (J.o) ponEmblemas(D, J.o);
  const im = await createImageBitmap(await (await fetch('data:image/webp;base64,' + J.s)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); D.sdf = g.getImageData(0, 0, im.width, im.height); D.ns = im.width; cv.width = 1; im.close(); delete D.s;
  if (typeof n !== 'object') { const lado = { low: 1024, mid: 2048 }[calidad], b = await (await fetch(`${base}${n}.avif`)).blob(); D.foto = await createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(lado ? { resizeWidth: lado, resizeHeight: lado, resizeQuality: 'high' } : {}) }); }
  /** Distancia al bordillo y a la línea de edificación en un punto (metros, positivo hacia la calzada), y si hay mar. */
  D.suelo = (x, y) => { const i = Math.max(0, Math.min(D.ns - 1, (x / (2 * D.m) + 0.5) * D.ns | 0)), j = Math.max(0, Math.min(D.ns - 1, (y / (2 * D.m) + 0.5) * D.ns | 0)), k = (j * D.ns + i) * 4, S = D.sdf.data; return [(S[k] - 128) / 12, (S[k + 1] - 128) / 12, S[k + 2] > 127]; }; return D;
}

// ---------- montaje ----------
export class Malla {
  constructor() { this.n = 0; this.cap = 4096; this.p = new Float32Array(this.cap * 3); this.u = new Float32Array(this.cap * 2); this.no = new Int8Array(this.cap * 4); this.c = new Uint8Array(this.cap * 4); this.t = new Uint8Array(this.cap * 4); this.i = []; this.a = []; }
  mas(k) { if (this.n + k <= this.cap) return; const c0 = this.cap; this.cap = Math.max(c0 * 2, this.n + k); for (const q of ['p', 'u', 'no', 'c', 't']) { const v = new this[q].constructor(this[q].length / c0 * this.cap); v.set(this[q]); this[q] = v; } }
  v(x, y, z, nx, ny, nz, u, v, C, T, corte) { const n = this.n++; this.p[n * 3] = x; this.p[n * 3 + 1] = y; this.p[n * 3 + 2] = z; this.no[n * 4] = nx * 127; this.no[n * 4 + 1] = ny * 127; this.no[n * 4 + 2] = nz * 127; this.u[n * 2] = u; this.u[n * 2 + 1] = v; this.c.set(C, n * 4); this.t[n * 4] = T[0]; this.t[n * 4 + 1] = T[1]; this.t[n * 4 + 2] = T[2]; this.t[n * 4 + 3] = corte ? 255 : T[3] >> 1; return n; }
  /** Cara de cuatro esquinas en metros reales, en sentido antihorario visto desde fuera. */
  q(a, b, c, d, N, u0, v0, u1, v1, C, T, extra, corte) { this.mas(4); const n = this.n; this.v(a[0] * ESC, a[1] * ESC, a[2] * ESC, ...N, u0, v0, C, T, corte); this.v(b[0] * ESC, b[1] * ESC, b[2] * ESC, ...N, u1, v0, C, T, corte); this.v(c[0] * ESC, c[1] * ESC, c[2] * ESC, ...N, u1, v1, C, T, corte); this.v(d[0] * ESC, d[1] * ESC, d[2] * ESC, ...N, u0, v1, C, T, corte); (extra ? this.a : this.i).push(n, n + 1, n + 2, n, n + 2, n + 3); }
}
const uno = (k) => [k, k, k, k], cuatro = (...L) => L.map((k) => F[k]), hex = (s) => s.split(' ').map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const TONO = { antigua: hex('#e6dcc6 #d9c7a2 #cfc8ba #e2d3c0 #c9b79c #d8cfc6 #b9b5a8 #dcb9a0 #c7cdb9 #e9e4da #a89f90 #d4a88a #c98f72 #b7c2c4 #e0c98f'), moderna: hex('#efece4 #ddd8cc #cfcabd #e8dcc4 #c4c0b6 #d8c9b0 #b8b4aa #e3d2c4 #a9a59c'), casa: hex('#efe9dc #e8cfa0 #cfd9c8 #d9b7a4 #c3cfd6 #e6dccb #d6cbb8 #c9a58a #f0eee8 #b9b39f'), civil: hex('#d9d2c2 #cfc6b2 #e2dccf #c4bcab'), nave: hex('#d5d3cb #b9c0c4 #c9bfa9 #a8a59d #c4cbb9'), viva: hex('#b5483a #3f6f8f #d59b35 #4f7d5a #7a4a78 #c96a3a #2f4f6a') };
const BLANCO = [255, 255, 255], CARTEL = hex('#b3392f #2f5f8f #e0b23c #35694a #e8e6df #26282b #c86a2a #f2f0ea #6a2f3a #3a8a94');
/** Cómo se viste cada clase de edificio. fh: metros por planta; g: planta baja; ba: ancho del vano; pp: pretil. */
function traje(b, R) {
  const el = (L) => L[Math.min(L.length - 1, R() * L.length | 0)], e = b.est, seg = R();
  const viejas = [['a_celosia', 'a_cerrada', 'a_celosia', 'a_cerrada'], ['a_madera', 'a_madera', 'a_cerrada', 'a_madera'], ['a_fronton', 'a_fronton', 'a_celosia', 'a_fronton'], ['a_arco', 'a_arco', 'a_madera', 'a_arco'], ['a_celosia', 'a_cerrada', 'a_ruina', 'a_tapiada'], ['a_sillar', 'a_sillar', 'a_sillar', 'a_cerrada']], medias = [['b_abierta', 'b_media', 'b_cerrada', 'b_media'], ['b_blanca', 'b_blancac', 'b_blanca', 'b_blanca'], ['b_redonda', 'b_redonda', 'b_media', 'b_cerrada'], ['b_reja', 'b_reja', 'b_abierta', 'b_reja']], pisos = [['c_abierta', 'c_media', 'c_cerrada', 'c_abierta'], ['c_blanca', 'c_abierta', 'c_blanca', 'c_media'], ['c_media', 'c_cerrada', 'c_media', 'c_abierta']];
  const atras = el([['i_trasera', 'h_vieja', 'i_banos', 'i_trasera'], ['i_banos', 'h_lisa', 'i_banos', 'c_chica'], ['i_ladrillo', 'h_ladrillo', 'i_ladrillo', 'i_ladrillo']]), ciega = el(['h_vieja', 'h_vieja', 'h_lisa', 'h_lisa', 'h_ladrillo', 'h_bloque', 'h_hormigon']);
  if (e === 0) return { fh: 3.9 + R() * 0.7, g: 4.2, ba: 2.5 + R() * 0.5, pp: 0.75 + R() * 0.3, cap: el(viejas), bajo: ['a_celosia', 'a_cerrada', 'a_sillar'], pta: el(['a_puerta', 'a_puertav']), t: el(TONO.antigua), cor: 0.34, bal: R() < 0.45, atras, ciega };
  if (e === 1) return { fh: 3.05, g: 3.3, ba: 2.9 + R() * 0.5, pp: 0.8, cap: el(medias), bajo: ['b_reja', 'b_reja', 'b_cerrada', 'b_garaje', 'b_media'], pta: 'b_puerta', t: el(R() < 0.6 ? TONO.moderna : TONO.antigua), cor: R() < 0.4 ? 0.2 : 0, losa: R() < 0.4, atras, ciega };
  if (e === 2) return { fh: 3, g: 3, ba: 3 + R() * 0.7, pp: 0.45, cap: el(medias), bajo: ['b_abierta', 'b_media', 'b_reja', 'b_garajem', 'b_blanca'], pta: 'b_puerta', t: el(TONO.casa), cor: 0, alero: R() < 0.5, atras: el(medias), ciega: 'h_lisa' };
  if (e === 3) return { fh: 2.9, g: 3.6, ba: 3.1 + R() * 0.6, pp: 1, cap: el(pisos), bajo: ['e_garaje', 'c_media', 'b_reja', 'b_garaje'], pta: 'e_hall', t: el(TONO.moderna), balc: 2 + (R() * 3 | 0), baT: R() * 3 | 0, atras: ['c_chica', 'i_banos', 'c_media', 'c_abierta'], ciega: el(['h_lisa', 'h_lisa', 'h_vieja', 'h_hormigon']) };
  if (e === 4) return { fh: 2.85, g: 3.4, ba: 3.1 + R() * 0.4, pp: 0.9, cap: ['c_ladrillo', 'c_ladrilloc', 'c_ladrillo', 'c_ladrillo'], bajo: ['e_garaje', 'h_ladrillo', 'c_ladrillo'], pta: 'e_hall', t: el(TONO.moderna), balc: seg < 0.7 ? 2 + (R() * 3 | 0) : 0, baT: 1 + (R() * 2 | 0), atras: ['i_ladrillo', 'c_ladrillo', 'h_ladrillo', 'i_ladrillo'], ciega: 'h_ladrillo' };
  if (e === 5) return { fh: 2.8, g: 2.8, ba: 3.1, pp: 0.4, cap: ['c_panel', 'c_panel', 'c_panel', 'c_panel'], bajo: ['c_panel', 'c_panel', 'e_garaje'], pta: 'e_hall', t: el(TONO.moderna), balc: seg < 0.5 ? 3 : 0, baT: 0, atras: ['c_panel', 'c_panel', 'h_hormigon', 'c_panel'], ciega: 'h_hormigon' };
  if (e === 6) { const v = seg < 0.55 ? 'd_muro' : 'd_banda'; return { fh: 3.4, g: 4.4, ba: 3.4, pp: 0.7, cap: [v, v, v, v], bajo: ['e_banco', 'e_porche', 'd_muro'], pta: 'e_hall', t: el(TONO.moderna), atras: [v, v, v, v], ciega: 'h_lisa' }; }
  if (e === 7) { const v = el(['d_grilla', 'd_lamas', 'd_piedra', 'd_piedra', 'd_grilla']); return { fh: 3.3, g: 4.4, ba: 3.2, pp: 0.9, cap: [v, v, v, v], bajo: ['e_banco', 'e_porche', 'e_banco'], pta: 'e_hall', t: el(TONO.moderna), atras: [v, 'c_chica', v, 'c_media'], ciega: 'h_piedra' }; }
  if (e === 8) return { fh: 4.7, g: 5, ba: 3.4, pp: 1.2, cap: ['d_clasica', 'd_clasica', 'd_clasica', 'd_clasica'], bajo: ['a_sillar', 'a_sillar', 'd_arco'], pta: 'd_arco', t: el(TONO.civil), cor: 0.55, bal: true, atras: ['d_clasica', 'a_sillar', 'd_clasica', 'd_clasica'], ciega: 'h_sillar' };
  if (e === 9) return { fh: 4.5, g: 4.5, ba: 4.6, pp: 0.6, cap: ['g_ventanal', 'g_ventanal', 'g_chapa', 'h_bloque'], bajo: ['g_porton', 'g_ventanal', 'h_lisa', 'h_bloque', 'g_porton'], pta: 'g_porton', t: el(TONO.nave), atras: ['h_bloque', 'g_chapa', 'g_ventanal', 'h_bloque'], ciega: el(['h_bloque', 'g_chapa', 'h_ladrillo']) };
  return { fh: 2.6, g: 2.6, ba: 3, pp: 0.1, cap: ['b_reja', 'h_bloque', 'b_reja', 'h_bloque'], bajo: ['b_reja', 'h_bloque', 'h_ladrillo'], pta: 'b_puerta', t: el(TONO.casa), atras: ['h_bloque', 'h_ladrillo', 'i_ladrillo', 'h_bloque'], ciega: el(['h_bloque', 'h_ladrillo', 'z_chapa']) };
}
/** Altura del suelo de cada planta de un cuerpo de `h` metros, contando la calle. */
export function plantas(b, h) { const S = traje(b, azar(b.sem + 1)), g = Math.min(h, S.g), n = Math.max(0, Math.round((h - g) / S.fh)), f = n ? (h - g) / n : 0; return Array.from({ length: n + 1 }, (_, i) => (i ? g + (i - 1) * f : 0)); }
const LOCAL = ['e_escaparate', 'e_persiana', 'e_persianab', 'e_medio', 'e_bar', 'e_saqueado', 'e_persiana', 'e_escaparate', 'e_medio'];
const azar = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const dentro = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
/** Mete el contorno hacia dentro `t` metros, salvo por los lados pegados a un cuerpo más alto. */
function mete(L, t) {
  const n = L.length, O = []; for (let i = 0; i < n; i++) { const a = L[(i + n - 1) % n], b = L[i], c = L[(i + 1) % n], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, t1 = a[2] === 3 ? 0 : t, t2 = b[2] === 3 ? 0 : t, d1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], d2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], n1 = [d1[1], -d1[0]], n2 = [d2[1], -d2[0]], cr = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(cr) < 0.08) { O.push([b[0] + n1[0] * Math.max(t1, t2), b[1] + n1[1] * Math.max(t1, t2)]); continue; } const p1 = [b[0] + n1[0] * t1, b[1] + n1[1] * t1], p2 = [b[0] + n2[0] * t2, b[1] + n2[1] * t2], k = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / cr, m = Math.max(-1.2, Math.min(1.2, k)); O.push([p1[0] + d1[0] * m, p1[1] + d1[1] * m]); } return O;
}
/** Añade un edificio a una malla. Los lados vienen con lo que tienen delante: 0 medianera, 1 calle, 2 patio, 3 cuerpo más alto. */
export function alza(M, b) {
  if (b.emb) return alzaEmblema(M, b);
  const R = azar(b.sem + 1), S = traje(b, R), T = [...S.t, 90 + R() * 120 | 0], Tc = [...S.t.map((v) => Math.min(255, v * 1.06 + 8)), 60], comercio = R() < b.com && b.est !== 9 && b.est !== 2, viva = R() < 0.05 ? [...TONO.viva[R() * TONO.viva.length | 0], 60] : null, alto = Math.max(...b.P.map((p) => p.h)); let puesta = 0;
  if (comercio) S.g = Math.max(S.g, 3.9); const caja = (x, y, z, w, h, d, C, t, ca = 1, sa = 0) => { const e = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([u, v]) => [x + u * ca - v * sa, z + u * sa + v * ca]); for (let i = 0; i < 4; i++) { const a = e[i], c = e[(i + 1) % 4], l = Math.hypot(c[0] - a[0], c[1] - a[1]); M.q([a[0], y, a[1]], [c[0], y, c[1]], [c[0], y + h, c[1]], [a[0], y + h, a[1]], [-(c[1] - a[1]) / l, 0, (c[0] - a[0]) / l], 0, 0, l / 3.2, h / 3.2, C, t, 1); } M.q([e[0][0], y + h, e[0][1]], [e[1][0], y + h, e[1][1]], [e[2][0], y + h, e[2][1]], [e[3][0], y + h, e[3][1]], [0, 1, 0], 0, 0, w / 3.2, d / 3.2, C, t, 1); };
  for (const p of b.P) {
    const h = p.h, bajito = h < 3.1, pp = bajito ? 0.12 : p.h < alto - 1.5 ? Math.min(S.pp, 0.7) : S.pp, g = Math.min(h, S.g), cor = S.cor && !bajito ? Math.min(0.55, S.cor * 1.3) : 0, nf = Math.max(0, Math.round((h - g - cor * 0.6) / S.fh)), fh = nf ? (h - g - cor * 0.6) / nf : 1;
    // cubierta
    const V = p.R.map((L) => L.map(([x, y]) => new THREE.Vector2(x, y))), tri = THREE.ShapeUtils.triangulateShape(V[0], V.slice(1)), pl = V.flat(), n0 = M.n; M.mas(pl.length); for (const q of pl) M.v(q.x * ESC, h * ESC, q.y * ESC, 0, 1, 0, 0, 0, uno(FOTO), T, 0);
    for (const [a, c, d] of tri) { const s = (pl[c].x - pl[a].x) * (pl[d].y - pl[a].y) - (pl[c].y - pl[a].y) * (pl[d].x - pl[a].x); if (s > 0) M.i.push(n0 + a, n0 + d, n0 + c); else M.i.push(n0 + a, n0 + c, n0 + d); }
    for (const L of p.R) {
      const n = L.length, I = pp > 0.05 ? mete(L, 0.22) : L;
      for (let i = 0; i < n; i++) {
        const a = L[i], c = L[(i + 1) % n], [, , cl, hv] = a, dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (cl === 3 || l < 0.05) continue; const N = [-dz / l, 0, dx / l], pt = (t, y, o = 0) => [a[0] + dx * t + N[0] * o, y, a[1] + dz * t + N[2] * o], cara = (t0, t1, y0, y1, u1, v1, C, t, ex, corte, o = 0) => M.q(pt(t0, y0, o), pt(t1, y0, o), pt(t1, y1, o), pt(t0, y1, o), N, 0, 0, u1, v1, C, t, ex, corte);
        const y0 = Math.max(0, hv - 0.4), top = h + pp; if (y0 > top - 0.1) continue;
        // pretil: canto de arriba y cara de dentro
        if (pp > 0.05) { const e = I[i], f = I[(i + 1) % n], X = uno(F.h_fina); M.q(pt(0, top), pt(1, top), [f[0], top, f[1]], [e[0], top, e[1]], [0, 1, 0], 0, 0, l / 3.2, 0.07, X, Tc, 0); M.q([f[0], h, f[1]], [e[0], h, e[1]], [e[0], top, e[1]], [f[0], top, f[1]], [-N[0], 0, -N[2]], 0, 0, l / 3.2, pp / 3.2, uno(b.sem % 3 ? F.h_lisa : F.h_vieja), Tc, 0); }
        if (cl === 0) { const k = F[S.ciega], pin = viva && l > 7 && h - hv > 5; cara(0, 1, y0, top, l / 3.2, (top - y0) / 3.2, uno(pin ? F.h_lisa : k), pin ? viva : T); continue; }
        const nb = Math.max(1, Math.round(l / S.ba)), ancho = l > 1.7;
        if (!ancho) { cara(0, 1, y0, top, l / 3.2, (top - y0) / 3.2, uno(F[S.ciega === 'h_ladrillo' ? 'h_ladrillo' : 'h_lisa']), T); continue; }
        if (cl === 2) { const m = Math.max(1, Math.round(h / S.fh)), k0 = Math.max(0, Math.floor(y0 / (h / m))), y = k0 * h / m; cara(0, 1, y, h, nb, m - k0, cuatro(...S.atras), T); if (pp > 0.05) cara(0, 1, h, top, l / 3.2, pp / 3.2, uno(F.h_vieja), T); continue; }
        // --- fachada a la calle ---
        const y1 = g + nf * fh; if (y0 < g - 0.6 && g > 2) {
          const pta = puesta < 2 && nb > 1 ? (puesta++, R() * nb | 0) : nb === 1 && !puesta ? (puesta++, 0) : -1; let j = 0; while (j < nb) { let k = 1, C; if (j === pta) C = S.pta; else if (comercio) C = LOCAL[R() * LOCAL.length | 0]; else { C = S.bajo[R() * S.bajo.length | 0]; if (C.includes('garaje') && nb < 3) C = S.bajo[0]; } const z = F[C], loc = C[0] === 'e' && comercio, t = loc ? [...CARTEL[R() * CARTEL.length | 0], 70] : T; cara(j / nb, (j + k) / nb, 0, g, k, 1, uno(z), t);
            if (loc && R() < 0.34 && C !== 'e_hall') { const o = 1.1 + R() * 0.5, u0 = (j + 0.04) / nb, u1 = (j + k - 0.04) / nb, ya = g * 0.80, yb = g * 0.60, tt = [...CARTEL[R() * CARTEL.length | 0], 70], q = Math.hypot(o, ya - yb), Nt = [N[0] * (ya - yb) / q, o / q, N[2] * (ya - yb) / q], X = uno(R() < 0.6 ? F.z_toldo : F.z_cartel); M.q(pt(u0, yb, o), pt(u1, yb, o), pt(u1, ya, 0.03), pt(u0, ya, 0.03), Nt, 0, 0, 1, 1, X, tt, 1); M.q(pt(u0, yb - 0.22, o), pt(u1, yb - 0.22, o), pt(u1, yb, o), pt(u0, yb, o), N, 0, 0, 1, 0.15, X, tt, 1); M.q(pt(u1, yb, o), pt(u0, yb, o), pt(u0, ya, 0.03), pt(u1, ya, 0.03), [-Nt[0], -Nt[1], -Nt[2]], 0, 0, 1, 1, X, [90, 85, 80, 0], 1); }
            if (loc && R() < 0.10) { const u = (j + 0.5) / nb, y = g + 0.3, hh = 1.6 + R() * 1.6, c0 = pt(u, y, 0.62); caja(c0[0], y, c0[2], 0.16, hh, 0.95, uno(F.z_cartel), t, dx / l, dz / l); }
            j += k; } }
        else if (y0 < g) cara(0, 1, 0, g, nb, 1, cuatro(...S.cap), T);
        if (nf) {
          const k0 = Math.max(0, Math.floor((y0 - g) / fh)), y = g + k0 * fh, nv = nf - k0; if (nv > 0) {
            if (S.balc && nb > 1 && nf > 1) { // columnas de balcones: losa que vuela y baranda de obra, de hierro o de vidrio
              const off = R() * S.balc | 0, es = (j) => ((j + off) % (S.balc + 1)) < (S.balc > 2 ? 2 : 1); let j = 0; while (j < nb) { let k = 1; const B = es(j); while (j + k < nb && es(j + k) === B) k++; const u0 = j / nb, u1 = (j + k) / nb; cara(u0, u1, y, y1, k, nv, B ? cuatro('c_balcon', 'c_balconc', 'c_balcon', 'c_balcon') : cuatro(...S.cap), T);
                if (B) { const o = 1.15, m = 0.05 / l, a0 = u0 + m, a1 = u1 - m, tr = S.baT, X = uno(tr === 0 ? F.h_lisa : tr === 1 ? F.z_reja : F.z_vidrio), corte = tr === 1, w = (a1 - a0) * l; for (let f = k0; f < nf; f++) { const s = g + f * fh, s1 = s + 0.1, s0 = s - 0.08, bh = s + 1.05, Y = uno(F.h_fina); if (s + 0.2 < hv) continue; const y00 = tr === 0 ? s0 : s1;
                  M.q(pt(a0, s1), pt(a0, s1, o), pt(a1, s1, o), pt(a1, s1), [0, 1, 0], 0, 0, 1, 0.3, uno(F.h_hormigon), Tc, 1); M.q(pt(a0, s0), pt(a1, s0), pt(a1, s0, o), pt(a0, s0, o), [0, -1, 0], 0, 0, 1, 0.3, Y, Tc, 1); if (tr) cara(a0, a1, s0, s1, w / 3.2, 0.05, Y, Tc, 1, 0, o);
                  cara(a0, a1, y00, bh, tr === 1 ? w / 3.2 : tr === 2 ? w / 3.2 : w / 3.2, tr === 0 ? 0.35 : 1, X, tr === 0 ? T : Tc, 1, corte, o); const la = (u, sg) => M.q(pt(u, y00, sg > 0 ? o : 0), pt(u, y00, sg > 0 ? 0 : o), pt(u, bh, sg > 0 ? 0 : o), pt(u, bh, sg > 0 ? o : 0), [dx / l * sg, 0, dz / l * sg], 0, 0, 0.36, tr === 0 ? 0.35 : 1, X, tr === 0 ? T : Tc, 1, corte); la(a0, -1); la(a1, 1); } } j += k; }
            } else cara(0, 1, y, y1, nb, nv, cuatro(...S.cap), T);
          } }
        // remate: cornisa o voladizo, y pretil liso o de balaustres
        const yb = y1; if (h > yb + 0.02) cara(0, 1, yb, h, l / 3.2, (h - yb) / 3.2, uno(F.h_fina), Tc);
        const conv = (q, r, s) => (r[0] - q[0]) * (s[1] - r[1]) - (r[1] - q[1]) * (s[0] - r[0]) < 0, m = L[(i + n - 1) % n], z = L[(i + 2) % n], ea = m[2] === 1 && conv(m, a, c), ec = c[2] === 1 && conv(a, c, z), cinta = (ya, yc, o, X, v) => { const u0 = ea ? -o / l : 0, u1 = ec ? 1 + o / l : 1; cara(u0, u1, ya, yc, (u1 - u0) * l / 2.2, v, X, Tc, 1, 0, o); M.q(pt(u0, yc, o), pt(u1, yc, o), pt(u1, yc), pt(u0, yc), [0, 1, 0], 0, 0, l / 3.2, 0.1, uno(F.h_fina), Tc, 1); M.q(pt(u0, ya), pt(u1, ya), pt(u1, ya, o), pt(u0, ya, o), [0, -1, 0], 0, 0, l / 3.2, 0.1, uno(F.h_fina), Tc, 1); M.q(pt(u0, ya, 0), pt(u0, ya, o), pt(u0, yc, o), pt(u0, yc, 0), [-dx / l, 0, -dz / l], 0, 0, 0.1, 0.1, uno(F.h_fina), Tc, 1); M.q(pt(u1, ya, o), pt(u1, ya, 0), pt(u1, yc, 0), pt(u1, yc, o), [dx / l, 0, dz / l], 0, 0, 0.1, 0.1, uno(F.h_fina), Tc, 1); };
        if (cor) { cinta(h - cor, h + 0.06, S.cor, uno(F.z_cornisa), 1); if (nf) cinta(g - 0.12, g + 0.08, 0.16, uno(F.h_fina), 0.06); } else if (S.losa && nf) for (let f = 0; f <= nf; f++) cinta(g + f * fh - 0.08, g + f * fh + 0.06, 0.35, uno(F.h_fina), 0.05); else if (S.alero) cinta(h - 0.12, h + 0.06, 0.55, uno(F.h_fina), 0.06);
        if (pp > 0.05) cara(0, 1, h, top, S.bal ? l / 1.6 : l / 3.2, S.bal ? 1 : pp / 3.2, uno(S.bal ? F.z_balaustre : F.h_fina), S.bal ? Tc : T);
      }
    }
    // en la azotea: depósitos de agua, aires y chimeneas
    const L = p.R[0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const ar = (x1 - x0) * (y1 - y0), cosas = b.est >= 9 ? 0 : Math.min(5, ar / 90 + R() * 1.4 | 0);
    for (let k = 0; k < cosas; k++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); if (![[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([u, v]) => dentro(L, x + u, y + v)) || p.R.slice(1).some((r) => dentro(r, x, y))) continue; const q = R();
      if (q < 0.45) { const r = 0.55 + R() * 0.25, hh = 1.1 + R() * 0.5, t = [...(R() < 0.5 ? [150, 148, 142] : R() < 0.5 ? [70, 105, 135] : [58, 60, 62]), 60], C = uno(F.h_fina), e = h + 0.5; caja(x, h, y, r * 1.5, 0.5, r * 1.5, uno(F.h_bloque), Tc); for (let i = 0; i < 8; i++) { const A0 = i / 8 * 6.2832, A1 = (i + 1) / 8 * 6.2832, P0 = [x + Math.cos(A0) * r, y - Math.sin(A0) * r], P1 = [x + Math.cos(A1) * r, y - Math.sin(A1) * r], Am = (A0 + A1) / 2; M.q([P0[0], e, P0[1]], [P1[0], e, P1[1]], [P1[0], e + hh, P1[1]], [P0[0], e + hh, P0[1]], [Math.cos(Am), 0, -Math.sin(Am)], 0, 0, 0.2, 0.4, C, t, 1); if (i < 4) { const P = (a, s) => [x + Math.cos(a) * r * s, e + hh + (1 - s) * 0.3, y - Math.sin(a) * r * s]; M.q(P(A0, 1), P(A1, 1), P(A0 + Math.PI, 1), P(A1 + Math.PI, 1), [0, 1, 0], 0, 0, 0.3, 0.3, C, t, 1); } } }
      else if (q < 0.75) caja(x, h + 0.15, y, 1, 0.75, 0.45, uno(F.h_fina), [214, 214, 208, 60], ...(R() < 0.5 ? [1, 0] : [0, 1])); else caja(x, h, y, 0.5, 1.5 + R(), 0.5, uno(F.h_vieja), Tc); }
  }
}

// ---------- materiales ----------
/** Fachadas, azoteas y remates: un solo material para toda la ciudad. */
export function materialUrbe(LA, foto, x0, z0, L) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.userData.urbe = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tFa: { value: LA.col }, tFp: { value: LA.fis }, tFo: { value: foto }, uFo: { value: new THREE.Vector3(x0, z0, 1 / L) }, uVe: VE.uVe });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCap, aTin; attribute vec2 aUV; flat varying vec4 vCap; varying vec4 vTin; varying vec2 vU; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCap = aCap; vTin = vec4(pow(aTin.rgb, vec3(1.7)), aTin.a); vU = aUV; vW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vCap; varying vec4 vTin; varying vec2 vU; varying vec3 vW; uniform highp sampler2DArray tFa, tFp; uniform sampler2D tFo; uniform vec3 uFo; uniform float uVe; vec4 fP; float fH, fZ;\n${RUIDO}
      float hc(vec2 p, float s){ return fract(sin(dot(p, vec2(12.9898,78.233))+s*37.7)*43758.5453); }`).replace('#include <map_fragment>', `
      vec3 c; fH = 0.; fZ = step(vCap.x, 254.); if (fZ < .5) { vec2 fu = (vW.xz-uFo.xy)*uFo.z+.5; c = texture2D(tFo, fu).rgb; vec3 md = texture2D(tFo, fu, 3.6).rgb; float lu = dot(c,vec3(.33)), lm = dot(md,vec3(.33));
        // la sombra y el follaje que salían en la foto se quedan fuera: el dibujo se acerca a la media de la azotea y, salvo lo rojo, pierde el tinte
        vec3 cr = mix(md/(lm+.012), c/(lu+.012), .4); float rj = smoothstep(1.16,1.42,cr.r/(cr.g+.02)); cr = mix(mix(vec3(1.), cr, .30), mix(vec3(1.), cr, .80)*vec3(.98,1.,1.), rj); lu = lm*pow(clamp((lu+.02)/(lm+.02),.3,2.2), .55); lu = .050+lu*.90; c = cr*lu*mix(1.08,.72,smoothstep(.30,.80,lu))*vec3(1.045,1.,.945); fP = vec4(.5,.5,.88,.5);
        // la foto da el dibujo grande; de cerca se le suma el de la materia: membrana con juntas, tejuela en lo rojo, manchas de agua y verdín
        float px = fwidth(vW.x)+fwidth(vW.z), ce = smoothstep(.34,.07,px), ro = smoothstep(1.25,1.6,c.r/(c.g+.01))*step(.03,c.r), n1 = vn3(vec3(vW.xz*.55,vW.y)), n2 = vn3(vec3(vW.xz*2.6,4.)), n3 = vn3(vec3(vW.xz*9.,1.)); vec2 q = vW.xz/mix(1.25,.36,step(.5,ro)); q.x += step(.5,ro)*.5*floor(q.y); vec2 b = abs(fract(q)-.5); float j = smoothstep(.40,.49,step(.5,ro) > .5 ? max(b.x,b.y) : b.x);
        c *= mix(1., (.72+.34*n2+.24*n3)*(1.-j*.28), ce); c *= 1.-smoothstep(.62,.80,n1*.7+n2*.3)*.32*ce; c = mix(c, vec3(.13,.15,.07)*(.6+n3), smoothstep(.70,.84,n2*.55+n1*.45)*.5*ce); fP.y = .5+j*.12*ce; }
      else { vec2 dX = dFdx(vU), dY = dFdy(vU), ce = floor(vU); float h = hc(ce, vTin.a*91.+vCap.w); fH = fract(h*57.3); float la = h < .40 ? vCap.x : h < .66 ? vCap.y : h < .84 ? vCap.z : vCap.w; vec4 t = textureGrad(tFa, vec3(vU, la), dX, dY); fP = textureGrad(tFp, vec3(vU, la), dX, dY); if (vTin.a > .9 && fP.z < .22) discard;
        c = t.rgb*mix(vec3(.80+.35*vTin.g), vTin.rgb*1.22, t.a); if (fP.z < .03) fP.z = .95;
        float n1 = vn3(vW*.31), n2 = vn3(vec3((vW.x+vW.z)*1.3, vW.y*.14, 3.)); c *= mix(1., .70+.5*n1, .55*t.a); c *= 1.-smoothstep(.50,.92,n2)*.24*t.a; c = mix(c, c*vec3(.66,.60,.53), smoothstep(1.5+n1,.05,vW.y)*.6); }
      diffuseColor.rgb = c; ${FUERA('vW.xz')}`);
    relief(s, { bump: 0, spec: 0.035, gloss: 12, rim: 0.08, mat: `gR = fP.z; gM = clamp(fP.w*2.-1.04,0.,1.); float gl = fZ*clamp(1.05-fP.w*2.2,0.,1.); gV = gl; gS += gl*.45; gG = mix(gG,400.,gl); gR = mix(gR, .05+fH*.05, gl);
      if (fZ > .5) { vec3 wn = inverseTransformDirection(normal, viewMatrix); if (abs(wn.y) < .8) { vec3 T0 = normalize(cross(vec3(0.,1.,0.), wn)); vec2 e = (fP.xy*2.-1.)*1.25; e.x += gl*(fH-.5)*.05; e /= max(1.,length(e)*1.08); normal = normalize((viewMatrix*vec4(T0*e.x+vec3(0.,1.,0.)*e.y,0.)).xyz+normal*sqrt(max(.05,1.-dot(e,e)))); } }
      if (eNoc > .02 && gl > .4 && fH > .885) { float t = fract(fH*91.7); gU = (t < .72 ? vec3(1.,.62,.26) : t < .88 ? vec3(1.,.45,.12)*(.75+.25*sin(eT*9.+fH*500.)*sin(eT*5.3)) : vec3(.42,.62,1.)*(.7+.3*step(.4,fract(eT*.7+fH*90.))))*(.35+3.*dot(diffuseColor.rgb,vec3(.33)))*eNoc*gl*(.55+t); }` });
    veil(s); grano(s, { capa: 'gn.y > .7 ? 1. : 0.', esc: 'gn.y > .7 ? 2.6 : 3.7', tono: 0.6, rel: 0.6, antes: 'gt *= 1.-gl; gr *= 1.-gl;' });
  }; m.customProgramCacheKey = () => 'urbe'; return m;
}
/** El suelo del barrio: calzada y acera según la distancia al bordillo, y foto aérea en lo demás. */
export function materialSuelo(ground, foto, sdf, x0, z0, L, base) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tS: { value: A.tex.g_sand }, tM: { value: A.tex.g_macro }, tFo: { value: foto }, tSd: { value: sdf }, uFo: { value: new THREE.Vector4(x0, z0, 1 / L, sdf.image.width) }, uBa: { value: new THREE.Vector3(...base) } }, ground.huellas.u, VE);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wp; uniform sampler2D tS,tM,tFo,tSd; uniform vec4 uFo; uniform vec3 uBa; uniform float uVe; float kAs, kFo, vHo;\n' + HUE + RUIDO).replace('#include <map_fragment>', `
      hoyo(wp); vec2 uv = (wp-uFo.xy)*uFo.z+.5; vec3 sd = texture2D(tSd, uv).rgb; if (sd.b > .5) discard; vec2 q = (sd.rg*255.-128.)/12.*${ESC.toFixed(3)}; vec3 A1 = texture2D(tM, wp/61.).rgb, A2 = texture2D(tM, wp.yx/19.+.3).rgb; float d = dot(texture2D(tS, wp/4.3).rgb, vec3(.33)), px = fwidth(wp.x)+fwidth(wp.y);
      hC = hue(wp); float ve = uVe*(.55+.9*A1.r), n0 = vn3(vec3(wp*.36,9.)), n1 = vn3(vec3(wp*1.4,2.)), n2 = vn3(vec3(wp*.21,3.));
      // asfalto: parches, grietas, manchas de aceite por donde se rueda
      float cr = (1.-smoothstep(.0,.014,abs(texture2D(tM, wp/31.).g-.5)))*smoothstep(.45,.6,A2.b)+(1.-smoothstep(0.,.010,abs(texture2D(tM, wp.yx/47.+.6).r-.46)))*smoothstep(.5,.66,A1.b); float g1 = abs(vn3(vec3(wp*.42,1.))-.5); cr = min(1.5, cr+smoothstep(.012+.03*ve,.002,g1)*smoothstep(.2,.7,ve+A2.b*.5));
      vec3 as = mix(vec3(.150,.148,.146), vec3(.232,.224,.210), smoothstep(.25,.75,A1.r*.55+A2.g*.45))*(.55+d*1.35); as = mix(as, vec3(.092,.091,.091)*(.7+d), smoothstep(.60,.63,A1.g)*.38); as *= 1.-cr*.55; as *= 1.-exp(-pow((q.x-2.6)*.9,2.))*.12; float mug = exp(-max(0.,q.x)*1.6); as = mix(as, vec3(.17,.15,.12)*(.5+d), mug*.55*smoothstep(.35,.7,n1*.6+A2.g*.5)); vHo = smoothstep(.80-.10*min(1.5,ve), .86-.10*min(1.5,ve), n0*.72+n1*.28); as = mix(as, vec3(.19,.15,.105)*(.45+d*1.1), vHo*.8);
      // acera: baldosa pequeña con paños cambiados, y cordón de granito
      vec2 bt = abs(fract(wp/.5)-.5), bg = abs(fract(wp/4.)-.5); float jp = px/.5*.7, jn = smoothstep(.47-jp,.495-jp*.3,max(bt.x,bt.y))*(1.-smoothstep(.25,.9,jp)), pa = hh3(vec3(floor(wp/4.),5.)); vec3 ac = mix(vec3(.245,.235,.215), vec3(.335,.318,.285), smoothstep(.25,.75,A1.g*.5+A2.r*.5)); ac = mix(ac, pa < .35 ? vec3(.30,.255,.20) : pa < .6 ? vec3(.27,.27,.265) : ac, .55); ac *= (.64+d*1.02)*(1.-jn*.30)*(.86+.28*hh3(vec3(floor(wp/.5),2.))*(1.-smoothstep(.2,.8,jp))); ac *= 1.-smoothstep(.49-px/8.,.497,max(bg.x,bg.y))*.22; ac *= 1.-cr*.4; ac = mix(ac, ac*vec3(.55,.50,.45), smoothstep(.55,.82,n2*.6+n1*.4)*.6); ac *= mix(.66,1.,smoothstep(0.,.9,q.y));
      float cor = smoothstep(.34+px*.5,.28-px*.2,-q.x)*step(q.x,0.); ac = mix(ac, vec3(.40,.39,.365)*(.72+d*.8)*(1.-.35*smoothstep(.46,.5,abs(fract((wp.x+wp.y)/1.6)-.5))), cor);
      vec3 ft = texture2D(tFo, uv).rgb; float lu = dot(ft,vec3(.33)); ft = mix(vec3(lu), ft, 1.10)*mix(1.,.80,smoothstep(.35,.85,lu)); ft *= mix(1., .55+d*1.4, smoothstep(.5,.1,px));
      kAs = smoothstep(-.02-px*.4,.02+px*.4,q.x); kFo = 1.-smoothstep(-.45,.12,q.y+(A2.r-.5)*.5); kFo *= 1.-kAs; vec3 c = mix(ac, as, kAs); c *= 1.-smoothstep(.30,0.,abs(q.x-.12))*kAs*.45; c = mix(c, ft, kFo);
      // explanada de la base: tierra apisonada y grava donde trabaja la tropa
      { float r = length(wp-uBa.xy)/uBa.z+(n0-.5)*.22+(A2.g-.5)*.30, k = smoothstep(1.02,.80,r); vec3 ti = mix(vec3(.200,.168,.122), vec3(.262,.232,.182), smoothstep(.3,.7,A1.g*.5+n1*.5))*(.50+d*1.15); ti *= 1.-smoothstep(.55,.8,n2*.5+A2.r*.5)*.25; c = mix(c, ti, k*(1.-kAs*.75)); kFo = mix(kFo, 1., k); }
      float hi = smoothstep(.62,.84, vn3(vec3(wp*2.1,6.))*.34+A2.g*.34+min(.36,ve*.27)+(jn*.5+cor)*.22+cr*.2)*smoothstep(.18,.55,ve)*(1.-kFo); c = mix(c, mix(vec3(.075,.10,.035), vec3(.23,.21,.085), vn3(vec3(wp*3.7,1.)))*(.6+d*1.1), hi*.9);
      c = mix(c, vec3(.17,.135,.095)*(.5+d), min(.62,hC.b*.75)*(1.-kFo*.4)); c = mix(c, vec3(.17,.010,.008), min(1.,hC.a)*.7); c = mix(c, vec3(.13,.125,.115)*(.5+d*1.1)*(.7+.6*hh3(vec3(floor(wp/1.3+n1*.6),7.))), smoothstep(.02,.30,sd.b)); diffuseColor.rgb = c*1.12; ${FUERA('wp')}`);
    relief(s, { bump: 0.05, spec: 0.05, gloss: 16, rim: 0.04, mat: 'gS += smoothstep(.9,1.,vHo)*kAs*.4; gB += min(.05,uVe*.05); { vec2 e = vec2(1./uFo.w,0.), u2 = (wp-uFo.xy)*uFo.z+.5; float k = exp(-pow((texture2D(tSd,u2).r*255.-128.)/12./.16,2.)); vec2 g = vec2(texture2D(tSd,u2+e).r-texture2D(tSd,u2-e).r, texture2D(tSd,u2+e.yx).r-texture2D(tSd,u2-e.yx).r); normal = normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz/(length(g)+.001)*k*.9); }',
      fin: 'if (eMoj > .03) { float ch = charco(wp)*(1.-kFo*.7); diffuseColor.rgb *= 1.-ch*.55; gR = mix(gR, .04, ch); gF = mix(max(gF, vec3(.05*eMoj)), vec3(.34), ch); if (ch > 0.) { vec2 g = gotas(wp); normal = normalize(mix(normal, (viewMatrix*vec4(g.x*.5,1.,g.y*.5,0.)).xyz, ch)); } }' }); granoSuelo(s, 'wp', 'vec4(kFo*.6+.2*(1.-kAs), 0., 0., max(kAs, .35*(1.-kFo)))', '.8');
  }; m.customProgramCacheKey = () => 'suelo-urbe'; return m;
}

/** La ciudad puesta en la escena. (cx, cz): dónde cae el centro del barrio en el mundo del juego. */
export class Urbe {
  constructor(stage, ground, D, LA, cx, cz, base = [1e5, 1e5, 1]) {
    this.stage = stage; this.D = D; this.cx = cx; this.cz = cz; this.L = D.L; const T = (im, srgb) => { const t = new THREE.Texture(im); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = srgb ? 8 : 1; t.generateMipmaps = !!srgb; if (!srgb) t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; return t; };
    this.foto = T(D.foto, true); const S = this.sdf = new THREE.DataTexture(new Uint8Array(D.sdf.data.buffer), D.ns, D.ns); S.minFilter = S.magFilter = THREE.LinearFilter; S.wrapS = S.wrapT = THREE.MirroredRepeatWrapping; S.needsUpdate = true; this.mat = materialUrbe(LA, this.foto, cx, cz, D.L); this.par = new Map(); this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; stage.scene.add(this.g);
    const gs = new THREE.PlaneGeometry(D.L + ALR * 2.4, D.L + ALR * 2.4, 48, 48).rotateX(-Math.PI / 2); this.pl = new THREE.Mesh(gs, materialSuelo(ground, this.foto, S, cx, cz, D.L, base)); this.pl.position.set(cx, 0.004, cz); this.pl.updateMatrix(); this.pl.matrixAutoUpdate = false; this.pl.receiveShadow = true; this.g.add(this.pl);
    const Q = new Map(); D.e.forEach((b, i) => { let x = 0, z = 0, n = 0; for (const [a, c] of b.P[0].R[0]) { x += a; z += c; n++; } b.i = i; b.x = x / n * ESC; b.z = z / n * ESC; const k = b.emb ? 1e6 + i : Math.floor(b.x / PAR) * 512 + Math.floor(b.z / PAR); /* los emblemas van aparte: no se reflejan */ let L = Q.get(k); if (!L) Q.set(k, L = []); L.push(b); });
    for (const [k, L] of Q) { const M = new Malla(); for (const b of L) { b.r = [M.i.length, 0, M.a.length, 0, M.n]; alza(M, b); b.r[1] = M.i.length; b.r[3] = M.a.length; b.r[5] = M.n; b.k = k; } this.monta(k, M); }
    this.alrededores();
  }
  /** Las parcelas del borde, reflejadas al otro lado: comparten geometría y no dan sombra. */
  alrededores() {
    const H = this.L / 2; for (const [k, o] of [...this.par]) { if (k >= 1e6) continue; const s = o.geometry.boundingSphere, { x, z } = s.center, X = H - Math.abs(x) - s.radius < ALR ? Math.sign(x) || 1 : 0, Z = H - Math.abs(z) - s.radius < ALR ? Math.sign(z) || 1 : 0; for (const [a, b] of [[X, 0], [0, Z], X && Z ? [X, Z] : [0, 0]]) { if (!a && !b) continue; const e = new THREE.Mesh(o.geometry, this.mat); e.position.set(this.cx + a * this.L, 0, this.cz + b * this.L); e.scale.set(a ? -1 : 1, 1, b ? -1 : 1); e.updateMatrix(); e.matrixAutoUpdate = false; e.receiveShadow = true; this.g.add(e); } }
  }
  monta(k, M) {
    const g = new THREE.BufferGeometry(), n = M.n, ni = M.i.length, I = new Uint32Array(ni + M.a.length); I.set(M.i); I.set(M.a, ni); g.setAttribute('position', new THREE.BufferAttribute(M.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(M.no.slice(0, n * 4), 4, true)); g.setAttribute('aUV', new THREE.BufferAttribute(M.u.slice(0, n * 2), 2)); g.setAttribute('aCap', new THREE.BufferAttribute(M.c.slice(0, n * 4), 4)); g.setAttribute('aTin', new THREE.BufferAttribute(M.t.slice(0, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = new THREE.Mesh(g, this.mat); o.position.set(this.cx, 0, this.cz); o.updateMatrix(); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; o.ni = ni; o.nt = I.length;
    // la sombra y la vista desde lo alto prescinden de barandas, cornisas y depósitos
    o.onBeforeShadow = () => { o.antes = g.drawRange.count; g.setDrawRange(0, ni); }; o.onAfterShadow = () => { g.setDrawRange(0, o.antes); }; this.g.add(o); this.par.set(k, o); return o;
  }
  /** Lo pequeño solo se dibuja de cerca. */
  detalle(si) { if (this.fino === si) return; this.fino = si; for (const o of this.par.values()) o.geometry.setDrawRange(0, si ? o.nt : o.ni); }
  /** Quita un edificio de su parcela: a partir de ahí lo dibuja el sistema de derribos. */
  saca(b) { const o = this.par.get(b.k), I = o.geometry.index, r = b.r; I.array.fill(0, r[0], r[1]); I.array.fill(0, o.ni + r[2], o.ni + r[3]); I.addUpdateRange(r[0], r[1] - r[0]); I.addUpdateRange(o.ni + r[2], r[3] - r[2]); I.needsUpdate = true; }
  dispose() { for (const o of this.par.values()) o.geometry.dispose(); this.pl.geometry.dispose(); this.pl.material.dispose(); this.mat.dispose(); this.foto.dispose(); this.sdf.dispose(); }
}
