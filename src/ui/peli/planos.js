// Los planos de la Película: a quién se puede filmar y cómo se coloca la cámara en cada uno.
import { jointAt, BONE } from '../../engine/crowd.js'; import { A } from '../../engine/assets.js'; import { cl } from './util.js';
const TAU = Math.PI * 2, hyp = Math.hypot, S = Math.sin, C = Math.cos, ease = (k) => k * k * (3 - 2 * k);
export const giro = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
const SC = 1.42;

/** Alguien o algo a lo que mira la cámara, con su sitio ya suavizado. k: sold, band, zed, gente, veh, aire, misil o sitio. */
export class Sujeto {
  constructor(g, k, o, s) { this.g = g; this.k = k; this.o = o; this.s = s || null; this.x = this.z = this.y = 0; this.yaw = this.rumbo = 0; this.vel = 0; this.H = this.alto(); this.lee(0); }
  alto() { const { k, o } = this; if (k === 'zed') return (A.char[o.d.ch]?.height || 1.75) * o.s; if (k === 'veh') return 2.6 + (o.d.radius || 2) * 0.35; if (k === 'aire') return 3.6; if (k === 'misil') return 2; if (k === 'sitio') return o.h || 8; return 1.78 * SC; }
  get vivo() { const { k, o, s } = this; return k === 'sitio' || (k === 'misil' ? !o.done : k === 'zed' || k === 'band' ? !o.dead : k === 'veh' || k === 'aire' ? o.alive : s ? s.alive && s.members.includes(o) && !o.inside && o.st !== 'down' : true); }
  get persona() { return /^(sold|band|zed|gente)$/.test(this.k); }
  get tipo() { return this.o.d?.ch || this.o.ch || this.s?.d.ch; }
  /** A quién ataca: { x, z }. */
  get blanco() { const { k, o, s } = this, T = k === 'zed' || k === 'band' ? o.tgt : k === 'sold' ? o.tgt : o.targets?.[0]; if (!T) return null; const q = T.m || T.q || T.o || T; if (q.dead || !(q.x || T.x)) return null; return { x: q.x ?? T.x, z: q.z ?? T.z, y: q.y || 0, o: q }; }
  get nombre() { const { k, o, s } = this; return k === 'sold' ? o.name : k === 'band' ? o.d.name : k === 'zed' ? o.d.name || 'Infectado' : k === 'gente' ? o.name || s?.d.name || 'Superviviente' : k === 'sitio' ? o.name : o.d?.name || 'Misil'; }
  lee(dt) {
    const { k, o } = this; const x = o.x, z = o.z, y = k === 'aire' ? o.alt || 0 : k === 'misil' ? o.y : (o.y || 0), yw = k === 'sitio' ? 0 : k === 'misil' ? Math.atan2(o.vx || 1e-6, o.vz || 1) : o.yaw || 0;
    if (!dt) { this.x = x; this.y = y; this.z = z; this.yaw = this.rumbo = yw; return this; } const f = 1 - Math.exp(-dt * (this.persona ? 11 : 16)), ox = this.x, oz = this.z; this.x += (x - ox) * f; this.y += (y - this.y) * f; this.z += (z - oz) * f; const v = hyp(this.x - ox, this.z - oz) / dt; this.vel += (v - this.vel) * Math.min(1, dt * 4); this.yaw = giro(this.yaw, yw, 1 - Math.exp(-dt * 6)); this.rumbo = giro(this.rumbo, v > 0.5 ? Math.atan2(this.x - ox, this.z - oz) : yw, 1 - Math.exp(-dt * 2.6)); return this;
  }
  /** Sitio de una articulación tal y como se está dibujando. */
  hueso(b) { const { o } = this, an = o.an, V = an?.vis || an; if (!an || !A.char[this.tipo]) return [o.x, (o.y || 0) + this.H * 0.86, o.z]; return jointAt(this.tipo, V, BONE[b], o.x, o.y || 0, o.z, (o.yaw || 0) + (an.vis?.tw || 0), this.k === 'zed' ? o.s : SC); }
}

