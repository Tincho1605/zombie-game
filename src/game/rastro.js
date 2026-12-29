// El entorno acusa a quien pasa: pisadas, rodadas, vegetación que se aparta o se aplasta, árboles que derriban los blindados, barro, nieve en polvo y vaho.
import { rnd, vista } from './azar.js'; import { biomeAt } from './biomes.js'; import { HUELLA } from '../engine/huellas.js';
const hyp = Math.hypot, H = HUELLA, SC = 1.42;
/** Cuánto marca cada suelo y a qué ritmo se borra (parte por segundo). */
const SUELO = { nieve: { bota: 0.85, rueda: 0.78, borra: 1 / 420 }, desierto: { bota: 0.66, rueda: 0.6, borra: 1 / 300 }, selva: { bota: 0.6, rueda: 0.7, borra: 1 / 560 }, valle: { bota: 0.42, rueda: 0.6, borra: 1 / 520 }, ciudad: { bota: 0.2, rueda: 0.26, borra: 1 / 260 }, bajo: { bota: 0.25, rueda: 0.2, borra: 1 / 900 } };
/** Rodadura de cada vehículo: oruga o rueda, media vía, ancho de banda y peso. */
const RODAR = { tank: ['oruga', 1.38, 0.66, 1.25], bradley: ['oruga', 1.22, 0.56, 1.1], excava: ['oruga', 1.36, 0.6, 1.2], paladin: ['oruga', 1.24, 0.56, 1.1], apc: ['rueda', 1.12, 0.42, 1], mlrs: ['rueda', 1.05, 0.40, 0.95], tel: ['rueda', 1.2, 0.46, 1.1], truck: ['rueda', 1.0, 0.38, 0.9], dumper: ['rueda', 1.05, 0.44, 1] }, LIGERO = ['rueda', 0.86, 0.32, 0.8];
const PLANTAS = ['bush', 'fern', 'broad', 'tuft'];

