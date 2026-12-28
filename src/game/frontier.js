// Mundo abierto: niebla de exploración, reservas de la base, convoyes del cuartel y bandidos.
import { rnd } from './azar.js'; import * as THREE from 'three';
import { mesh } from '../engine/assets.js'; import { quema } from '../engine/relief.js'; import { Anim } from '../engine/crowd.js'; import { HALF } from './nav.js'; import { HQ, FORT, CAMPS, ROUTES } from './map.js'; import { BANDITS, STOCK } from './data.js';
const TAU = Math.PI * 2, pick = (a) => a[rnd() * a.length | 0], hyp = Math.hypot, EC = 8, E = HALF * 2 / EC;
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };
const DROP = { x: 122, z: 95 };   // muelle de descarga, junto a la base

export const Frontier = {
  initFrontier() {
    this.stock = 100; this.short = false; this.convoy = null; this.convoyCd = 0; this.delivered = 0; this.bands = []; this.raidT = 230; this.bandN = 1;
    this.seen = new Uint8Array(E * E); this.fogPix = new Uint8Array(E * E); this.fogT = 0; const t = this.fogMap = new THREE.DataTexture(this.fogPix, E, E, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.stage.mio(t); this.stage.fogTex = t; this.stage.fog = 1; this.stage.world = HALF * 2;
    if (this.barrio) { this.camps = []; this.guards = []; return; } this.reveal(HQ.x, HQ.z, 88); this.reveal(61, 30, 58); this.reveal(FORT.x, FORT.z, 60); for (const r of ROUTES) for (let i = 1; i < r.pts.length; i++) { const [a, b] = r.pts[i - 1], [c, d] = r.pts[i]; for (let k = 0; k <= 1; k += 0.2) this.reveal(a + (c - a) * k, b + (d - b) * k, 21); } this.fogPix.set(this.seen);
    this.camps = CAMPS.map((c, i) => ({ ...c, i, r: 24, alive: true, seen: false, cd: 20, p: 0 })); for (const c of this.camps) this.garrisonCamp(c);
    this.guards = []; const F = FORT; for (const [x, z, a, k] of [[-6, 34, 0, 's_rifle'], [6, 34, 0, 's_rifle'], [-9, 30, 0.4, 's_mg'], [3, -2, 1, 's_rifle'], [5, -3, 4, 's_medic'], [-16, 12, 2, 's_rifle'], [16, 8, 5, 's_rifle'], [22, 2, 3, 's_rifle']]) this.guards.push({ ch: k, x: F.x + x, z: F.z + z, yaw: a, an: new Anim(k, 'idle') });
    for (const [n, x, z, a] of [['truck', 8, 14, 0.2], ['truck', 14, 4, 0.1], ['apc', -4, 18, 2.9], ['technical', 24, 18, 1.4], ['tank_hull', 34, 6, 2.6], ['paladin', 34, -8, 2.6], ['blackhawk', -26, 26, 0.6]]) { const m = mesh(n); m.position.set(F.x + x, 0, F.z + z); m.rotation.y = a; m.scale.setScalar(1.1); this.scene.add(m); const T = { apc: ['apc_turret', 0, 2.1, 0.2], technical: ['technical_turret', 0, 1.95, 0.1], tank_hull: ['tank_turret', 0, 1.52, 0.1], paladin: ['paladin_turret', 0, 1.46, -0.75], blackhawk: ['rotor', 0, 3.5, 0.4] }[n]; if (T) { const u = mesh(T[0]); u.position.set(T[1], T[2], T[3]); m.add(u); } }
  },
  // ---------- exploración ----------
  reveal(x, z, r) { const c0 = Math.max(0, (x - r + HALF) / EC | 0), c1 = Math.min(E - 1, (x + r + HALF) / EC | 0), r0 = Math.max(0, (z - r + HALF) / EC | 0), r1 = Math.min(E - 1, (z + r + HALF) / EC | 0); for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) if (hyp((i + 0.5) * EC - HALF - x, (j + 0.5) * EC - HALF - z) < r) this.seen[j * E + i] = 255; },
  explored(x, z) { const i = (x + HALF) / EC | 0, j = (z + HALF) / EC | 0; return i >= 0 && j >= 0 && i < E && j < E && this.seen[j * E + i] > 0; },
  stepFog(dt) {
    this.fogT -= dt; if (this.fogT > 0) return; this.fogT = 0.1; this.fogK = (this.fogK || 0) + 1;
    if (this.fogK % 4 === 0) { for (const s of this.squads) this.reveal(s.x, s.z, s.z > 1354 ? 25 : s.d.npc ? 26 : s.d.elite ? 58 : 44); for (const s of this.sectors) if (s.own) this.reveal(s.x, s.z, 46); for (const p of this.proj) if (p.kind === 'plane') this.reveal(p.x, p.z, 40); for (const c of this.camps) if (!c.seen && this.explored(c.x, c.z)) { c.seen = true; if (c.alive) this.emit('campFound', c); } }
    let k = false; const a = this.seen, b = this.fogPix; for (let i = 0; i < a.length; i++) if (b[i] < a[i]) { b[i] = Math.min(255, b[i] + 32); k = true; } if (k) this.fogMap.needsUpdate = true;
  },
  // ---------- reservas ----------
  stepStock(dt) {
    if (this.phase === 'intro' || this.mission) return; const farm = this.sectors.find((s) => s.id === 'granja')?.own; this.stock = Math.max(0, this.stock - STOCK.drain * (farm ? STOCK.farm : 1) * (this.hechas.some((o) => o.id === 'cisterna' && !o.b.broken) ? 0.72 : 1) * dt); this.convoyCd = Math.max(0, this.convoyCd - dt);
    if (this.stock <= 0 && !this.short) { this.short = true; this.emit('shortage', true); } else if (this.stock > 0 && this.short) { this.short = false; this.emit('shortage', false); }
    if (!this.convoy && this.stock < STOCK.low && this.convoyCd <= 0 && this.phase === 'war') this.sendConvoy(true);
  },
  callConvoy() { if (this.phase === 'intro') return this.emit('deny', 'Primero, el misil'), false; if (this.convoy) return this.emit('deny', 'Ya hay un convoy en camino'), false; if (this.convoyCd > 0) return this.emit('deny', `El cuartel prepara otro: ${Math.ceil(this.convoyCd)} s`), false; if (this.stock > 85) return this.emit('deny', 'Los almacenes están llenos'), false; this.sendConvoy(false); return true; },
  // ---------- convoy ----------
  sendConvoy(auto, i = this.delivered + rnd() < 1 ? 0 : rnd() * 2 | 0) {
    const route = ROUTES[i], esc = 1 + (this.sectors.find((s) => s.id === 'control')?.own ? 1 : 0), list = ['escort', 'truck', 'truck', 'truck', ...(esc > 1 ? ['escort'] : [])], [x0, z0] = route.pts[0], pts = [[x0, z0 + 8], ...route.pts.slice(1, -1), [DROP.x, DROP.z]];
    const C = this.convoy = { route, pts, cars: [], trucks: 3, inn: 0, lost: 0, t: 0, halt: 0, home: false, hit: false }; list.forEach((k, n) => { const s = this.squad(k, x0 + (n % 2) * 0.6, z0 - 2 - n * 10, 0); s.x = x0; s.z = z0 - 2 - n * 10; s.convoy = C; s.path = pts.map(([x, z]) => ({ x, z })); s.state = 'move'; C.cars.push(s); }); this.stats.built -= list.length;
    this.emit('convoy', C, auto); this.sfx('engine', x0, z0); const live = this.camps.filter((c) => c.alive); if (live.length && rnd() < (this.delivered ? 0.85 : 1)) this.ambush(C, live);
  },
  /** Los bandidos se adelantan al convoy y esperan junto a la carretera. */
  ambush(C, camps) {
    let best = null; const P = C.pts; for (let i = 1; i < P.length - 1; i++) for (let k = 0; k < 1; k += 0.25) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * k, z = P[i][1] + (P[i + 1][1] - P[i][1]) * k; if (hyp(x - HQ.x, z - HQ.z) < 62 || hyp(x - FORT.x, z - FORT.z) < 80) continue; for (const c of camps) { const d = hyp(c.x - x, c.z - z) + rnd() * 26; if (!best || d < best.d) best = { d, x, z, c }; } } if (!best) return;
    const n = Math.round((8 + Math.min(9, this.wave * 0.7)) * this.diff.horde ** 0.6), b = this.band('convoy', best.c, n, this.wave >= 3 || this.diffId === 'hard' ? 1 + (this.wave > 9 ? 1 : 0) : 0); const a = rnd() * TAU; b.goal = { x: best.x + Math.cos(a) * 9, z: best.z + Math.sin(a) * 9 }; b.road = { x: best.x, z: best.z }; b.convoy = C; C.band = b;
  },
  stepConvoy(dt) {
    const C = this.convoy; if (!C) return; C.t += dt; const run = C.cars.filter((s) => s.alive && !s.done), near = this.bandits.some((q) => !q.dead && run.some((s) => hyp(q.x - s.x, q.z - s.z) < 30));
    if (near) C.halt += dt; else C.halt = Math.max(0, C.halt - dt * 3); const stop = near && C.halt < 26;   // si nadie acude, al final intentan pasar a la fuerza
    run.forEach((s, i) => { const a = run[i - 1], gap = a ? hyp(a.x - s.x, a.z - s.z) : 99, b = run[i + 1], tail = b ? hyp(b.x - s.x, b.z - s.z) : 0; s.pace = (C.slow || 1) * (stop ? (s.type === 'escort' ? 0 : 0.05) : near ? 0.55 : gap < 9.5 ? 0.1 : gap < 12 ? 0.7 : tail > 26 ? 0.45 : 1); });
    for (const s of run) if (hyp(s.x - DROP.x, s.z - DROP.z) < 9 || !s.path.length) {
      s.done = true; s.pace = 1; if (s.type === 'truck') { C.inn++; const before = this.stock; this.stock = Math.min(100, this.stock + STOCK.truck); this.supply += STOCK.supply; this.addXp(8); this.sfx('crate', s.x, s.z); this.emit('float', s.x, s.z, `+${STOCK.supply}`); this.emit('delivery', C, Math.round(this.stock - before)); }
      s.path = [{ x: DROP.x + 14, z: DROP.z + 4 }, ...[...C.pts].reverse().slice(1).map(([x, z]) => ({ x: x + 4, z }))]; s.state = 'move';
    }
    for (const s of C.cars) if (s.alive && s.done && (!s.path.length || (hyp(s.x - HQ.x, s.z - HQ.z) > 66 && !this.ve(s.x, s.z, 1.2)))) { s.alive = false; this.squads.splice(this.squads.indexOf(s), 1); this.scene.remove(s.obj); }
    C.lost = C.cars.filter((s) => s.type === 'truck' && !s.alive && !s.done).length;
    if (!C.over && C.inn + C.lost >= C.trucks) { C.over = true; if (C.inn) this.delivered++; this.convoyCd = C.inn ? STOCK.cooldown : 32; this.emit('convoyEnd', C); }
    if (C.over && !C.cars.some((s) => s.alive)) this.convoy = null;
  },
  convoyLoss(s) { for (let i = 0; i < 2; i++) this.dropCrate(s.x + rnd() * 6 - 3, s.z + rnd() * 6 - 3); this.emit('truckLost', s); },
  convoyHit(s) { const C = s.convoy; if (!C || C.hit || s.done) return; C.hit = true; this.lastAlert = { x: s.x, z: s.z }; this.emit('convoyHit', C, s); },
  // ---------- bandidos ----------
  bandit(type, x, z, band) {
    const d = BANDITS[type], h = 0.95 + rnd() * 0.1, t = 0.8 + rnd() * 0.45; const q = { type, d, x, z, y: 0, yaw: rnd() * TAU, hp: d.hp * this.diff.hp * (1 + this.wave * 0.04), sp: d.speed * (0.92 + rnd() * 0.16), hunt: false, cd: rnd() * 1.5, think: rnd() * 0.4, dx: 0, dz: 0, tgt: null, fl: 0, burn: 0, rage: 0, s: h * 1.42, r: t, g: t, b: t, dead: false, kx: 0, kz: 0, band, i: band.n++, fire: 0, wall: null };
    q.max = q.hp; if (d.veh) { const g = q.obj = new THREE.Group(), u = q.turret = mesh('raider_turret'); g.add(mesh('raider')); if (d.boom) { const c = mesh('carga'); c.position.set(0, 1.0, -1.3); c.scale.setScalar(0.9); g.add(c); } else g.add(u); u.position.set(0, 1.12, 1.35); g.scale.setScalar(1.1); this.scene.add(g); q.tyaw = q.yaw; q.v = 0; } else q.an = new Anim(d.ch, 'idle'); this.zeds.push(q); band.men.push(q); return q;
  },
  band(goal, camp, n, cars = 0) {
    const b = { id: this.bandN++, kind: goal, camp, x: camp.x, z: camp.z, goal: { x: camp.x, z: camp.z }, path: [], rt: 0, men: [], n: 0, spot: false }; const put = (k) => { const p = this.nav.free(camp.x + rnd() * 14 - 7, camp.z + 2 + rnd() * 10 - 5, 8, k === 'raider'); this.bandit(k, p[0], p[1], b); };
    const W = this.wave || 0, mix = goal === 'convoy' ? ['gun', 'sap', 'rpg', 'mg', 'gun', 'rpg', 'gun', 'gun', 'snip'] : goal === 'guard' ? ['gun', 'mg', 'gun', 'rpg', 'sap', 'gun', 'gun', 'snip'] : ['gun', 'gun', 'rpg', 'gun', W > 1 ? 'mg' : 'gun', 'gun', 'rpg', W > 1 ? 'sap' : 'gun', 'gun', 'gun', W > 3 ? 'snip' : 'gun', 'gun']; for (let i = 0; i < n; i++) put(mix[i % mix.length]); for (let i = 0; i < cars; i++) put('raider'); this.bands.push(b); return b;
  },
  garrisonCamp(c) { const b = c.band = this.band('guard', c, Math.round(8 * this.diff.horde ** 0.5)); for (const w of this.map.towers[c.i]) { const q = this.bandit(c.i % 2 ? 'snip' : 'gun', w.x, w.z, b); q.tower = w; q.y = 6.45 * 1; q.reach = 34; } },
  raid() {
    const e = rnd() < 0.5 && this.sallyPort(); if (e) { const n = Math.round((7 + Math.min(11, this.wave * 0.8)) * this.diff.horde ** 0.6), b = this.band('hq', { x: e.x, z: e.z, alive: false, name: e.net.name }, n); b.goal = { x: HQ.x + (e.x > HQ.x ? 15 : -15), z: HQ.z + (e.z > HQ.z ? 14 : -14) }; b.hole = e; return this.emit('raid', { x: e.x, z: e.z, name: e.net.name, tunnel: true }, n); }
    const L = this.camps.filter((c) => c.alive); if (!L.length) return; const near = L.filter((c) => hyp(c.x - HQ.x, c.z - HQ.z) < 330), c = pick(near.length && rnd() < 0.85 ? near : L), n = Math.round((8 + Math.min(13, this.wave * 0.9)) * this.diff.horde ** 0.6), b = this.band('hq', c, n, this.wave >= 4 ? 1 + (this.wave >= 9 ? 1 : 0) : 0); b.goal = { x: HQ.x + (c.x > HQ.x ? 15 : -15), z: HQ.z + (c.z > HQ.z ? 14 : -14) }; if (this.wave >= 6 && rnd() < 0.5) { const p = this.nav.free(c.x, c.z + 4, 8, true); this.bandit('bomb', p[0], p[1], b); } this.emit('raid', c, n);
  },
  /** ¿Qué tiene a tiro un bandido? Tropas, convoyes, la base y también zombis cercanos. */
  sight(q) {
    const R = q.reach || q.d.range, c = q.band.kind === 'convoy'; let best = null, bd = 1e9; const see = (x, z, ig = -1) => q.tower || this.nav.los(q.x, q.z, x, z, ig);
    for (const s of this.squads) { if (s.done) continue; const D = hyp(s.x - q.x, s.z - q.z); if (D > R + (s.garrison ? 6 : 0)) continue; if (s.goHeli === undefined && s.aboard) continue; const w = D * (c && s.d.npc ? 0.55 : 1) * (q.d.rocket && s.veh ? 0.4 : 1) + rnd() * 4; if (w < bd && see(s.x, s.z, s.garrison?.id)) { bd = w; best = { s, x: s.x, z: s.z, D }; } }
    if (this.hq.alive && !this.over) { const D = this.rectDist(this.hq, q.x, q.z); if (D < R - 4 && D + 6 < bd) { bd = D + 6; best = { hq: 1, x: HQ.x, z: HQ.z, D }; } }
    this.near(q.x, q.z, 13, (o, d2) => { if (!o.d.bandit && o.hunt) { const D = Math.sqrt(d2); if (D < bd) { bd = D; best = { o, x: o.x, z: o.z, D }; } } }); return best;
  },
  alive(T) { return T && (T.hq ? this.hq.alive : T.o ? !T.o.dead : T.s.alive && !T.s.done); },
  stepBands(dt) {
    this.bandits = this.zeds.filter((q) => q.d.bandit && !q.dead);
    if (!this.over && this.phase !== 'intro' && (this.raidT -= dt) <= 0) { this.raidT = (150 + rnd() * 50) * this.diff.gap; if (this.bandits.length < 60) this.raid(); }
    for (const b of this.bands) {
      b.men = b.men.filter((q) => !q.dead); if (!b.men.length) continue; b.rt -= dt; const C = b.convoy; let G = b.goal;
      if (C) { const v = C.cars.filter((s) => s.alive && !s.done); if (!v.length) { b.convoy = null; b.kind = b.men.length > 5 ? 'hq' : 'back'; b.goal = b.kind === 'hq' ? { x: HQ.x + 15, z: HQ.z - 14 } : { x: b.camp.x, z: b.camp.z }; G = b.goal; } else { const s = v.reduce((p, q) => (hyp(p.x - b.x, p.z - b.z) < hyp(q.x - b.x, q.z - b.z) ? p : q)); if (hyp(s.x - b.x, s.z - b.z) < 60 || b.spot) { b.spot = true; G = s; } } }
      const busy = b.men.filter((q) => q.tgt && q.tgt.D < q.d.range * 0.82).length, eng = b.kind !== 'back' && busy > b.men.length * 0.3; this.planBand(b, eng, dt);
      if (b.kind === 'tunel') continue; if (b.kind === 'guard') { if (eng) b.hot = 6; b.hot = Math.max(0, (b.hot || 0) - dt); continue; }
      if (b.rt <= 0) { b.rt = 2.6; b.path = hyp(G.x - b.x, G.z - b.z) > 5 ? this.nav.path(b.x, b.z, G.x, G.z, b.men.some((q) => q.d.veh)) : []; }
      const lag = Math.max(0, ...b.men.map((q) => hyp(q.x - b.x, q.z - b.z)).filter((v) => v < 60)); let v = eng ? 0 : 4.9 * (lag > 26 ? 0.1 : lag > 14 ? 0.45 : 1) * (C && !b.spot ? 1.45 : 1); const p = b.path[0]; if (p && v) { const dx = p.x - b.x, dz = p.z - b.z, D = hyp(dx, dz); v *= dt; if (D <= v + 0.1) { b.x = p.x; b.z = p.z; b.path.shift(); } else { b.x += dx / D * v; b.z += dz / D * v; } }
      if (b.kind === 'back' && b.esc) { this.vanish(b); if (b.esc.dead) { b.esc = null; b.goal = { x: b.camp.x, z: b.camp.z }; } } else if (b.kind === 'back' && hyp(b.x - b.camp.x, b.z - b.camp.z) < 12) { b.kind = 'guard'; b.x = b.camp.x; b.z = b.camp.z; if (b.camp.alive && b.camp.band && b.camp.band !== b) { for (const q of b.men) { q.band = b.camp.band; q.band.men.push(q); } b.men = []; } }
    }
    this.bands = this.bands.filter((b) => b.men.length || (b.camp.alive && b.camp.band === b));
    for (const c of this.camps) if (c.alive) {
      const men = this.count(c.x, c.z, 27), ours = this.squads.some((s) => !s.d.npc && !s.d.fixed && hyp(s.x - c.x, s.z - c.z) < 25); c.foes = men; c.ours = ours; c.cd -= dt;
      if (ours && men === 0) { c.p += dt / 5; if (c.p >= 1) this.razeCamp(c); } else c.p = Math.max(0, c.p - dt / 8);
      if (c.cd <= 0) { c.cd = 24; if (!ours && c.band.men.length < 8 * this.diff.horde ** 0.5) { if (!this.bands.includes(c.band)) this.bands.push(c.band); const p = this.nav.free(c.x, c.z + 6, 8); this.bandit(pick(['gun', 'gun', 'mg', 'rpg', 'gun', 'sap']), p[0], p[1], c.band); } }
    }
  },
  razeCamp(c) { c.alive = false; c.p = 1; this.supply += 260; this.addXp(45); for (let i = 0; i < 4; i++) this.dropCrate(c.x + rnd() * 16 - 8, c.z + rnd() * 16 - 8); for (const b of this.map.buildings) if (b.type === 'shack' && b.alive && hyp(b.x - c.x, b.z - c.z) < 24) this.after(rnd() * 1.6, () => { this.fx.medium(b.x, b.z, 0.9); this.fx.burn(b.x, b.z, 45, 2, 1); this.sfx('boom', b.x, b.z); this.damageBuilding(b, 1e5); }); this.emit('camp', c, this.camps.filter((q) => q.alive).length); },
  banditShot(q, T, x, y, z, w) {
    const m = T.s && !T.s.veh ? pick(T.s.members.filter((o) => o.st !== 'down' || rnd() < 0.15)) || T.s.members[0] : null, tx = m ? m.x : T.s ? T.s.x : T.o ? T.o.x : HQ.x + rnd() * 10 - 5, tz = m ? m.z : T.s ? T.s.z : T.o ? T.o.z : HQ.z + rnd() * 8 - 4, hit = rnd() < ((q.d.veh ? 0.62 : q.d.snipe ? 1.05 : 0.72) - hyp(tx - x, tz - z) / 120) * (1 - (m?.cov || 0) * 0.6) * (1 - (q.sup || 0) * 0.55) * (this.smokes.length && this.smoked(x, z, tx, tz) ? 0.2 : 1), a = Math.atan2(tx - x, tz - z), g = T.s?.garrison; q.hunt = true; if (T.s) { T.s.shotT = this.t; T.s.sx = q.x; T.s.sz = q.z; if (m) m.sup = Math.min(1, m.sup + (q.d.sup2 || 0.09)); }
    this.fx.tiro(q.d.veh ? 'dshk' : q.d.snipe ? 'svd' : q.d.snd === 'mg' ? 'pkm' : 'ak', { x: x + Math.sin(a) * 1.1, y, z: z + Math.cos(a) * 1.1 }, { x: tx + (hit ? 0 : rnd() * 3 - 1.5), y: hit ? (m ? m.y : T.s?.alt || 0) + 1.3 : 0.1, z: tz + (hit ? 0 : rnd() * 3 - 1.5) }, { quien: q, da: !hit ? 'suelo' : T.hq || g ? 'muro' : T.s?.veh ? 'metal' : 'carne' }); this.sfx(q.d.veh ? 'dshk' : q.d.snipe ? 'svd' : q.d.snd === 'mg' ? 'pkm' : 'ak', x, z, { v: 0.85 }); this.noise(x, z, 24); if (!hit) return;
    const k = q.d.dmg * (0.8 + rnd() * 0.4) * (1 + this.wave * 0.02); if (T.hq) this.hurtHQ(k * 0.7, null); else if (T.o) this.hitZed(T.o, k * 4, null); else if (g && rnd() < 0.55) this.damageBuilding(g, k * 1.6, { x: q.x, z: q.z, y: g.h * (0.6 + rnd() * 0.4), r: 2 }); else this.hurtSquad(T.s, m, k);
  },
  banditRocket(q, x, z, air) { const D = hyp(x - q.x, z - q.z), X = x + (rnd() - 0.5) * 5, Z = z + (rnd() - 0.5) * 5; this.proj.push({ kind: 'rpg', sx: q.x, sz: q.z, x: q.x, y: 1.9 + q.y, y0: 1.9 + q.y, z: q.z, tx: X, tz: Z, t: 0, T: 0.2 + D / 42, ...(air ? { air, y1: air.alt } : {}) }); this.sfx('rocket', q.x, q.z, { v: 0.6 }); this.fx.tiros.destello('rebufo', q.x, q.y + 1.9, q.z, q.x - x, 0, q.z - z); for (let i = 0; i < 3; i++) this.fx.puff(q.x - (x - q.x) / D * 1.5, 1.6, q.z - (z - q.z) / D * 1.5, { s0: 0.8, s1: 3, life: 1, al: 0.6 }); this.noise(q.x, q.z, 40); },
  /** Blindaje según el lado: el frente aguanta, la trasera no. Los blindados giran hacia quien les dispara. */
  plate(s, f, aimed) {
    if (!s.d.armor) return 1; const c = Math.cos(Math.atan2(f.x - s.x, f.z - s.z) - s.yaw), k = c > 0.6 ? 0.6 : c < -0.5 ? 1.6 : 1.1; if (aimed) { s.face = { x: f.x, z: f.z, t: this.t + 7, hit: true, back: s.face?.back || 0 }; if (!s.d.npc && this.ve(s.x, s.z)) this.emit('float', s.x, s.z, k < 1 ? 'FRENTE' : k > 1.3 ? 'TRASERA' : 'COSTADO', k < 1 ? '#9bd84f' : '#ff8a6b'); } return k;
  },
  /** Impacto enemigo: a los nuestros, a la base y a los zombis; no hiere a otros bandidos. */
  enemyBlast(x, z, r, dmg, from) {
    for (const s of [...this.squads]) { if (s.garrison || s.alt > 3) continue; if (s.veh) { const d = hyp(s.x - x, s.z - z); if (d < r + s.d.radius) this.hurtSquad(s, null, dmg * (1 - d / (r + s.d.radius) * 0.6) * this.plate(s, from || { x, z }, !!from)); } else for (const m of [...s.members]) { const d = hyp(m.x - x, m.z - z); if (d < r) this.hurtSquad(s, m, dmg * 0.42 * (1 - d / r * 0.7)); } }
    for (const b of this.map.buildings) if (b.alive && this.rectDist(b, x, z) < r * 0.6) { if (b === this.hq) this.hurtHQ(dmg * 0.8, { x, z }); else if (b.type !== 'shack' && b.type !== 'watchtower') this.damageBuilding(b, dmg * 1.4, { x, z, y: 1.2 + rnd() * Math.min(9, (b.h || 3) * 0.7), r: r * 1.8 }); } this.near(x, z, r, (o) => { if (!o.d.bandit) this.hitZed(o, dmg, null); }); this.fx.medium(x, z, 0.5); this.ground.scorch(x, z, r * 0.8, 0.7); this.sfx('boom', x, z, { v: 0.7 }); if (this.ve(x, z)) this.stage.shake += 0.1; this.noise(x, z, 34);
  },
  /** Camioneta en combate: salta entre puestos de tiro a los que llega en recta. Si un edificio le corta el paso, vuelve por donde vino en vez de rodearlo. */
  puestoRaider(q, T, dt) {
    q.sitT = (q.sitT || 0) - dt; const P = q.puesto, n = this.nav; if (P && q.sitT > 0 && hyp(P.tx - T.x, P.tz - T.z) < 10) return; const fijo = T.hq || T.s?.garrison, a0 = Math.atan2(q.x - T.x, q.z - T.z), d = q.lado ||= rnd() < 0.5 ? 1 : -1; q.path = []; q.puesto = { tx: T.x, tz: T.z }; q.sitT = (fijo ? 5 : 1.8) + rnd() * 2;
    for (const [k, r] of [[1, 17], [0.6, 17], [1, 20], [-1, 17], [-0.6, 17], [-1, 20], [0, 17]]) { const a = a0 + d * k * 0.95, x = T.x + Math.sin(a) * r, z = T.z + Math.cos(a) * r; if (n.isBlocked(x, z) || n.near[n.i(x, z)] || n.anda(q.x, q.z, x, z) > 1) continue; if (k < 0) q.lado = -d; q.path = [{ x, z }]; return; }
  },
  stepRaider(q, dt, tx, tz) {
    const D = hyp(tx - q.x, tz - q.z), T = q.tgt, n = this.nav; q.path ||= []; q.rp = (q.rp || 0) - dt; if (T && T.D < 24) this.puestoRaider(q, T, dt); else { q.puesto = null; if (q.rp <= 0) { q.rp = 1.6 + rnd(); if (D > 4) { const e = q.path.at(-1); if (!e || hyp(e.x - tx, e.z - tz) > 5) { const [x, z] = n.alLado(tx, tz, q); q.path = n.path(q.x, q.z, x, z, true); } } else q.path = []; } }
    q.barrera = true; if (q.path.length) this.conduceRuta(q, dt, q.sp * (T || D > 26 ? 1 : 0.55), 'raider'); else q.v *= 1 - Math.min(1, dt * 4);
    if (q.v > 3) { q.ds = (q.ds || 0) - dt; if (q.ds <= 0) { q.ds = 0.09; this.fx.dust(q.x - Math.sin(q.yaw) * 2.6, q.z - Math.cos(q.yaw) * 2.6, 1, 1.3); } for (const s of this.squads) if (!s.veh && !s.garrison) for (const m of [...s.members]) if (hyp(m.x - q.x, m.z - q.z) < 1.9) this.hurtSquad(s, m, 60 * dt * q.v / 4); }
    if (T && !this.over) { const x = T.s ? T.s.x : T.o ? T.o.x : T.x, z = T.s ? T.s.z : T.o ? T.o.z : T.z, a = Math.atan2(x - q.x, z - q.z); q.tyaw = turn(q.tyaw, a, dt * 5); let e = Math.abs(a - q.tyaw) % TAU; if (e > Math.PI) e = TAU - e; if (q.cd <= 0 && e < 0.2) { q.cd = 1 / q.d.rate; this.banditShot(q, T, q.x + Math.sin(a) * 1.4, 2.6, q.z + Math.cos(a) * 1.4, 0.16); } } else q.tyaw = turn(q.tyaw, q.yaw, dt * 3);
    q.obj.position.set(q.x, Math.abs(Math.sin(this.t * 14 + q.i)) * 0.02 * q.v / 6, q.z); q.obj.rotation.y = q.yaw; q.turret.rotation.y = q.tyaw - q.yaw;
  },
  killRaider(q, s) { q.dead = true; this.stats.kills++; this.supply += q.d.sup; this.addXp(q.d.xp); if (s && s.alive) s.kills += 8; quema(q.obj); q.obj.remove(q.turret); this.fx.burn(q.x, q.z, 24, 1.5, 0.8); this.fx.debris(q.x, q.z, 8, 0.8); this.after(38, () => this.scene.remove(q.obj)); this.after(0.05, () => this.explode(q.x, q.z, 5, 90, { medium: 0.85 })); if (rnd() < 0.6) this.dropCrate(q.x + 5, q.z + 2); this.emit('toast', 'Camioneta bandida destruida', 'good'); },
};