/** Coloca la cámara a la distancia d del punto p, con acimut az y elevación el. */
const orb = (v, x, y, z, az, el, d) => { v.x = x + S(az) * C(el) * d; v.y = y + S(el) * d; v.z = z + C(az) * C(el) * d; v.tx = x; v.ty = y; v.tz = z; };
const luego = (v, x, y, z) => { v.tx = x; v.ty = y; v.tz = z; };
const TODOS = ['sold', 'band', 'zed', 'gente'], MOV = [...TODOS, 'veh'];
/**
 * esc: tamaño del plano, de 0 (primer plano) a 3 (panorámica); para: a quién sirve; dur: cuánto dura; pega: que se note más en combate;
 * v: valores fijos de la cámara; f(c, v): la coloca. c: sujeto S, tiempo t, azar r. quieta: la cámara no se mueve, así que si la tapan se corta.
 */
export const PLANOS = {
  hombro: { n: 'Al hombro', esc: 1, para: MOV, dur: [5, 8], pega: 2, v: { fov: 54, R: 210, S: 50 }, f: (c, v) => { const q = c.S, H = q.H, a = q.yaw, veh = q.k === 'veh', d = veh ? 8.5 : H * 1.2, l = veh ? 0 : H * 0.38 * c.r.lado; v.x = q.x - S(a) * d + C(a) * l; v.z = q.z - C(a) * d - S(a) * l; v.y = q.y + H * (veh ? 1.5 : 1.02); luego(v, q.x + S(a) * H * 5 + C(a) * l * 0.6, q.y + H * 0.72, q.z + C(a) * H * 5 - S(a) * l * 0.6); } },
  frente: { n: 'De frente', esc: 1, para: MOV, dur: [4, 7], pega: 1, v: { fov: 40, dof: 1.1, R: 200, S: 46 }, f: (c, v) => { const q = c.S, H = q.H, a = q.rumbo + 0.22 * c.r.lado, d = q.k === 'veh' ? 10 : H * 2.1; v.x = q.x + S(a) * d; v.z = q.z + C(a) * d; v.y = q.y + H * 0.66; luego(v, q.x, q.y + H * 0.68, q.z); v.foco = d; } },
  cara: { n: 'Primer plano', esc: 0, para: TODOS, dur: [3, 5], pega: 1, v: { fov: 21, dof: 2.6, R: 180, S: 34 }, f: (c, v) => { const q = c.S, H = q.H, a = q.yaw + 0.55 * c.r.lado + S(c.t * 0.3) * 0.08, h = q.hueso('head'), M = c.m, f = c.dt ? 1 - Math.exp(-c.dt * 5) : 1; M.h = M.h ? M.h.map((u, i) => u + (h[i] - u) * f) : h; const d = H * 1.9; v.x = M.h[0] + S(a) * d; v.y = M.h[1] + 0.1; v.z = M.h[2] + C(a) * d; luego(v, M.h[0], M.h[1] + H * 0.02, M.h[2]); v.foco = d; } },
  orbita: { n: 'Órbita', esc: 1, para: [...MOV, 'aire'], dur: [5, 8], pega: 1, v: { fov: 44, dof: 0.6, R: 220, S: 50 }, f: (c, v) => { const q = c.S, H = q.H, d = q.persona ? H * 2.7 : H * 3.6; orb(v, q.x, q.y + H * 0.6, q.z, c.r.a + c.t * 0.24 * c.r.lado, 0.16 + 0.06 * S(c.t * 0.4), d); v.foco = d; } },
  travelling: { n: 'Travelling', esc: 2, para: MOV, dur: [5, 8], pega: 1, v: { fov: 36, dof: 0.6, R: 220, S: 54 }, f: (c, v) => { const q = c.S, H = q.H, a = q.rumbo + Math.PI / 2 * c.r.lado, d = q.persona ? H * 3.3 : 15, u = (0.5 - c.t / 7) * H * 1.5; v.x = q.x + S(a) * d + S(q.rumbo) * u; v.z = q.z + C(a) * d + C(q.rumbo) * u; v.y = q.y + H * 0.55; luego(v, q.x + S(q.rumbo) * H * 0.4, q.y + H * 0.56, q.z + C(q.rumbo) * H * 0.4); v.foco = d; } },
  botas: { n: 'A ras de suelo', esc: 0, para: MOV, dur: [3.5, 5.5], pega: 2, v: { fov: 56, dof: 0.8, R: 190, S: 44 }, f: (c, v) => { const q = c.S, H = q.H, a = q.rumbo + 2.5 * c.r.lado, d = q.persona ? H * 1.1 : 6.5; v.x = q.x + S(a) * d; v.z = q.z + C(a) * d; v.y = q.y + 0.34; luego(v, q.x + S(q.rumbo) * H * 0.6, q.y + H * 0.42, q.z + C(q.rumbo) * H * 0.6); v.foco = d; } },
  contrapicado: { n: 'Desde abajo', esc: 1, para: [...MOV, 'aire'], dur: [4, 6.5], pega: 2, quieta: true, v: { fov: 58, R: 220, S: 46 }, f: (c, v) => { const q = c.S, H = q.H, M = c.m; if (M.x === undefined) { const u = Math.min(9, q.vel * 2.6) + H * 0.9, l = H * 0.75 * c.r.lado; M.x = q.x + S(q.rumbo) * u + C(q.rumbo) * l; M.z = q.z + C(q.rumbo) * u - S(q.rumbo) * l; if (q.k === 'aire') { M.x = q.x + S(c.r.a) * 16; M.z = q.z + C(c.r.a) * 16; } } v.x = M.x; v.z = M.z; v.y = 0.4; luego(v, q.x, q.y + H * 0.66, q.z); } },
  cenital: { n: 'Desde arriba', esc: 2, para: [...MOV, 'sitio'], dur: [4, 6.5], pega: 1, v: { fov: 42, R: 180, S: 50 }, f: (c, v) => { const q = c.S, h = (q.persona ? 18 : 34) * (1 + c.t * 0.02), a = c.r.a + c.t * 0.06 * c.r.lado; v.x = q.x + S(a) * 0.35; v.z = q.z + C(a) * 0.35; v.y = q.y + h; luego(v, q.x, q.y, q.z); } },
  dron: { n: 'Dron', esc: 2, para: [...MOV, 'aire', 'sitio'], dur: [6, 10], pega: 1, v: { fov: 46, R: 330, S: 84 }, f: (c, v) => { const q = c.S, d = (q.k === 'sitio' ? 62 : 27) * (1 - 0.12 * ease(cl(c.t / 9))); orb(v, q.x, q.y + 1.5, q.z, c.r.a + c.t * 0.07 * c.r.lado, 0.52, d); } },
  horda: { n: 'La horda', esc: 3, para: ['zed'], dur: [5, 9], pega: 2, v: { fov: 50, R: 340, S: 90 }, f: (c, v) => { const q = c.S, a = q.rumbo + 0.35 * c.r.lado, d = 25; v.x = q.x + S(a) * d; v.z = q.z + C(a) * d; v.y = 5.5 + 5 * ease(cl(c.t / 8)); luego(v, q.x - S(q.rumbo) * 9, 1.6, q.z - C(q.rumbo) * 9); } },
  paisaje: { n: 'Panorámica', esc: 3, para: ['sitio', 'veh'], dur: [6, 9], pega: 0, v: { fov: 34, R: 620, S: 170 }, f: (c, v) => { const q = c.S; orb(v, q.x, q.y + 5, q.z, c.r.a + (c.t - 4) * 0.028 * c.r.lado, 0.2, 128); } },
  misil: { n: 'Con el misil', esc: 2, para: ['misil'], dur: [3, 12], pega: 9, v: { fov: 58, R: 460, S: 90 }, f: (c, v) => { const o = c.S.o, M = c.m, p = [o.x, o.y, o.z], b = M.p && c.dt ? p.map((u, i) => (u - M.p[i]) / c.dt) : [0, 20, 0.01]; M.p = p; M.d ||= [0, 1, 0]; const l = hyp(...b) || 1; M.d = M.d.map((u, i) => u + (b[i] / l - u) * Math.min(1, c.dt * 5)); v.x = p[0] - M.d[0] * 13 + 2.4; v.y = Math.max(1, p[1] - M.d[1] * 13 + 1.6); v.z = p[2] - M.d[2] * 13 + 2.4; luego(v, p[0] + M.d[0] * 8, Math.max(0, p[1] + M.d[1] * 8), p[2] + M.d[2] * 8); } },
};
/** Temblor de cámara al hombro, en radianes y metros. */
export const mano = (v, t, k) => { const a = (f, p) => S(t * f + p) * 0.6 + S(t * f * 2.3 + p * 1.7) * 0.4, d = hyp(v.tx - v.x, v.ty - v.y, v.tz - v.z) || 1; v.tx += a(0.9, 1) * k * d; v.ty += a(1.1, 4) * k * d * 0.8; v.tz += a(0.8, 7) * k * d; v.giro = (v.giro || 0) + a(0.7, 2) * k * 0.7; };
