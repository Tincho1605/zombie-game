// Derribo: cada edificio se rompe donde recibe el golpe. Lo que pierde apoyo se desprende en trozos con su propia caída y deja escombros donde aterriza.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { molde, Mascara, casco, recorte } from '../engine/roto.js'; import { EST } from './ciudad.js'; import { pielDe, hueco } from './urbano.js';
const hyp = Math.hypot, FH = 3.3, BH = 4, G = 12.5, V3 = THREE.Vector3;
/** Alturas de los forjados, azotea y uso de los edificios de una pieza; `v`: metros que aguanta un trozo en voladizo. */
const PISOS = (n, a = 0.5, h = 3) => Array.from({ length: n }, (_, i) => (i ? a + i * h : 0));
const TIPO = { apt_a: { niv: PISOS(5), t: 15.5, uso: 'vivienda', v: 4.6, in: [23.7, 9.9] }, apt_b: { niv: PISOS(6), t: 18.5, uso: 'vivienda', v: 4.6, in: [20.6, 9.4] }, house_a: { niv: [0], t: 3.0, uso: 'vivienda', v: 3, in: [10.4, 8.4] }, house_b: { niv: [0], t: 3.0, uso: 'vivienda', v: 3, in: [8.4, 7.4] }, lab: { niv: [0], t: 3, uso: 'nave', v: 4 }, shelter: { niv: [0], t: 2.8, uso: 'nave', v: 4 }, smelter: { niv: [0], t: 3, uso: 'nave', v: 4 }, bunker: { niv: [0], t: 2.4, uso: 'nave', v: 5, in: [7, 5.5] }, barn: { niv: [0], t: 3, uso: 'nave', v: 4 }, barracks: { niv: [0], t: 2.6, uso: 'nave', v: 4 }, hospital: { niv: [0], t: 2.6, uso: 'nave', v: 4 }, sawmill: { niv: [0], t: 2.6, uso: 'nave', v: 4 } };
const USO = { res: 'vivienda', esq: 'vivienda', pan: 'vivienda', ofi: 'oficina', vid: 'cristal' }, ADOBE = ['hut', 'house_a', 'house_b', 'shack', 'barn', 'sawmill'];
const vn = (x, y, z) => { let h = Math.imul(Math.floor(x * 16) | 0, 374761393) ^ Math.imul(Math.floor(y * 16) | 0, 668265263) ^ Math.imul(Math.floor(z * 16) | 0, 1440670441); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const suave = (x, z) => { const i = Math.floor(x), k = Math.floor(z), f = x - i, g = z - k, a = vn(i, k, 1), b = vn(i + 1, k, 1), c = vn(i, k + 1, 1), d = vn(i + 1, k + 1, 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
let W; // memoria de trabajo compartida por todos los cálculos de apoyo

export const Derribo = {
  initDerribo() { this.rotos = []; this.trozos = []; this.restos = []; this.montes = new Map(); this.stats.derribos = 0; },
  /** Pasa un edificio intacto a su versión por celdas. Es la misma malla, pero a partir de aquí tiene su propio estado. */
  /** Molde de un edificio (piezas, plano interior y huecos) y su resistencia, sin tocar lo que se ve. */
  moldeDe(b) {
    if (b.urb) { const k = `u${b.id}:`, e = b.urb.est, uso = e === 6 ? 'cristal' : e === 7 || e === 8 ? 'oficina' : e === 9 ? 'nave' : 'vivienda'; return [molde(k, null, b.lw, b.ld, b.niv, b.h, uso, hueco(b), () => pielDe(b, this.map.urbe.mat)), 4.4]; }
    if (b.tower) { const [w, d] = EST[b.type], n = b.fl.length, t = BH + n * FH, niv = [0]; for (let i = 0; i < n; i++) niv.push(BH + i * FH); return [molde(`${b.type}:${n}:${b.roof[0]}`, [[`${b.type}_bajo`, 0], ...b.fl.map(([k], i) => [k, BH + i * FH]), [b.roof[0], t]], w, d, niv, t, USO[b.type]), 4.8]; }
    const c = TIPO[b.type], t = Math.abs(Math.round(b.ry / (Math.PI / 2))) % 2; return [molde(b.type + ':', [[b.type, 0]], b.lw || (t ? b.d : b.w), b.ld || (t ? b.w : b.d), c?.niv || [0], c?.t || 0, c?.uso, c?.in), c?.v || 2.2];
  },
  ruina(b) {
    if (b.R) return b.R; const P = this.map.pool, [M, v] = this.moldeDe(b);
    if (b.urb) this.map.urbe.saca(b.urb); else if (b.tower) { P[`${b.type}_bajo`].hide(b.base); for (const [k, i] of b.fl) P[k].hide(i); P[b.roof[0]].hide(b.roof[1]); }
    const viva = new Uint8Array(M.T); for (const o of M.occ) viva[o] = 1; const mk = this.masc(M), R = b.R = { b, M, v, viva, cae: new Uint8Array(M.T), tiz: new Uint8Array(M.T), n: M.N, mk, seed: (b.x * 7.31 + b.z * 3.17) % 90, cos: Math.cos(b.ry), sin: Math.sin(b.ry), carry: 0, cola: [], monte: [], sucio: true, nav: 0, rev: 0, h0: b.h };
    mk.pinta(viva, R.tiz); R.sucio = false; if (b.mesh) this.scene.remove(b.mesh); R.obj = casco(M, mk, R.seed); R.obj.position.set(b.x, 0, b.z); R.obj.rotation.y = b.ry; R.obj.updateMatrixWorld(true); this.scene.add(R.obj); b.mesh = R.obj; this.rotos.push(R); return R;
  },
  aLocal(R, x, z) { const a = x - R.b.x, c = z - R.b.z; return [a * R.cos - c * R.sin, a * R.sin + c * R.cos]; },
  aMundo(R, x, z) { return [R.b.x + x * R.cos + z * R.sin, R.b.z - x * R.sin + z * R.cos]; },
  /** Altura de lo que queda en pie bajo un punto del mundo; 0 si no hay nada. */
  cota(b, x, z, max = 1e9) { const R = b.R; if (!R) return this.rectDist(b, x, z) < 0.1 ? b.h : 0; const M = R.M, [a, c] = this.aLocal(R, x, z), i = Math.floor((a - M.x0) / M.c), k = Math.floor((c - M.z0) / M.c); if (i < 0 || k < 0 || i >= M.nx || k >= M.nz) return 0; for (let j = Math.min(M.ny - 1, Math.floor(max / M.c)); j >= 0; j--) { const v = (j * M.nz + k) * M.nx + i; if (R.viva[v]) return Math.min(M.top[k * M.nx + i], (j + 1) * M.c); } return 0; },
  /** Daño localizado. o: punto del golpe (x, y, z), radio r de la explosión. Devuelve true si el edificio se viene abajo del todo. */
  romper(b, dmg, o = {}) {
    if (!b.alive || !(dmg > 0)) return false; const R = this.ruina(b), M = R.M, firme = b.maxHp > 1e8, hq = b === this.hq, tope = firme ? 5200 : b.maxHp;
    let { x, y, z } = o; const r = o.r || 2.4; if (x === undefined) { const a = rnd() * 6.28; x = b.x + Math.cos(a) * b.w * 0.5; z = b.z + Math.sin(a) * b.d * 0.5; } if (y === undefined) y = this.rectDist(b, x, z) < 0.5 ? this.cota(b, x, z) : 1.4; const [lx, lz] = this.aLocal(R, x, z);
    if (!firme && !hq) b.hp -= dmg; const rv = Math.min(8.5, r * 0.44), max = 4.19 * rv ** 3 / M.c ** 3; R.carry += Math.min(max, M.N * 0.5 * dmg / tope); if (firme || hq || b.ind) { const q = M.N * (firme ? 0.72 : 0.42); if (R.n - R.carry < q) R.carry = Math.max(0, R.n - q); }
    const n = R.carry | 0; if (n > 0) { R.carry -= n; this.muerde(R, lx, y, lz, n, r); }
    if (b.hp <= 0 && b.ind) { b.hp = 0; if (!b.broken && b.type === 'shelter' && this.modo === 'horda' && !this.over) this.caeRefugio(b); b.broken = true; } if (n > 0) R.rev = Math.max(R.rev, 0.06); R.foco = [lx, y, lz];
    if (b.hp <= 0 && !b.ind && !firme && !hq) { this.desploma(R); return true; } return false;
  },
  /** Arranca las n celdas más cercanas al punto, con un reparto irregular, y tizna las de alrededor. */
  muerde(R, x, y, z, n, r = 2.4, seco = false) {
    const M = R.M, { nx, nz, c } = M, L = nx * nz, C = []; { const f = this.blanco(R, x, y, z); if (!f) return 0; x += (f[0] - x) * 0.86; y += (f[1] - y) * 0.86; z += (f[2] - z) * 0.86; } let q = Math.cbrt(n * 0.6) * c + c * 2.2; const D = Math.max(0, hyp(Math.max(0, Math.abs(x) - M.W / 2), Math.max(0, Math.abs(z) - M.D / 2)));
    for (let t = 0; t < 6 && C.length < n; t++, q *= 1.7) { C.length = 0; const R0 = q + D, i0 = Math.max(0, Math.floor((x - R0 - M.x0) / c)), i1 = Math.min(nx - 1, Math.floor((x + R0 - M.x0) / c)), k0 = Math.max(0, Math.floor((z - R0 - M.z0) / c)), k1 = Math.min(nz - 1, Math.floor((z + R0 - M.z0) / c)), j0 = Math.max(0, Math.floor((y - R0) / c)), j1 = Math.min(M.ny - 1, Math.floor((y + R0) / c)); for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const v = (j * nz + k) * nx + i; if (!R.viva[v] || R.cae[v]) continue; const d = hyp(M.x0 + (i + 0.5) * c - x, (j + 0.5) * c - y, M.z0 + (k + 0.5) * c - z); if (d < R0) C.push([d * (0.78 + 0.44 * vn(i + R.seed, j, k)), v]); } }
    C.sort((a, b) => a[0] - b[0]); const m = Math.min(n, C.length); if (!m) return 0; let sx = 0, sy = 0, sz = 0; for (let i = 0; i < m; i++) { const v = C[i][1]; R.viva[v] = 0; const a = v % nx, k = (v / nx | 0) % nz, j = v / L | 0; sx += a; sy += j; sz += k; } R.n -= m;
    sx = M.x0 + (sx / m + 0.5) * c; sy = (sy / m + 0.5) * c; sz = M.z0 + (sz / m + 0.5) * c; if (!seco) { const rs = Math.min(9, Math.cbrt(m) * c * 0.9 + r * 0.42); for (const v of M.occ) { const d = hyp(M.x0 + (v % nx + 0.5) * c - sx, ((v / L | 0) + 0.5) * c - sy, M.z0 + ((v / nx | 0) % nz + 0.5) * c - sz); if (d < rs) { const t = 255 * (1 - d / rs) * (0.55 + 0.45 * vn(v, R.seed, 2)); if (t > R.tiz[v]) R.tiz[v] = t; } } }
    R.sucio = true; R.nav = 0.35; const [wx, wz] = this.aMundo(R, sx, sz), vol = m * c ** 3 * 0.3; if (this.ve(wx, wz, 1.3)) { const a0 = Math.atan2(wx - R.b.x, wz - R.b.z), f = this.fx; for (let i = 0; i < Math.min(16, 2 + m / 4); i++) { const a = a0 + (rnd() - 0.5) * 2.4, s = 2 + rnd() * 6; f.chunk(wx + (rnd() - 0.5) * 2, sy, wz + (rnd() - 0.5) * 2, 0.12 + rnd() * 0.42, Math.sin(a) * s, 1 + rnd() * 5, Math.cos(a) * s); } this.polvo(wx, sy, wz, Math.min(7, 1 + m / 14 | 0), Math.min(2.6, 0.8 + Math.cbrt(vol) * 0.5), R); }
    if (vol > 1.2) { const e = this.fuera(R, wx, wz); this.cascote(R, e[0], e[1], vol); } return m;
  },
  /** Celda en pie más cercana al golpe: ahí se abre el boquete aunque la bomba caiga al lado. */
  blanco(R, x, y, z) { const M = R.M, { nx, nz, c } = M, L = nx * nz; let bd = 1e9, B = null; for (const v of M.occ) { if (!R.viva[v] || R.cae[v]) continue; const a = M.x0 + (v % nx + 0.5) * c, b = ((v / L | 0) + 0.5) * c, e = M.z0 + ((v / nx | 0) % nz + 0.5) * c, d = (a - x) ** 2 + (b - y) ** 2 + (e - z) ** 2; if (d < bd) { bd = d; B = [a, b, e]; } } return B; },
  polvo(x, y, z, n, s, R) { const ad = ADOBE.includes(R.b.type), c = ad ? [0.60, 0.46, 0.31] : [0.44, 0.41, 0.37]; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, v = (1 + rnd() * 3) * s; this.fx.puff(x + (rnd() - 0.5) * s * 2, y + (rnd() - 0.5) * s, z + (rnd() - 0.5) * s * 2, { r: c[0], g: c[1], b: c[2], al: 0.5, s0: 1.3 * s, s1: (3.2 + rnd() * 2) * s, life: 1.8 + rnd() * 2.2, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: -0.4 + rnd() * 1.2, drag: 1.3, fout: 0.2 }); } },
  /** Punto del suelo al pie de la fachada más próxima, donde caen los cascotes. */
  fuera(R, x, z) { const M = R.M; let [a, c] = this.aLocal(R, x, z); if (!this.cota(R.b, x, z, 2)) return [x, z]; const px = M.W / 2 - Math.abs(a), pz = M.D / 2 - Math.abs(c), e = 1 + rnd() * 1.6; if (px < pz) a = Math.sign(a || 1) * (M.W / 2 + e); else c = Math.sign(c || 1) * (M.D / 2 + e); return this.aMundo(R, a, c); },
  altura(x, z) { return this.montes.get(Math.floor(x / 2) * 8192 + Math.floor(z / 2)) || 0; },
  /** Deja un montón de escombros; los que coinciden se apilan. */
  cascote(R, x, z, vol, y0) {
    const P = this.map.pool, k = Math.floor(x / 2), q = Math.floor(z / 2), h = y0 ?? this.altura(x, z), s = Math.max(0.42, Math.min(2.1, Math.cbrt(vol / 6) * (1 + h * 0.22))); if (h > 3.6) return; const cerca = R.monte.length > 26 && R.monte[rnd() * R.monte.length | 0]; if (cerca) { cerca[3] = Math.min(2, cerca[3] + s * 0.12); P[cerca[0]].set(cerca[6], cerca[1], cerca[4], cerca[2], cerca[5], cerca[3]); }
    else { const kind = ADOBE.includes(R.b.type) ? (rnd() < 0.7 ? 'adobe' : 'cascote_2') : rnd() < 0.18 && s < 1.15 && h > 0.2 ? 'placa' : (R.b.type === 'res' || R.b.urb?.est < 3) ? (rnd() < 0.7 ? 'cascote_2' : 'cascote_3') : ['cascote_1', 'cascote_3', 'cascote_1'][rnd() * 3 | 0], ry = rnd() * 6.28, y = Math.min(0.55, h * 0.2); R.monte.push([kind, x, z, s, y, ry, P[kind].add(x, z, ry, s, y)]); }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = (k + a) * 8192 + q + b, f = a || b ? 0.35 : 0.8; this.montes.set(i, Math.min(3.8, (this.montes.get(i) || 0) + s * f * 0.9)); } R.nav = Math.max(R.nav, 0.3);
  },
  /** Reparte el apoyo desde el suelo: hacia arriba no cuesta, en voladizo se agota. Lo que queda sin apoyo se desprende. */
  revisa(R) {
    const M = R.M, { nx, ny, nz, T, c } = M, L = nx * nz, { viva, cae } = R, b = R.b, fat = b.maxHp > 1e8 || b === this.hq || b.ind ? 0 : Math.max(0, Math.min(1, 1 - b.hp / b.maxHp)), max = Math.max(1, Math.round(R.v * (1 - fat * 0.7) / c));
    if (!W || W.length < T) W = new Uint8Array(T); const D = W.fill(255, 0, T), B = Array.from({ length: max + 3 }, () => []); for (let v = 0; v < L; v++) if (viva[v] && !cae[v]) { D[v] = 0; B[0].push(v); }
    for (let d = 0; d <= max; d++) for (let h = 0; h < B[d].length; h++) { const v = B[d][h]; if (D[v] !== d) continue; const i = v % nx, k = (v / nx | 0) % nz, j = v / L | 0, go = (u, e) => { if (e <= max && viva[u] && !cae[u] && D[u] > e) { D[u] = e; B[e].push(u); } }; if (j < ny - 1) go(v + L, d); if (i) go(v - 1, d + 1); if (i < nx - 1) go(v + 1, d + 1); if (k) go(v - nx, d + 1); if (k < nz - 1) go(v + nx, d + 1); if (j) go(v - L, d + 2); }
    // cada planta tiene que poder con lo que lleva encima; si no, cede entera y lo de arriba cae hacia el lado que perdió
    const S = new Float32Array(ny), cx = new Float32Array(ny), cz = new Float32Array(ny); for (const v of M.occ) if (viva[v] && !cae[v] && D[v] < 255) { const j = v / L | 0; S[j]++; cx[j] += v % nx; cz[j] += (v / nx | 0) % nz; }
    let peso = 0, p0 = 0, px = 0, pz = 0, cede = -1, dir = null; for (let j = ny - 2; j >= 0; j--) { peso += S[j + 1]; p0 += M.cap[j + 1]; px += cx[j + 1]; pz += cz[j + 1]; if (peso > 8 && S[j] / M.cap[j] < peso / p0 * (0.34 + 0.34 * fat)) { cede = j; dir = S[j] ? [px / peso - cx[j] / S[j], pz / peso - cz[j] / S[j]] : [rnd() - 0.5, rnd() - 0.5]; } }
    const U = []; for (const v of M.occ) if (viva[v] && !cae[v] && (D[v] === 255 || (cede >= 0 && (v / L | 0) > cede))) U.push(v); if (cede >= 0) for (const v of M.occ) { const j = v / L | 0; if ((j === cede || j === cede + 1) && viva[v] && !cae[v]) { viva[v] = 0; R.n--; R.sucio = true; } }
    if (U.length) this.parte(R, U.filter((v) => viva[v]), cede >= 0 ? dir : null); this.salud(R);
  },
  /** Divide lo que cae en trozos y les da turno: primero lo cercano al golpe, luego lo que arrastra. */
  parte(R, U, dir) {
    const M = R.M, { nx, nz, c } = M, L = nx * nz, low = this.cal === 'low', vol = U.length * c ** 3; if (!U.length) return; const P = (v) => [M.x0 + (v % nx + 0.5) * c, ((v / L | 0) + 0.5) * c, M.z0 + ((v / nx | 0) % nz + 0.5) * c], k = Math.max(1, Math.min(low ? 4 : 9, Math.round(vol / (dir ? 260 : 120)))), S = Array.from({ length: k }, () => P(U[rnd() * U.length | 0])), G2 = S.map(() => []), F = R.foco || [0, 0, 0];
    for (const v of U) { const [x, y, z] = P(v); let b = 0, bd = 1e9; for (let i = 0; i < k; i++) { const s = S[i], d = (x - s[0]) ** 2 + ((y - s[1]) * 1.3) ** 2 + (z - s[2]) ** 2 + vn(v, i, 3) * c * c * 3; if (d < bd) { bd = d; b = i; } } G2[b].push(v); R.cae[v] = 1; }
    G2.forEach((l, i) => { if (l.length) R.cola.push({ t: (dir ? 0.02 : 0.032) * hyp(S[i][0] - F[0], S[i][1] - F[1], S[i][2] - F[2]) + rnd() * (dir ? 0.12 : 0.3), l, dir }); });
  },
  /** Suelta un trozo: deja de pertenecer al edificio y pasa a caer por su cuenta. */
  suelta(R, q) {
    const M = R.M, { nx, nz, c, T } = M, L = nx * nz, l = q.l.filter((v) => R.viva[v]); if (!l.length) return; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], sx = 0, sy = 0, sz = 0; const viva = new Uint8Array(T);
    for (const v of l) { R.viva[v] = 0; R.cae[v] = 0; viva[v] = 1; const x = M.x0 + (v % nx + 0.5) * c, y = ((v / L | 0) + 0.5) * c, z = M.z0 + ((v / nx | 0) % nz + 0.5) * c; sx += x; sy += y; sz += z; a = [Math.min(a[0], x), Math.min(a[1], y), Math.min(a[2], z)]; b = [Math.max(b[0], x), Math.max(b[1], y), Math.max(b[2], z)]; }
    const n = l.length, V = n * c ** 3, C = new V3(sx / n, sy / n, sz / n); R.n -= n; R.sucio = true; R.nav = 0.5; const [wx, wz] = this.aMundo(R, C.x, C.z), on = this.ve(wx, wz, 1.5); if (on) this.polvo(wx, C.y, wz, Math.min(6, 2 + V / 40 | 0), 1.4, R);
    if (n < 7 || !on || this.trozos.length > (this.cal === 'low' ? 7 : 16)) { if (on) for (let i = 0; i < Math.min(12, n / 2); i++) this.fx.chunk(wx + (rnd() - 0.5) * 3, C.y, wz + (rnd() - 0.5) * 3, 0.3 + rnd() * 0.6, (rnd() - 0.5) * 6, rnd() * 3, (rnd() - 0.5) * 6); this.caido(R, wx, wz, V, 6); return; }
    const mk = this.masc(M); mk.pinta(viva, R.tiz); const e = c * 1.5, g = casco(M, mk, R.seed, 0.02, recorte(M, a.map((v) => v - e), b.map((v) => v + e))), o = new THREE.Group(); g.position.copy(C).negate(); o.add(g); o.position.set(wx, C.y, wz); o.quaternion.setFromAxisAngle(new V3(0, 1, 0), R.b.ry); this.scene.add(o);
    // sale empujado hacia fuera; si cedió una planta, vuelca hacia el lado sin apoyo
    let dx = C.x / (M.W / 2), dz = C.z / (M.D / 2); if (q.dir) { const k = hyp(...q.dir) || 1; dx = q.dir[0] / k * 1.5 + dx * 0.3; dz = q.dir[1] / k * 1.5 + dz * 0.3; } const d = new V3(dx, 0, dz).applyAxisAngle(new V3(0, 1, 0), R.b.ry), m = 0.5 + rnd() * 0.9; const f = this.empuje && this.t - this.empuje.t < 0.7 ? this.empuje : null; if (f) { const D = hyp(wx - f.x, wz - f.z) || 1, k = f.k * Math.max(0, 1 - D / f.r); d.x += (wx - f.x) / D * k; d.z += (wz - f.z) / D * k; }
    const h = [(b[0] - a[0] + c) / 2, (b[1] - a[1] + c) / 2, (b[2] - a[2] + c) / 2]; this.trozos.push({ R, o, g, V, h, v: new V3(d.x * m, f ? 1.2 : 0, d.z * m), w: new V3(d.z * 0.5 + (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.3, -d.x * 0.5 + (rnd() - 0.5) * 0.4), t: 0, ero: 0.02, meta: 0 });
  },
  /** Lo que provoca un trozo al llegar abajo. */
  caido(R, x, z, V, v) {
    const k = Math.cbrt(V), on = this.ve(x, z, 1.4); this.cascote(R, x, z, V * 0.24); if (V > 60) this.cascote(R, x + (rnd() - 0.5) * k * 1.4, z + (rnd() - 0.5) * k * 1.4, V * 0.14); if (on) { this.polvo(x, 0.8, z, Math.min(12, 3 + V / 22 | 0), Math.min(3.2, 0.9 + k * 0.28), R); for (let i = 0; i < Math.min(14, 3 + V / 12); i++) { const a = rnd() * 6.28, s = 2 + rnd() * (3 + v * 0.5); this.fx.chunk(x + Math.cos(a) * k * 0.4, 0.5, z + Math.sin(a) * k * 0.4, 0.15 + rnd() * 0.5, Math.cos(a) * s, 2 + rnd() * 4, Math.sin(a) * s); } this.stage.shake += Math.min(0.4, V * 0.0022); }
    if (this.t - (this.derrT || -9) > 0.16) { this.derrT = this.t; this.sfx(V > 70 ? 'collapse' : 'slam', x, z, { v: Math.min(1, 0.4 + V / 160), far: V > 120 }); } this.noise(x, z, 26 + k * 4); const r = k * 0.62 + 0.6; this.near(x, z, r, (q) => { if (!q.rising) this.killZed(q); }); for (const s of [...this.squads]) { if (s.garrison || s.alt > 3) continue; if (s.veh) { if (hyp(s.x - x, s.z - z) < r + s.d.radius * 0.5) this.hurtSquad(s, null, 40 + V * 2.4); } else for (const m of [...s.members]) if (hyp(m.x - x, m.z - z) < r) this.hurtSquad(s, m, 50 + V * 2); }
  },
  /** El edificio entero se viene abajo; quedan muñones de muro donde la suerte quiso. */
  desploma(R) {
    const M = R.M, { nx, nz, c } = M, L = nx * nz, b = R.b; b.hp = 0; b.alive = false; this.stats.derribos++; const U = []; for (const v of M.occ) { if (!R.viva[v] || R.cae[v]) continue; const i = v % nx, k = (v / nx | 0) % nz, j = v / L | 0, o = (a, d) => i + a < 0 || i + a >= nx || k + d < 0 || k + d >= nz || M.top[(k + d) * nx + i + a] < 1.5, borde = o(1, 0) || o(-1, 0) || o(0, 1) || o(0, -1) || o(2, 0) || o(-2, 0) || o(0, 2) || o(0, -2); if (borde && (j + 0.5) * c < -0.7 + 4.6 * suave(i * c * 0.32 + R.seed, k * c * 0.32)) { R.tiz[v] = Math.max(R.tiz[v], 90); continue; } U.push(v); }
    // la mitad de lo que cae se pulveriza: es aire y tabiques; el resto son los trozos que se ven
    this.parte(R, U, null); R.cola.sort((p, q) => p.t - q.t); this.ground.scorch(b.x, b.z, Math.max(b.w, b.d) * 0.8, 0.45); R.sucio = true; R.fin = true; b.floors = 0;
  },
  /** Lo mismo sin animación, para cuando el mundo ya empieza así. */
  arrasa(b) { const R = this.ruina(b); this.desploma(R); for (const q of R.cola) for (const v of q.l) { if (R.viva[v]) R.n--; R.viva[v] = R.cae[v] = 0; } R.cola = []; for (let i = 0; i < 3; i++) this.cascote(R, ...this.deEd(b, (rnd() - 0.5) * (b.lw || b.w) * 0.8, (rnd() - 0.5) * (b.ld || b.d) * 0.8), 5 + rnd() * 6); R.sucio = true; this.suelo(R); },
  /** Vida, altura útil y tropa de la azotea según lo que queda. */
  salud(R) {
    const M = R.M, b = R.b, { nx, ny, nz, c } = M, L = nx * nz; if (!b.alive) return; const f = R.n / M.N; if (b.maxHp < 1e8 && b !== this.hq && !b.ind) { b.hp = Math.min(b.hp, b.maxHp * Math.max(0, (f - 0.3) / 0.7)); if (b.hp <= 0) { this.derrumbe(b); return; } }
    const S = new Float32Array(ny); for (const v of M.occ) if (R.viva[v] && !R.cae[v]) S[v / L | 0]++; let j = ny - 1; while (j > 0 && S[j] < 0.42 * M.cap[Math.min(j, Math.floor((M.H - 0.6) / c))]) j--; const h = Math.min(R.h0 || 0, (j + 1) * c + 0.1); if (!R.h0) return;
    if (h < b.h - 0.9) { b.h = Math.max(0.2, h); if (b.tower) { const n = b.niv ? b.niv.filter((y, i) => i && y < b.h - 1.5).length : Math.max(0, Math.round((b.h - BH) / FH)); if (n < b.floors) { const q = b.floors - n; b.floors = n; this.map.onFloor?.(b, q); } } else for (const s of [...b.squads]) for (const m of [...s.members]) if (rnd() < 0.3) this.hurtSquad(s, m, 60); if (b.h < 2.4) for (const s of [...b.squads]) this.leave(s); } this.pie(b);
  },
  /** Recoloca a la tropa de una azotea dañada sobre lo que sigue en pie. */
  pie(b) { const R = b.R; if (!R) return; for (const s of b.squads) for (const m of s.members) { let y = this.cota(b, m.x, m.z); if (y < b.h - 1.6) { let bd = 1e9, B = null; for (let i = 0; i < 40; i++) { const [x, z] = this.deEd(b, (rnd() - 0.5) * ((b.lw || b.w) - 1.4), (rnd() - 0.5) * ((b.ld || b.d) - 1.4)), h = this.cota(b, x, z), d = hyp(x - m.x, z - m.z) + (h < b.h - 1.6 ? 50 : 0); if (h > 1 && d < bd) { bd = d; B = [x, z, h]; } } if (B) { [m.x, m.z, y] = B; } } m.y = Math.min(y || b.h, b.h + 0.2); } },
  /** Final de un edificio: la tropa sale como puede y lo que haya debajo muere. */
  derrumbe(b) {
    if (b.alive) this.desploma(b.R); this.sfx('collapse', b.x, b.z, { far: true }); if (this.ve(b.x, b.z, 1.3)) this.stage.shake += 0.5; for (const s of [...b.squads]) { this.leave(s); for (const m of [...s.members]) if (rnd() < 0.6) this.hurtSquad(s, m, 999); } b.squads = []; this.near(b.x, b.z, Math.max(b.w, b.d) * 0.55, (q) => { if (this.rectDist(b, q.x, q.z) < 0.6) this.killZed(q); }); this.emit('collapse', b);
  },
  /** Suelo transitable: por los boquetes se pasa, los montones altos cierran el paso. */
  suelo(R) {
    const M = R.M, b = R.b, N = this.nav, e = 8, C = [], n0 = 1 / 9; for (let x = Math.floor((b.x - b.w / 2 - e) / 2) * 2 + 1; x < b.x + b.w / 2 + e; x += 2) for (let z = Math.floor((b.z - b.d / 2 - e) / 2) * 2 + 1; z < b.z + b.d / 2 + e; z += 2) { let a = 0, t = 0; if (this.rectDist(b, x, z) < 1.2) for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) { const h = this.cota(b, x + i * 0.65, z + k * 0.65, 3.4); if (h > 1.3 && this.pared(R, x + i * 0.65, z + k * 0.65)) a += n0; if (h > 2.3) t += n0; } if (a > 0.5) C.push([x, z, 1, t > 0.4]); else if (this.altura(x, z) > 1.0) C.push([x, z, 1, false]); }
    N.clear(b.id); N.pon(b.id, C);
  },
  pared(R, x, z) { const M = R.M, [a, c] = this.aLocal(R, x, z), i = Math.floor((a - M.x0) / M.c), k = Math.floor((c - M.z0) / M.c), j = Math.min(M.ny - 1, Math.floor(1.3 / M.c)); return i >= 0 && k >= 0 && i < M.nx && k < M.nz && R.viva[(j * M.nz + k) * M.nx + i]; },
  /** Los edificios de la base se rehacen celda a celda cuando se reparan. */
  rehace(R, dt) { const b = R.b, M = R.M, firme = b.maxHp > 1e8; if (!b.alive || b.obra || !(firme || b.ind || b === this.hq) || R.n >= M.N) return; const max = firme ? 0 : M.N * 0.58 * (1 - b.hp / b.maxHp), falta = M.N - R.n; if (falta <= max || (firme && this.count(b.x, b.z, 18))) return; let n = Math.ceil(Math.min(falta - max, M.N * (firme ? 0.004 : 0.03) * dt * 4)); const L = M.nx * M.nz; for (const v of M.occ) { if (n <= 0) break; if (!R.viva[v] && (v < L || R.viva[v - L]) && rnd() < 0.5) { R.viva[v] = 1; R.tiz[v] = 0; R.n++; n--; R.sucio = true; } } R.nav = 0.4; },
  stepDerribo(dt) {
    this.templa(); let k = 0; this.curaT = (this.curaT || 0) - dt; const cura = this.curaT <= 0; if (cura) this.curaT = 0.25;
    for (const R of this.rotos) { if (R.cola.length) { for (const q of R.cola) q.t -= dt; const L = R.cola.filter((q) => q.t <= 0); if (L.length) { R.cola = R.cola.filter((q) => q.t > 0); for (const q of L) this.suelta(R, q); if (!R.cola.length) R.rev = Math.max(R.rev, 0.1); } } if (R.rev > 0 && (R.rev -= dt) <= 0) { R.rev = 0; if (R.b.alive) this.revisa(R); } if (cura) this.rehace(R, 0.25); if (R.sucio && k < 4) { k++; R.sucio = false; R.mk.pinta(R.viva, R.tiz); } if (R.nav > 0 && !R.cola.length && (R.nav -= dt) <= 0) { R.nav = 0; this.suelo(R); } }
    const X = this.dX ||= new V3(), Q = this.dQ ||= new THREE.Quaternion(); this.trozos = this.trozos.filter((q) => {
      q.t += dt; const o = q.o; if (q.quieto) { q.ero += (q.meta - q.ero) * Math.min(1, dt * 5); q.g.userData.U.uRo.value.y = q.ero; if (q.t < 1.4) return true; this.restos.push(q); const lim = this.cal === 'low' ? 14 : 40; if (this.restos.length > lim) this.tira(this.restos.shift()); return false; }
      if (q.roto) { q.ero += dt * 1.5; q.g.userData.U.uRo.value.y = q.ero; o.position.y -= dt * 2.2; if (q.ero < 0.62) return true; this.tira(q); return false; }
      q.v.y -= G * dt; o.position.addScaledVector(q.v, dt); const w = q.w.length(); if (w > 1e-4) { Q.setFromAxisAngle(X.copy(q.w).divideScalar(w), w * dt); o.quaternion.premultiply(Q); q.w.multiplyScalar(1 + dt * 0.5); } o.updateMatrix(); const e = o.matrix.elements, low = o.position.y - Math.abs(e[1]) * q.h[0] - Math.abs(e[5]) * q.h[1] - Math.abs(e[9]) * q.h[2], { x, z } = o.position, b = q.R.b;
      const s = this.cota(b, x, z, Math.max(0.1, o.position.y)), g = this.altura(x, z) * 0.6; if (low > Math.max(s, g) - 0.25 * q.h[1]) return true; const v = -q.v.y;
      if (s > g + 1 && s > 1.4) { // golpea lo que queda del propio edificio: lo aplasta o resbala hacia fuera
        if (v < 3.4 && q.t < 1.2) { const d = hyp(x - b.x, z - b.z) || 1; q.v.x += (x - b.x) / d * dt * 9; q.v.z += (z - b.z) / d * dt * 9; q.v.y = Math.max(q.v.y, -1.5); return true; } const [a, c] = this.aLocal(q.R, x, z); this.muerde(q.R, a, s, c, Math.max(1, q.V * 0.3 / q.R.M.c ** 3 | 0), 1, true); if (b.alive) b.hp = Math.max(1, b.hp - b.maxHp * 0.12 * Math.min(1, q.V / 200)); q.R.rev = Math.max(q.R.rev, 0.12); }
      this.caido(q.R, x, z, q.V, v); if (q.V < 75 && s < 1.4 && rnd() < 0.7) { q.quieto = true; q.t = 0; q.meta = 0.1 + rnd() * 0.1; o.position.y -= Math.min(1.1, q.h[1] * 0.3); } else q.roto = true; return true;
    });
  },
  /** Dibuja una pieza de muestra bajo el suelo al empezar, para que los sombreadores estén listos antes del primer derrumbe. */
  templa() { if (this.muestra === null) return; if (!this.muestra) { const [M] = this.moldeDe({ type: 'house_b', ry: 0, w: 9.6, d: 8.6 }), mk = this.masc(M); mk.pinta(new Uint8Array(M.T).fill(1), new Uint8Array(M.T)); this.muestra = { o: casco(M, mk, 1), n: 0 }; this.muestra.o.traverse((o) => { o.frustumCulled = false; }); this.scene.add(this.muestra.o); } const m = this.muestra; m.o.position.set(this.stage.target.x, -40, this.stage.target.z); if (++m.n > 40) { m.o.visible = false; this.muestra = null; } },
  /** Máscara de rotura de un edificio o de un trozo: se suelta con él o, a más tardar, con el mundo. */
  masc(M) { const m = new Mascara(M); this.stage.mio(m.t); return m; },
  tira(q) { this.scene.remove(q.o); q.g.userData.tira(); this.stage.mios.delete(q.g.userData.t); },
  /** Estado de los edificios dañados para la partida guardada: tramos alternos de celdas en pie y caídas. */
  guardaDerribo() { return this.rotos.filter((R) => !R.b.propia && (R.b.id < this.map.fijos || R.b.tower)).map((R) => { const l = []; let c = 1, n = 0; for (const v of R.M.occ) { const a = R.viva[v] && !R.cae[v] ? 1 : 0; if (a === c) n++; else { l.push(n.toString(36)); n = 1; c = a; } } l.push(n.toString(36)); return [R.b.id, R.b.alive ? Math.round(Math.min(9e8, R.b.hp)) : -1, l.join('.'), R.monte.map((m) => [m[0], ...m.slice(1, 6).map((v) => Math.round(v * 100) / 100)])]; }); },
  cargaDerribo(D) {
    const by = new Map(this.map.buildings.map((b) => [b.id, b])); for (const [id, hp, l, monte] of D || []) { const b = by.get(id); if (!b) continue; const R = this.ruina(b); let c = 1, i = 0; for (const o of R.M.occ) R.viva[o] = 1; R.n = R.M.N; R.cola = []; for (const n of l.split('.')) { for (let k = parseInt(n, 36); k > 0; k--, i++) { const v = R.M.occ[i]; if (!c) { R.viva[v] = 0; R.n--; R.tiz[v] = 60; } } c = 1 - c; } for (const [k, x, z, s, y, ry] of monte) { R.monte.push([k, x, z, s, y, ry, this.map.pool[k].add(x, z, ry, s, y)]); const a = Math.floor(x / 2) * 8192 + Math.floor(z / 2); this.montes.set(a, Math.max(this.montes.get(a) || 0, y + s * 0.8)); } R.sucio = true; if (hp < 0) { b.alive = false; b.hp = 0; b.floors = 0; } else { b.hp = Math.min(b.maxHp, hp); const j = this.map.onFloor; this.map.onFloor = null; this.salud(R); this.map.onFloor = j; } this.suelo(R); }
  },
};
