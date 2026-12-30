// Movimiento visible de los cuerpos. La simulación solo dice «anda», «corre» o «apunta»; aquí se decide qué captura se ve, el paso avanza lo que
// de verdad se ha movido el cuerpo (los pies no patinan), las piernas siguen al rumbo mientras el tronco mira a otro lado, y los golpes, el
// retroceso, los arranques y las curvas inclinan el cuerpo. Nada de esto toca la partida: en cooperativo cada ordenador lo calcula para sí.
import { A } from './assets.js';
const TAU = Math.PI * 2, PI = Math.PI, cl = (v, a, b) => (v < a ? a : v > b ? b : v), lado = (a) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; }, fr = (v) => v - Math.floor(v), suave = (w) => w * w * (3 - 2 * w);
export const MOV = { dt: 0, n: 0, red: false };
/** Quien quiera oír los cuerpos: f(qué, cuerpo, x, z, pie, velocidad, escala). Solo los que están a menos de r metros de (x, z). */
export const OYE = { f: null, x: 0, z: 0, r: 0 };
/** Una vez por fotograma, antes de dibujar a nadie. */
export const cuadro = (dt, red = false) => { MOV.t = performance.now() / 1000; MOV.dt = Math.min(0.1, dt || 0); MOV.n++; MOV.red = red; };

/** Marchas de cada bando: según lo que pide la partida, qué movimiento se ve hasta cada velocidad (m/s a escala real). Manda la velocidad: quien está
    parado para la partida pero aún se desplaza sigue dando pasos, y al revés. */
const T = (a, v, ...r) => [[a, v], ...r, ['run', 99]], S0 = T('idle', 0.15, ['march', 2.1], ['jog', 3.95]), Z0 = T('idle', 0.12, ['roam', 1.02], ['walk', 2.15]), C0 = T('idle', 0.12, ['walk', 2], ['jog', 3.5]), V0 = T('idle', 0.12, ['walk', 2.1], ['jog', 3.5]);
const MARCHAS = {
  z: { idle: Z0, walk: Z0, run: T('idle', 0.12, ['roam', 0.8], ['walk', 1.75]) }, c: { idle: C0, walk: C0, run: T('idle', 0.12, ['walk', 1.8], ['jog', 3.5]) },
  s: { idle: S0, run: S0, march: S0, sneak: [['low', 0.2], ['sneak', 3], ['jog', 3.95], ['run', 99]], walk: [['fire', 0.15], ['walk', 99]], fire: [['fire', 0.45], ['walk', 3.4], ['run', 99]], kneel: [['kneel', 0.7], ['walk', 3.4], ['run', 99]], low: T('low', 0.45, ['sneak', 2.6], ['jog', 3.95]) },
  v: { idle: V0, walk: V0, run: T('idle', 0.12, ['walk', 1.7], ['jog', 3.4]), aimwalk: [['fire', 0.15], ['aimwalk', 99]], fire: [['fire', 0.4], ['aimwalk', 99]], sneak: [['low', 0.1], ['sneak', 99]], low: [['low', 0.4], ['sneak', 99]] },
}; MARCHAS.b = MARCHAS.s; MARCHAS.w = MARCHAS.v;
/** Quien apunta o va agachado tiene un paso para cada dirección: al frente, a su izquierda, hacia atrás y a su derecha. */
const LADOS = ['', 'I', 'A', 'D'], RUM = [0, PI / 2, PI, -PI / 2];
/** Con estos movimientos la vista ya está puesta: en la mira, en lo que se hace con las manos o en el suelo. */
const VISTA_PUESTA = /^(fire|kneel|prone|reload|throw|walk|sneak|aimwalk|attack|push|heal|work|mine|hurt|sleep|drag|low~2)/;
const PASO_GIRO = { idle: ['march', 'walk', 'roam'], fire: ['giro'] }, FIJOS = new Set(['prone', 'crawl', 'crawl_bite', 'hurt', 'sleep', 'getup', 'rise', 'fall', 'die_a', 'die_b', 'die_c', 'die_d', 'heal', 'work', 'mine', 'low', 'drag']);
const FUNDE = { attack: 0.13, bite: 0.14, hit: 0.08, push: 0.09, throw: 0.14, crawl_bite: 0.12, scream: 0.16, die_a: 0.16, die_b: 0.16, die_c: 0.18, die_d: 0.1, fall: 0.16, prone: 0.42, crawl: 0.4, low: 0.32, kneel: 0.3, hurt: 0.35, giro: 0.12, fire: 0.2, run: 0.3, jog: 0.3, walk: 0.3, march: 0.3, roam: 0.35, idle: 0.28, radio: 0.24 };

