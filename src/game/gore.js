// Cuerpos: heridas, miembros arrancados, derribos y zombis que salen de debajo de la tierra.
import { rnd } from './azar.js'; import { CUTS, jointAt } from '../engine/crowd.js'; import { Pool } from '../engine/assets.js'; import { HQ } from './map.js'; import { HALF } from './nav.js';
const TAU = Math.PI * 2, hyp = Math.hypot, pick = (a) => a[rnd() * a.length | 0];
const ARMS = ['armL', 'armR', 'foreL', 'foreR'], LEGS = ['legL', 'legR', 'shinL', 'shinR'], ALL = [...ARMS, ...LEGS, 'head'], MOUNDS = 150;
export const Gore = {
  initGore() { this.gibs = []; this.burrows = []; this.gibMax = { low: 70, mid: 130 }[this.cal] || 190; const P = this.moundPool = new Pool(this.scene, 'mound', MOUNDS); for (let i = 0; i < MOUNDS; i++) P.hide(i); P.trim(-1); this.mounds = Array.from({ length: MOUNDS }, () => null); this.mi = 0; this.ambushT = 70; },

  // ---------- heridas ----------
  /** Arranca una parte del cuerpo; si se ve, sale volando el trozo. */
  sever(q, cut, vx = 0, vz = 0, vy = 4) {
    const c = CUTS[cut], had = c.m & ~q.mask; if (!had || q.d.bandit) return false; q.mask |= c.m; if (!this.ve(q.x, q.z, 1.2)) return true;
    const [x, y, z] = jointAt(q.d.ch, q.an, c.b, q.x, q.y, q.z, q.yaw, q.s), k = q.char ? 0.28 : 1; this.fx.gush(x, y, z, vx, vz, q.d.heavy ? 1.7 : 1);
    if (this.gibs.length >= this.gibMax) { const o = this.gibs.find((g) => g.rest); if (!o) return true; this.gibs.splice(this.gibs.indexOf(o), 1); }
    this.gibs.push({ ch: q.d.ch, an: { fa: q.an.fa, fb: q.an.fa, mix: 0 }, m: had, b: c.b + 1, x, y: Math.max(0.2, y), z, vx: vx * 0.8 + (rnd() - 0.5) * 4, vy: vy * (0.6 + rnd() * 0.8), vz: vz * 0.8 + (rnd() - 0.5) * 4, yaw: q.yaw, s: q.s, r: q.r * k, g: q.g * k, bl: q.b * k, seed: q.seed, spin: 0, w: (rnd() - 0.5) * 18, t: 0, d: 0, heavy: q.d.heavy }); return true;
  },
  /** Efecto de un impacto en un zombi que sigue en pie: pierde un miembro, se tambalea o acaba arrastrándose. */
  wound(q, dmg, s, kx, kz) {
    const f = dmg / q.max, d = q.d; q.lf = f; if (d.bandit || q.hp <= 0) return;
    if (d.heavy) { if (f > 0.09 && !(q.mask & CUTS.foreL.m && q.mask & CUTS.foreR.m) && rnd() < 0.22 + f) this.sever(q, pick(ARMS), kx, kz, 6); return; }
    if (f > 0.26 && rnd() < 0.34 + f * 0.3) { const c = rnd() < 0.42 ? pick(LEGS) : pick(ARMS); if (this.sever(q, c, kx * 0.6, kz * 0.6, 3.5)) { this.sfx('squelch', q.x, q.z, { v: 0.6 }); this.ground.blood(q.x, q.z, 0.8); if (LEGS.includes(c)) this.cripple(q); return; } }
    if (f > 0.1 && !(q.busy > 0) && !q.crawl && rnd() < 0.24) { q.an.play('hit', true); q.an.speed = 1.15; q.busy = 0.34 + rnd() * 0.16; }
  },
  /** Sin una pierna sigue adelante a rastras: más lento y con menos fuerza, pero cuesta más verlo venir. */
  cripple(q) { if (q.crawl || !q.an.c.crawl) return; q.crawl = true; q.sp = 0.85 + rnd() * 0.5; q.busy = 0.35; q.an.play('crawl', true); },
  /** Se desploma como si estuviera muerto y, cuando ya nadie le apunta, se levanta. Una sola vez; contra el fuego, las explosiones, la cabeza rota o un tirador de precisión no hay truco. */
  finge(q, s) {
    if (q.finta || q.crawl || q.d.heavy || q.d.bandit || q.d.gas || q.burn > 0 || q.mask || q.down || q.rising || this.blast || this.bat || s?.type === 'sniper' || !q.an.c?.getup) return false; const w = this.wave, p = (this.mission ? 0.1 : 0.14 + Math.min(0.2, w * 0.025)) * (this.diff.finge ?? 1); if (rnd() > p) return false;
    q.finta = 1; const t = 2 + rnd() * 2.6; this.topple(q, t); if (!q.down) return false; q.fing = this.t + t - 0.5; q.hp = q.max * (0.45 + rnd() * 0.25); q.tgt = null; this.ground.blood(q.x, q.z, 0.9); if (rnd() < 0.25) this.sfx('z_die', q.x, q.z, { v: 0.4 }); return true;
  },
  /** Lo tira al suelo una onda expansiva; luego se levanta. */
  topple(q, t = 0.9) { if (q.crawl || q.d.heavy || q.d.bandit || q.down || !q.an.c.getup) return; q.down = 1; q.an.play('fall', true); q.an.speed = 1.1; q.busy = Math.max(q.an.cur.dur / 1.1, t + rnd() * 0.8); },
  /** Se incorpora desde la postura exacta en que quedó tirado: el personaje pasa a estar donde ha caído el cuerpo. */
  levanta(q) {
    q.down = 0; q.an.play('getup', true, q.an.var); q.an.corta = true; q.busy = q.an.cur.dur; const j = q.an.cur.salto; if (!j) return; const S = Math.sin(q.yaw) * q.s, C = Math.cos(q.yaw) * q.s, dx = j[0] * C + j[1] * S, dz = j[1] * C - j[0] * S; q.yaw += j[2];
    if (!this.nav.isBlocked(q.x + dx, q.z + dz)) { q.x += dx; q.z += dz; }
  },
  /** Muere quien ya estaba en el suelo: se queda tendido donde está. */
  tendido(q) { const a = q.an; a.play('die_b', true); a.t = a.cur.dur * 0.97; const f = a.cur.fin; if (!f) return; const S = Math.sin(q.yaw) * q.s, C = Math.cos(q.yaw) * q.s; q.x -= f[0] * C + f[1] * S; q.z -= f[1] * C - f[0] * S; },
  /** Hacia dónde cae: el disparo que llega de frente lo tumba de espaldas, el de atrás lo echa de bruces y el de lado le hace girar. */
  caida(q, vx, vz, corre) {
    const l = hyp(vx, vz), fr = l > 0.05 ? (Math.sin(q.yaw) * vx + Math.cos(q.yaw) * vz) / l : -1, al = rnd(); if (corre && al < 0.55) return ['die_b'];
    if (fr > 0.35) return al < 0.8 ? ['die_b'] : ['die_c']; if (fr < -0.35) return al < 0.62 ? ['die_a'] : al < 0.88 ? ['die_c'] : ['die_b']; return al < 0.7 ? ['die_a', Math.cos(q.yaw) * vx - Math.sin(q.yaw) * vz > 0 ? 1 : 2] : ['die_c'];
  },
  /** Cómo muere: según lo que lo ha matado pierde la cabeza, algún miembro o queda partido en dos. */
  slay(q, s) {
    const d = q.d, vx = q.vx || q.kx || 0, vz = q.vz || q.kz || 0, W = q.hitBy || s?.d, run = q.an.clip === 'run' || (d.clip === 'run' && q.an.clip === 'walk'); let [clip, v] = this.caida(q, vx, vz, run);
    if (d.bandit) { if (this.blast || q.crushed) clip = 'die_d'; q.an.play(q.an.alt[clip] ? clip : 'die_a', true, clip === 'die_a' ? v : undefined); q.an.speed = 0.95 + rnd() * 0.15; return; } if (q.burn > 0 && !this.blast) { q.char = 1; clip = 'die_c'; }
    if (this.blast) { const k = q.deep || 0.4, n = Math.round(k * 3.2 + rnd() * 1.6); if (!d.heavy && rnd() < k * 0.36) this.sever(q, 'half', vx * 0.7, vz * 0.7, (q.vy || 4) * 0.8); for (let i = 0; i < n; i++) this.sever(q, pick(ALL), vx * 1.1, vz * 1.1, (q.vy || 5) * 1.15); clip = 'die_d'; }
    else if (q.crushed) { if (rnd() < 0.4) this.sever(q, 'half', vx * 0.6, vz * 0.6, 3); else this.sever(q, pick(LEGS), vx, vz, 5); if (rnd() < 0.4) this.sever(q, pick(ALL), vx, vz, 6); clip = 'die_d'; }
    else if (W?.elite) { clip = 'die_a'; v = 3; this.sever(q, 'head', vx * 1.4, vz * 1.4, 5); if (d.heavy) this.sever(q, pick(ARMS), vx, vz, 5); }
    else if (W?.heavyCal || W?.splash) { if (rnd() < 0.16) this.sever(q, 'half', vx, vz, 3); else if (rnd() < 0.7) this.sever(q, pick(ALL), vx * 2, vz * 2, 5); if (rnd() < 0.3) this.sever(q, pick(ALL), vx * 2, vz * 2, 5); }
    else if (!q.char && rnd() < 0.2) this.sever(q, pick(['head', 'foreL', 'foreR', 'armL', 'armR']), vx, vz, 4);
    if (q.crawl || q.rising || q.down) this.tendido(q); else { q.an.play(q.an.alt[clip] ? clip : 'die_a', true, clip === 'die_a' ? v : undefined); q.an.speed = 0.95 + rnd() * 0.2; }
  },
  stepGibs(dt) {
    this.gibs = this.gibs.filter((g) => {
      g.t += dt; if (g.rest) { if (g.t > g.rest) g.y -= dt * 0.12; return g.t < g.rest + 5; }
      g.vy -= 23 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.spin += g.w * dt; if ((g.d -= dt) <= 0 && g.t < 1.2) { g.d = 0.05; this.fx.drip(g.x, g.y, g.z, g.heavy ? 1.5 : 1); }
      const lie = 0.1 * g.s; if (g.y < lie && g.vy < 0) { g.y = lie; if (g.vy < -7) { g.vy *= -0.28; g.vx *= 0.45; g.vz *= 0.45; g.w *= 0.5; if (rnd() < 0.7) this.ground.blood(g.x, g.z, 0.5 + rnd() * 0.5); } else { g.rest = g.t + 34 + rnd() * 22; g.spin = Math.round((g.spin - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; if (rnd() < 0.5) this.ground.blood(g.x, g.z, 0.55); } } return true;
    });
  },
  drawGibs(C, on) { const F = this.fis; for (const g of this.gibs) { const v = on(g); if (F) F.trozo(g, v); if (v) C[g.ch].push(g.x, g.y, g.z, g.yaw, g.an, g.s, g.r, g.g, g.bl, 0, g.m, g.seed, g.b, g.spin); } },

  // ---------- bajo tierra ----------
  mound(x, z, s = 1) { const i = this.mi++ % MOUNDS; this.mounds[i] = { x, z, s, t: 0, ry: rnd() * 6 }; },
  stepMounds(dt) { let last = -1; for (let i = 0; i < MOUNDS; i++) { const m = this.mounds[i]; if (!m) continue; last = i; const was = m.t; m.t += dt; if (m.t < 0.5) this.moundPool.set(i, m.x, -0.25 * (1 - m.t * 2), m.z, m.ry, m.s * (0.4 + m.t * 1.2)); else if (was < 0.5) this.moundPool.set(i, m.x, 0, m.z, m.ry, m.s); else if (m.t > 70) { this.moundPool.set(i, m.x, -(m.t - 70) * 0.14, m.z, m.ry, m.s); if (m.t > 74) { this.moundPool.hide(i); this.mounds[i] = null; } } } this.moundPool.trim(last); },
  /** Un zombi se abre paso hasta la superficie justo aquí. */
  emerge(type, x, z, o = {}) {
    const q = this.zed(type, x, z); if (!q) return null; const see = this.ve(x, z, 1.1); q.an.play(q.an.c.rise ? 'rise' : 'idle', true); q.an.speed = 0.9 + rnd() * 0.4; q.an.step(0); q.busy = q.an.cur.dur / q.an.speed; q.rising = 1; if (o.siege) q.siege = true; if (o.gr) { q.gr = o.gr; o.gr.salen++; }
    if (see) { this.mound(x, z, (q.d.heavy ? 2.4 : 1.15) * (0.85 + rnd() * 0.3)); this.fx.dirt(x, z, q.d.heavy ? 2.2 : 1); this.sfx('dig', x, z); } return q;
  },
  /** Madriguera: la tierra tiembla unos segundos y luego salen `n` zombis. */
  burrow(x, z, n, o = {}) { const b = { x, z, n: Math.round(n), n0: Math.round(n), r: o.r || 4 + Math.sqrt(n) * 0.9, t: o.warn ?? 4.5, max: o.warn ?? 4.5, cd: 0, siege: o.siege, brute: o.brute, gr: o.gr }; this.burrows.push(b); this.emit('burrow', b); this.sfx('rumble', x, z, { far: true }); return b; },
  /** Punto libre para una madriguera, cerca de la base o de un sector propio pero nunca pegado al cuartel. */
  burrowSpot() {
    const own = this.sectors.filter((s) => s.own); for (let i = 0; i < 40; i++) { const c = own.length && rnd() < 0.45 ? pick(own) : HQ, a = rnd() * TAU, D = c === HQ ? 25 + Math.max(0, 6 - this.wave) * 4 + rnd() * 24 : 15 + rnd() * 14, x = c.x + Math.cos(a) * D, z = c.z + Math.sin(a) * D; if (this.diggable(x, z) && this.nav.flow[this.nav.i(x, z)] < 1e8) return [x, z]; } return null;
  },
  diggable(x, z) { return Math.abs(x) < HALF - 14 && Math.abs(z) < HALF - 14 && !this.nav.isBlocked(x, z) && this.rectDist(this.hq, x, z) > 16 && ![...this.sites, this.map.pad].filter(Boolean).some((b) => this.rectDist(b, x, z) < 6) && !this.map.buildings.some((b) => b.alive && Math.abs(b.x - x) < 24 && Math.abs(b.z - z) < 24 && this.rectDist(b, x, z) < 1.5); },
  /** Parte de la horda no viene andando: sale del suelo dentro de tus líneas. */
  undermine(size) { const w = this.wave; if (w < 2) return 0; const k = Math.min(0.55, (0.05 + w * 0.024) * (1 + (this.memo.tunel || 0) * 0.45)), n = Math.min(4, 1 + (w / 4 | 0)), each = Math.min(24, size * k / n); for (let i = 0; i < n; i++) this.after(6 + i * 7 + rnd() * 5, () => { const p = this.burrowSpot(); if (p) this.burrow(p[0], p[1], each, { siege: true, brute: w >= 6 && i === 0 && w % 3 === 0 }); }); return each * n / size; },
  /** Emboscadas subterráneas a las escuadras que se alejan de la base. */
  stepAmbush(dt) {
    if (this.phase !== 'war' || (this.ambushT -= dt) > 0) return; this.ambushT = 55 + rnd() * 60; const L = this.squads.filter((s) => !s.d.npc && !s.d.fixed && !s.d.air && !s.garrison && hyp(s.x - HQ.x, s.z - HQ.z) > 85 && !this.sectors.some((q) => q.own && hyp(s.x - q.x, s.z - q.z) < 20)); if (!L.length) return; const s = pick(L); if (this.count(s.x, s.z, 26) > 14) return;
    for (let i = 0; i < 20; i++) { const a = (s.path.length ? s.yaw + (rnd() - 0.5) * 1.6 : rnd() * TAU), D = 11 + rnd() * 9, x = s.x + Math.sin(a) * D, z = s.z + Math.cos(a) * D; if (this.diggable(x, z)) { this.burrow(x, z, (5 + Math.min(12, this.wave * 0.9)) * this.diff.horde, { warn: 2.8 }); return; } }
  },
  stepBurrows(dt) {
    this.stepAmbush(dt); this.stepMounds(dt); if (!this.burrows.length) return;
    this.burrows = this.burrows.filter((b) => {
      const see = this.ve(b.x, b.z, 1.2); b.t -= dt; b.cd -= dt;
      if (b.t > 0) { const k = 1 - b.t / b.max; if (see) { this.stage.shake = Math.max(this.stage.shake, 0.05 + k * 0.16); if (b.cd <= 0) { b.cd = 0.11 - k * 0.05; const a = rnd() * TAU, d = Math.sqrt(rnd()) * b.r * (0.4 + k * 0.6), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; this.fx.dirt(x, z, 0.25 + k * 0.35); if (rnd() < 0.12) this.mound(x, z, 0.4 + k * 0.4); } } if ((b.s = (b.s || 0) - dt) <= 0) { b.s = 1.9; this.sfx('rumble', b.x, b.z, { v: 0.6 + k * 0.4 }); } return true; }
      if (!b.out) { b.out = true; this.ground.crater(b.x, b.z, b.r * 0.55); if (see) { this.fx.dirt(b.x, b.z, 2.6); this.stage.shake += 0.35; } this.sfx('burst', b.x, b.z, { far: true }); this.noise(b.x, b.z, 18); if (b.brute) this.emerge('brute', b.x, b.z, b); }
      if (b.n > 0 && b.cd <= 0) { b.cd = 0.09 + rnd() * 0.16; const a = rnd() * TAU, d = Math.sqrt(rnd()) * b.r, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; b.n--; if (!this.nav.isBlocked(x, z)) this.emerge(pick(b.gr ? ['man', 'woman', 'runner'] : this.mix(this.biome(x, z))), x, z, b); } return b.n > 0;
    });
  },
  /** La artillería sepulta lo que aún no ha salido. */
  bury(x, z, r, dmg) { let n = 0; for (const b of this.burrows) { const d = hyp(b.x - x, b.z - z); if (d > r + 3 || dmg < 80) continue; const k = Math.min(b.n, Math.ceil(dmg / 60 * (1 - d / (r + 5)))); b.n -= k; n += k; if (b.n <= 0 && !b.shut) { b.shut = true; this.addXp(6); this.emit('toast', 'Madriguera sepultada', 'good'); } } if (n) { this.stats.kills += n; this.fx.dirt(x, z, 3); this.burrows = this.burrows.filter((b) => b.n > 0); } return n; },
};
