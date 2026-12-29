// Al volante: quien juega conduce un vehículo con sus manos. Aquí solo está lo que cambia la partida (ruedas, torreta y disparo); la cámara y las teclas están en la interfaz.
import { rnd } from './azar.js'; import { BIOMES } from './biomes.js'; import { CASCO } from './cuerpos.js'; import { TREN, NORMAL } from './conduce.js';
const TAU = Math.PI * 2, hyp = Math.hypot, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const dif = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, turn = (a, b, k) => a + cl(dif(b, a), -k, k);
const ARMA = { apc: ['auto', 'cannon'], bradley: ['auto', 'cannon'], tank: ['mg', 'mg'] };
/** Lo que se puede conducir: vehículos nuestros con ruedas o cadenas, menos la artillería. */
export const conducible = (s) => !!s && s.veh && s.alive && !s.d.fixed && !s.d.air && !s.d.npc && !s.d.arty && !s.tren && !s.carril && !s.aboard;
export const Volante = {
  /** Coge o suelta el volante. */
  alVolante(s, on) { if (!s || (on && !conducible(s))) return false; if (!on) { s.man = null; return true; } this.override([s]); s.path = []; s.attack = null; s.auto = false; s.state = 'idle'; s.rev = 0; s.man = { av: 0, gi: 0, a: s.tyaw ?? s.yaw, D: 30, t: 0, n: 0 }; return true; },
  /** Lo que hacen las manos: acelerador, volante, hacia dónde apunta, a qué distancia y si dispara. */
  mandos(s, av, gi, a, D, t) { const m = s?.man; if (!m) return; m.av = cl(av, -1, 1); m.gi = cl(gi, -1, 1); m.a = a; m.D = cl(D, 4, 90); m.t = t ? 1 : 0; },
  ruedaMano(s, dt) {
    const d = s.d, m = s.man, [R, W] = TREN[s.type] || NORMAL, C = CASCO[s.type] || CASCO.technical, vm = d.speed * (s.gas <= 0 ? 0.25 : 1) * this.mod.speed * 1.45 * (this.nav.onRoad(s.x, s.z) ? 1.2 : BIOMES[s.bio || 'desierto'].veh) * this.bache(s); s.path.length = 0; s.v ||= 0;
    const q = m.av > 0 ? vm * m.av : m.av < 0 ? (s.v > 1.5 ? 0 : vm * 0.45 * m.av) : 0, dv = q - s.v, frena = dv * s.v < 0; s.v += cl(dv, -(frena ? (m.av ? 17 : 6) : 5.5) * dt, (frena ? 17 : 5.5) * dt); if (Math.abs(s.v) < 0.05 && !m.av) s.v = 0;
    const va = Math.abs(s.v); if (va < 0.1 && (R || !m.gi)) { s.speed = 0; s.gira = 0; return; } this.rueda(s, this.rodar(s, dt, -m.gi * W * (s.v < -0.4 ? -1 : 1) * (R ? Math.min(1, va / 3.5) : 1 - 0.35 * Math.min(1, va / 9)), R, C, 0)); this.marcha(s, dt);
  },
  /** Hasta dónde llega un disparo en línea recta antes de dar en una casa. */
  tope(x, z, a, D) { const S = Math.sin(a), C = Math.cos(a); for (let k = 3; k < D; k += 1.2) if (this.nav.tall[this.nav.i(x + S * k, z + C * k)]) return k; return D; },
  tiraMano(s, dt) {
    const d = s.d, m = s.man, M = this.mod; s.cd -= dt; if (d.cannon) s.gcd = (s.gcd ?? 1) - dt; s.targets = [];
    if (s.turret) { s.tyaw = turn(s.tyaw, m.a, dt * (d.turn ? 2.3 : 7)); const y = d.veh[2], r = s.tyaw - s.yaw; s.kick = Math.max(0, (s.kick || 0) - dt); s.turret.rotation.y = r; s.turret.position.set(y[0] - Math.sin(r) * s.kick * 0.9, y[1], y[2] - Math.cos(r) * s.kick * 0.9); }
    if (!m.t || d.unarmed || !d.muzzle || Math.abs(dif(m.a, s.tyaw)) > 0.3) return; const a = s.tyaw, S = Math.sin(a), C = Math.cos(a), R = this.range(s) * 1.25, D = this.tope(s.x, s.z, a, Math.min(m.D, R)), [mf, my] = d.muzzle;
    if (d.cannon && s.gcd <= 0) { s.gcd = d.cannon.cd * 0.8 / M.rate * (s.mun <= 0 ? 2.6 : 1); this.gastaV(s, d.rate * 4.5); this.tankShot(s, { x: s.x + S * Math.max(7, D), z: s.z + C * Math.max(7, D) }, a); if (s.sus) { const r = a - s.yaw; s.sus.P -= Math.cos(r) * 0.75; s.sus.R += Math.sin(r) * 0.75; } this.emit('canonazo', s); }
    if (s.cd > 0) return; s.cd = (s.mun <= 0 ? 3 : 1) / (d.rate * M.rate); this.gastaV(s); const f = d.cannon ? 2.2 : mf, x = s.x + S * (f - 1.1), z = s.z + C * (f - 1.1), [arma, son] = ARMA[s.type] || ['m2', 'hmg'];
    // el que esté en la línea de tiro, no hace falta clavar la cruz en él
    let q = null, mejor = 1e9; const L = this.tope(s.x, s.z, a, R); this.near(s.x + S * L / 2, s.z + C * L / 2, L / 2 + 2, (o) => { const al = (o.x - s.x) * S + (o.z - s.z) * C, la = Math.abs((o.x - s.x) * C - (o.z - s.z) * S); if (al < 2 || al > L || la > 1.1 + al * 0.035 + (o.d.heavy ? 1 : 0)) return; const w = al * 0.4 + la * 6 + Math.abs(al - D) * 0.25; if (w < mejor) { mejor = w; q = o; } }); for (const n of this.nests) if (!q && n.alive && hyp(n.x - s.x, n.z - s.z) < L + 4 && Math.abs(dif(Math.atan2(n.x - s.x, n.z - s.z), a)) < 0.16) q = n;
    if (q) this.shoot(s, null, q, x, my, z, d.splash ? 0.24 : 0.17); else { this.fx.tiro(arma, { x: x + S * 1.1, y: my, z: z + C * 1.1 }, { x: s.x + S * D + (rnd() - 0.5) * 1.6, y: 0.1, z: s.z + C * D + (rnd() - 0.5) * 1.6 }, { quien: d.cannon ? null : s, da: 'suelo' }); this.noise(x, z, 26); } this.sfx(son, s.x, s.z); if (!d.cannon) s.kick = 0.12;
  },
};
