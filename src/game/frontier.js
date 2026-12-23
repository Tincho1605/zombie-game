// Mundo abierto: niebla de exploración, reservas de la base, convoyes del cuartel y bandidos.
import * as THREE from 'three';
import { mesh } from '../engine/assets.js'; import { Anim } from '../engine/crowd.js'; import { HALF } from './nav.js'; import { HQ, FORT, CAMPS, ROUTES } from './map.js'; import { BANDITS, STOCK } from './data.js';
const rnd = Math.random, TAU = Math.PI * 2, pick = (a) => a[rnd() * a.length | 0], hyp = Math.hypot, EC = 8, E = HALF * 2 / EC;
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };
const DROP = { x: 122, z: 95 };   // muelle de descarga, junto a la base

export const Frontier = {
  initFrontier() {
    this.stock = 100; this.short = false; this.convoy = null; this.convoyCd = 0; this.delivered = 0; this.bands = []; this.raidT = 230; this.bandN = 1;
    this.seen = new Uint8Array(E * E); this.fogPix = new Uint8Array(E * E); this.fogT = 0; const t = this.fogMap = new THREE.DataTexture(this.fogPix, E, E, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.stage.fogTex = t; this.stage.fog = 1; this.stage.world = HALF * 2;
    this.reveal(HQ.x, HQ.z, 88); this.reveal(61, 30, 58); this.reveal(FORT.x, FORT.z, 60); for (const r of ROUTES) for (let i = 1; i < r.pts.length; i++) { const [a, b] = r.pts[i - 1], [c, d] = r.pts[i]; for (let k = 0; k <= 1; k += 0.2) this.reveal(a + (c - a) * k, b + (d - b) * k, 21); } this.fogPix.set(this.seen);
    this.camps = CAMPS.map((c, i) => ({ ...c, i, r: 24, alive: true, seen: false, cd: 20, p: 0 })); for (const c of this.camps) this.garrisonCamp(c);
    this.guards = []; const F = FORT; for (const [x, z, a, k] of [[-6, 34, 0, 's_rifle'], [6, 34, 0, 's_rifle'], [-9, 30, 0.4, 's_mg'], [3, -2, 1, 's_rifle'], [5, -3, 4, 's_medic'], [-16, 12, 2, 's_rifle'], [16, 8, 5, 's_rifle'], [22, 2, 3, 's_rifle']]) this.guards.push({ ch: k, x: F.x + x, z: F.z + z, yaw: a, an: new Anim(k, 'idle') });
    for (const [n, x, z, a] of [['truck', 8, 14, 0.2], ['truck', 14, 4, 0.1], ['apc', -4, 18, 2.9], ['technical', 24, 18, 1.4], ['tank_hull', 34, 6, 2.6], ['paladin', 34, -8, 2.6], ['blackhawk', -26, 26, 0.6]]) { const m = mesh(n); m.position.set(F.x + x, 0, F.z + z); m.rotation.y = a; m.scale.setScalar(1.1); this.scene.add(m); const T = { apc: ['apc_turret', 0, 2.1, 0.2], technical: ['technical_turret', 0, 1.95, 0.1], tank_hull: ['tank_turret', 0, 1.52, 0.1], paladin: ['paladin_turret', 0, 1.46, -0.75], blackhawk: ['rotor', 0, 3.5, 0.4] }[n]; if (T) { const u = mesh(T[0]); u.position.set(T[1], T[2], T[3]); m.add(u); } }
  },
  // ---------- exploración ----------
  reveal(x, z, r) { const c0 = Math.max(0, (x - r + HALF) / EC | 0), c1 = Math.min(E - 1, (x + r + HALF) / EC | 0), r0 = Math.max(0, (z - r + HALF) / EC | 0), r1 = Math.min(E - 1, (z + r + HALF) / EC | 0); for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) if (hyp((i + 0.5) * EC - HALF - x, (j + 0.5) * EC - HALF - z) < r) this.seen[j * E + i] = 255; },
  explored(x, z) { const i = (x + HALF) / EC | 0, j = (z + HALF) / EC | 0; return i >= 0 && j >= 0 && i < E && j < E && this.seen[j * E + i] > 0; },
  stepFog(dt) {
    this.fogT -= dt; if (this.fogT > 0) return; this.fogT = 0.1; this.fogK = (this.fogK || 0) + 1;
    if (this.fogK % 4 === 0) { for (const s of this.squads) this.reveal(s.x, s.z, s.d.npc ? 26 : s.d.elite ? 58 : 44); for (const s of this.sectors) if (s.own) this.reveal(s.x, s.z, 46); for (const p of this.proj) if (p.kind === 'plane') this.reveal(p.x, p.z, 40); for (const c of this.camps) if (!c.seen && this.explored(c.x, c.z)) { c.seen = true; if (c.alive) this.emit('campFound', c); } }
    let k = false; const a = this.seen, b = this.fogPix; for (let i = 0; i < a.length; i++) if (b[i] < a[i]) { b[i] = Math.min(255, b[i] + 32); k = true; } if (k) this.fogMap.needsUpdate = true;
  },
  // ---------- reservas ----------
  stepStock(dt) {
    if (this.phase === 'intro') return; const farm = this.sectors.find((s) => s.id === 'granja')?.own; this.stock = Math.max(0, this.stock - STOCK.drain * (farm ? STOCK.farm : 1) * dt); this.convoyCd = Math.max(0, this.convoyCd - dt);
    if (this.stock <= 0 && !this.short) { this.short = true; this.emit('shortage', true); this.sfx('warn'); } else if (this.stock > 0 && this.short) { this.short = false; this.emit('shortage', false); }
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
    const n = Math.round((8 + Math.min(9, this.wave * 0.7)) * this.diff.horde ** 0.6), b = this.band('convoy', best.c, n, this.wave >= 3 || this.diffId === 'hard' ? 1 + (this.wave > 9 ? 1 : 0) : 0); const a = rnd() * TAU; b.goal = { x: best.x + Math.cos(a) * 9, z: best.z + Math.sin(a) * 9 }; b.convoy = C; C.band = b;
  },
  stepConvoy(dt) {
    const C = this.convoy; if (!C) return; C.t += dt; const run = C.cars.filter((s) => s.alive && !s.done), near = this.bandits.some((q) => !q.dead && run.some((s) => hyp(q.x - s.x, q.z - s.z) < 30));
    if (near) C.halt += dt; else C.halt = Math.max(0, C.halt - dt * 3); const stop = near && C.halt < 26;   // si nadie acude, al final intentan pasar a la fuerza
    run.forEach((s, i) => { const a = run[i - 1], gap = a ? hyp(a.x - s.x, a.z - s.z) : 99, b = run[i + 1], tail = b ? hyp(b.x - s.x, b.z - s.z) : 0; s.pace = stop ? (s.type === 'escort' ? 0 : 0.05) : near ? 0.55 : gap < 9.5 ? 0.1 : gap < 12 ? 0.7 : tail > 26 ? 0.45 : 1; });
    for (const s of run) if (hyp(s.x - DROP.x, s.z - DROP.z) < 9 || !s.path.length) {
      s.done = true; s.pace = 1; if (s.type === 'truck') { C.inn++; const before = this.stock; this.stock = Math.min(100, this.stock + STOCK.truck); this.supply += STOCK.supply; this.addXp(8); this.sfx('crate', s.x, s.z); this.emit('float', s.x, s.z, `+${STOCK.supply}`); this.emit('delivery', C, Math.round(this.stock - before)); }
      s.path = [{ x: DROP.x + 14, z: DROP.z + 4 }, ...[...C.pts].reverse().slice(1).map(([x, z]) => ({ x: x + 4, z }))]; s.state = 'move';
    }
    for (const s of C.cars) if (s.alive && s.done && (!s.path.length || (hyp(s.x - HQ.x, s.z - HQ.z) > 66 && !this.stage.onScreen(s.x, s.z, 1.2)))) { s.alive = false; this.squads.splice(this.squads.indexOf(s), 1); this.scene.remove(s.obj); }
    C.lost = C.cars.filter((s) => s.type === 'truck' && !s.alive && !s.done).length;
    if (!C.over && C.inn + C.lost >= C.trucks) { C.over = true; if (C.inn) this.delivered++; this.convoyCd = C.inn ? STOCK.cooldown : 32; this.emit('convoyEnd', C); }
    if (C.over && !C.cars.some((s) => s.alive)) this.convoy = null;
  },
  convoyLoss(s) { for (let i = 0; i < 2; i++) this.dropCrate(s.x + rnd() * 6 - 3, s.z + rnd() * 6 - 3); this.emit('truckLost', s); },
  convoyHit(s) { const C = s.convoy; if (!C || C.hit || s.done) return; C.hit = true; this.lastAlert = { x: s.x, z: s.z }; this.emit('convoyHit', C, s); this.sfx('warn'); },
  // ---------- bandidos ----------
  bandit(type, x, z, band) {
    const d = BANDITS[type], h = 0.95 + rnd() * 0.1, t = 0.8 + rnd() * 0.45; const q = { type, d, x, z, y: 0, yaw: rnd() * TAU, hp: d.hp * this.diff.hp * (1 + this.wave * 0.04), sp: d.speed * (0.92 + rnd() * 0.16), hunt: false, cd: rnd() * 1.5, think: rnd() * 0.4, dx: 0, dz: 0, tgt: null, fl: 0, burn: 0, rage: 0, s: h * 1.42, r: t, g: t, b: t, dead: false, kx: 0, kz: 0, band, i: band.n++, fire: 0, wall: null };
    q.max = q.hp; if (d.veh) { const g = q.obj = new THREE.Group(), u = q.turret = mesh('raider_turret'); g.add(mesh('raider'), u); u.position.set(0, 1.12, 1.35); g.scale.setScalar(1.1); this.scene.add(g); q.tyaw = q.yaw; q.v = 0; } else q.an = new Anim(d.ch, 'idle'); this.zeds.push(q); band.men.push(q); return q;
  },
  band(goal, camp, n, cars = 0) {
    const b = { id: this.bandN++, kind: goal, camp, x: camp.x, z: camp.z, goal: { x: camp.x, z: camp.z }, path: [], rt: 0, men: [], n: 0, spot: false }; const put = (k) => { const p = this.nav.free(camp.x + rnd() * 14 - 7, camp.z + 2 + rnd() * 10 - 5, 8, k === 'raider'); this.bandit(k, p[0], p[1], b); };
    for (let i = 0; i < n; i++) put(i % (goal === 'convoy' ? 3 : 5) === 2 ? 'rpg' : 'gun'); for (let i = 0; i < cars; i++) put('raider'); this.bands.push(b); return b;
  },
  garrisonCamp(c) { const b = c.band = this.band('guard', c, Math.round(8 * this.diff.horde ** 0.5)); for (const w of this.map.towers[c.i]) { const q = this.bandit('gun', w.x, w.z, b); q.tower = w; q.y = 6.45 * 1; q.reach = 34; } },
  raid() {
    const L = this.camps.filter((c) => c.alive); if (!L.length) return; const c = pick(L), n = Math.round((8 + Math.min(13, this.wave * 0.9)) * this.diff.horde ** 0.6), b = this.band('hq', c, n, this.wave >= 4 ? 1 + (this.wave >= 9 ? 1 : 0) : 0); b.goal = { x: HQ.x + (c.x > HQ.x ? 15 : -15), z: HQ.z + (c.z > HQ.z ? 14 : -14) }; this.emit('raid', c, n);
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
      const busy = b.men.filter((q) => q.tgt && q.tgt.D < q.d.range * 0.82).length, eng = busy > b.men.length * 0.35;
      if (b.kind === 'guard') { if (eng) b.hot = 6; b.hot = Math.max(0, (b.hot || 0) - dt); continue; }
      if (b.rt <= 0) { b.rt = 2.6; b.path = hyp(G.x - b.x, G.z - b.z) > 5 ? this.nav.path(b.x, b.z, G.x, G.z, b.men.some((q) => q.d.veh)) : []; }
      const lag = Math.max(0, ...b.men.map((q) => hyp(q.x - b.x, q.z - b.z)).filter((v) => v < 60)); let v = eng ? 0 : 4.9 * (lag > 26 ? 0.1 : lag > 14 ? 0.45 : 1) * (C && !b.spot ? 1.45 : 1); const p = b.path[0]; if (p && v) { const dx = p.x - b.x, dz = p.z - b.z, D = hyp(dx, dz); v *= dt; if (D <= v + 0.1) { b.x = p.x; b.z = p.z; b.path.shift(); } else { b.x += dx / D * v; b.z += dz / D * v; } }
      if (b.kind === 'back' && hyp(b.x - b.camp.x, b.z - b.camp.z) < 12) { b.kind = 'guard'; b.x = b.camp.x; b.z = b.camp.z; if (b.camp.band && b.camp.band !== b) { for (const q of b.men) { q.band = b.camp.band; q.band.men.push(q); } b.men = []; } }
    }
    this.bands = this.bands.filter((b) => b.men.length || (b.camp.alive && b.camp.band === b));
    for (const c of this.camps) if (c.alive) {
      const men = this.count(c.x, c.z, 27), ours = this.squads.some((s) => !s.d.npc && !s.d.fixed && hyp(s.x - c.x, s.z - c.z) < 25); c.foes = men; c.ours = ours; c.cd -= dt;
      if (ours && men === 0) { c.p += dt / 5; if (c.p >= 1) this.razeCamp(c); } else c.p = Math.max(0, c.p - dt / 8);
      if (c.cd <= 0) { c.cd = 24; if (!ours && c.band.men.length < 8 * this.diff.horde ** 0.5) { if (!this.bands.includes(c.band)) this.bands.push(c.band); const p = this.nav.free(c.x, c.z + 6, 8); this.bandit(rnd() < 0.2 ? 'rpg' : 'gun', p[0], p[1], c.band); } }
    }
  },
  razeCamp(c) { c.alive = false; c.p = 1; this.supply += 260; this.addXp(45); for (let i = 0; i < 4; i++) this.dropCrate(c.x + rnd() * 16 - 8, c.z + rnd() * 16 - 8); for (const b of this.map.buildings) if (b.type === 'shack' && b.alive && hyp(b.x - c.x, b.z - c.z) < 24) this.after(rnd() * 1.6, () => { this.fx.medium(b.x, b.z, 0.9); this.fx.burn(b.x, b.z, 45, 2, 1); this.sfx('boom', b.x, b.z); this.damageBuilding(b, 1e5); }); this.sfx('capture'); this.emit('camp', c, this.camps.filter((q) => q.alive).length); },
  stepBandit(q, dt) {
    const d = q.d, b = q.band; q.fl = Math.max(0, q.fl - dt * 5); q.fire = Math.max(0, q.fire - dt); q.cd -= dt; if (q.burn > 0) { q.burn -= dt; q.hp -= 17 * dt; if (rnd() < dt * 9) this.fx.flame(q.x, 1.4, q.z, { s0: 1, s1: 2, life: 0.4, vy: 1.6 }); if (q.hp <= 0) return this.killZed(q); }
    if (q.tower && !q.tower.alive) return this.killZed(q); q.think -= dt; if (q.think <= 0) { q.think = 0.35 + rnd() * 0.2; q.tgt = this.sight(q); q.far = true; } if (!this.alive(q.tgt)) q.tgt = null; const T = q.tgt;
    let tx, tz; if (b.kind === 'guard') { const a = q.i * 2.399, r = 4 + (q.i * 1.7) % 7; tx = b.camp.x + 1 + Math.cos(a) * r; tz = b.camp.z + 3 + Math.sin(a) * r; if (T && !T.o && T.D > d.range * 0.7) { tx = T.x; tz = T.z; } } else { const a = q.i * 2.399, r = d.veh ? 8 : 1.6 + Math.sqrt(q.i) * 1.5; tx = b.x + Math.cos(a) * r; tz = b.z + Math.sin(a) * r; }
    if (d.veh) return this.stepRaider(q, dt, tx, tz); const dx = tx - q.x, dz = tz - q.z, D = hyp(dx, dz); let run = false;
    if (!q.tower && !q.det?.length && D > (q.go ? 0.7 : 2.4) && !(T && T.D < d.range * 0.72 && D < 11)) { q.go = true; const v = Math.min(D, q.sp * (D > 9 ? 1.25 : 1) * dt), X = q.x + dx / D * v, Z = q.z + dz / D * v; run = true; if (!this.nav.isBlocked(X, Z)) { q.x = X; q.z = Z; } else if (!this.nav.isBlocked(X, q.z)) q.x = X; else if (!this.nav.isBlocked(q.x, Z)) q.z = Z; else run = false; } else q.go = false;
    // si hay un muro de por medio, cada uno busca su propio camino
    if (q.far && !q.tower) { q.far = false; if (D > 7 && !(T && T.D < d.range * 0.72) && !this.nav.walk(q, { x: tx, z: tz })) { if (!q.det || hyp(q.dtx - tx, q.dtz - tz) > 9) { q.det = this.nav.path(q.x, q.z, tx, tz); q.dtx = tx; q.dtz = tz; } } else q.det = null; }
    if (q.det?.length) { const p = q.det[0], ax = p.x - q.x, az = p.z - q.z, L = hyp(ax, az) || 1, v = q.sp * dt; if (L < v + 0.3) q.det.shift(); else { q.x += ax / L * v; q.z += az / L * v; run = true; q.yaw = turn(q.yaw, Math.atan2(ax, az), dt * 9); } if (!q.det.length) q.det = null; } else if (run) q.yaw = turn(q.yaw, Math.atan2(dx, dz), dt * 9);
    q.x += q.kx * dt; q.z += q.kz * dt; const f = Math.exp(-dt * 6); q.kx *= f; q.kz *= f; if (!q.tower && this.nav.block[this.nav.i(q.x, q.z)]) { const p = this.nav.free(q.x, q.z, 6); q.x += (p[0] - q.x) * 0.3; q.z += (p[1] - q.z) * 0.3; }
    if (T && !this.over) { const x = T.s ? T.s.x : T.o ? T.o.x : T.x, z = T.s ? T.s.z : T.o ? T.o.z : T.z, a = Math.atan2(x - q.x, z - q.z); if (!run) q.yaw = turn(q.yaw, a, dt * 11); if (q.cd <= 0 && (!run || !d.rocket)) { q.cd = (1 / d.rate) * (0.7 + rnd() * 0.6) * (run ? 1.7 : 1); q.fire = 0.6; if (d.rocket) this.banditRocket(q, x, z, T.s?.alt > 3 ? T.s : null); else this.banditShot(q, T, q.x, q.y + 1.7, q.z, 0.12); } }
    q.an.play(run ? 'run' : q.fire > 0 ? (q.i % 2 && !q.tower ? 'kneel' : 'fire') : 'idle'); q.an.step(dt);
  },
  banditShot(q, T, x, y, z, w) {
    const m = T.s && !T.s.veh ? pick(T.s.members) : null, tx = m ? m.x : T.s ? T.s.x : T.o ? T.o.x : HQ.x + rnd() * 10 - 5, tz = m ? m.z : T.s ? T.s.z : T.o ? T.o.z : HQ.z + rnd() * 8 - 4, hit = rnd() < (q.d.veh ? 0.62 : 0.72) - hyp(tx - x, tz - z) / 120, a = Math.atan2(tx - x, tz - z), g = T.s?.garrison; q.hunt = true;
    this.fx.tracer({ x: x + Math.sin(a), y, z: z + Math.cos(a) }, { x: tx + (hit ? 0 : rnd() * 3 - 1.5), y: hit ? (m ? m.y : T.s?.alt || 0) + 1.3 : 0.2, z: tz + (hit ? 0 : rnd() * 3 - 1.5) }, [1, 0.42, 0.25], w * 1.7, 8); this.fx.muzzle(x + Math.sin(a) * 1.1, y, z + Math.cos(a) * 1.1, w * 7); this.sfx(q.d.veh ? 'hmg' : 'rifle', x, z, { v: 0.7 }); this.noise(x, z, 24); if (!hit) return;
    const k = q.d.dmg * (0.8 + rnd() * 0.4) * (1 + this.wave * 0.02); if (T.hq) this.hurtHQ(k * 0.7); else if (T.o) this.hitZed(T.o, k * 4, null); else if (g && rnd() < 0.55) this.damageBuilding(g, k * 1.6); else this.hurtSquad(T.s, m, k);
  },
  banditRocket(q, x, z, air) { const D = hyp(x - q.x, z - q.z), X = x + (rnd() - 0.5) * 5, Z = z + (rnd() - 0.5) * 5; this.proj.push({ kind: 'rpg', sx: q.x, sz: q.z, x: q.x, y: 1.9 + q.y, y0: 1.9 + q.y, z: q.z, tx: X, tz: Z, t: 0, T: 0.2 + D / 42, ...(air ? { air, y1: air.alt } : {}) }); this.sfx('rocket', q.x, q.z, { v: 0.6 }); this.fx.muzzle(q.x, q.y + 1.9, q.z, 2); for (let i = 0; i < 3; i++) this.fx.puff(q.x - (x - q.x) / D * 1.5, 1.6, q.z - (z - q.z) / D * 1.5, { s0: 0.8, s1: 3, life: 1, al: 0.6 }); this.noise(q.x, q.z, 40); },
  /** Impacto enemigo: a los nuestros, a la base y a los zombis; no hiere a otros bandidos. */
  enemyBlast(x, z, r, dmg) {
    for (const s of [...this.squads]) { if (s.garrison || s.alt > 3) continue; if (s.veh) { const d = hyp(s.x - x, s.z - z); if (d < r + s.d.radius) this.hurtSquad(s, null, dmg * (1 - d / (r + s.d.radius) * 0.6)); } else for (const m of [...s.members]) { const d = hyp(m.x - x, m.z - z); if (d < r) this.hurtSquad(s, m, dmg * 0.42 * (1 - d / r * 0.7)); } }
    for (const b of this.map.buildings) if (b.alive && this.rectDist(b, x, z) < r * 0.6) { if (b === this.hq) this.hurtHQ(dmg * 0.8); else if (b.type !== 'shack' && b.type !== 'watchtower') this.damageBuilding(b, dmg * 1.4); } this.near(x, z, r, (o) => { if (!o.d.bandit) this.hitZed(o, dmg, null); }); this.fx.medium(x, z, 0.5); this.ground.scorch(x, z, r * 0.8, 0.7); this.sfx('boom', x, z, { v: 0.7 }); if (this.stage.onScreen(x, z)) this.stage.shake += 0.1; this.noise(x, z, 34);
  },
  stepRaider(q, dt, tx, tz) {
    const D = hyp(tx - q.x, tz - q.z), T = q.tgt, n = this.nav; q.rp = (q.rp || 0) - dt; if (T && T.D < 24) { q.orb = (q.orb ?? rnd() * 6) + dt * 0.35; tx = T.x + Math.cos(q.orb) * 17; tz = T.z + Math.sin(q.orb) * 17; } if (q.rp <= 0) { q.rp = 1.6 + rnd(); q.path = D > 4 || T ? n.path(q.x, q.z, tx, tz, true) : []; }
    const p = q.path?.[0]; let vm = 0; if (p) { const L = hyp(p.x - q.x, p.z - q.z); if (L < 2.2) q.path.shift(); else { const a = Math.atan2(p.x - q.x, p.z - q.z); let e = Math.abs(a - q.yaw) % TAU; if (e > Math.PI) e = TAU - e; q.yaw = turn(q.yaw, a, dt * 2.7); vm = q.sp * (e > 1.1 ? 0.25 : e > 0.5 ? 0.6 : 1) * (T || D > 26 ? 1 : 0.55); } } q.v += (vm - q.v) * Math.min(1, dt * 2.4); const X = q.x + Math.sin(q.yaw) * q.v * dt, Z = q.z + Math.cos(q.yaw) * q.v * dt; if (!n.isBlocked(X, Z)) { q.x = X; q.z = Z; } else { q.v *= 0.5; q.yaw += dt * 2; const f = n.free(q.x, q.z, 6); q.x += (f[0] - q.x) * 0.1; q.z += (f[1] - q.z) * 0.1; }
    if (q.v > 3) { q.ds = (q.ds || 0) - dt; if (q.ds <= 0) { q.ds = 0.09; this.fx.dust(q.x - Math.sin(q.yaw) * 2.6, q.z - Math.cos(q.yaw) * 2.6, 1, 1.3); } for (const s of this.squads) if (!s.veh && !s.garrison) for (const m of [...s.members]) if (hyp(m.x - q.x, m.z - q.z) < 1.9) this.hurtSquad(s, m, 60 * dt * q.v / 4); }
    if (T && !this.over) { const x = T.s ? T.s.x : T.o ? T.o.x : T.x, z = T.s ? T.s.z : T.o ? T.o.z : T.z, a = Math.atan2(x - q.x, z - q.z); q.tyaw = turn(q.tyaw, a, dt * 5); let e = Math.abs(a - q.tyaw) % TAU; if (e > Math.PI) e = TAU - e; if (q.cd <= 0 && e < 0.2) { q.cd = 1 / q.d.rate; this.banditShot(q, T, q.x + Math.sin(a) * 1.4, 2.6, q.z + Math.cos(a) * 1.4, 0.16); } } else q.tyaw = turn(q.tyaw, q.yaw, dt * 3);
    q.obj.position.set(q.x, Math.abs(Math.sin(this.t * 14 + q.i)) * 0.02 * q.v / 6, q.z); q.obj.rotation.y = q.yaw; q.turret.rotation.y = q.tyaw - q.yaw;
  },
  killRaider(q, s) { q.dead = true; this.stats.kills++; this.supply += q.d.sup; this.addXp(q.d.xp); if (s && s.alive) s.kills += 8; q.obj.traverse((o) => { if (o.isMesh) o.material = this.burnt ||= new THREE.MeshLambertMaterial({ color: 0x1c1815 }); }); q.obj.remove(q.turret); this.fx.burn(q.x, q.z, 24, 1.5, 0.8); this.fx.debris(q.x, q.z, 8, 0.8); this.after(38, () => this.scene.remove(q.obj)); this.after(0.05, () => this.explode(q.x, q.z, 5, 90, { medium: 0.85 })); if (rnd() < 0.6) this.dropCrate(q.x, q.z); this.emit('toast', 'Camioneta bandida destruida', 'good'); },
};
