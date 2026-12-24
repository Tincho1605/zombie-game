// Guerrilla: bandidos que se cubren, flanquean, golpean y se retiran; explosivos improvisados, drones, mortero casero y redes de túneles.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { mesh } from '../engine/assets.js'; import { isDeep, SOUTH } from './nav.js'; import { HQ, ROUTES } from './map.js'; import { AUTOPISTAS } from './ciudad.js'; import { NETS, digNet } from './tunel.js';
const TAU = Math.PI * 2, hyp = Math.hypot, pick = (a) => a[rnd() * a.length | 0], cl = (v) => Math.max(0, Math.min(1, v));
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); }, gap = (a, b) => { let d = Math.abs(a - b) % TAU; return d > Math.PI ? TAU - d : d; };
const CLIP = { gun: 30, mg: 100, snip: 5, sap: 30 }, LOAD = { gun: 2.3, mg: 4.5, snip: 2.8, sap: 2.3 };
export const Guerrilla = {
  initGuerrilla() {
    this.ieds = []; this.fpvs = []; this.omens = []; this.molo = []; this.nets = NETS.map((d, k) => digNet(this, d, k)); this.tunnels = this.nets; this.iedT = 0; this.holes = new Map();
    for (const n of this.nets) for (const e of n.ends) { const m = e.obj = mesh('boca'); m.position.set(e.x, 0, e.z); m.rotation.y = e.i * 1.9 + n.k; m.scale.setScalar(1.12); m.visible = false; this.scene.add(m); }
    // artefactos en las autopistas, lejos de la base y de las rutas del convoy
    let k = 0; const safe = (x, z) => hyp(x - HQ.x, z - HQ.z) > 230 && !ROUTES.some((r) => r.pts.some(([a, b]) => hyp(a - x, b - z) < 70)); for (const a of AUTOPISTAS) for (let i = 24; i < a.P.length - 10; i += 34) { const [x, z] = a.P[i + (k * 7 % 11)] || a.P[i], o = (k++ % 2 ? 1 : -1) * 3.1; if (k % 3 !== 0 && safe(x, z)) this.plant(x + o * 0.7, z + o * 0.7); }
  },
  // ---------- artefactos improvisados ----------
  plant(x, z) { if (this.ieds.length > 70 || this.nav.isBlocked(x, z)) return null; const o = mesh('ied'); o.position.set(x, 0, z); o.rotation.y = rnd() * TAU; o.scale.setScalar(1.25); this.scene.add(o); const e = { x, z, seen: false, dead: false, obj: o, t: 0 }; this.ieds.push(e); return e; },
  stepIeds(dt) {
    if ((this.iedT -= dt) > 0) return; this.iedT = 0.16; if (!this.ieds.length) return; const S = this.squads.filter((s) => !(s.alt > 1.5) && !s.garrison);
    this.ieds = this.ieds.filter((e) => {
      if (e.dead) { this.scene.remove(e.obj); return false; } for (const s of S) {
        const D = hyp(s.x - e.x, s.z - e.z); if (D > 26) continue; if (!s.veh && !s.d.civil && !e.seen && D < (s.type === 'op' ? 15 : 9) && rnd() < (s.type === 'op' ? 0.16 : 0.055)) { e.seen = true; e.t = this.t; this.emit('ied', e); this.say(s.members[0], pick(['¡Quietos! Cable en el suelo', '¡Alto! Artefacto', '¡Bomba en la ruta!'])); }
        if (s.veh ? D < s.d.radius + 0.9 : !e.seen && s.members.some((m) => hyp(m.x - e.x, m.z - e.z) < 1.3)) { this.blow(e); return false; }
        // sin zapadores cerca, un fusilero lo revienta desde lejos
        if (e.seen && !s.veh && !s.d.civil && s.state !== 'move' && !s.foe && D > 9 && this.t - e.t > 4 && !this.squads.some((o) => o.d.sapper && hyp(o.x - e.x, o.z - e.z) < 30) && !this.squads.some((o) => hyp(o.x - e.x, o.z - e.z) < 8)) { const m = this.up(s)[0]; if (m) { this.fx.tiro('fusil', { x: m.x, y: m.y + 1.6, z: m.z }, { x: e.x, y: 0.3, z: e.z }, { quien: m }); this.sfx('rifle', m.x, m.z); this.say(m, '¡Fuego en el agujero!'); } this.blow(e, true); return false; }
      } return true;
    });
  },
  blow(e, calm) { this.scene.remove(e.obj); e.dead = true; if (!calm) this.enemyBlast(e.x, e.z, 5.5, 210); this.explode(e.x, e.z, 5, 120, { medium: 0.85, ff: 0 }); this.ground.crater(e.x, e.z, 2.4); if (!calm) { this.lastAlert = { x: e.x, z: e.z }; this.emit('toast', 'Artefacto explosivo en la ruta', 'bad'); } },
  // ---------- avisos de impacto: mortero casero ----------
  shell(x0, z0, x, z, r = 5) { const D = hyp(x - x0, z - z0), T = 1.5 + D / 48; this.omens.push({ x, z, r, t: T }); this.missile({ x: x0, y: 1.8, z: z0, tx: x, tz: z, T, top: 10 + D * 0.32, P: 'B', k: 0.7, smoke: 0.25, r: 0.1, dmg: 0, boom: 0.5, ff: 0, land: () => { this.enemyBlast(x, z, r, 135); this.fx.medium(x, z, 0.7); this.ground.scorch(x, z, 3); } }); this.sfx('gren', x0, z0); this.fx.tiros.destello('gren', x0, 1.9, z0, x - x0, D * 1.6, z - z0); this.after(Math.max(0, T - 1), () => this.sfx('whistle', x, z, { v: 0.6 })); },
  // ---------- drones explosivos ----------
  drone(q, T) { const o = mesh('fpv'); o.scale.setScalar(2); this.scene.add(o); this.fpvs.push({ x: q.x, y: 1.6, z: q.z, s: T, o, v: 0, yaw: q.yaw, t: 0, w: rnd() * 6 }); this.sfx('drone', q.x, q.z); this.emit('fpv', T); },
  stepDrones(dt) {
    if (!this.fpvs.length) return; this.fpvs = this.fpvs.filter((f) => {
      f.t += dt; let S = f.s; const boom = (h) => { this.scene.remove(f.o); if (h) { this.enemyBlast(f.x, f.z, 3.6, 165); this.fx.small(f.x, Math.max(1, f.y), f.z, 0.7); } else { this.fx.small(f.x, f.y, f.z, 0.45); this.sfx('pop', f.x, f.z); } return false; };
      if (!S?.alive || S.garrison || S.aboard) { S = f.s = this.squads.filter((s) => s.alive && !s.garrison && !s.aboard && !(s.alt > 3) && hyp(s.x - f.x, s.z - f.z) < 45).sort((a, b) => hyp(a.x - f.x, a.z - f.z) - hyp(b.x - f.x, b.z - f.z))[0]; if (!S) return boom(false); }
      const D = hyp(S.x - f.x, S.z - f.z), a = Math.atan2(S.x - f.x, S.z - f.z); f.v += (17 - f.v) * Math.min(1, dt * 1.4); f.yaw = turn(f.yaw, a, dt * 3.4); f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt; const hy = D < 13 ? 0.8 + D * 0.42 : 6.4 + Math.sin(f.t * 2.1 + f.w); f.y += (hy - f.y) * Math.min(1, dt * 3);
      f.o.position.set(f.x + Math.sin(f.t * 9) * 0.1, f.y, f.z); f.o.rotation.set(0.32, f.yaw + Math.PI, Math.sin(f.t * 5) * 0.12, 'YXZ'); if ((f.n = (f.n || 0) - dt) <= 0) { f.n = 0.42; this.sfx('drone', f.x, f.z, { v: 0.7 }); } if (D < 1.6 + (S.veh ? S.d.radius * 0.5 : 0) || f.t > 16) return boom(true);
      for (const s of this.squads) { if (s.d.npc && !s.d.escort) continue; const L = hyp(s.x - f.x, s.z - f.z); if (s.type === 'op' && L < 17) { f.jam = (f.jam || 0) + dt; if (f.jam > 0.7) { this.emit('float', f.x, f.z, 'Señal inhibida'); return boom(false); } } const p = s.type === 'cram' ? (L < 48 ? 2.2 : 0) : s.veh ? (L < 20 && s.turret ? 0.16 : 0) : L < 24 && s.members.length ? 0.055 * this.up(s).length * (s.type === 'mg' ? 1.8 : 1) : 0; if (p && rnd() < p * dt) { const m = s.veh ? { x: s.x, z: s.z, y: 1 } : pick(this.up(s)) || s.members[0]; this.fx.tiro(s.veh ? 'm2' : s.type === 'mg' ? 'mg' : 'fusil', { x: m.x, y: (m.y || 0) + 1.7, z: m.z }, { x: f.x, y: f.y, z: f.z }, { quien: s.veh ? s : m, da: 'metal' }); this.sfx('rifle', m.x, m.z); if (!s.veh) this.say(m, '¡Dron abajo!'); this.addXp(2); return boom(false); } } return true;
    });
  },
  // ---------- mente de cada bandido ----------
  mind(q, dt) {
    const T = q.tgt, b = q.band, d = q.d; if (q.tower) return; q.ct = (q.ct || 0) - 0.42; const deep = b.kind === 'tunel';
    if (b.kind === 'back') { q.post = null; q.cov = 0; return; } if (!T) { if (q.post && (q.idle = (q.idle || 0) + 0.42) > 5) { q.post = null; q.cov = 0; } if (deep && b.alarm && this.t - b.alarm.t < 9 && !q.post && hyp(b.alarm.x - q.x, b.alarm.z - q.z) < 46 && q.i % 3) { const p = this.nav.free(b.alarm.x + rnd() * 10 - 5, b.alarm.z + rnd() * 10 - 5, 5); q.post = { x: p[0], z: p[1], cov: 0 }; q.idle = 0; } return; }
    q.idle = 0; if (T.s) b.alarm = { x: T.x, z: T.z, t: this.t }; if (T.o) { q.cov = 0; if (T.D < 5.5) { const a = Math.atan2(q.x - T.o.x, q.z - T.o.z), p = this.nav.free(q.x + Math.sin(a) * 6, q.z + Math.cos(a) * 6, 4); q.post = { x: p[0], z: p[1], cov: 0 }; } return; }
    const S = T.s, x = S ? S.x : T.x, z = S ? S.z : T.z, P = q.post, bad = !P || P.ex === undefined || q.exposed || gap(Math.atan2(P.ex - P.x, P.ez - P.z), Math.atan2(x - P.x, z - P.z)) > 0.75; if (!bad && !(P.cov < 0.4 && q.ct <= 0)) return; if (q.ct > 0 && P) return; q.exposed = false; q.ct = 2.6 + rnd() * 1.6;
    // un tercio busca el costado mientras el resto fija de frente
    let cx = q.x, cz = q.z, R = 11; const a = Math.atan2(x - q.x, z - q.z), R0 = d.range * (d.snipe ? 0.86 : 0.7); if (T.D > R0) { cx += Math.sin(a) * (T.D - R0); cz += Math.cos(a) * (T.D - R0); } if (q.role === 'flank' && T.D > 9) { const sd = b.id & 1 ? 1 : -1, r = Math.min(17, T.D * 0.8), f = a + Math.PI + sd * 1.15; cx = x + Math.sin(f) * r; cz = z + Math.cos(f) * r; R = 9; }
    const c = this.cover(cx, cz, x, z, R, b.men.map((o) => (o !== q ? o.post : null)), !!d.rocket); if (c) { q.post = c; q.cov = 0; } else { const p = this.nav.free(cx + rnd() * 5 - 2.5, cz + rnd() * 5 - 2.5, 5); q.post = { x: p[0], z: p[1], cov: 0, ex: x, ez: z }; }
  },
  /** Plan de la banda: base de fuego y flanco, artefactos, drones y retirada cuando pierde demasiada gente. */
  planBand(b, eng, dt) {
    b.n0 = Math.max(b.n0 || 0, b.men.length); b.pt = (b.pt || 0) - dt; b.fcd = (b.fcd ?? 9 + rnd() * 8) - dt; b.mcd = (b.mcd ?? 7) - dt; if (b.pt > 0) return; b.pt = 1; const T = b.men.find((q) => q.tgt?.s && !q.tgt.s.d.fixed)?.tgt.s;
    if (eng) { b.eng = (b.eng || 0) + 1; if (b.eng % 11 === 1) b.men.forEach((q, i) => { q.role = q.type === 'gun' && i % 3 !== 0 ? (i % 3 === 1 ? 'flank' : 'free') : 'base'; if (q.role === 'flank') q.exposed = true; }); } else b.eng = 0; const tech = b.men.find((q) => q.type === 'sap');
    if (T && tech && !isDeep(b.z)) { if (b.fcd <= 0 && this.wave >= 2 && !tech.hit) { b.fcd = 20 + rnd() * 12; const v = this.squads.filter((s) => s.alive && s.veh && !(s.alt > 3) && !s.d.npc && hyp(s.x - tech.x, s.z - tech.z) < 60)[0]; this.drone(tech, v || T); } if (b.mcd <= 0 && this.wave >= 4 && b.men.length > 6 && hyp(T.x - tech.x, T.z - tech.z) > 13 && !T.garrison) { b.mcd = 9 + rnd() * 5; this.shell(tech.x, tech.z, T.x + rnd() * 9 - 4.5, T.z + rnd() * 9 - 4.5); } }
    if (b.kind === 'convoy' && b.road && !b.laid && tech && !b.spot && hyp(tech.x - b.road.x, tech.z - b.road.z) < 26) { b.laid = true; tech.job = { x: b.road.x, z: b.road.z, t: 0 }; }
    if (!/guard|tunel|back/.test(b.kind) && b.n0 > 4 && b.men.length < b.n0 * 0.38 && eng) { b.kind = 'back'; const H = this.nets.filter((n) => !n.cleared).flatMap((n) => n.ends).filter((e) => !e.dead && hyp(e.x - b.x, e.z - b.z) < 95).sort((p, q) => hyp(p.x - b.x, p.z - b.z) - hyp(q.x - b.x, q.z - b.z))[0]; b.esc = H || null; b.goal = H ? { x: H.x, z: H.z } : { x: b.camp.x, z: b.camp.z }; b.rt = 0; b.convoy = null; const m = b.men[0]; if (T) this.popSmoke((m.x * 2 + T.x) / 3, (m.z * 2 + T.z) / 3); if (tech) this.plant(tech.x, tech.z); this.emit('retreat', b, H); }
  },
  vanish(b) { const e = b.esc; if (!e || e.dead) return; for (const q of b.men) if (hyp(q.x - e.x, q.z - e.z) < 4.5 || (hyp(b.x - e.x, b.z - e.z) < 3 && !this.ve(q.x, q.z))) { q.dead = true; if (q.obj) this.scene.remove(q.obj); if (!e.seen && this.squads.some((s) => hyp(s.x - e.x, s.z - e.z) < 46)) this.spotHole(e); } },
  stepBandit(q, dt) {
    const d = q.d, b = q.band; q.fl = Math.max(0, q.fl - dt * 5); q.fire = Math.max(0, q.fire - dt); q.cd -= dt; q.sup = Math.max(0, (q.sup || 0) - dt * 0.3); if (q.burn > 0) { q.burn -= dt; q.hp -= 17 * dt; if (rnd() < dt * 9) this.fx.flame(q.x, 1.4, q.z, { s0: 1, s1: 2, life: 0.4, vy: 1.6 }); if (q.hp <= 0) return this.killZed(q); }
    if (q.tower && !q.tower.alive) return this.killZed(q); q.think -= dt; if (q.think <= 0) { q.think = 0.35 + rnd() * 0.2; q.tgt = this.sight(q); if (!d.veh) this.mind(q); } if (!this.alive(q.tgt)) q.tgt = null; const T = q.tgt; if (q.load > 0 && (q.load -= dt) <= 0) q.mag = CLIP[q.type];
    let tx, tz; const J = q.job; if (J) { tx = J.x; tz = J.z; } else if (q.post) { tx = q.post.x; tz = q.post.z; } else if (q.home) { tx = q.home.x; tz = q.home.z; } else if (b.kind === 'guard') { const a = q.i * 2.399 + (T ? 0 : Math.floor(this.t / 17 + q.i * 0.37) * 1.3), r = 4 + (q.i * 1.7) % 9; tx = b.camp.x + 1 + Math.cos(a) * r; tz = b.camp.z + 3 + Math.sin(a) * r; } else { const a = q.i * 2.399, r = d.veh ? 8 : 1.6 + Math.sqrt(q.i) * 1.7; tx = b.x + Math.cos(a) * r; tz = b.z + Math.sin(a) * r; }
    if (d.boom) return this.stepBomb(q, dt); if (d.veh) return this.stepRaider(q, dt, tx, tz); if (q.throw > 0) { q.throw -= dt; q.an.play('throw'); q.an.step(dt); return; }
    const dx = tx - q.x, dz = tz - q.z, D = hyp(dx, dz), pin = q.sup > 0.72 && !!T?.s, fast = b.kind === 'back' || D > 9; let run = 0;
    if (!q.tower && D > (q.go ? 0.5 : q.post ? 0.9 : 2.2)) { q.go = true; run = pin && D < 8 ? 3 : b.kind === 'guard' && !T ? 2 : 1; const h = this.walkTo(q, tx, tz, run === 3 ? 1.6 : run === 2 ? 2 : q.sp * (fast ? 1.25 : 1), dt); if (h === null) run = 0; else if (!(T && T.D < d.range && run === 1 && q.fire > 0)) q.yaw = turn(q.yaw, h, dt * 9); } else { q.go = false; if (q.post) q.cov = q.post.cov; }
    if (run) q.cov = Math.min(q.cov || 0, 0.15); if (J && D < 1.2) { J.t += dt; q.an.play('heal'); q.an.step(dt); if (J.t > 3.2) { this.plant(J.x, J.z); q.job = null; } return; }
    q.x += q.kx * dt; q.z += q.kz * dt; const f = Math.exp(-dt * 6); q.kx *= f; q.kz *= f; if (!q.tower && this.nav.block[this.nav.i(q.x, q.z)]) { const p = this.nav.free(q.x, q.z, 6); q.x += (p[0] - q.x) * 0.3; q.z += (p[1] - q.z) * 0.3; }
    let act = 0; if (T && !this.over) {
      const x = T.s ? T.s.x : T.o ? T.o.x : T.x, z = T.s ? T.s.z : T.o ? T.o.z : T.z, a = Math.atan2(x - q.x, z - q.z); if (!run) q.yaw = turn(q.yaw, a, dt * 11); act = 1;
      // cóctel incendiario contra quien no se mueve de su parapeto
      if (T.s && !T.s.alt && q.type === 'gun' && T.D > 7 && T.D < 17 && !run && this.t > (b.molT || 0) && !T.s.garrison && b.kind !== 'back') { b.molT = this.t + 8 + rnd() * 7; q.throw = 0.95; q.yaw = a; const X = x + rnd() * 3 - 1.5, Z = z + rnd() * 3 - 1.5; this.after(0.5, () => { if (q.dead) return; this.missile({ x: q.x, y: 2.3, z: q.z, tx: X, tz: Z, T: 0.5 + T.D / 24, top: 3 + T.D * 0.2, P: 'S', k: 0.45, smoke: 0.1, r: 0.1, dmg: 0, boom: 0.3, ff: 0, land: () => { this.molo.push({ x: X, z: Z, t: 7 }); this.fx.burn(X, Z, 7, 2.2, 1); this.sfx('flame', X, Z); } }); }); return; }
      if (q.cd <= 0 && !(q.load > 0) && b.kind !== 'back' && (!run || (run === 1 && !d.rocket && !d.snipe && !d.still)) && !(q.sup > 0.85 && rnd() < 0.7)) {
        q.cd = (1 / d.rate) * (0.7 + rnd() * 0.6) * (run ? 1.7 : 1) * (1 + (q.sup || 0) * 0.8); q.fire = 0.6; q.an.rec = d.rocket || d.snipe ? 3.4 : 1.6; if (d.rocket) { this.banditRocket(q, x, z, T.s?.alt > 3 ? T.s : null); q.exposed = true; q.ct = 0; } else { this.banditShot(q, T, q.x, q.y + 1.7, q.z, d.snipe ? 0.2 : 0.12); if (CLIP[q.type]) { q.mag = (q.mag ?? CLIP[q.type]) - 1; if (q.mag <= 0) q.load = LOAD[q.type]; } if (d.snipe && rnd() < 0.5) { q.exposed = true; q.ct = 0; } }
      }
    }
    const C = q.an.c, A = run === 3 ? 'crawl' : run === 2 ? 'march' : run ? 'run' : q.load > 0 ? 'reload' : act ? (q.cov > 0.4 && !q.tower ? (q.fire > 0 ? 'kneel' : 'low') : q.fire > 0 ? (q.i % 2 && !q.tower ? 'kneel' : 'fire') : 'idle') : 'idle'; q.an.carga(C[A] ? A : 'idle', q.load, q.cov > 0.4 ? 0 : 1); q.an.step(dt);
  },
  /** Camioneta teledirigida cargada de explosivos: va a por la base o el blindado más cercano. */
  stepBomb(q, dt) {
    q.rp = (q.rp || 0) - dt; if (q.rp <= 0) { q.rp = 1.5; const v = this.squads.filter((s) => s.veh && !s.alt && !s.d.npc && hyp(s.x - q.x, s.z - q.z) < 40).sort((a, b) => hyp(a.x - q.x, a.z - q.z) - hyp(b.x - q.x, b.z - q.z))[0]; q.aim = v || (this.hq.alive ? this.hq : null); if (q.aim) q.path = this.nav.path(q.x, q.z, q.aim.x, q.aim.z, true); }
    const p = q.path?.[0]; let v = 0; if (p) { const L = hyp(p.x - q.x, p.z - q.z); if (L < 2.4) q.path.shift(); else { const a = Math.atan2(p.x - q.x, p.z - q.z); q.yaw = turn(q.yaw, a, dt * 2.8); v = q.sp * (gap(a, q.yaw) > 0.8 ? 0.4 : 1); } } q.v = (q.v || 0) + (v - (q.v || 0)) * Math.min(1, dt * 2); const X = q.x + Math.sin(q.yaw) * q.v * dt, Z = q.z + Math.cos(q.yaw) * q.v * dt; if (!this.nav.isBlocked(X, Z) && !this.corta(q, X, Z)) { q.x = X; q.z = Z; } else { q.yaw += dt * 2.4; q.v *= 0.5; } if (rnd() < dt * 10) this.fx.dust(q.x, q.z, 1, 1.3);
    q.obj.position.set(q.x, 0, q.z); q.obj.rotation.y = q.yaw; const A = q.aim, near = A && (A === this.hq ? this.rectDist(A, q.x, q.z) < 3.4 : hyp(A.x - q.x, A.z - q.z) < 3.8); if (near || (q.path && !q.path.length && A && hyp(A.x - q.x, A.z - q.z) < 16)) { q.dead = true; this.scene.remove(q.obj); this.enemyBlast(q.x, q.z, 9.5, 330); this.explode(q.x, q.z, 9, 300, { medium: 1.5, fuel: true, ff: 0 }); this.ground.crater(q.x, q.z, 4.5); this.stage.shock(q.x, q.z, 40, 0.5); this.sfx('boom_huge', q.x, q.z, { v: 0.7 }); }
  },
  stepMolo(dt) { if (!this.molo.length) return; this.molo = this.molo.filter((f) => { f.t -= dt; f.k = (f.k || 0) - dt; if (f.k <= 0) { f.k = 0.4; for (const s of [...this.squads]) if (!s.garrison && !(s.alt > 1)) { if (s.veh) { if (hyp(s.x - f.x, s.z - f.z) < 3) this.hurtSquad(s, null, 6); } else for (const m of [...s.members]) if (hyp(m.x - f.x, m.z - f.z) < 2.7) this.hurtSquad(s, m, 7); } this.near(f.x, f.z, 2.8, (q) => { if (!q.d.bandit) q.burn = Math.max(q.burn, 2); }); } return f.t > 0; }); },
  // ---------- túneles ----------
  netAt(x, z) { return isDeep(z) ? this.nets.find((n) => x > n.x0 - 6 && x < n.x1 + 6) || null : null; },
  /** Lugar de la superficie que corresponde a un punto del subsuelo: sirve al minimapa. */
  surface(p) { const n = this.netAt(p.x, p.z); if (!n) return null; const e = n.ends[0], f = n.ends[1], k = cl((p.x - n.x0) / (n.x1 - n.x0)); return { x: e.x + (f.x - e.x) * k, z: e.z + (f.z - e.z) * k }; },
  spotHole(e) { if (e.seen) return; e.seen = true; e.obj.visible = true; this.emit('hole', e); this.sfx('warn', e.x, e.z, { v: 0.5 }); },
  holeAt(x, z, r = 3.4) { const d = isDeep(z); for (const n of this.nets) for (const e of n.ends) if (!e.dead && (d ? hyp(e.ux - x, e.uz - 2 - z) < r + 1 || hyp(e.ux - x, e.uz - z) < r : e.seen && hyp(e.x - x, e.z - z) < r)) return { e, up: d }; return null; },
  /** Si la orden cruza entre superficie y subsuelo, pasa por la boca que más conviene. Devuelve las escuadras que aún necesitan una orden normal. */
  orderHole(list, x, z) {
    const H = this.holeAt(x, z), deep = isDeep(z); return list.filter((s) => { s.hole = null; const sd = isDeep(s.z); if (!H && sd === deep) return true; if (s.veh) { if (H && !deep) return true; this.emit('deny', 'Los vehículos no caben en el túnel'); return false; }
      let e = H && (sd === H.up) ? H.e : null; if (!e) { const N = this.netAt(sd ? s.x : x, sd ? s.z : z); if (!N) return true; const L = N.ends.filter((q) => !q.dead && q.seen); if (!L.length) return !sd; e = L.reduce((p, q) => { const c = (o) => (sd ? hyp(o.ux - s.x, o.uz - s.z) + hyp(o.x - x, o.z - z) * 0.5 : hyp(o.x - s.x, o.z - s.z) + hyp(o.ux - x, o.uz - z) * 0.5); return c(q) < c(p) ? q : p; }); } if (s.garrison) this.leave(s); s.hole = { e, up: sd, then: H ? null : { x, z } }; this.move(s, sd ? e.ux : e.x, sd ? e.uz : e.z); s.goBuilding = null; s.attack = null; return false; });
  },
  passHole(s) {
    const { e, up, then } = s.hole; s.hole = null; if (e.dead) return; const n = e.net; if (!up) this.openNet(n); const x = up ? e.x : e.ux, z = up ? e.z : e.uz; s.x = x; s.z = z; s.path = []; s.state = 'idle'; s.base = null; s.foe = null; s.targets = []; s.shotT = -99; s.members.forEach((m, i) => { const a = i / s.members.length * TAU, p = this.nav.free(x + Math.sin(a) * 2, z + Math.cos(a) * 2, 4); m.x = p[0]; m.z = p[1]; m.post = null; m.way = null; m.tgt = null; m.aid = null; m.thr = null; }); this.sfx('dig', x, z); if (s.sel && this.stage.goal && this.lookT !== this.t) { this.lookT = this.t; this.stage.look(x, z, true); } this.emit(up ? 'surface' : 'descend', s, n); if (then) this.order([s], then.x, then.z);
  },
  openNet(n) {
    if (!n.group) n.build(); if (n.open) return; n.open = true; if (n.cleared) return; const B = n.band = this.band('tunel', { x: n.rooms[3].x, z: n.rooms[3].z, alive: false }, 0), hard = this.diff.horde ** 0.5; const S = { mando: ['mg', 'gun', 'rpg', 'gun', 'snip'], taller: ['sap', 'sap', 'gun'], arsenal: ['gun', 'mg', 'gun'], cuartel: ['gun', 'gun', 'gun'], generador: ['gun', 'gun'], pozo: ['gun', 'gun'], entrada: [] };
    n.rooms.forEach((q, i) => { const zed = i > def0(n) && q.type !== 'mando' && ((i * 7 + n.k * 3) % 10) / 10 < n.zed; if (zed) { this.spawnPack(q.x, q.z, Math.round(9 * hard), 6); return; } S[q.type].forEach((t) => { const p = this.nav.free(q.x + rnd() * q.w - q.w / 2, q.z + rnd() * q.h - q.h / 2, 5), o = this.bandit(t, p[0], p[1], B); o.home = { x: p[0], z: p[1] }; }); });
    let k = 0; for (const h of n.halls) if (h.length > 14 && k < 4) { const [u, v] = h[h.length / 2 | 0], x = n.x0 + 1 + u * 2, z = n.z0 + 1 + v * 2; if (rnd() < 0.7 && this.plant(x, z)) k++; } if (!this.bands.includes(B)) this.bands.push(B); B.n0 = B.men.length;
  },
  /** Zapadores: carga que hunde la boca. Con todas hundidas, la red queda sepultada. */
  collapse(e, s) { if (e.dead || e.blow) return false; e.blow = true; this.sfx('arm', e.x, e.z); this.emit('toast', 'Carga colocada: 4 segundos', ''); if (s) this.say(s.members[0], '¡Fuego en el hoyo!'); this.after(4, () => { e.dead = true; this.explode(e.x, e.z, 6, 220, { medium: 1.1, ff: 0.3 }); this.ground.crater(e.x, e.z, 4); this.scene.remove(e.obj); this.addXp(12); const n = e.net; if (n.ends.every((q) => q.dead)) { const all = n.cleared; n.cleared = n.buried = true; for (const q of this.zeds) if (this.netAt(q.x, q.z) === n) q.dead = true; if (!all) { this.supply += 90; this.emit('netEnd', n, false); } } }); return true; },
  stepTunnels(dt) {
    if ((this.tunT = (this.tunT || 0) - dt) > 0) return; this.tunT = 0.5;
    for (const n of this.nets) {
      for (const e of n.ends) if (!e.dead && !e.seen) { for (const s of this.squads) if (!s.d.npc && !(s.alt > 3) && hyp(s.x - e.x, s.z - e.z) < (s.d.sapper ? 30 : s.d.nvg ? 22 : 12)) { this.spotHole(e); break; } }
      if (n.buried) continue; const inn = this.squads.filter((s) => this.netAt(s.x, s.z) === n); if (inn.length && !n.group) this.openNet(n); if (!n.open || n.cleared || !inn.length) continue; n.left = this.zeds.filter((q) => !q.dead && this.netAt(q.x, q.z) === n).length; if (n.left <= 1) { for (const q of this.zeds) if (!q.dead && this.netAt(q.x, q.z) === n) q.dead = true; n.cleared = true; n.left = 0; this.supply += 340; this.addXp(60); this.mats.acero += 8; this.mats.circuitos += 6; this.people += 3; for (const e of n.ends) this.spotHole(e); this.sfx('capture'); this.stats.nets = (this.stats.nets || 0) + 1; this.emit('netEnd', n, true); }
    }
  },
  /** Boca viva desde la que puede salir un ataque hacia la base. */
  sallyPort() { const L = this.nets.filter((n) => !n.cleared && !n.open).flatMap((n) => n.ends).filter((e) => !e.dead && hyp(e.x - HQ.x, e.z - HQ.z) < 260 && !this.squads.some((s) => !s.d.npc && hyp(s.x - e.x, s.z - e.z) < 18)); return L.length ? pick(L) : null; },
  caveLamps(L) { const n = this.netAt(this.stage.target.x, this.stage.target.z); if (!n) return; for (const l of n.lamps) L.add(l.x, l.z, l.r, l.k * (0.9 + Math.sin(this.t * 7 + l.f) * 0.05 + (Math.sin(this.t * 1.3 + l.f * 5) > 0.97 ? -0.5 : 0)), l.c); for (const s of this.squads) if (isDeep(s.z)) { L.add(s.x, s.z, 15, 0.7, [0.9, 0.95, 1]); for (const m of s.members) if (m.st !== 'down') L.add(m.x, m.z, 21, 1.1, [0.9, 0.95, 1.05], 0.34, m.yaw); } for (const f of this.molo) L.add(f.x, f.z, 11, 1.4, [1, 0.5, 0.18]); let k = 0; for (const f of this.fx.fires.items) { if (k++ > 60) break; L.add(f.x, f.z, 3 + f.s1 * 3.2, 1.1, [1, 0.5, 0.18]); } },
  /** Solo se dibuja la red en la que está la cámara. */
  showNets() { const n = this.netAt(this.stage.target.x, this.stage.target.z); for (const q of this.nets) if (q.group) q.group.visible = q === n; return n; },
};
const def0 = (n) => n.ends.length - 1;
export { SOUTH };