export class Cuerpo {
  constructor(c, sem) { this.k = c; this.sem = sem; this.n = -9; this.a = this.b = null; this.ta = this.tb = 0; this.w = 0; this.T = 0.2; this.g = ''; this.x = this.z = this.vx = this.vz = this.av = this.pl = this.tw = this.li = this.lf = this.hx = this.hz = this.ux = this.uz = this.va = 0; this.yaw = 0; this.atras = false; this.gira = false; this.fa = this.fb = this.mix = this.fc = this.fd = this.mix2 = 0; this.px = this.py = this.pz = 0; this.sec = 0; this.gb = ''; this.ko = this.oy = this.op = this.ol = this.wy = this.wp = this.wl = this.ay = this.ap = this.to = 0; this.ti = 0; this.tn = 8 + Math.random() * 14; }
  /** Cambia de equipo: mismo cuerpo y mismo instante, otra malla. */
  cambia(k) { const c = (o) => (o ? k.clips[o.name] || k.clips.idle : null); this.k = k; this.a = c(this.a); this.b = c(this.b); }
  /** Versión del movimiento que le toca a este individuo: la suya, pero entre las que van a su velocidad. */
  suya(g, v) {
    const L = this.k.alt[g]; if (!L) return null; if (L.length === 1) return this.k.clips[L[0]]; let m = null, mc = 1e9;
    for (let i = 0; i < L.length; i++) { const c = this.k.clips[L[i]], s = fr(this.sem * (13.7 + i * 7.31) + i * 0.618), k = (c.dist ? Math.abs(Math.log(c.dist / c.dur / Math.max(0.3, v))) * 1.6 : 0) + s * 0.6; if (k < mc) { mc = k; m = c; } } return m;
  }
  marcha(M, v) { let i = 0; for (; i < M.length - 1; i++) { const h = M[i][0] === this.gb ? 1.12 : i + 1 < M.length && M[i + 1][0] === this.gb ? 0.88 : 1; if (v < M[i][1] * h) break; } for (let j = i; j >= 0; j--) if (this.k.alt[M[j][0]]) return M[j][0]; return 'idle'; }
  pon(c, g, t) {
    const a = this.a; this.g = g; if (a === c) return; if (a) { if (!(this.w > 0.5 && this.b)) { this.b = a; this.tb = this.ta; } this.w = 1; this.T = FUNDE[g] || 0.22; } this.a = c;
    if (!c.loop) this.ta = t; else if (a && a.cic && c.cic) this.ta = (fr(this.ta * a.cic) + Math.floor(this.sem * c.cic)) / c.cic; else this.ta = c.cic ? Math.floor(this.sem * c.cic) / c.cic : fr(this.sem * 17.3 + this.x * 0.37);
  }
  /** an: estado de la simulación; x, z, yaw y s: dónde y con qué escala se dibuja. */
  ve(an, x, z, yaw, s) {
    if (an.fijo && this.quieto && this.n === MOV.n - 1) { this.n = MOV.n; return; } // un caído que ya no se mueve no cuesta nada
    this.s = s; const dt = MOV.dt, D = an.fijo ? 0 : dt, nuevo = this.n !== MOV.n - 1 || an.corta || Math.abs(x - this.x) + Math.abs(z - this.z) > 3; this.n = MOV.n; an.corta = false;
    let dx = 0, dz = 0; if (nuevo) { this.vx = this.vz = this.av = this.li = this.lf = this.va = this.tw = this.w = this.hx = this.hz = this.ux = this.uz = 0; an.ix = an.iz = an.rec = 0; this.pl = yaw; this.a = null; this.g = this.gb = ''; this.sec = 0; this.ko = this.oy = this.op = this.ol = this.wy = this.wp = this.wl = 0; } else { dx = x - this.x; dz = z - this.z; if (an.lx !== undefined && this.lx !== undefined) { dx -= an.lx - this.lx; dz -= an.lz - this.lz; } } this.lx = an.lx; this.lz = an.lz; // recién subido al tren aún no hay con qué comparar
    if (dt > 1e-4) { const f = Math.min(1, dt * 9); this.vx += (dx / dt - this.vx) * f; this.vz += (dz / dt - this.vz) * f; this.av += (lado(yaw - this.yaw) / dt * (nuevo ? 0 : 1) - this.av) * f; } this.x = x; this.z = z; this.yaw = yaw;
    const v = Math.hypot(this.vx, this.vz) / s, M = MARCHAS[this.k.bando]?.[an.clip], cur = an.cur, base = M ? this.marcha(M, v) : an.clip; let g = base, c; const radia = base === 'idle' && an.voz && an.habla > MOV.t && this.k.alt.radio;
    // giro en el sitio: los pies quedan plantados y, cuando ya no da más de sí la cintura, se recolocan con pasitos
    const fijo = FIJOS.has(g), anda = v > 0.3 && !fijo && cur.loop, z0 = this.k.zombie; let meta = 0;
    if (anda && this.k.alt[base + 'A']) { // pasos de lado y hacia atrás de verdad: la cadera solo corrige lo que falta hasta el rumbo exacto
      const d = lado(Math.atan2(this.vx, this.vz) - yaw); if (!(this.w > 0.3) && Math.abs(lado(d - RUM[this.sec])) > (this.gb === base ? 0.95 : 0.78)) this.sec = (Math.round(d / (PI / 2)) + 4) % 4;
      g = base + LADOS[this.sec]; meta = cl(lado(d - RUM[this.sec]), -0.85, 0.85); this.atras = false; this.tw += lado(meta - this.tw) * Math.min(1, dt * 8); this.pl = yaw + this.tw; this.gira = false;
    } else if (anda) { this.sec = 0; let d = lado(Math.atan2(this.vx, this.vz) - yaw); const lim = z0 ? 0.55 : 1.25; this.atras = !z0 && Math.abs(d) > (this.atras ? 1.35 : 1.85); if (this.atras) d = lado(d + PI); else if (z0 && Math.abs(d) > 1.6) d = 0; meta = cl(d, -lim, lim); this.tw += lado(meta - this.tw) * Math.min(1, dt * 9); this.pl = yaw + this.tw; this.gira = false; }
    else if (fijo || !cur.loop || g === 'kneel') { this.atras = false; const q = g === 'kneel' ? 0.6 : 0; if (q) { const d = lado(this.pl - yaw); this.pl = yaw + cl(d, -q, q); this.tw = lado(this.pl - yaw); } else { this.tw *= Math.exp(-dt * 10); this.pl = yaw + this.tw; } this.gira = false; }
    else { this.atras = false; let d = lado(this.pl - yaw); if (Math.abs(d) > (z0 ? 0.8 : 0.62)) this.gira = true; if (this.gira) { const p = Math.sign(d) * Math.min(Math.abs(d), dt * (3.2 + Math.abs(d) * 4)); this.pl -= p; d = lado(this.pl - yaw); if (Math.abs(d) < 0.04) this.gira = false; } d = cl(d, -1.3, 1.3); this.pl = yaw + d; this.tw = d; if (this.gira) for (const q of PASO_GIRO[g] || []) if (this.k.alt[q]) { g = q; break; } }
    if (radia && g === 'idle') g = 'radio';
    if (this.a && cur.loop && ((g === this.g && (M || this.a === cur)) || (this.a.loop && this.w > 0.25))) { c = this.a; g = this.g; } else { c = M || g !== an.clip ? this.suya(g, v) || cur : cur; this.gb = LADOS.includes(g.slice(base.length)) ? base : g; } if (c !== this.a) this.pon(c, g, an.t); this.g = g; this.relevo(c, g, dt); const antes = this.a, t0 = this.ta;
    // avance del ciclo: lo que se ha movido de verdad, medido en la dirección de las piernas
    const h = yaw + this.tw, d = (k) => (dx * Math.sin(h + (k.rum || 0)) + dz * Math.cos(h + (k.rum || 0))) / s, giro = this.gira ? dt * 0.9 : 0; this.ta = this.avanza(this.a, this.ta, d(this.a), D, giro, an);
    if (this.w > 0) { this.w -= dt / this.T; if (this.w <= 0) { this.w = 0; this.b = null; } else this.tb = this.avanza(this.b, this.tb, d(this.b), D, giro, null); }
    if (antes.ev && OYE.r && !nuevo && dt > 1e-4 && Math.abs(x - OYE.x) < OYE.r && Math.abs(z - OYE.z) < OYE.r) this.suena(antes, t0, this.ta, x, z, v);
    if (g !== this.gp) { this.gp = g; const p = z0 ? 0 : /^(prone|crawl|hurt)/.test(g) ? 2 : /^(kneel|low|sneak)/.test(g) ? 1 : 0; if (p !== this.pos && !nuevo && OYE.r && Math.abs(x - OYE.x) < OYE.r && Math.abs(z - OYE.z) < OYE.r) OYE.f?.('postura', this, x, z, 0, Math.abs(p - this.pos), s); this.pos = p; }
    this.marco(this.a, this.ta, 0); if (this.b) this.marco(this.b, this.tb, 1); this.peso = this.b ? suave(this.w) : 0;
    // inclinación por arranques, frenazos y curvas
    if (dt > 1e-4) { const R = h + (this.a.rum || 0), vf = (this.vx * Math.sin(R) + this.vz * Math.cos(R)) / s, af = cl((vf - this.va) / dt, -9, 9), q = anda ? 1 : 0.35, e = cl(af * 0.024 * q, -0.13, 0.17), C = this.sec ? Math.cos(this.a.rum || 0) : 1, S = this.sec ? Math.sin(this.a.rum || 0) : 0; this.va = vf; const k = Math.min(1, dt * 6); this.lf += (e * C - this.lf) * k; this.li += (cl(this.av * vf * 0.032 * q, -0.17, 0.17) + e * S - this.li) * k; }
    // golpes y retroceso: un muelle que dobla el tronco
    if (an.ix || an.iz || an.rec) { if (an.rec) this.ko = Math.min(1.35, this.ko + an.rec * 0.36); else { const q = Math.random() * 2 - 1; this.wy += q * 7; this.wp += 2 + Math.random() * 4; this.wl -= q * 5; } this.ux += (an.ix || 0) - Math.sin(yaw) * (an.rec || 0); this.uz += (an.iz || 0) - Math.cos(yaw) * (an.rec || 0); an.ix = an.iz = an.rec = 0; }
    if (this.hx || this.hz || this.ux || this.uz) { for (let i = 0, e = dt / 2; i < 2; i++) { this.ux += (-210 * this.hx - 15 * this.ux) * e; this.uz += (-210 * this.hz - 15 * this.uz) * e; this.hx = cl(this.hx + this.ux * e, -0.55, 0.55); this.hz = cl(this.hz + this.uz * e, -0.55, 0.55); } if (Math.abs(this.hx) + Math.abs(this.hz) < 2e-4 && Math.abs(this.ux) + Math.abs(this.uz) < 4e-3) this.hx = this.hz = this.ux = this.uz = 0; }
    const S = Math.sin(h), C = Math.cos(h); this.gx = this.hx * C - this.hz * S; this.gz = this.hx * S + this.hz * C; this.pivote(); this.quieto = !this.w && !this.hx && !this.hz && Math.abs(this.tw) + Math.abs(this.li) + Math.abs(this.lf) < 0.01;
  }
  /** Avisa de lo que ha tocado entre dos fotogramas: un pie en el suelo, el cuerpo que cae, el pico en la roca. */
  suena(c, a, b, x, z, v) {
    if (c.loop) { let d = b - a; if (d > 0.5) d -= 1; else if (d < -0.5) d += 1; if (Math.abs(d) < 1e-6 || (this.w > 0.6 && this.b?.ev)) return; for (const [t, que, pie] of c.ev) if (d > 0 ? fr(t - a) > 0 && fr(t - a) <= d : fr(a - t) > 0 && fr(a - t) <= -d) OYE.f?.(que, this, x, z, pie, v, this.s); }
    else for (const [t, que, pie] of c.ev) if (t > a && t <= b) OYE.f?.(que, this, x, z, pie, v, this.s);
  }
  /** Nadie espera siempre en la misma postura: cada tanto cambia el peso de pierna, mira a otro lado o se cruza de brazos. */
  relevo(c, g, dt) {
    if (g !== 'idle' || !c.loop) { this.ti = 0; return; } if ((this.ti += dt) < this.tn || this.w) return; this.ti = 0; this.tn = 8 + Math.random() * 16; const L = this.k.alt.idle, o = this.k.clips[L[Math.random() * L.length | 0]];
    if (o && o !== c) { this.pon(o, g, 0); this.T = 0.9; }
  }
  /** Hacia dónde va la cabeza: lo que tenga entre manos («an.ojo»), y si no hay nada, ojeadas alrededor. Va con un muelle: firme en las personas, flojo en los infectados. Las bestias apenas tienen cuello: giran poco la cabeza y miran a su presa desde arriba. */
  mira(an, x, y, z, yaw, mask) {
    const dt = MOV.dt, zo = this.k.zombie, bes = this.k.bicho ? 0.36 : 1; if (this.ko) { this.ko *= Math.exp(-dt * 15); if (this.ko < 0.01) this.ko = 0; }
    let ty = 0, tp = 0, tl = 0; const o = an.ojo, c = this.a.name, puede = !an.fijo && !(mask & 8) && !(zo ? !this.a.loop || /^crawl/.test(c) : VISTA_PUESTA.test(c) || !this.a.loop);
    if (puede && o && !o.dead) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), a = lado(Math.atan2(dx, dz) - yaw); if (d > 0.4 && d < 60 && Math.abs(a) < 2.3) { ty = cl(a, -0.88 * bes, 0.88 * bes); tp = cl(Math.atan2((o.y || 0) - y - (o.down || o.crawl ? 1.5 : 0) - (bes < 1 ? 1.1 : 0), d), -0.5, 0.45); } }
    else if (puede) { if ((this.to -= dt) <= 0) { const q = Math.random(); this.to = (zo ? 1.6 : 1) * (0.8 + Math.random() * 3.4); this.ay = q < 0.4 ? 0 : (Math.random() * 2 - 1) * (zo ? 0.5 : 0.85) * bes; this.ap = q < 0.4 ? 0 : (Math.random() - 0.6) * 0.3; } ty = this.ay; tp = this.ap; if (zo) tl = this.ay * 0.35; }
    if (dt < 1e-4) return; const K = zo ? 38 : 85, F = zo ? 6.5 : 16, e = dt / 2; for (let i = 0; i < 2; i++) { this.wy += (K * (ty - this.oy) - F * this.wy) * e; this.wp += (K * (tp - this.op) - F * this.wp) * e; this.wl += (K * (tl - this.ol) - F * this.wl) * e; this.oy = cl(this.oy + this.wy * e, -1, 1); this.op = cl(this.op + this.wp * e, -0.6, 0.6); this.ol = cl(this.ol + this.wl * e, -0.6, 0.6); }
  }
  avanza(c, t, d, dt, giro, an) {
    if (!c.loop) { if (!an) return Math.min(c.dur, t + dt); if (!MOV.red) return Math.min(an.t, c.dur); t += dt * an.speed; const e = an.t - t; return cl(Math.abs(e) > 0.12 ? an.t : t + e * 0.15, 0, c.dur); }
    if (c.dist) { const m = c.dist, q = cl(d, -0.075 * m / c.dur * 2, 0.075 * m / c.dur * 2); return fr(t + q / m + giro / c.dur); } return fr(t + dt * (0.9 + this.sem * 0.2) / c.dur);
  }
  marco(c, t, b) { let f = c.loop ? t * c.n : t / c.dur * (c.n - 1); const i = Math.min(c.n - 1, Math.floor(f)), j = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1); f -= i; if (b) { this.fc = c.start + i; this.fd = c.start + j; this.mix2 = f; } else { this.fa = c.start + i; this.fb = c.start + j; this.mix = f; } }
  /** Cintura en el fotograma que se ve: el eje sobre el que gira el tronco. */
  pivote() { const M = this.k.mat, o = (this.fa * 16 + 1) * 12, J = this.k.J[1], r = (k) => (M[o + k] * J[0] + M[o + k + 1] * J[1] + M[o + k + 2] * J[2]) / 32767 + M[o + k + 3] / 4096; this.px = r(0); this.py = r(4); this.pz = r(8); }
}
