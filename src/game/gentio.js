// El gentío: los vecinos infectados que siguen recorriendo su calle. Son miles y casi gratis: su sitio es una función del reloj.
// Solo se vuelven infectados de verdad, con cuerpo, vida y hambre, cuando hay alguien cerca o les cae algo encima.
import { A } from '../engine/assets.js'; import { CITY } from './biomes.js'; import { AUTOPISTAS, PUEBLOS } from './ciudad.js'; import { HQ } from './map.js'; import { HALF, isDeep } from './nav.js';
const TAU = Math.PI * 2, SC = 1.42, G = 4, GN = Math.ceil(HALF * 2 / G), TIPO = ['man', 'woman'], CH = ['z_man', 'z_woman'], ENTRA = 60, SALE = 118;
/** Cuántos vecinos hay según el modo: en las misiones manda el guion. */
const DENSO = { horda: 1, historia: 0.5 }, VIVO = 0, MUERTO = 1, FUERA = 2;

export const Gentio = {
  initGentio(calles, lim) {
    let h = 90210; const R = () => { h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff; return h / 0x7fffffff; }, k = (DENSO[this.modo] ?? 1) * this.diff.horde ** 0.5, S = [], nav = this.nav, grupos = this.gentio = [];
    const libre = (x, z) => nav.inside(x, z) && !nav.block[nav.i(x, z)];
    const recto = (x, z, a, max) => { const dx = Math.sin(a), dz = Math.cos(a); let l = 0; while (l < max && libre(x + dx * (l + 1.4), z + dz * (l + 1.4))) l += 1; return l; };
    /** Un vecino: su tramo de calle, su paso y cuánto se queda parado en cada punta. */
    const vecino = (x, z, a, max) => {
      if (!libre(x, z) || Math.hypot(x - HQ.x, z - HQ.z) < (calles ? 92 : 78)) return false; let L = 0, s = a; if (max && R() < 0.8) { const l1 = recto(x, z, a, max * (0.4 + R() * 0.6)), l2 = recto(x, z, a + Math.PI, max * R() * 0.6), t = l1 + l2; if (t > 4) { x -= Math.sin(a) * l2; z -= Math.cos(a) * l2; L = t; } } else s = R() * TAU;
      const v = 0.62 + R() * 0.62, W = 2 + R() * R() * 26, t = 0.75 + R() * 0.5, w = R() - 0.5; S.push({ x, z, a: s, L, v, W, T: 2 * (L / v + W), f: R() * 900, c: R() < 0.55 ? 0 : 1, s: (0.92 + R() * 0.16) * SC, r: t * (1 + w * 0.2), g: t, b: t * (1 - w * 0.25), e: R(), m: R() }); return true;
    };
    const grupo = (x, z, r, n, f) => { const i0 = S.length; for (let i = 0, t = 0; i < n && t < n * 5; t++) if (f()) i++; if (S.length > i0) grupos.push({ x, z, r, i0, n: S.length - i0, v: S.length - i0, t: 0 }); }, U = (a, b) => a + R() * (b - a);
    // en un barrio de verdad van por sus calles: más gente cuanto más ancha, corrillos en los cruces y las plazas, y sobre todo alrededor de la base, que es donde se mira
    if (calles) {
      const M = lim || [HQ.x - 215, HQ.z - 215, HQ.x + 215, HQ.z + 215], T = []; let largo = 0; for (const v of calles) for (let i = 0; i + 1 < v.P.length; i += 7) { const [x, z] = v.P[i], q = v.P[Math.min(v.P.length - 1, i + 7)]; if (x < M[0] || z < M[1] || x > M[2] || z > M[3]) continue; const lejos = Math.hypot((x + q[0]) / 2 - HQ.x, (z + q[1]) / 2 - HQ.z), p = Math.min(2.2, 0.5 + v.w / 11) * (Math.min(v.P.length - 1 - i, 7) / 7) * (lejos < 130 ? 0.8 : lejos < 400 ? 3 : lejos < 560 ? 1.6 : 1); T.push([x, z, q, v.w, p]); largo += p; }
      const total = lim ? 11000 : 4200, u = Math.min(16, total * (this.diff.horde ** 0.5) / Math.max(1, largo)); for (const [x, z, q, w, p] of T) { const a = Math.atan2(q[0] - x, q[1] - z), l = Math.hypot(q[0] - x, q[1] - z), n = Math.round(u * p * (0.6 + R() * 0.8)), junto = R() < 0.22; grupo((x + q[0]) / 2, (z + q[1]) / 2, l / 2 + 24, n, () => { if (junto && R() < 0.7) { const e = R() * TAU, d = Math.sqrt(R()) * 8; return vecino(x + Math.cos(e) * d, z + Math.sin(e) * d, R() * TAU, 10); } const d = R() * l, o = (R() < 0.6 ? (R() < 0.5 ? -1 : 1) * (0.32 + R() * 0.3) : R() - 0.5) * w; return vecino(x + Math.sin(a) * d + Math.cos(a) * o, z + Math.cos(a) * d - Math.sin(a) * o, a + (R() < 0.5 ? Math.PI : 0) + U(-0.08, 0.08), 34); }); }
    } else {
    // en la ciudad caminan por aceras y calzadas, a veces en manada; unos pocos se quedan dentro de las manzanas
    for (const m of this.map.manzanas) { const mucho = ['plaza', 'renacer', 'cuarentena'].includes(m.kind) ? 1.6 : m.kind === 'casas' ? 0.7 : 1; const mx = m.x + (R() < 0.5 ? -35 : 35) + U(-4, 4), mz = m.z + U(-36, 36), gira = R() < 0.5, [cx, cz] = gira ? [mx, mz] : [m.x + mz - m.z, m.z + mx - m.x], na = R() < 0.6 ? 0.34 : 0; grupo(m.x, m.z, 48, Math.round((60 + R() * 24) * mucho * k), () => { if (R() < na) { const w = R() * TAU, d = Math.sqrt(R()) * 11; return vecino(cx + Math.cos(w) * d, cz + Math.sin(w) * d, (gira ? 0 : Math.PI / 2) + (R() < 0.5 ? Math.PI : 0) + U(-0.5, 0.5), 16); } if (R() < 0.8) { const e = R() * 4 | 0, u = U(-38, 38), v = 35 + U(-6, 6), [x, z, a] = [[m.x + u, m.z + v, Math.PI / 2], [m.x + u, m.z - v, Math.PI / 2], [m.x + v, m.z + u, 0], [m.x - v, m.z + u, 0]][e]; return vecino(x, z, a + (R() < 0.5 ? Math.PI : 0) + U(-0.05, 0.05), 38); } return vecino(m.x + U(-27, 27), m.z + U(-27, 27), R() * TAU, 14); }); }
    for (const [x, z, n] of PUEBLOS) grupo(x, z, 48, Math.round((14 + n * 2.4) * k), () => { const a = R() * TAU, d = Math.sqrt(R()) * 40; return vecino(x + Math.cos(a) * d, z + Math.sin(a) * d, R() * TAU, 20); });
    // casco viejo, alrededor de donde empieza todo
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = i * 58, z = j * 58; grupo(x, z, 44, Math.round((11 + R() * 7) * k), () => vecino(x + U(-29, 29), z + U(-29, 29), R() * TAU, 26)); }
    // caravanas a pie por las autopistas, más densas al acercarse a la ciudad
    for (const a of AUTOPISTAS) for (let i = 1; i < a.pts.length; i++) { const [x0, z0] = a.pts[i - 1], [x1, z1] = a.pts[i], l = Math.hypot(x1 - x0, z1 - z0), y = Math.atan2(x1 - x0, z1 - z0); for (let d = 25; d < l; d += 64) { const x = x0 + (x1 - x0) * d / l, z = z0 + (z1 - z0) * d / l, c = Math.hypot(x - CITY.x0, z - CITY.z0) < 700 ? 9 : 5; grupo(x, z, 40, Math.round((c + R() * 5) * k), () => vecino(x + U(-26, 26), z + U(-26, 26), y + (R() < 0.5 ? Math.PI : 0) + U(-0.3, 0.3), 34)); } }
    }
    this.vecL = S; this.vecE = new Uint8Array(S.length); this.vecT = 0; this.vecP = { x: 0, z: 0, a: 0, d: 0, anda: false };
    this.vecAn = CH.map((c) => { const q = A.char[c], de = (n) => (q.alt[n] || q.alt.idle).map((e) => q.clips[e]); return { walk: de('walk'), idle: de('idle') }; }); this.vecF = { fa: 0, fb: 0, mix: 0 };
  },
  /** El mismo gentío, repartido por las calles de un barrio real. */
  gentioCalles(calles, lim) { if (calles?.length) this.initGentio(calles, lim); },
  /** Dónde está el vecino `q` ahora mismo. */
  vecinoEn(q, t) {
    const P = this.vecP; let d = 0, a = q.a, anda = false; if (q.L) { const M = q.L / q.v, u = (t + q.f) % q.T; if (u < M) { d = u * q.v; anda = true; } else if (u < M + q.W) { d = q.L; a += Math.PI * Math.min(1, Math.max(0, (u - M - q.W + 1.6) / 1.6)); } else if (u < 2 * M + q.W) { d = q.L - (u - M - q.W) * q.v; a += Math.PI; anda = true; } else a += Math.PI * (1 + Math.min(1, Math.max(0, (u - q.T + 1.6) / 1.6))); }
    P.x = q.x + Math.sin(q.a) * d; P.z = q.z + Math.cos(q.a) * d; P.a = a; P.d = d; P.anda = anda; return P;
  },
  /** Saca del gentío al vecino `i`: a partir de aquí es un infectado como los demás. */
  encarna(b, i) {
    const q = this.vecL[i], P = this.vecinoEn(q, this.t), z = this.zed(TIPO[q.c], P.x, P.z, false); if (!z) return null; this.vecE[i] = FUERA; const C = this.vecAn[q.c], k = P.anda ? 'walk' : 'idle';
    if (this.rap) z.guarda = true; z.vec = i + 1; z.vecB = b; z.flojo = 0.55; z.hp = z.max = z.hp * 0.8; z.s = q.s; z.r = q.r; z.g = q.g; z.b = q.b; z.seed = q.e; z.yaw = P.a; z.dx = Math.sin(P.a); z.dz = Math.cos(P.a); z.wander = P.anda; z.sp = q.v / 0.4; z.an.sem = q.m; z.an.play(k, true, q.m * C[k].length | 0); z.an.t = P.anda ? (P.d / (z.an.cur.dist * q.s)) % 1 * z.an.cur.dur : (this.t + q.f) % z.an.cur.dur; z.an.step(0);
    const c = Math.max(0, Math.min(GN - 1, (z.x + HALF) / G | 0)) + GN * Math.max(0, Math.min(GN - 1, (z.z + HALF) / G | 0)), n = this.zeds.length - 1; z.c = c; this.used.push(c); this.next[n] = this.head[c]; this.head[c] = n; return z;
  },
  /** Algo gordo cae en (x, z): los vecinos de alrededor pasan a estar ahí de verdad para que les alcance. */
  alborota(x, z, r) { if (!this.gentio) return; const E = this.vecE; for (const b of this.gentio) { if (!b.v || Math.abs(b.x - x) > b.r + r || Math.abs(b.z - z) > b.r + r) continue; for (let i = b.i0; i < b.i0 + b.n; i++) { if (E[i]) continue; const P = this.vecinoEn(this.vecL[i], this.t); if ((P.x - x) ** 2 + (P.z - z) ** 2 < r * r) this.encarna(b, i); } } },
  caeVecino(q) { this.vecE[q.vec - 1] = MUERTO; q.vecB.v--; },
  /** Cada medio segundo: entran los que tienen a alguien cerca y vuelven a su calle los que ya no. */
  stepGentio(dt) {
    if (!this.gentio || (this.vecT -= dt) > 0) return; this.vecT = 0.4; const O = [], E = this.vecE, t = this.t; for (const s of this.squads) if (!isDeep(s.z)) O.push([s.x, s.z, Math.max(ENTRA, Math.min(88, (s.d.arty ? 0 : s.d.range || 0) + 14))]); if (this.hq.alive) O.push([this.hq.x, this.hq.z, 66]); for (const a of this.air) O.push([a.cx, a.cz, 44]);
    for (const b of this.gentio) {
      if (b.v < b.n * 0.75 && (b.t += 0.4) > 34) { b.t = 0; if (!O.some((o) => Math.abs(o[0] - b.x) < 190 && Math.abs(o[1] - b.z) < 190)) for (let i = b.i0; i < b.i0 + b.n; i++) if (E[i] === MUERTO) { E[i] = VIVO; b.v++; break; } }
      if (!b.v) continue; const C = O.filter((o) => Math.abs(o[0] - b.x) < b.r + o[2] && Math.abs(o[1] - b.z) < b.r + o[2]); if (!C.length) continue;
      for (let i = b.i0; i < b.i0 + b.n; i++) if (!E[i]) { const P = this.vecinoEn(this.vecL[i], t); if (C.some((o) => (P.x - o[0]) ** 2 + (P.z - o[1]) ** 2 < o[2] * o[2]) && !this.nav.block[this.nav.i(P.x, P.z)]) this.encarna(b, i); }
    }
    for (const q of this.zeds) { if (!q.vec || q.dead || q.busy > 0) continue; if (q.tgt || O.some((o) => (q.x - o[0]) ** 2 + (q.z - o[1]) ** 2 < SALE * SALE)) { q.solo = 0; continue; } if (this.lejos(q.x, q.z) < 8) continue; if (q.hunt && (q.solo = (q.solo || 0) + 0.4) < 10) continue; q.dead = true; E[q.vec - 1] = q.mask ? MUERTO : VIVO; if (q.mask) q.vecB.v--; }
  },
  /** Una zona sin vecinos: donde empieza una misión o se monta un campamento. */
  vaciaCalles(x, z, r) { if (!this.gentio) return; for (const b of this.gentio) if (Math.hypot(b.x - x, b.z - z) < b.r + r) for (let i = b.i0; i < b.i0 + b.n; i++) { const q = this.vecL[i], u = Math.max(0, Math.min(q.L, (x - q.x) * Math.sin(q.a) + (z - q.z) * Math.cos(q.a))); if (!this.vecE[i] && Math.hypot(q.x + Math.sin(q.a) * u - x, q.z + Math.cos(q.a) * u - z) < r) { this.vecE[i] = MUERTO; b.v--; } } },
  /** Cuántos vecinos hay alrededor de un punto, contando más los cercanos: para el murmullo de la ciudad. */
  gentioCerca(x, z, r) { let n = 0; if (this.gentio) for (const b of this.gentio) { if (!b.v) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < r + b.r) n += b.v * Math.min(1, r * r / (b.r * b.r)) * (1 - d / (r + b.r)); } return n; },
  guardaGentio() { return this.gentio.map((b) => b.v); },
  cargaGentio(L) { if (L?.length !== this.gentio.length) return; this.gentio.forEach((b, k) => { for (let i = b.i0; i < b.i0 + b.n && b.v > L[k]; i++) if (!this.vecE[i]) { this.vecE[i] = MUERTO; b.v--; } }); },
  dibujaGentio(C) {
    if (!this.gentio || isDeep(this.stage.target.z)) return; const st = this.stage, T = st.target, R = st.reach, t = this.t, E = this.vecE, F = this.vecF, nav = this.nav, salta = st.q === 'low' && st.reach > 190 ? 2 : 1, K = [C.z_man, C.z_woman];
    for (const b of this.gentio) { if (!b.v || Math.abs(b.x - T.x) > R + b.r || Math.abs(b.z - T.z) > R + b.r || !st.cabe(b.x, b.z, b.r + 3, 3)) continue;
      for (let i = b.i0; i < b.i0 + b.n; i += salta) { if (E[i]) continue; const q = this.vecL[i], P = this.vecinoEn(q, t); if (!st.cabe(P.x, P.z, 1.5, 3) || nav.block[nav.i(P.x, P.z)]) continue; const L = this.vecAn[q.c][P.anda ? 'walk' : 'idle'], c = L[q.m * L.length | 0], u = P.anda && c.dist ? (P.d / (c.dist * q.s)) % 1 : ((t + q.f) / c.dur) % 1, f = u * c.n, j = f | 0; F.fa = c.start + j % c.n; F.fb = c.start + (j + 1) % c.n; F.mix = f - j; K[q.c].push(P.x, 0, P.z, P.a, F, q.s, q.r, q.g, q.b, 0, 0, q.e); } }
  },
};