export const Rastro = {
  initRastro() { this.doblan = new Map(); this.caen = []; this.rT = 0; this.vT = 0; },
  /** Alta de una marca si cae sobre terreno natural; `far` la deja ver desde lejos. */
  marca(kind, x, z, a, len, wid, k, ph, far) { this.ground.huellas?.pon(H[kind], x, z, a, len, wid, k, ph, far); },
  /** Dos bandas por detrás de un vehículo desde donde se marcó por última vez. */
  rodada(o, x, z, yaw, type, v) {
    const dx = x - (o.rx ?? x), dz = z - (o.rz ?? z), D = hyp(dx, dz); if (o.rx === undefined || D > 7) { o.rx = x; o.rz = z; return; } if (D < 0.9) return;
    const [kind, half, wid, w] = RODAR[type] || LIGERO, a = Math.atan2(dx, dz), S = SUELO[biomeAt(x, z)], k = S.rueda * w, mx = (x + o.rx) / 2, mz = (z + o.rz) / 2, ca = Math.cos(a), sa = Math.sin(a); o.rs = ((o.rs || 0) + D) % 90;
    for (const s of [-half, half]) this.marca(kind, mx + ca * s, mz - sa * s, a, D, wid, k, o.rs - D / 2, true); o.rx = x; o.rz = z;
    if (kind === 'rueda' && w >= 0.9 && o.rs > 0) for (const s of [-half, half]) this.marca(kind, mx + ca * (s + 0.03), mz - sa * (s + 0.03), a, D, wid * 0.92, k * 0.3, o.rs + 0.1, false);
    const b = biomeAt(x, z); if (v > 3.5 && this.stage.onScreen(x, z, 1.1) && vista() < 0.5) { const s = vista() < 0.5 ? -half : half, X = x - sa * 1.6 + ca * s, Z = z - ca * 1.6 - sa * s; if (b === 'selva' || b === 'valle') for (let i = 0; i < 2; i++) this.fx.chunk(X, 0.3, Z, 0.05 + vista() * 0.07, -sa * v * 0.4 + (vista() - 0.5) * 2, 2 + vista() * 2.4, -ca * v * 0.4 + (vista() - 0.5) * 2); else if (b === 'nieve') this.fx.puff(X, 0.3, Z, { r: 0.92, g: 0.96, b: 1.05, al: 0.5, s0: 0.4, s1: 1.7, life: 0.7, vx: -sa * v * 0.25, vz: -ca * v * 0.25, vy: 1.4, drag: 2.2 }); }
  },
  /** Una pisada cada zancada, alternando pie. Quien viene de pisar sangre la va dejando. */
  pisada(m, x, z, paso, len, wid, k, kind = 'bota', far = false) {
    const dx = x - (m.hx ?? x), dz = z - (m.hz ?? z), D = hyp(dx, dz); if (m.hx === undefined || D > 5) { m.hx = x; m.hz = z; return; } if (D < paso) return;
    const a = Math.atan2(dx, dz), s = (m.pie = -(m.pie || 1)) * 0.13, ca = Math.cos(a), sa = Math.sin(a); this.marca(kind, x + ca * s, z - sa * s, a + s * 0.7 + (vista() - 0.5) * 0.12, len, wid, k, vista() * 9, far); if (m.roja > 0) { this.marca('sangre', x + ca * s, z - sa * s, a, len, wid, m.roja); m.roja -= 0.09; } m.hx = x; m.hz = z; return true;
  },
  stepRastro(dt) {
    const G = this.ground.huellas; if (!G) return; const cam = this.stage.target, R = Math.min(120, this.stage.reach); G.rate = SUELO[biomeAt(cam.x, cam.z)].borra * (this.stormOn && biomeAt(cam.x, cam.z) === 'desierto' ? 5 : 1);
    for (const s of this.squads) {
      if (!s.alive) continue; if (s.veh) { if (s.d.fixed) continue; if (s.d.air) { this.soplo(s, dt); continue; } this.rodada(s, s.x, s.z, s.yaw, s.type, s.v || 0); if ((s.v || 0) > 1) this.arrolla(s, dt); continue; }
      const k = SUELO[s.bio || biomeAt(s.x, s.z)]?.bota || 0.3; for (const m of s.members) { if (m.inside || m.y > 0.4 || Math.abs(m.x - cam.x) > R + 40 || Math.abs(m.z - cam.z) > R + 40) { m.hx = undefined; continue; } const c = m.an?.clip; if (c === 'crawl' || m.st === 'down') { this.pisada(m, m.x, m.z, 0.7, 0.9, 0.6, k * 0.7, 'repta', true); continue; } if (this.pisada(m, m.x, m.z, c === 'run' ? 1.05 : 0.72, 0.46, 0.21, k) && !m.roja && this.charco(m.x, m.z)) m.roja = 0.8; }
    }
    let n = 0; for (const q of this.zeds) {
      if (q.dead || q.off || q.y > 0.3) continue; if (q.d.veh) { this.rodada(q, q.x, q.z, q.yaw, 'raider', q.sp || 6); continue; } const k = SUELO[q.bio || 'desierto']?.bota || 0.3, s = q.s / SC; if (n > 14) continue;
      if (q.crawl) { if (this.pisada(q, q.x, q.z, 0.8, 1.0, 0.62 * s, k * 0.8, 'repta', true)) { n++; if (vista() < 0.5) this.marca('sangre', q.x, q.z, q.yaw, 1.1, 0.4, 0.5); } } else if (q.d.heavy) { if (this.pisada(q, q.x, q.z, 1.5, 1.0 * s ** 0.5, 0.5 * s ** 0.5, Math.min(1, k * 1.7), 'bota', true)) { n++; if (this.stage.onScreen(q.x, q.z)) this.fx.dust(q.x, q.z, 1, 0.8); } } else if (this.pisada(q, q.x, q.z, 1.1, q.d.bandit ? 0.46 : 0.62, 0.21, k * 0.85, q.d.bandit || vista() < 0.4 ? 'bota' : 'arrastre')) n++;
    }
    this.rT -= dt; if (this.rT <= 0) { this.rT = 0.12; this.aparta(); } if (this.doblan.size) this.recobra(dt); if (this.caen.length) this.stepCaen(dt); this.vaho(dt);
  },
  /** ¿Hay sangre fresca bajo este punto? Solo mira las últimas manchas. */
  charco(x, z) { const D = this.ground.decals.blood, n = Math.min(D.i, 60), a = D.a.array; for (let j = 1; j <= n; j++) { const i = ((D.i - j) % D.max) * 4; if (Math.abs(a[i] - x) < a[i + 2] * 0.22 && Math.abs(a[i + 1] - z) < a[i + 2] * 0.22) return true; } return false; },
  /** El rotor barre el suelo: hierba peinada, polvo o nieve en corona. */
  soplo(s, dt) { if (s.alt > 6 || s.alt < 0.05 || !s.d.air) return; s.sop = (s.sop || 0) - dt; if (s.sop > 0) return; s.sop = 0.22; if (!this.stage.onScreen(s.x, s.z, 1.2)) return; this.marca('hierba', s.x, s.z, 0, 15, 15, 0.09, 0, true); const b = biomeAt(s.x, s.z), c = b === 'nieve' ? [0.95, 0.98, 1.06] : b === 'desierto' ? [0.86, 0.68, 0.46] : [0.52, 0.47, 0.38]; for (let i = 0; i < 5; i++) { const a = vista() * 6.28, r = 4 + vista() * 2; this.fx.puff(s.x + Math.cos(a) * r, 0.4, s.z + Math.sin(a) * r, { r: c[0], g: c[1], b: c[2], al: 0.42, s0: 1.2, s1: 4.6, life: 1.1, vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, vy: 0.7, drag: 1.7 }); } this.agita(s.x, s.z, 9, null, 0.5); },
  /** Matas dentro de un radio: se doblan (pisadas) o quedan aplastadas (ruedas). */
  agita(x, z, r, plano, k = 0.45) {
    for (const n of PLANTAS) { const P = this.map.pool[n]; P?.cerca(x, z, r, (i, px, pz) => { const id = n + i, e = this.doblan.get(id); if (e?.plano && !plano) return; const a = Math.atan2(px - x, pz - z); if (e) { e.a = a; e.t = plano ? 60 : 1.6; e.k = plano ? 1.25 : k; e.plano ||= plano; } else this.doblan.set(id, { P, i, a, k: plano ? 1.25 : k, c: 0, t: plano ? 60 : 1.6, plano, m: P.all.slice(i * 16, i * 16 + 16) }); }); }
  },
  aparta() { let n = 0; for (const s of this.squads) if (s.alive && !s.veh && this.stage.onScreen(s.x, s.z, 1.1)) for (const m of s.members) if (!m.inside && m.y < 0.4 && m.hx !== undefined && n++ < 40) this.agita(m.x, m.z, 0.9); for (const q of this.zeds) if (!q.dead && !q.off && n < 90 && this.stage.onScreen(q.x, q.z, 1.05)) { n++; this.agita(q.x, q.z, q.d.r + 0.5, q.d.heavy); } },
  recobra(dt) {
    const o = this._dob ||= { v: [0, 0, 0] }; for (const [id, e] of this.doblan) { e.t -= dt; const goal = e.t > 0 ? e.k : 0; e.c += (goal - e.c) * Math.min(1, dt * (goal > e.c ? 12 : e.plano ? 0.25 : 3)); if (e.t <= 0 && e.c < 0.02) { e.P.all.set(e.m, e.i * 16); e.P.dirty = true; this.doblan.delete(id); continue; } if (Math.abs(e.c - (e.u ?? -1)) < 0.004) continue; e.u = e.c; e.P.dobla(e.i, e.m, Math.sin(e.a), Math.cos(e.a), e.c); }
  },
  /** Un vehículo aplasta las matas y, si pesa, tumba árboles, postes y puestos. */
  arrolla(s, dt) {
    s.arr = (s.arr || 0) - dt; if (s.arr > 0) return; s.arr = 0.1; const d = s.d, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), X = s.x + fx * d.radius * 0.8, Z = s.z + fz * d.radius * 0.8, heavy = !!RODAR[s.type] && (RODAR[s.type][3] >= 1); if (this.stage.onScreen(s.x, s.z, 1.2)) this.agita(X, Z, d.radius * 0.75 + 0.5, true);
    this.map.propsNear(X, Z, d.radius * 0.8 + 0.5, (p) => { if (p.kind === 'palm') { if (heavy) { this.tumba(p, fx, fz); s.v *= 0.8; } else if (!p.zar || this.t - p.zar > 1) { p.zar = this.t; s.v *= 0.72; this.sfx('crush', p.x, p.z, { v: 0.35 }); if (this.stage.onScreen(p.x, p.z)) for (let i = 0; i < 4; i++) this.hojas(p.x, p.z, p); } } else if (p.kind !== 'car' && p.kind !== 'car_wreck' && heavy && !p.id) this.breakProp(p, s.x, s.z, 3); });
  },
  hojas(x, z, p) { const b = biomeAt(x, z), c = b === 'nieve' ? [0.95, 0.98, 1.05] : [0.34, 0.42, 0.18]; this.fx.puff(x + (vista() - 0.5) * 3, 3 + vista() * 3, z + (vista() - 0.5) * 3, { r: c[0], g: c[1], b: c[2], al: 0.45, s0: 0.4, s1: 1.5, life: 1.3, vy: -1.6, vx: vista() - 0.5, vz: vista() - 0.5, drag: 1 }); },
  /** Árbol derribado: cae girando sobre la base, levanta polvo y deja la marca del tronco. */
  tumba(p, dx, dz, k = 1) { if (!p.alive) return; p.alive = false; this.caen.push({ p, a: Math.atan2(dx, dz) + (rnd() - 0.5) * 0.5, th: 0.03, w: 0.25 * k }); this.sfx('crush', p.x, p.z); if (this.nav && p.id) this.nav.clear(p.id); },
  stepCaen(dt) {
    this.caen = this.caen.filter((c) => { const p = c.p, P = this.map.pool[p.k]; c.w += Math.sin(c.th + 0.1) * 5.2 * dt; c.th += c.w * dt; const end = c.th >= 1.47; if (end) { c.th = 1.47; if (c.w > 0.9) { c.w *= -0.16; const L = 5.5 * p.s; for (let i = 1; i < 5; i++) { this.fx.dust(p.x + Math.sin(c.a) * L * i / 4, p.z + Math.cos(c.a) * L * i / 4, 1, 1.1); } this.marca('repta', p.x + Math.sin(c.a) * L * 0.5, p.z + Math.cos(c.a) * L * 0.5, c.a, L, 1.1, 0.4, 0, true); this.sfx('crush', p.x, p.z, { v: 0.8 }); this.near(p.x + Math.sin(c.a) * L * 0.5, p.z + Math.cos(c.a) * L * 0.5, L * 0.5, (q) => { if (!q.d.heavy) this.hitZed(q, 90, null); }); P.set(p.i, p.x, 0.1, p.z, c.a, p.s, c.th); return true; } } P.set(p.i, p.x, 0.1 * c.th, p.z, c.a, p.s, c.th); return !end || c.w < -0.01; });
  },
  /** Aliento visible en el frío y de noche. */
  vaho(dt) { this.vT -= dt; if (this.vT > 0 || this.stage.zoom > 34) return; this.vT = 0.16; const L = []; for (const s of this.squads) if (s.alive && !s.veh && (s.bio === 'nieve' || (this.nk || 0) > 0.6) && this.stage.onScreen(s.x, s.z, 1)) for (const m of s.members) if (!m.inside && m.st !== 'down') L.push(m); if (!L.length) return; for (let i = 0; i < Math.min(3, Math.ceil(L.length / 10)); i++) { const m = L[vista() * L.length | 0]; if (this.t - (m.va || 0) < 1.8) continue; m.va = this.t; const low = m.an?.clip === 'prone' || m.an?.clip === 'crawl' ? 0.4 : m.an?.clip === 'kneel' ? 1.25 : 1.75 * SC / 1.05; this.fx.puff(m.x + Math.sin(m.yaw) * 0.35, m.y + low, m.z + Math.cos(m.yaw) * 0.35, { r: 1.1, g: 1.14, b: 1.2, al: 0.34, s0: 0.12, s1: 0.75, life: 1.1, vx: Math.sin(m.yaw) * 0.7, vz: Math.cos(m.yaw) * 0.7, vy: 0.3, drag: 1.6 }); } },
};
