// Simulación: escuadras, zombis, combate, artillería, sectores, hordas y progresión.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { Erosion } from './erosion.js'; import { Equipo } from './equipo.js'; import { Misil, flightTime } from './misil.js';
import { mesh, Pool, A } from '../engine/assets.js'; import { quema } from '../engine/relief.js';
import { CrowdType, Anim, VISTA } from '../engine/crowd.js'; import { cuadro } from '../engine/mueve.js';
import { HALF, CELL, N } from './nav.js';
import { SECTORS, NESTS, HQ } from './map.js';
import { UNITS as OWN, ALLIES, BANDITS, ZOMBIES, POWERS, CARDS, DIFF, HQ_LEVELS } from './data.js'; import { Frontier } from './frontier.js'; import { Guerrilla } from './guerrilla.js'; import { Mando } from './mando.js'; import { CASCO, Cuerpos } from './cuerpos.js'; import { FIS, Fisica } from '../engine/fisica.js'; import { Conduce } from './conduce.js'; import { Derribo } from './derribo.js'; import { Rastro } from './rastro.js'; import { Obras, OBRAS } from './obras.js'; import { Desembarco } from './desembarco.js'; import { Campo } from './campo.js'; import { Logistica } from './logistica.js'; import { Plaga } from './plaga.js'; import { Historia } from './historia.js'; import { Gentio } from './gentio.js'; import { Night } from './night.js'; import { Industry, LAUNCH } from './industry.js'; import { biomeAt, BIOMES } from './biomes.js'; import { Gore } from './gore.js'; import { Arsenal } from './arsenal.js'; import { Poblar } from './poblar.js'; import { Tactics } from './tactics.js';
const UNITS = { ...OWN, ...ALLIES };

/** Qué ficha de disparo.js usa cada unidad. */
const ARMA = { sniper: 'tirador', op: 'op', apc: 'auto', bradley: 'auto', apache: 'auto', tank: 'mg', blackhawk: 'mg', cram: 'vulcan', technical: 'm2', escort: 'm2', turret: 'm2', hq: 'm2' }, armaDe = (s) => ARMA[s.type] || (s.d.ch === 's_mg' ? 'mg' : s.d.heavyCal ? 'm2' : 'fusil');
const SC = 1.42, G = 4, GN = Math.ceil(HALF * 2 / G), TAU = Math.PI * 2;
const angTo = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };
const pick = (a) => a[rnd() * a.length | 0];

const d2 = (s) => s.d.radius + 0.6;
export class Game {
  constructor(stage, ground, map, fx, audio, o = {}) {
    Object.assign(this, { stage, ground, map, fx, audio, nav: map.nav, scene: stage.scene, diff: DIFF[o.diff || 'normal'], diffId: o.diff || 'normal', endless: !!o.endless, modo: o.modo || 'horda', red: !!o.red, vistas: [], quien: 0 }); this.nav.firme = this.red; this.initEquipo();
    this.on = {}; this.t = 0; this.scale = 1; this.slow = 0; this.over = null; this.squads = []; this.zeds = []; this.corpses = []; this.proj = []; this.gas = []; this.marks = []; this.timers = []; this.uid = 1;
    const pk = this.perks = o.perks || {};
    this.mod = { dmg: 1, rate: 1, hp: 1, vehHp: 1, range: 1, income: 0, mortarN: 9, powerCd: 1, reload: 1, speed: 1, pop: pk.pop || 0, burn: 0, boom: 0, blast: 1, rockets: 0, regen: false, chain: false, turret: 1, turretCost: 1, mirv: false, planes: 1, startRank: 0, reaper: false };
    this.supply = 140 + (pk.sup || 0) * 60; this.xp = 0; this.level = 1; this.xpNeed = 45; this.cards = {}; this.pending = 0; this.queue = [];
    this.stats = { kills: 0, best: 0, lost: 0, nests: 0, arty: 0, built: 0 }; this.powers = Object.fromEntries(Object.keys(POWERS).map((k) => [k, 0]));
    this.sectors = SECTORS.map((s) => ({ ...s, p: 0, own: false, contested: false })); this.nests = NESTS.map((n, i) => this.makeNest(n, i));
    this.hq = map.hq; this.hq.maxHp = this.hq.hp = 4200 * (1 + 0.2 * (pk.hq || 0)); this.hq.level = 0; this.hq.cd = 0; this.hqGun = mesh('m2_nest'); this.hqGun.position.set(HQ.x - 5.5, 1.6, HQ.z + 6); this.hqGun.scale.setScalar(1.25); this.scene.add(this.hqGun);
    this.crowd = {}; for (const z of Object.values(ZOMBIES)) this.crowd[z.ch] = new CrowdType(this.scene, z.ch, z.heavy ? 150 : stage.q === 'low' ? 700 : 1150); for (const u of Object.values(UNITS)) if (u.ch) this.crowd[u.ch] = new CrowdType(this.scene, u.ch, 90); this.crowd.c_sci = new CrowdType(this.scene, 'c_sci', 20); for (const u of Object.values(BANDITS)) if (u.ch) this.crowd[u.ch] = new CrowdType(this.scene, u.ch, 130);
    this.head = new Int32Array(GN * GN).fill(-1); this.next = new Int32Array(3000); this.used = []; this.cratePool = new Pool(this.scene, 'crate', 32); this.crates = []; this.rockets = new Pool(this.scene, 'rocket', 60); this.bombs = new Pool(this.scene, 'bomb', 30); this.shells = new Pool(this.scene, 'mortar', 30);
    this.wave = 0; this.nextWave = 1e9; this.flowT = 0; this.flowN = 0; this.phase = 'intro'; this.combo = { n: 0, t: 0 }; this.artyKills = 0; this.noiseCd = 0; this.danger = 0; this.lastAlert = { x: HQ.x, z: HQ.z };
    for (let i = 0; i < 10; i++) this.dropCrate();
    this.bandits = []; this.initDerribo(); this.initRastro(); this.initTactics(); this.populate(); this.initFrontier(); this.initIndustry(); this.initGore(); this.initArsenal(); this.initPoblar(); this.initGuerrilla(); this.initMando(); this.initObras(); this.initDesembarco(); this.initCampo(); this.initLogistica(); this.initPlaga(); this.initErosion(); if (!o.sinGentio) this.initGentio(); this.computeFlow(); this.nav.work(400);
  }
  /** ¿Lo ve alguien? Solo en una partida suelta depende de esta pantalla; en el cooperativo cuentan por igual las de todos. */
  ve(x, z, m = 1) { if (!this.red) return this.stage.onScreen(x, z, m); for (const v of this.vistas) if (v && Math.hypot(x - v.x, z - v.z) < v.r * m) return true; return false; }
  /** Calidad que puede influir en la partida: igual para todos en el cooperativo. */
  get cal() { return this.red ? 'mid' : this.stage.q; }
  /** A qué distancia queda la cámara más cercana (negativa si lo ve). */
  lejos(x, z) { if (!this.red) { const c = this.stage.target, a = x - c.x, b = z - c.z; return Math.sqrt(a * a + b * b) - this.stage.alcance; } let d = 1e9; for (const v of this.vistas) if (v) d = Math.min(d, Math.hypot(x - v.x, z - v.z) - v.r); return d; }
  emit(k, ...a) { (this.on[k] || []).forEach((f) => f(...a)); }
  listen(k, f) { (this.on[k] ||= []).push(f); }
  after(t, f) { this.timers.push({ t, f }); }
  sfx(n, x, z, o) { this.audio?.play(n, x, z, o); }
  /** Gruñe y abre la boca mientras tanto. */
  grune(q, v = 1, n = 'growl') { this.sfx(n, q.x, q.z, { v }); if (q.an) q.an.habla = performance.now() / 1000 + (n === 'scream' ? 1.9 : 1.1); }

  // ---------- creación ----------
  makeNest(n, i) { const m = mesh('nest'); m.position.set(n.x, 0, n.z); this.scene.add(m); const main = !!n.mother, far = i > 3; this.nav.rect(n.x, n.z, main ? 11 : 9, main ? 11 : 9, 1, true, 900 + i); const H = (main ? 15000 : 10000) * this.diff.hp; return { ...n, i, far, big: main ? 1.32 : 1, bio: biomeAt(n.x, n.z), id: 900 + i, mesh: m, hp: H, maxHp: H, alive: true, cd: 6, r: 5, nest: true, pulse: rnd() * 6 }; }
  populate() {
    const put = (x, z, n, r, mix) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, p = this.nav.free(x + Math.cos(a) * d, z + Math.sin(a) * d, 6); this.zed(pick(mix), p[0], p[1], false); } };
    const c = ['man', 'woman', 'man', 'woman', 'man', 'runner'], k = this.diff.horde;
    put(30, 68, 13 * k, 12, c); put(-46, 98, 34 * k, 13, [...c, 'bloat']); put(92, 6, 30 * k, 14, [...c, 'runner']); put(-58, 22, 48 * k, 14, [...c, 'bloat', 'runner']); put(22, -50, 60 * k, 15, [...c, 'scream', 'bloat', 'runner']);
    for (const n of this.nests) if (!n.far) { put(n.x, n.z, 42 * k, 17, [...c, 'runner', 'bloat']); this.zed('brute', n.x + 9, n.z + 9, false); } this.zed('brute', 26, -46, false); this.zed('scream', -60, 28, false);
    put(-94, 80, 8, 10, c); put(10, 104, 8, 12, c); put(96, -28, 10, 12, c); put(-50, -46, 9, 12, c); put(24, 20, 10, 10, c);
    put(206, 12, 24 * k, 13, [...c, 'runner']); put(34, 236, 30 * k, 15, [...c, 'bloat']); put(-196, 84, 46 * k, 17, [...c, 'runner', 'bloat', 'scream']); for (const [x, z] of this.map.hamlets) put(x, z, 7, 13, c);
  }
  squad(type, x, z, yaw = 3.9) {
    const d = UNITS[type], s = { id: this.uid++, type, d, x, z, yaw, path: [], members: [], kills: 0, rank: 0, sel: false, garrison: null, cd: 0, think: rnd() * 0.3, targets: [], reload: 0, regen: 0, hurt: 0, state: 'idle', alive: true, veh: !!d.veh, vx: 0, vz: 0, speed: 0 };
    const p = d.fixed ? [x, z] : this.nav.free(x, z, 10, s.veh); s.x = p[0]; s.z = p[1];
    if (s.veh) {
      const g = s.obj = new THREE.Group(), hull = mesh(d.veh[0]); g.add(hull); s.maxHp = s.hp = d.hp * this.mod.vehHp;
      if (d.veh[1]) { const t = s.turret = mesh(d.veh[1]); t.position.set(...d.veh[2]); g.add(t); s.tyaw = yaw; }
      if (d.bags) { const b = mesh('sandbags'); b.rotation.y = Math.PI; g.add(b); hull.position.z = 0; } if (d.air) this.heli(s);
      if (type === 'tel') { const a = s.arm = mesh('tel_arm'); a.position.set(0, 1.9, -6); g.add(a); s.lids = [-0.71, 0.71].map((X) => { const l = mesh('tel_lid'); l.rotation.x = Math.PI / 2; l.position.set(X, 0.86, 9.41); a.add(l); return l; }); s.raise = 0; }
      g.scale.setScalar(type === 'turret' ? 1.25 : 1.1); g.position.set(s.x, 0, s.z); g.rotation.y = yaw; this.scene.add(g);
    } else for (let i = 0; i < d.n; i++) this.addMember(s, i);
    for (let r = 0; r < (d.fixed ? 0 : this.mod.startRank); r++) this.promote(s, true);
    if (this.red) s.due = this.quien; this.squads.push(s); this.stats.built++; return s;
  }
  addMember(s, i) { const o = this.slot(s, i), hp = s.d.hp * this.mod.hp * (1 + s.rank * 0.15); s.members.push(this.outfit(s, { i, x: s.x + o[0] * 0.5, z: s.z + o[1] * 0.5, y: 0, yaw: s.yaw, hp, maxHp: hp, an: new Anim(s.d.ch, 'idle'), cd: rnd(), fl: 0, fire: 0, tgt: null })); }
  slot(s, i) { const n = s.d.n, a = i / n * TAU + s.id, r = i === 0 && n > 3 ? 0 : 1.75 + (i % 2) * 0.5; return [Math.cos(a) * r, Math.sin(a) * r]; }
  zed(type, x, z, hunt = true) {
    if (this.zeds.length > 2300) return null; const d = ZOMBIES[type], flojo = !this.rap && (type === 'man' || type === 'woman') ? 0.68 : 1; const h = 0.92 + rnd() * 0.16, t = d.heavy ? 1 : 0.75 + rnd() * 0.5, w = rnd() - 0.5;
    const o = { type, d, x, z, y: 0, yaw: rnd() * TAU, flojo, hp: d.hp * flojo * this.diff.hp * (1 + this.wave * 0.045 + (this.evo || 0) * 0.6) * (this.tech?.antigeno ? 0.82 : 1), sp: d.speed * (0.85 + rnd() * 0.3), hunt, an: new Anim(d.ch, hunt ? d.clip : 'idle'), cd: rnd(), think: rnd() * 0.3, dx: 0, dz: 0, tgt: null, fl: 0, burn: 0, rage: 0, s: h * SC, r: t * (1 + w * 0.2), g: t, b: t * (1 - w * 0.25), hx: x, hz: z, sc: 5 + rnd() * 8, dead: false, kx: 0, kz: 0, mask: 0, seed: rnd(), heave: 4 + rnd() * 8 };
    o.max = o.hp; this.zeds.push(o); return o;
  }
  dropCrate(x, z) { if (this.crates.length >= 28) return; let p; if (x === undefined) { do p = rnd() < 0.5 ? [(rnd() - 0.5) * 230, (rnd() - 0.5) * 230] : [(rnd() - 0.5) * (rnd() < 0.5 ? 530 : 1080), (rnd() - 0.5) * (rnd() < 0.5 ? 530 : 1080)]; while (Math.hypot(p[0] - HQ.x, p[1] - HQ.z) < 30 || this.nav.isBlocked(...p)); } else p = this.nav.free(x, z); const used = new Set(this.crates.map((c) => c.i)); let i = 0; while (used.has(i)) i++; this.cratePool.m.count = Math.max(this.cratePool.m.count, i + 1); this.cratePool.set(i, p[0], 0, p[1], rnd() * 6, 1.4); this.crates.push({ i, x: p[0], z: p[1], v: 45 + (rnd() * 5 | 0) * 10 }); }

  // ---------- consultas ----------
  get popCap() { return (this.cero && !this.tiene('cuartel') ? 6 : 9) + this.mod.pop + this.sectors.filter((s) => s.own).length * 2 + [0, 2, 5][this.hq.level] + Math.floor((this.people || 0) / 5) + (this.gente - 1) * 5; }
  get pop() { return this.squads.reduce((a, s) => a + s.d.pop + (s.cargo?.length || 0), 0) + this.queue.reduce((a, q) => a + UNITS[q.type].pop, 0); }
  get income() { return (1.7 + this.mod.income + this.sectors.reduce((a, s) => a + (s.own ? s.income : 0), 0)) * (this.short ? 0.35 : 1) * this.porGente(0.3); }
  has(sector) { return !sector || !!this.mission?.def.has?.includes(sector) || this.sectors.some((s) => s.id === sector && s.own); }
  biome(x, z) { return biomeAt(x, z); }
  /** Condición para reclutar: el sector pedido o, en algunos casos, otro equivalente. */
  unlocked(d) { return !this.falta(d); }
  cost(type) { return Math.round((UNITS[type]?.cost || 0) * (type === 'turret' ? this.mod.turretCost * (1 + 0.07 * this.squads.filter((s) => s.type === 'turret' && !s.mine).length) : 1)); }
  hash() { const h = this.head, nx = this.next, U = this.used; for (const c of U) h[c] = -1; U.length = 0; this.zeds.forEach((z, i) => { const c = Math.max(0, Math.min(GN - 1, (z.x + HALF) / G | 0)) + GN * Math.max(0, Math.min(GN - 1, (z.z + HALF) / G | 0)); z.c = c; U.push(c); nx[i] = h[c]; h[c] = i; }); }
  near(x, z, r, f) {
    const a0 = Math.max(0, (x - r + HALF) / G | 0), a1 = Math.min(GN - 1, (x + r + HALF) / G | 0), b0 = Math.max(0, (z - r + HALF) / G | 0), b1 = Math.min(GN - 1, (z + r + HALF) / G | 0), R = r * r;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (let i = this.head[b * GN + a]; i >= 0; i = this.next[i]) { const q = this.zeds[i]; if (!q || q.dead) continue; const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d <= R) f(q, d); }
  }
  count(x, z, r) { let n = 0; this.near(x, z, r, () => n++); return n; }
  rectDist(b, x, z) { return Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2)); }
  range(s) { return s.d.range * (s.d.arty ? 1 : this.mod.range * (s.garrison ? (s.garrison.type === 'torre' ? 1.5 : 1.35) : 1) * (1 + s.rank * 0.05) * this.sightMul(s)); }
  strength(s) { return s.veh ? s.hp / s.maxHp : s.members.reduce((a, m) => a + m.hp, 0) / (s.d.n * s.d.hp * this.mod.hp * (1 + s.rank * 0.15)); }

  // ---------- órdenes ----------
  order(list, x, z, o = {}) {
    list = list.filter((s) => s.alive && !s.d.fixed && !s.d.npc && (s.veh || s.members.some((m) => m.st === 'ok'))); if (!list.length) return null; { const n = list.length; list = this.orderHole(list, x, z); if (!list.length) { this.emit('order', 'move', x, z, []); return n ? 'move' : null; } }
    const fly = list.filter((s) => s.d.air), H = !fly.length && this.squads.find((s) => s.d.cap && s.alive && Math.hypot(s.x - x, s.z - z) < 5); if (H) { const inf = list.filter((s) => !s.veh); if (inf.length && this.board(H, inf)) { this.emit('order', 'board', x, z, inf); return 'garrison'; } }
    if (fly.length) { const n = this.nests.find((q) => q.alive && Math.hypot(q.x - x, q.z - z) < 8); this.orderAir(fly, x, z, n); list = list.filter((s) => !s.d.air); if (!list.length) { this.emit('order', n ? 'attack' : 'move', x, z, fly); return n ? 'attack' : 'move'; } } for (const s of list) s.goHeli = null;
    const b = o.building || this.map.buildings.find((q) => q.alive && q.slots && Math.abs(x - q.x) < q.w / 2 + 0.6 && Math.abs(z - q.z) < q.d / 2 + 0.6) || this.onWall(x, z)?.post, taken = new Set(), nest = this.nests.find((n) => n.alive && Math.hypot(n.x - x, n.z - z) < 8), camp = this.camps.find((c) => c.alive && Math.hypot(c.x - x, c.z - z) < 22);
    let kind = nest || camp ? 'attack' : 'move'; const cols = Math.ceil(Math.sqrt(list.length)), hay = list.some((s) => s.veh) && !nest, sitio = hay ? this.plazas(list, x, z) : null; let gi = b ? (b.seg ? 99 : b.slots - b.squads.length) : 0; const b0 = b;
    list.sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)).forEach((s, i) => {
      if (s.state === 'deploy') return; s.goBuilding = null; s.attack = nest || null; const old = s.garrison; let b = b0; if (old && old === b) return; if (old) this.leave(s); if (b?.seg && !s.veh) { b = this.postAt(x, z, taken); if (b) taken.add(b); }
      if (b && !s.veh && gi-- > 0) { kind = 'garrison'; s.goBuilding = b; const dx = s.x - b.x, dz = s.z - b.z, k = Math.min((b.w / 2 + 1.6) / (Math.abs(dx) || 0.01), (b.d / 2 + 1.6) / (Math.abs(dz) || 0.01)); this.move(s, b.x + dx * k, b.z + dz * k); return; }
      const sp = list.some((q) => q.veh) ? 8.5 : 5.5, ox = (i % cols - (cols - 1) / 2) * sp, oz = ((i / cols | 0) - (cols - 1) / 2) * sp; if (sitio?.has(s)) this.move(s, ...sitio.get(s)); else this.move(s, x + ox, z + oz);
    }); this.emit('order', kind, x, z, list); return kind;
  }
  /** Reparte a los vehículos plazas a las que se llega en recta desde el punto señalado, para que ninguno acabe al otro lado de un edificio. */
  plazas(list, x, z) {
    const V = list.filter((s) => s.veh && !s.d.air), n = this.nav, M = new Map(), cx = V.reduce((a, s) => a + s.x, 0) / V.length, cz = V.reduce((a, s) => a + s.z, 0) / V.length; if (!V.length) return M; const [X, Z] = n.alLado(x, z, V.length > 1 ? { x: cx, z: cz } : V[0]), T = []; const paso = Math.max(...V.map((s) => s.d.radius)) * 2 + 2.8;
    for (let k = 0; k < 49 && T.length < V.length; k++) { let a = 0, b = 0; if (k) { const q = Math.ceil((Math.sqrt(k + 1) - 1) / 2), l = 2 * q, o = k - (2 * q - 1) ** 2, e = o / l | 0, c = o % l; [a, b] = e === 0 ? [-q + c, -q] : e === 1 ? [q, -q + c] : e === 2 ? [q - c, q] : [-q, q - c]; } const u = X + a * paso, v = Z + b * paso; if (k && (n.isBlocked(u, v) || n.near[n.i(u, v)] || n.anda(X, Z, u, v))) continue; T.push([u, v]); }
    const L = [...V].sort((p, q) => Math.hypot(q.x - X, q.z - Z) - Math.hypot(p.x - X, p.z - Z) || p.id - q.id); // el más lejano elige el último y se queda con lo de atrás
    for (const s of L.reverse()) { if (!T.length) break; let b = 0, bd = -1e9; T.forEach(([u, v], i) => { const d = Math.hypot(u - cx, v - cz) - Math.hypot(u - s.x, v - s.z) * 0.6; if (d > bd) { bd = d; b = i; } }); M.set(s, T.splice(b, 1)[0]); } return M;
  }
  move(s, x, z) { s.path = this.nav.path(s.x, s.z, x, z, s.veh); s.state = 'move'; }
  stop(list) { for (const s of list) { s.path = []; s.goHeli = null; if (s.d.air) { s.rtb = false; s.land = false; } s.attack = null; s.goBuilding = null; if (s.state === 'move') s.state = 'idle'; } }
  enter(s, b) { if (!b.alive || b.squads.length >= b.slots) return; if (this.dirty(b)) return this.breach(s, b); this.roof(s, b); }
  roof(s, b) { if (s.garrison === b) b.squads = b.squads.filter((q) => q !== s); s.garrison = b; b.squads.push(s); s.path = []; s.state = 'idle'; s.goBuilding = null; const k = b.squads.length - 1; s.members.forEach((m, i) => { const t = (i + 0.5) / s.members.length; if (k === 0) { m.x = b.x + (t - 0.5) * (b.w - 3); m.z = b.z + b.d / 2 - 1.3; m.yaw = 0; } else { m.x = b.x + b.w / 2 - 1.3; m.z = b.z + (t - 0.5) * (b.d - 3); m.yaw = 1.57; } m.y = b.h; }); s.x = b.x; s.z = b.z; if (b.R) this.pie(b); if (b.seg) this.man(s, b); if (b.campo) this.aposta(s, b); this.sfx('garrison', b.x, b.z); this.emit('garrison', s, b); }
  leave(s) { const b = s.garrison; if (s.cqb) { s.cqb = null; for (const m of s.members) m.inside = false; } if (!b) return; b.squads = b.squads.filter((q) => q !== s); s.garrison = null; const v = b.d > b.w, p = b.seg ? this.nav.free(b.x + (v ? (HQ.x < b.x ? -3 : 3) : 0), b.z + (v ? 0 : HQ.z < b.z ? -3 : 3), 8) : this.nav.free(b.x + (rnd() - 0.5) * b.w, b.z + b.d / 2 + 2, 10); s.x = p[0]; s.z = p[1]; for (const m of s.members) { m.x = p[0] + rnd() * 2 - 1; m.z = p[1] + rnd() * 2 - 1; m.y = 0; } }
  /** Estado del disparo de artillería sobre un punto. */
  aim(s, x, z) { const d = Math.hypot(x - s.x, z - s.z); if (s.reload > 0) return 'reload'; if (s.state === 'deploy') return 'busy'; if (d < s.d.min) return 'close'; if (d > s.d.range) return 'far'; return 'ok'; }
  fire(s, x, z) {
    if (this.aim(s, x, z) !== 'ok') return false; s.path = []; s.state = 'deploy'; s.fireAt = { x, z }; s.ft = 0; s.shot = 0; s.marker = this.mark(x, z, s.d.blast * this.mod.blast + s.d.spread * 0.6, 60, s.d.arty); this.sfx('servo', s.x, s.z); this.emit('fire', s, x, z); return true;
  }
  mark(x, z, r, t, kind) { const m = { x, z, r, t, max: t, kind, eta: 0 }; this.marks.push(m); return m; }
  recruit(type) {
    const d = UNITS[type], c = this.cost(type); if (this.mission && !this.mission.def.base) return this.emit('deny', 'En esta misión solo cuentas con tu tropa'), false; if (!this.unlocked(d)) return this.emit('deny', `Te falta: ${this.falta(d)}`), false; if (this.supply < c) return this.emit('deny', 'Faltan suministros', c), false; if (this.pop + d.pop > this.popCap) return this.emit('deny', 'Mando al límite: captura sectores'), false;
    this.supply -= c; this.queue.push({ type, t: d.time, max: d.time, due: this.quien }); this.sfx('click'); return true;
  }
  cancel(i) { const q = this.queue[i]; if (q) { this.supply += this.cost(q.type); this.queue.splice(i, 1); } }
  canPlace(x, z) { return !this.nav.isBlocked(x, z) && (Math.hypot(x - HQ.x, z - HQ.z) < 46 || this.sectors.some((s) => s.own && Math.hypot(x - s.x, z - s.z) < 28) || [...this.sites, this.map.pad].some((s) => Math.hypot(x - s.x, z - s.z) < 28)); }
  place(x, z, type = 'turret') { if (type === 'claymore') return this.layMine(x, z); if (!this.unlocked(UNITS[type])) return this.emit('deny', `Te falta: ${this.falta(UNITS[type])}`), false; const c = this.cost(type); if (this.supply < c) return this.emit('deny', 'Faltan suministros', c), false; if (!this.canPlace(x, z)) return this.emit('deny', 'Solo cerca de tu base, una mina o un sector tuyo'), false; this.supply -= c; const s = this.squad(type, x, z, 3.9), w = type === 'turret' ? 2 : 3; this.nav.rect(x, z, w, w, 2, false, 5000 + s.id); this.fx.dust(x, z, 8, 1.4); this.sfx('build', x, z); this.emit('placed', s); return true; }
  upgradeHQ() { const l = HQ_LEVELS[this.hq.level]; if (!l) return false; if (!this.tiene('puesto')) return this.emit('deny', 'Levanta antes el puesto de mando'), false; if (this.supply < l.cost) return this.emit('deny', 'Faltan suministros', l.cost), false; this.supply -= l.cost; this.hq.level++; this.hq.maxHp *= 1.35; this.hq.hp = this.hq.maxHp; if (this.hq.level === 2) this.mod.reload *= 0.8; this.sfx('build', HQ.x, HQ.z); this.fx.dust(HQ.x, HQ.z, 20, 4); this.emit('toast', `Base mejorada a nivel ${this.hq.level + 1}`, 'good'); return true; }
  power(id, x, z) {
    const p = POWERS[id]; if (this.powers[id] > 0 || !this.has(p.req)) return false; this.powers[id] = p.cd * this.mod.powerCd;
    if (id === 'mortar') { const n = this.mod.mortarN, m = this.mark(x, z, p.radius * this.mod.blast, 3.4 + n * 0.22, 'mortar'); for (let i = 0; i < n; i++) this.after(1.5 + i * 0.22, () => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * m.r * 0.85, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (i % 3 === 0) this.sfx('whistle', X, Z); this.proj.push({ kind: 'shell', x: X - 14, y: 90, z: Z - 6, tx: X, tz: Z, t: 0, T: 0.8, sx: X - 14, sz: Z - 6, r: 5.2 * this.mod.blast, dmg: 210 }); }); this.sfx('mortar'); }
    else if (id !== 'air') this.support(id, x, z);
    else { const ang = Math.atan2(z - HQ.z, x - HQ.x) + Math.PI / 2, dx = Math.cos(ang), dz = Math.sin(ang); for (let k = 0; k < this.mod.planes; k++) { const off = (k - (this.mod.planes - 1) / 2) * 16; this.after(k * 0.9, () => this.plane(x - dz * off, z + dx * off, dx, dz)); } this.mark(x, z, 12, 3, 'air').dir = [dx, dz]; }
    this.emit('power', id); return true;
  }
  plane(x, z, dx, dz) { const m = mesh('plane'); m.scale.setScalar(1.15); m.rotation.y = Math.atan2(dx, dz); this.scene.add(m); this.proj.push({ kind: 'plane', m, x: x - dx * 260, y: 37, z: z - dz * 260, dx, dz, tx: x, tz: z, go: 0, n: 0 }); this.sfx('jet', x, z); }

  // ---------- daño ----------
  noise(x, z, r) { this.near(x, z, r, (q) => { if (!q.hunt) { q.hunt = true; q.think = rnd() * 0.8; } }); }
  hitZed(q, dmg, s, kx = 0, kz = 0) { if (q.dead) return; q.hp -= dmg; q.fl = 0.6; q.hunt = true; if (!q.d.heavy) { q.kx += kx; q.kz += kz; } q.an?.golpe(kx, kz, Math.min(9, 2.2 + dmg / q.max * 16) * (q.d.heavy ? 0.4 : 1)); this.wound(q, dmg, s, kx, kz); if (this.memo.carga) this.acosa(q, s); if (q.hp <= 0) this.killZed(q, s); }
  killZed(q, s, blast) {
    if (q.dead) return; if (q.d.veh) return this.killRaider(q, s); q.dead = true; const d = q.d; this.testigo(q, s); this.stats.kills++; if (q.vec) this.caeVecino(q); this.supply += d.sup * (q.flojo || 1) * 0.4 / (1 + this.wave * 0.09) * (BIOMES[q.bio]?.sup || 1); this.addXp(d.xp * (q.flojo || 1)); if (s && s.alive) { s.kills += d.heavy ? 8 : 1; const need = [25, 70, 150][s.rank]; if (need && s.kills >= need && !s.d.arty && !s.d.fixed) this.promote(s); }
    if (this.blast) { this.combo.n++; this.combo.t = 0.9; } this.slay(q, s); this.ground.blood(q.x, q.z, d.heavy ? 2.6 : 0.9 + rnd() * 0.7); this.fx.bloodHit(q.x, 1.4, q.z, d.heavy ? 2.4 : 1.3);
    if (this.mod.chain && q.burn > 0) this.near(q.x, q.z, 3.4, (o) => { if (o !== q) { o.burn = 3; } });
    if (d.gas) { this.gas.push({ x: q.x, z: q.z, r: 5, t: 7, cd: 0 }); this.sfx('gas', q.x, q.z); this.near(q.x, q.z, 3, (o) => { if (o !== q && (o.hp -= 30) <= 0) this.after(0.05 + rnd() * 0.2, () => this.killZed(o)); }); for (let i = 0; i < 6; i++) this.fx.bloodHit(q.x + rnd() * 2 - 1, 1 + rnd(), q.z + rnd() * 2 - 1, 2); }
    if (d.heavy) { this.stage.shake += this.ve(q.x, q.z) ? 0.25 : 0; this.sfx('brute_die', q.x, q.z); this.emit('toast', 'Bruto abatido', 'good'); } else if (rnd() < 0.25) this.sfx('z_die', q.x, q.z, { v: 0.5 });
    if (d.bandit) { this.emit('banditDown', q); if (rnd() < 0.5) this.sfx('man_down', q.x, q.z, { v: 0.5 }); } q.t = 0; q.vy = q.vy || 0; this.corpses.push(q); this.trim(); if (rnd() < (d.heavy ? 1 : 0.004)) this.dropCrate(q.x + 2.6, q.z + 1.4);
  }
  promote(s, quiet) { s.rank++; for (const m of s.members) { m.maxHp *= 1.12; m.hp = m.maxHp; } if (s.veh) { s.maxHp *= 1.12; s.hp = s.maxHp; } if (!quiet) { this.emit('rank', s); } }
  addXp(v) { this.xp += v; while (this.xp >= this.xpNeed) { this.xp -= this.xpNeed; this.level++; this.xpNeed = Math.round(45 + this.level * 24 + this.level ** 2 * 2.2); this.pending++; this.emit('level'); } }
  offer(n = 3) { const pool = CARDS.filter((c) => (this.cards[c.id] || 0) < c.max), out = []; while (out.length < n && pool.length) { const w = pool.map((c) => [10, 5, 1.6 + this.level * 0.12][c.r]); let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0) i++; out.push(pool.splice(Math.min(i, pool.length - 1), 1)[0]); } return out; }
  take(c) { this.cards[c.id] = (this.cards[c.id] || 0) + 1; c.f(this.mod, this); this.pending = Math.max(0, this.pending - 1); }
  healAll() { for (const s of this.squads) { if (!s.veh) for (const m of s.members) if (m.st === 'down') { m.st = 'ok'; m.help = null; } if (s.veh) { const m = s.d.hp * this.mod.vehHp * 1.12 ** s.rank; s.maxHp = m; s.hp = m; } else for (const m of s.members) { m.maxHp = s.d.hp * this.mod.hp * 1.12 ** s.rank; m.hp = m.maxHp; } } }
  /** `emp`: hacia dónde empuja una explosión. */
  hurtSquad(s, m, dmg, emp) {
    if (!s.alive) return; s.hurt = 1; dmg *= this.gearHurt(s); if (s.convoy) this.convoyHit(s); const az = rnd(); if (!s.sel || az < 0.05) this.alert(s.x, s.z, s);
    if (s.veh) { s.hp -= dmg * (s.d.armor || 1); if (s.hp <= 0) this.wreck(s); return; }
    m ||= pick(s.members); if (!m) return; if (m.st === 'down') { m.bleed -= dmg * 0.11; m.fl = 0.6; if (m.bleed <= 0) this.lose(s, m); return; } if (m.cov > 0.4 && !m.inside) m.sup = Math.min(1, m.sup + 0.05); m.hp -= dmg; m.fl = 0.6; m.an.golpe(emp ? emp[0] : -Math.sin(m.yaw), emp ? emp[1] : -Math.cos(m.yaw), Math.min(8, 1.6 + dmg / m.maxHp * 10)); this.fx.bloodHit(m.x, m.y + 1.5, m.z, 0.8);
    if (m.hp <= 0) { if (this.survives(s, m, dmg)) this.fall(s, m); else this.lose(s, m, dmg, emp); }
  }
  dropSquad(s) { s.alive = false; s.sel = false; if (s.garrison) s.garrison.squads = s.garrison.squads.filter((q) => q !== s); this.squads.splice(this.squads.indexOf(s), 1); if (s.d.npc) { if (s.type === 'truck') this.convoyLoss(s); } else this.emit('lost', s); }
  wreck(s) { if (s.d.air) return this.crash(s); const { x, z } = s; this.dropSquad(s); if (s.marker) s.marker.t = 0; if (s.d.fixed) this.nav.clear(5000 + s.id); this.explode(x, z, 5, 90, { medium: 0.8, fuel: true }); if (s.turret) { const t = s.turret; if (this.fis?.torreta(t, 36)) quema(t); else s.obj.remove(t); } quema(s.obj); this.fx.burn(x, z, 26, 1.5, 0.8); this.after(40, () => this.scene.remove(s.obj)); if (!s.d.npc) this.stats.lost++; }
  alert(x, z, s) { this.lastAlert = { x, z }; if (this.t - (this.alertT || -99) > 9 && !this.ve(x, z, 0.95)) { this.alertT = this.t; this.emit('alert', x, z, s); } }
  /** Explosión: daña zombis, unidades, edificios, muros y decorado. */
  explode(x, z, r, dmg, o = {}) {
    this.alborota(x, z, r * 1.3 + 3); this.fis?.golpe(x, z, r); let kills = 0; this.empuje = { x, z, r: r * 2.2, k: r > 12 ? 9 : 3.5, t: this.t }; this.blast = true; this.near(x, z, r * 1.25, (q, d2) => { const d = Math.sqrt(d2), k = d < r * 0.45 ? 1 : Math.max(0, 1 - (d - r * 0.45) / (r * 0.8)); const a = Math.atan2(q.z - z, q.x - x); q.hp -= dmg * k; q.hunt = true; q.fl = 0.8; q.deep = k; if (q.hp <= 0) { const v = (6 + 12 * k) * (r > 12 ? 1.7 : 1); q.vx = Math.cos(a) * v * (0.6 + rnd() * 0.6); q.vz = Math.sin(a) * v * (0.6 + rnd() * 0.6); q.vy = (5 + 9 * k) * (0.6 + rnd() * 0.7); this.killZed(q, o.by); kills++; if (r > 8 || rnd() < 0.4) q.char = 1; } else if (!q.d.heavy) { q.kx += Math.cos(a) * 9 * k; q.kz += Math.sin(a) * 9 * k; this.wound(q, dmg * k, null, Math.cos(a) * 6, Math.sin(a) * 6); if (k > 0.12 && !q.rising) this.topple(q); } });
    this.blast = false; kills += this.bury(x, z, r, dmg); if (o.arty) { this.stats.arty += kills; if (this.mod.reaper) { this.artyKills += kills; while (this.artyKills >= 40) { this.artyKills -= 40; for (const s of this.squads) if (s.d.arty) s.reload = Math.max(0, s.reload - 10); } } }
    const ff = o.ff ?? 0.45; for (const s of [...this.squads]) { if (s.garrison || (s.d.air && s.alt > 5)) continue; if (s.veh) { const d = Math.hypot(s.x - x, s.z - z); if (d < r + 1.5) this.hurtSquad(s, null, dmg * ff * (1 - d / (r + 1.6))); } else for (const m of [...s.members]) { const d = Math.hypot(m.x - x, m.z - z); if (d < r) this.hurtSquad(s, m, dmg * ff * 0.6 * (1 - d / r) * (m.y < -0.6 && d > 1.8 ? 0.28 : 1), [(m.x - x) / (d || 1), (m.z - z) / (d || 1)]); } } if (this.campoN) this.golpeaCampo(x, z, r, dmg);
    for (const n of this.nests) if (n.alive) { const d = Math.max(0, Math.hypot(n.x - x, n.z - z) - 4); if (d < r) this.hurtNest(n, dmg * (1 - d / r * 0.7) * (r > 12 ? 0.75 : 1)); }
    for (const b of this.map.buildings) { if (!b.alive || b === this.hq || b.ind) continue; const d = this.rectDist(b, x, z); if (d < r) this.damageBuilding(b, dmg * (1 - d / r * 0.75) * (r > 12 ? 1.9 : 0.5), { x, z, y: o.y, r }); }
    for (const w of this.map.walls) if (w.alive && Math.hypot(w.x - x, w.z - z) < r * 0.8 + 1.5) { if (w.firm || w.campo) this.hitWall(w, dmg * (o.ff === undefined ? 0.5 : 1) * (w.campo === 'gavion' ? 0.6 : 1)); else { this.map.breakWall(w); this.fx.debris(w.x, w.z, 3, 0.6); } }
    this.map.propsNear(x, z, r * 0.85, (p) => this.breakProp(p, x, z, r));
    this.ground.scorch(x, z, r * 0.95, 0.85); if (r > 3) this.ground.crater(x, z, r > 12 ? r * 0.46 : r * 0.5); this.noise(x, z, r * 5 + 14);
    const near = this.ve(x, z, 1.4); if (o.huge) { this.fx.huge(x, z, o.huge); this.stage.shake = Math.max(this.stage.shake, 1.55); this.sfx('boom_huge', x, z, { v: 1, far: true }); this.sfx('quake', x, z, { v: o.huge, far: true }); if (near) this.slow = 0.55; } else if (o.medium) { this.fx.medium(x, z, o.medium, o.fuel); if (near) this.stage.shake += 0.32 * o.medium; this.sfx('boom', x, z); } else { this.fx.small(x, 0, z, o.small || 0.35); this.sfx(o.small > 0.4 ? 'boom' : 'pop', x, z, { v: 0.5 }); }
    return kills;
  }
  breakProp(p, x, z, r) {
    p.alive = false; const P = this.map.pool[p.k], a = Math.atan2(p.x - x, p.z - z); if (p.kind === 'palm') { p.alive = true; this.tumba(p, Math.sin(a), Math.cos(a), 6); if (r > 12 || rnd() < 0.3) this.fx.burn(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3, 12 + rnd() * 14, 0.9); }
    else if (p.kind === 'car') { P.hide(p.i); { const P = this.map.pool.car_wreck, i = P.add(p.x + Math.sin(a) * 1.2, p.z + Math.cos(a) * 1.2, p.ry + rnd() - 0.5, p.s); this.fis?.coche(p, P, i, x, z, r); } this.fx.burn(p.x, p.z, 16 + rnd() * 14, 1.2, 0.5); this.fx.debris(p.x, p.z, 5, 0.6); }
    else { P.hide(p.i); this.fis?.vuela(p, x, z, r); this.fx.debris(p.x, p.z, 4, 0.5); this.nav.clear(p.id); if (p.k === 'barrel') this.after(0.12 + rnd() * 0.2, () => this.explode(p.x, p.z, 5, 150, { medium: 0.62, fuel: true })); }
  }
  damageBuilding(b, dmg, o) {
    if (!b.alive) return; if (b.seg) return this.hitWall(b.seg, dmg); if (b.campo) { b.hp -= dmg; if (rnd() < 0.3) this.fx.dust(b.x, b.z, 1, 1); if (b.hp <= 0) this.caeNido(b); return; } const was = b.hp; if (this.romper(b, dmg, o)) this.derrumbe(b);
    else if (b.squads.length && was > b.maxHp * 0.35 && b.hp <= b.maxHp * 0.35) this.emit('toast', '¡El edificio está a punto de caer!', 'bad');
  }
  hurtNest(n, dmg) { if (!n.alive) return; n.hp -= dmg; n.fl = 1; n.hitT = this.t; this.wakeNest(n); if (n.hp > 0) return; this.stats.nests++; this.fallNest(n); this.fx.huge(n.x, n.z, 0.62); this.stage.shake += 1; this.sfx('nest_die', n.x, n.z, { far: true }); this.near(n.x, n.z, 20, (q) => this.killZed(q)); this.supply += 150; this.addXp(n.mother ? 80 : 40); if (n.mother) this.samples[n.mother] = 1; this.emit('nest', n, this.nests.filter((q) => q.alive && q.mother).length); }
  fallNest(n) { n.alive = false; this.scene.remove(n.mesh); const m = mesh('nest_dead'); m.position.set(n.x, 0, n.z); m.scale.setScalar(n.big); this.scene.add(m); this.nav.clear(n.id); }
  refund(type) { this.supply += this.cost(type); }
  wakeNest(n) { if (n.woke && this.t - n.woke < 22) return; n.woke = this.t; this.spawnPack(n.x, n.z, Math.min(60, 20 + this.wave * 2) * this.diff.horde * BIOMES[n.bio].horde, 7, { rise: 0.6 }); this.noise(n.x, n.z, 34); this.sfx('scream', n.x, n.z); }

  // ---------- hordas ----------
  mix(b) { const w = this.wave, m = ['man', 'man', 'man', 'woman', 'woman', 'man', 'woman']; if (w >= 1) m.push('runner'); if (w >= 2) m.push('bloat', 'runner'); if (w >= 4) m.push('runner', 'scream'); if (w >= 6) m.push('bloat', 'runner'); if (b === 'selva') m.push('runner', 'runner', 'bloat'); return m; }
  spawnPack(x, z, n, r = 9, o = {}) { const m = o.corre ? ['runner'] : this.mix(biomeAt(x, z)); for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = 5 + Math.sqrt(rnd()) * r, p = this.nav.free(x + Math.cos(a) * d, z + Math.sin(a) * d, 8); const e = pick(m), q = (o.rise ? rnd() < o.rise && this.emerge(e, p[0], p[1]) : null) || this.zed(e, p[0], p[1]); if (q && i % 2) q.siege = true; if (q?.flojo < 1 && rnd() < 0.62) { const w = this.zed(e === 'man' ? 'woman' : 'man', p[0] + rnd() - 0.5, p[1] + rnd() - 0.5); if (w) w.siege = q.siege; } } }
  startWaves(t = 45) { if (this.phase === 'intro') { this.phase = 'war'; this.nextWave = this.t + t; } }
  launchWave() {
    this.aprende(); this.wave++; const w = this.wave, alive = this.nests.filter((n) => n.alive), duro = this.mission ? 0 : Math.max(0, w - 2) * 9 + Math.min(220, w * w), size = Math.min(520, (30 + w * 13 + Math.min(200, w * w * 0.7) + duro) * (1 + this.evo * 0.5) * (1 + 0.25 * (this.nk || 0)) * this.diff.horde) * this.porGente(0.35), near = [...alive].sort((a, b) => Math.hypot(a.x - HQ.x, a.z - HQ.z) - Math.hypot(b.x - HQ.x, b.z - HQ.z)).slice(0, w < 5 ? 2 : 3), src = w < 3 ? [pick(near)] : w % 4 === 0 ? near : [pick(near), pick(near)]; if (!alive.length) { this.wave--; this.nextWave = this.t + 60; return; } const out = new Map(src.map((n) => { const D = Math.hypot(n.x - HQ.x, n.z - HQ.z), k = Math.min(1, 270 / D); return [n, this.nav.free(HQ.x + (n.x - HQ.x) * k, HQ.z + (n.z - HQ.z) * k, 20)]; }));
    const walk = 1 - this.undermine(size); src.forEach((n) => { const k = size * walk / src.length * BIOMES[n.bio].horde, [X, Z] = out.get(n), waves = Math.ceil(k / 22); for (let i = 0; i < waves; i++) { const e = this.entrada(X, Z, i, waves, k / waves); this.after(e.t, () => { this.spawnPack(e.x, e.z, e.n || k / waves, e.r, { corre: e.corre }); if (e.flanco) this.after(13, () => this.emit('flanco', e.x, e.z)); }); } if (w >= 3) this.after(1, () => { for (let i = 0; i < Math.min(6, Math.ceil((w - 2) / (duro ? 2.2 : 3) / src.length)); i++) this.zed('brute', X + 9, Z + 8); }); });
    this.nextWave = this.t + Math.max(88, 112 - w * 1.2) * this.diff.gap; this.sfx('horn', undefined, undefined, { v: 0.9 }); this.emit('wave', w, Math.round(size), src);
  }
  startTide() { this.phase = 'tide'; const id = this.tideId = this.uid++; this.tideEnd = this.t + LAUNCH; this.nextWave = 1e9; this.emit('tide'); this.sfx('horn'); const E = [[-90, 110], [-30, -70], [96, -112], [250, 0], [244, 206], [60, 332]].map(([x, z]) => this.nav.free(x, z, 20)); for (let k = 0; k < 18; k++) this.after(3 + k * 7.6, () => { if (this.tideId !== id || this.over) return; for (let j = 0; j < 2; j++) { const [x, z] = E[(k + j * 3) % 6]; this.spawnPack(x, z, (36 + this.evo * 34) * this.diff.horde, 10); if (k % 2) this.zed('brute', x, z); } }); }
  finish(win) { if (this.over) return; if (this.mission) { if (!win) this.explode(HQ.x, HQ.z, 20, 900, { huge: 0.8 }); return this.endMission(win, 'Base Cero ha caído.'); } this.over = win ? 'win' : 'lose'; const nests = this.stats.nests, m = Math.round(((this.stats.kills / 250) + nests * 3 + (win ? 10 : 0) + this.wave * 0.5) * this.diff.medal); this.medals = Math.max(1, m); this.sfx(win ? 'win' : 'lose'); if (win) { for (const q of [...this.zeds]) this.killZed(q); } else { this.explode(HQ.x, HQ.z, 20, 900, { huge: 0.8 }); } this.after(win ? 3.5 : 4, () => this.emit('end', win)); }

  // ---------- paso ----------
  step(raw) {
    if (this.red) this.slow = 0; if (this.slow > 0) { this.slow -= raw; this.scale += (0.22 - this.scale) * Math.min(1, raw * 14); } else this.scale += (1 - this.scale) * Math.min(1, raw * 5);
    const dt = Math.min(0.05, raw) * this.scale; this.dt = dt; this.t += dt; this.fr = (this.fr || 0) + 1; this.duck = 0; this.ropes.length = 0; this.zeds = this.zeds.filter((z) => !z.dead); this.hash(); this.nav.work(2.5, this.red ? 9000 : 0);
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; if ((t.t -= dt) <= 0) { this.timers.splice(i, 1); t.f(); } }
    this.flowT -= dt; if (this.flowT <= 0) { this.flowT = 1.4; this.computeFlow(); }
    if (!this.over) { this.supply += this.income * dt; for (const k in this.powers) this.powers[k] = Math.max(0, this.powers[k] - dt); this.stepQueue(dt); this.stepStock(dt); this.stepObras(dt); this.stepLlegadas(dt); this.stepCampo(dt); this.stepLogistica(dt); this.stepPlaga(dt); if (this.t >= this.nextWave) this.launchWave(); this.stepNight(); this.stepIndustry(dt); }
    if (this.combo.t > 0) { this.combo.t -= dt; if (this.combo.t <= 0) { const n = this.combo.n; if (n >= 12) { const bonus = Math.min(40, Math.round(n * 0.5)); this.supply += bonus; this.stats.best = Math.max(this.stats.best, n); this.emit('combo', n, bonus); } this.combo.n = 0; } }
    for (const s of [...this.squads]) if (s.alive) (s.d.air ? this.stepHeli(s, dt) : s.veh ? this.stepVeh(s, dt) : s.d.civil ? this.stepCivil(s, dt) : this.stepInf(s, dt));
    this.stepCuerpos(dt); this.stepPoblar(dt); this.stepGentio(dt); this.stepHQ(dt); this.stepMission(dt); this.stepMando(dt); this.stepIeds(dt); this.stepDrones(dt); this.stepMolo(dt); this.stepTunnels(dt); if (this.omens.length) this.omens = this.omens.filter((o) => (o.t -= dt) > 0); this.stepSectors(dt); this.stepNests(dt); let near = 0; this.stepBands(dt); this.stepConvoy(dt); this.stepFog(dt);
    // los que están lejos de la cámara se simulan a saltos: los dormidos uno de cada 8 fotogramas, los que cazan uno de cada 2
    const fr = this.fr; for (let i = 0; i < this.zeds.length; i++) { const z = this.zeds[i]; if (z.dead) continue; const off = this.lejos(z.x, z.z) > 0; z.off = off; if (z.d.bandit) { this.stepBandit(z, dt); if (z.tgt) near += 2; continue; } if (off) { const k = z.hunt || z.burn > 0 ? 1 : 7; if (((fr + i) & k) !== 0) { if (z.tgt) near++; continue; } this.stepZed(z, dt * (k + 1)); } else this.stepZed(z, dt); if (z.tgt) near++; } this.danger += (Math.min(1, near / 45) - this.danger) * Math.min(1, dt * 0.8);
    this.stepProj(dt); this.stepErosion(dt); this.stepDerribo(dt); this.stepRastro(dt); this.stepParts(dt); this.stepAir(dt); this.stepBurrows(dt); this.stepGibs(dt); this.stepGas(dt); this.stepCorpses(dt); this.stepSmokes(dt); this.marks = this.marks.filter((m) => (m.t -= dt) > 0);
    this.crateT = (this.crateT || 40) - dt; if (this.crateT <= 0) { this.crateT = 38; this.dropCrate(); }
    for (const c of [...this.crates]) if (this.squads.some((s) => !s.d.npc && !(s.alt > 2) && Math.hypot(s.x - c.x, s.z - c.z) < 4)) { this.crates.splice(this.crates.indexOf(c), 1); this.cratePool.hide(c.i); this.supply += c.v; this.sfx('crate', c.x, c.z); this.emit('float', c.x, c.z, `+${c.v}`); }
    if (!this.red) this.draw(dt);
  }
  computeFlow() {
    const src = [], ring = (b, cost) => { for (let x = b.x - b.w / 2 - 1; x <= b.x + b.w / 2 + 1; x += CELL) for (const z of [b.z - b.d / 2 - 1, b.z + b.d / 2 + 1]) add(x, z, cost); for (let z = b.z - b.d / 2 - 1; z <= b.z + b.d / 2 + 1; z += CELL) for (const x of [b.x - b.w / 2 - 1, b.x + b.w / 2 + 1]) add(x, z, cost); }, add = (x, z, cost) => { const i = this.nav.i(x, z); if (this.nav.block[i] !== 1) src.push({ i, cost, id: 1 }); };
    const done = new Set(); for (const s of this.squads) { if (s.alt > 2.5) continue; if (s.garrison) { if (!done.has(s.garrison)) { done.add(s.garrison); ring(s.garrison, 0); } } else add(s.x, s.z, 0); } if (this.hq.alive) ring(this.hq, 0); for (const b of this.sites) if (!b.broken) ring(b, b.dep ? 60 : 0);
    if (this.flowN++ % 4 === 0 && this.hq.alive) { const all = src.splice(0); ring(this.hq, 0); if (this.phase === 'tide') ring(this.map.pad, 0); this.nav.request('siege', src.splice(0), !this.red); src.push(...all); }
    for (const s of this.sectors) if (s.own) add(s.x, s.z, 120); this.nav.request('flow', src, !this.red);
  }
  stepQueue(dt) { const q = this.queue[0]; if (!q) return; q.t -= dt * (this.short ? 0.5 : 1); if (q.t > 0) return; this.queue.shift(); this.quien = this.eq[q.due] ? q.due : 0; const c0 = this.cero && this.hechas.find((o) => o.id === (UNITS[q.type].veh ? 'taller' : 'cuartel')), R = this.rally?.own ? this.rally : c0 ? { x: c0.x + 3, z: c0.z + c0.d2 / 2 + 7 } : null, air = UNITS[q.type].air, s = this.squad(q.type, (R ? R.x : HQ.x - 10) + rnd() * 3, (R ? R.z : HQ.z - 12) + rnd() * 3, 3.9); if (air) { s.x = s.pad.x; s.z = s.pad.z; s.yaw = 3.9; } else this.move(s, (R ? R.x - 6 : HQ.x - 16) + rnd() * 14, (R ? R.z : HQ.z - 18) + rnd() * 8); this.quien = 0; this.emit('ready', s); }
  shoot(s, m, q, x, y, z, w = 0.12) {
    const d = s.d, M = this.mod, dist = Math.hypot(q.x - x, q.z - z), [vk, vh] = this.ventaja(s, m, q, Math.atan2(q.x - x, q.z - z), dist), dmg = d.dmg * vk * M.dmg * this.gearDmg(s) * (1 + s.rank * 0.15) * (s.type === 'turret' ? M.turret : 1), hit = q.nest || rnd() < 0.95 + vh - dist / (this.range(s) * 3.2) - (s.speed > 1 && !s.veh ? 0.2 : 0) - (m?.sup || 0) * 0.3 - (q.cov || 0) * 0.42 - (q.d?.bandit && this.smokes.length && this.smoked(x, z, q.x, q.z) ? 0.5 : 0) + (q.mk > this.t ? 0.12 : 0); if (q.d?.bandit) q.sup = Math.min(1, (q.sup || 0) + (d.rate > 5 ? 0.13 : 0.1));
    const a = Math.atan2(q.x - x, q.z - z), dx = Math.sin(a), dz = Math.cos(a), ex = q.x + (hit ? 0 : (rnd() - 0.5) * 3), ez = q.z + (hit ? 0 : (rnd() - 0.5) * 3);
    this.fx.tiro(armaDe(s), { x: x + dx * 1.1, y, z: z + dz * 1.1 }, { x: ex, y: hit ? (q.crawl ? 0.4 : 1.3) : 0.1, z: ez }, { quien: m || (d.cannon ? null : s), da: !hit ? 'suelo' : q.d?.veh ? 'metal' : 'carne' }); this.noise(x, z, d.quiet ? 7 : 26); if (!hit) return;
    if (q.nest) { this.hurtNest(q, dmg * 0.3); if (rnd() < 0.3) this.fx.bloodHit(q.x + rnd() * 5 - 2.5, 2 + rnd() * 2, q.z + 4, 1.6); return; }
    if (!q.d.veh) this.fx.bloodHit(q.x, q.crawl ? 0.5 : 1.4, q.z, d.heavyCal || d.splash || d.elite ? 1.25 : 0.8, dx, dz); if (M.burn && rnd() < M.burn) q.burn = 3; const kb = d.elite ? 5 : d.heavyCal || d.splash ? 1.4 : 0.5; this.hitZed(q, dmg, s, Math.sin(a) * kb, Math.cos(a) * kb); if (d.ch === 's_mg' && rnd() < 0.6) this.rasa(s, q, a, dmg);
    if (d.splash || (M.boom && rnd() < M.boom)) { const r = d.splash || 2.6; this.fx.puff(q.x, 0.8, q.z, { r: 0.42, g: 0.38, b: 0.34, s0: 0.7, s1: r * 1.5, life: 0.7, al: 0.7, vy: 1.4, fout: 0.1 }); this.fx.muzzle(q.x, 0.8, q.z, 1.1); this.fx.tiros.chispas(q.x, 0.9, q.z, 5); if (rnd() < 0.5) this.fx.dirt(q.x, q.z, 0.35); this.near(q.x, q.z, r, (o) => { if (o !== q) this.hitZed(o, dmg * 0.6, s); }); }
  }
  /** Marcha rápida: sin enemigos cerca y con camino por delante se avanza más deprisa. */
  march(s, dt) { const a = s.path.length > 1 || (s.path[0] && Math.hypot(s.path[0].x - s.x, s.path[0].z - s.z) > 30), go = a && !s.targets.length && !(s.hurt > 0) && !s.convoy; s.haste = (s.haste || 1) + ((go ? 1.6 : 1) - (s.haste || 1)) * Math.min(1, dt * (go ? 0.7 : 5)); return s.haste * (s.force ? s.pace ?? 1 : 1); }
  stepMove(s, dt, speed) {
    const p = s.path[0]; if (!p) { s.speed = 0; if (s.state === 'move') { s.state = 'idle'; if (s.goBuilding) this.enter(s, s.goBuilding); } return false; }
    const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), v = speed * (this.nav.onRoad(s.x, s.z) ? this.firme() : 1) * dt; if (d <= v + 0.05) { s.x = p.x; s.z = p.z; s.path.shift(); } else { s.x += dx / d * v; s.z += dz / d * v; s.want = Math.atan2(dx, dz); } s.speed = speed; return true;
  }
  flameShot(s, m, a) { const M = this.mod; a += (rnd() - 0.5) * 0.35; const x = m.x + Math.sin(a) * 1.3, z = m.z + Math.cos(a) * 1.3, v = 17; this.fx.flame(x, m.y + 1.3, z, { s0: 0.8, s1: 3.6, life: 0.62, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 0.4, drag: 1.2, rot: rnd() * 6 }); this.sfx('flame', m.x, m.z); this.noise(m.x, m.z, 16); this.near(m.x, m.z, this.range(s) + 1, (q) => { const b = Math.atan2(q.x - m.x, q.z - m.z); let e = Math.abs(b - a) % TAU; if (e > Math.PI) e = TAU - e; if (e < 0.33) { q.burn = Math.max(q.burn, 3.5); this.hitZed(q, s.d.dmg * M.dmg / s.d.rate * (1 + s.rank * 0.15), s); } }); for (const n of this.nests) if (n.alive && Math.hypot(n.x - m.x, n.z - m.z) < 15) this.hurtNest(n, 13 * M.dmg); }
  healAround(s, dt) { s.healing = false; for (const o of this.squads) if (!o.veh && Math.hypot(o.x - s.x, o.z - s.z) < 13) for (const m of o.members) if (m.hp < m.maxHp && m.st === 'ok') { m.hp = Math.min(m.maxHp, m.hp + s.d.heal * dt); s.healing = true; } }
  /** Repone bajas cerca de la base, el hospital, médicos o blindados. */
  reinforce(s, dt) {
    if (s.d.npc) return; const hosp = this.sectors[1], close = (x, z, r) => Math.hypot(s.x - x, s.z - z) < r, safe = (!this.short && close(HQ.x, HQ.z, 34) && (!this.cero || this.tiene('cuartel'))) || this.hechas.some((o) => o.id === 'medico' && !o.b.broken && close(o.x, o.z, 26)) || (hosp.own && close(hosp.x, hosp.z, 24)) || this.sectors.some((q) => q.fwd && q.own && close(q.x, q.z, 26)), sup = safe || this.mod.regen || this.squads.some((o) => (o.d.reinforce || o.type === 'medic') && o !== s && close(o.x, o.z, 14)); s.safe = safe; if (!sup) return;
    if (safe) for (const m of s.members) if (m.st === 'ok') m.hp = Math.min(m.maxHp, m.hp + 4 * dt); if (s.members.length >= s.d.n) { s.regen = 0; return; } s.regen += dt / (safe ? 4.5 : this.mod.regen ? 9 : 6); if (s.regen >= 1 && this.supply >= 10) { s.regen = 0; this.supply -= 10; const used = new Set(s.members.map((m) => m.i)); let i = 0; while (used.has(i)) i++; this.addMember(s, i); if (s.garrison) { const m = s.members.at(-1), b = s.garrison; m.x = b.x + (rnd() - 0.5) * (b.w - 4); m.z = b.z + b.d / 2 - 1.3; m.y = b.h; if (b.seg) this.man(s, b); } }
  }
  /** Suspensión: la carrocería cabecea al arrancar y frenar, se tumba en las curvas, bota con el firme y recula con cada cañonazo. Solo se ve. */
  amortigua(s, dt) {
    const o = s.obj, v = s.v || 0, u = s.sus ||= { p: 0, r: 0, y: 0, P: 0, R: 0, Y: 0, v, a: s.yaw, d: 0 }, h = Math.min(dt, 0.05), oruga = s.d.crush ? 0.6 : 1; if (h > 1e-4) {
      let g = s.yaw - u.a; if (g > Math.PI) g -= TAU; else if (g < -Math.PI) g += TAU; const ac = Math.max(-9, Math.min(9, (v - u.v) / h)), la = Math.max(-7, Math.min(7, g / h * v)), f = v / 6; u.v = v; u.a = s.yaw; u.d += v * h; const n = u.d * 1.7 + s.id * 9; // el firme se nota según lo recorrido, no según el reloj
      const fp = -ac * 1.0 * oruga + (Math.sin(n) + Math.sin(n * 2.33 + 1)) * 0.5 * f, fr = la * 1.2 * oruga + (Math.sin(n * 0.83 + 2) + Math.sin(n * 1.91)) * 0.42 * f, fy = Math.sin(n * 1.37 + 3) * 0.55 * f;
      for (let k = 0; k < 2; k++) { const e = h / 2; u.P += (fp - u.p * 95 - u.P * 8.5) * e; u.p += u.P * e; u.R += (fr - u.r * 85 - u.R * 7.5) * e; u.r += u.R * e; u.Y += (fy - u.y * 130 - u.Y * 9) * e; u.y += u.Y * e; } u.p = Math.max(-0.11, Math.min(0.11, u.p)); u.r = Math.max(-0.1, Math.min(0.1, u.r)); }
    o.position.set(s.x, Math.max(0, u.y) + Math.abs(u.p) * 0.5, s.z); o.rotation.set(u.p, s.yaw, u.r, 'YXZ');
  }
  stepVeh(s, dt) {
    const d = s.d, M = this.mod, o = s.obj; s.hurt = Math.max(0, s.hurt - dt); if (s.reload > 0) { s.reload -= dt; if (s.reload <= 0) { s.reload = 0; s.lids?.forEach((l) => { l.visible = true; }); this.emit('loaded', s); } }
    if (Math.hypot(s.x - HQ.x, s.z - HQ.z) < 34 || (!d.npc && this.sectors.some((q) => q.fwd && q.own && Math.hypot(s.x - q.x, s.z - q.z) < 26))) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.02 * dt);
    if (!d.fixed && s.state !== 'deploy') {
      for (const o of this.squads) if (o !== s && o.veh && !(o.alt > 2)) { const ax = s.x - o.x, az = s.z - o.z, D = Math.hypot(ax, az) || 0.1, m = d.radius + o.d.radius + 0.6; if (D < m) { const k = Math.min(1, dt * 2.2) * (m - D) / D, x = s.x + ax * k, z = s.z + az * k; if (!this.nav.isBlocked(x, z)) { s.x = x; s.z = z; } } }
      const p = s.path[0]; if (s.attack && (!s.attack.alive || Math.hypot(s.attack.x - s.x, s.attack.z - s.z) < this.range(s) * (d.arty ? 0.9 : 1) - 2)) { s.path = []; if (!s.attack.alive) s.attack = null; }
      if (p) { const vm = d.speed * (s.gas <= 0 ? 0.22 : 1) * (d.npc ? s.pace ?? 1 : M.speed * this.march(s, dt)) * (s.convoy ? 1 : this.nav.onRoad(s.x, s.z) ? 1.3 : BIOMES[s.bio || 'desierto'].veh); this.rueda(s, this.conduceRuta(s, dt, vm)); s.speed = Math.abs(s.v); s.dust = (s.dust || 0) - dt; if (s.dust <= 0 && s.v > 3) { s.dust = 0.09; this.fx.dust(s.x - Math.sin(s.yaw) * 2.6, s.z - Math.cos(s.yaw) * 2.6, 1, 1.35); } s.eng = (s.eng || 0) - dt; if (s.eng <= 0) { s.eng = 0.3; const k = Math.min(1, s.speed / (d.speed || 8)); this.sfx(d.crush ? 'engine_t' : 'engine', s.x, s.z, { v: 0.36 + 0.24 * k, r: 0.84 + 0.36 * k }); } if (d.crush && s.v > 4) this.near(s.x + Math.sin(s.yaw) * 1.5, s.z + Math.cos(s.yaw) * 1.5, d.radius, (q) => { if (q.d.heavy) return; q.vx = Math.sin(s.yaw) * s.v * 1.1; q.vz = Math.cos(s.yaw) * s.v * 1.1; q.vy = 2.5 + rnd() * 3; q.crushed = true; this.hitZed(q, 30 + s.v * d.crush * 2.4, s); q.crushed = false; if (!q.dead) { q.vy = 0; this.topple(q, 0.5); } s.v *= 0.965; this.sfx('crush', q.x, q.z); }); }
      else { s.v = 0; s.speed = 0; if (s.state === 'move') s.state = 'idle'; if (d.armor && !d.arty && !d.npc) this.faceThreat(s, dt); }
      this.amortigua(s, dt);
    }
    if (d.arty) return this.stepArty(s, dt); if (d.unarmed) return; s.think -= dt; if (s.think <= 0) { s.think = 0.25; s.targets = this.acquire(s, this.range(s)); } s.targets = s.targets.filter((q) => (q.nest ? q.alive : !q.dead)); s.cd -= dt; const q = s.targets[0];
    if (s.type === 'cram') this.stepCram(s, dt); if (d.anti) { s.acd = (s.acd ?? 2) - dt; if (s.acd <= 0) { const h = this.hard(s, d.anti.range * M.range); if (h) { s.acd = d.anti.cd / M.rate; const a = s.tyaw + Math.PI / 2; this.guided(s, s.x + Math.sin(a) * 1.3, d.anti.h, s.z + Math.cos(a) * 1.3, h, d.anti); } else s.acd = 0.5; } }
    if (q) {
      const a = Math.atan2(q.x - s.x, q.z - s.z), [mf, my] = d.muzzle; s.tyaw = angTo(s.tyaw, a, dt * (d.fixed && d.turn || (d.turn ? 1.9 : 7))); let e = Math.abs(a - s.tyaw) % TAU; if (e > Math.PI) e = TAU - e;
      if (d.cannon) { s.gcd = (s.gcd ?? 1) - dt; if (s.gcd <= 0 && e < 0.09) { let b = q, bn = 0; for (const t of s.targets) { const n = t.nest ? 9 : this.count(t.x, t.z, d.cannon.r * 0.7) + (t.d.heavy ? 10 : 0); if (n > bn && Math.hypot(t.x - s.x, t.z - s.z) > 9 && Math.abs(Math.sin((Math.atan2(t.x - s.x, t.z - s.z) - s.tyaw) / 2)) < 0.12) { bn = n; b = t; } } if (bn > 2) { s.gcd = d.cannon.cd / M.rate * (s.mun <= 0 ? 2.6 : 1); this.gastaV(s, d.rate * 4.5); s.tyaw = Math.atan2(b.x - s.x, b.z - s.z); this.tankShot(s, b, s.tyaw); if (s.sus) { const r = s.tyaw - s.yaw; s.sus.P -= Math.cos(r) * 0.75; s.sus.R += Math.sin(r) * 0.75; } } } }
      if (s.cd <= 0 && e < 0.15) { s.cd = (s.mun <= 0 ? 3 : 1) / (d.rate * M.rate); this.gastaV(s); const f = d.cannon ? 2.2 : mf; this.shoot(s, null, pick(s.targets.slice(0, 2)), s.x + Math.sin(a) * (f - 1.1), my, s.z + Math.cos(a) * (f - 1.1), d.splash ? 0.24 : 0.17); this.sfx(s.type === 'cram' ? 'cram' : d.splash ? 'cannon' : d.cannon ? 'mg' : 'hmg', s.x, s.z); if (!d.cannon) s.kick = 0.12; }
    } else if (s.speed > 0) s.tyaw = angTo(s.tyaw, s.yaw, dt * (d.turn && !d.fixed ? 1.2 : 3));
    if (s.turret) { const y = d.veh[2], r = s.tyaw - s.yaw; s.kick = Math.max(0, (s.kick || 0) - dt); s.turret.rotation.y = r; s.turret.position.set(y[0] - Math.sin(r) * s.kick * 0.9, y[1], y[2] - Math.cos(r) * s.kick * 0.9); }
  }
  /** Instinto de tripulación: presenta el frente, que es lo más grueso, a quien lleve cohetes, y recula sin darse la vuelta si va tocado. */
  faceThreat(s, dt) {
    const r = s.targets.find((q) => q.d?.rocket); if (r) s.face = { x: r.x, z: r.z, t: this.t + 5 }; const f = s.face; if (!f || f.t < this.t) return; const a = Math.atan2(f.x - s.x, f.z - s.z); let e = Math.abs(a - s.yaw) % TAU; if (e > Math.PI) e = TAU - e; s.yaw = angTo(s.yaw, a, dt * 1.3);
    if (f.hit && e < 0.5 && s.hp < s.maxHp * 0.55 && (f.back = (f.back || 0) + dt) < 3.2 && s.stance !== 'firme') { const x = s.x - Math.sin(s.yaw) * 3.4 * dt, z = s.z - Math.cos(s.yaw) * 3.4 * dt; if (!this.nav.isBlocked(x - Math.sin(s.yaw) * d2(s), z - Math.cos(s.yaw) * d2(s))) { s.x = x; s.z = z; s.v = -3.4; } }
  }
  stepArty(s, dt) {
    const d = s.d, M = this.mod; if (s.turret && s.state !== 'deploy') { s.elev = Math.max(0, (s.elev || 0) - dt * 0.7); s.tyaw = angTo(s.tyaw, s.yaw, dt * 1.4); }
    if (s.arm && s.state !== 'deploy') s.raise = Math.max(0, s.raise - dt * 0.35);
    if (s.state === 'deploy') {
      s.ft += dt; const { x, z } = s.fireAt;
      if (d.arty === 'gun') {
        const a = Math.atan2(x - s.x, z - s.z); s.tyaw = angTo(s.tyaw, a, dt * 1.3); let e = Math.abs(a - s.tyaw) % TAU; if (e > Math.PI) e = TAU - e; s.kick = Math.max(0, (s.kick || 0) - dt * 0.8);
        if (e < 0.04 && (s.cd -= dt) <= 0) { s.cd = d.gap; s.kick = 0.5; const k = rnd() * TAU, r = Math.sqrt(rnd()) * d.spread, X = x + Math.cos(k) * r, Z = z + Math.sin(k) * r, [mf, my] = d.muzzle, sx = s.x + Math.sin(a) * mf, sz = s.z + Math.cos(a) * mf, D = Math.hypot(X - sx, Z - sz), T = 1.3 + D / 74; this.missile({ x: sx, y: my, z: sz, tx: X, tz: Z, T, top: 16 + D * 0.24, P: 'S', k: 1.5, smoke: 0.22, r: d.blast * M.blast, dmg: d.dmg, by: s, boom: 0.95, ff: 0.45, arty: true }); this.after(T - 0.7, () => this.sfx('whistle', X, Z)); this.sfx('obus', s.x, s.z, { far: true }); if (this.ve(s.x, s.z)) this.stage.shake += 0.2; this.fx.tiros.canon('obus', { x: sx, y: my, z: sz }, { x: X, z: Z }, s); this.noise(s.x, s.z, 44); s.marker.eta = T; if (++s.shot >= d.shots + (M.rockets ? 2 : 0)) { s.marker.t = T + 0.4; this.reloadArty(s); } }
      } else if (d.arty === 'rockets') {
        const a = Math.atan2(x - s.x, z - s.z); s.tyaw = angTo(s.tyaw, a, dt * 1.7); s.elev = Math.min(0.72, (s.elev || 0) + dt * 0.8); let e = Math.abs(a - s.tyaw) % TAU; if (e > Math.PI) e = TAU - e;
        if (s.elev > 0.6 && e < 0.06 && (s.cd -= dt) <= 0) { s.cd = 0.17; const k = rnd() * TAU, r = Math.sqrt(rnd()) * d.spread, X = x + Math.cos(k) * r, Z = z + Math.sin(k) * r, sx = s.x + Math.sin(a) * 1.5, sz = s.z + Math.cos(a) * 1.5, D = Math.hypot(X - sx, Z - sz); this.proj.push({ kind: 'rocket', sx, sz, x: sx, y: 4, z: sz, tx: X, tz: Z, t: 0, T: 1.1 + D / 62, h: 12 + D * 0.3, r: d.blast * M.blast, dmg: d.dmg, by: s }); this.sfx('rocket', s.x, s.z); this.stage.shake += this.ve(s.x, s.z) ? 0.09 : 0; for (let i = 0; i < 4; i++) this.fx.puff(sx - Math.sin(a) * (3 + i), 2.2, sz - Math.cos(a) * (3 + i), { s0: 1.4, s1: 6, life: 2 + rnd(), al: 0.75, vx: -Math.sin(a) * 9, vz: -Math.cos(a) * 9, vy: 0.4, drag: 2.2 }); this.fx.tiros.destello('rebufo', sx, 4, sz, -Math.sin(a), -0.45, -Math.cos(a)); this.stage.flash(sx, 4, sz, 160, 0.12); this.noise(s.x, s.z, 40); s.marker.eta = 1.1 + D / 62; if (++s.shot >= d.shots + M.rockets) { s.marker.t = 1.4 + D / 62; this.reloadArty(s); } }
      } else {
        const T = flightTime(Math.hypot(x - s.x, z - s.z)); s.raise = Math.min(1, s.raise + dt / 2); s.marker.eta = Math.max(0, 2 - s.ft) + 0.35 + T; if (s.raise >= 1) s.ign = (s.ign || 0) + dt; if (rnd() < dt * 9) this.fx.smokeTrail(s.x + (rnd() - 0.5) * 3, 1.2, s.z + (rnd() - 0.5) * 3, 0.7, 0.96);
        if (s.ign > 0.35) { s.ign = 0; const p = this.eject(s, x, z); s.marker.t = p.T; s.marker.eta = 0; this.emit('eject', s, p); this.reloadArty(s); }
      }
    }
    if (s.turret) { const r = s.tyaw - s.yaw, y = d.veh[2], k = d.arty === 'gun' ? (s.kick || 0) : 0; s.turret.rotation.set(-(s.elev || 0), r, 0, 'YXZ'); s.turret.position.set(y[0] - Math.sin(r) * k, y[1], y[2] - Math.cos(r) * k); } if (s.arm) s.arm.rotation.x = -(s.raise * s.raise * (3 - 2 * s.raise)) * Math.PI / 2;
  }
  reloadArty(s) { s.state = 'idle'; s.fireAt = null; s.marker = null; s.reload = s.reloadMax = s.d.reload * this.mod.reload * (s.type === 'tel' ? 1 - 0.12 * (this.perks.mis || 0) : 1); }
  stepProj(dt) {
    let nr = 0, ns = 0, nb = 0; const R = this.rockets, S = this.shells, B = this.bombs, q = this.qt ||= new THREE.Quaternion(), up = this.upv ||= new THREE.Vector3(0, 1, 0), v = this.pv ||= new THREE.Vector3(), M4 = this.m4 ||= new THREE.Matrix4(), one = this.one ||= new THREE.Vector3(), pos = this.pos ||= new THREE.Vector3();
    const place = (P, i, p, s) => { P.m.count = Math.max(P.m.count, i + 1); P.m.setMatrixAt(i, M4.compose(pos.set(p.x, p.y, p.z), q.setFromUnitVectors(up, v.normalize()), one.setScalar(s))); P.m.instanceMatrix.needsUpdate = true; };
    let nc = 0; const put = (p, d) => { v.copy(d); if (p.P === 'S') place(S, ns++, p, p.k); else if (p.P === 'B') { v.negate(); place(B, nb++, p, p.k); } else if (p.P === 'C') { v.set(Math.sin(p.t * 7), Math.cos(p.t * 7), 0.4); place(this.rocks, nc++, p, p.k); } else place(R, nr++, p, p.k); };
    const add = []; this.proj = this.proj.filter((p) => {
      p.t = (p.t || 0) + dt; if (p.kind === 'gm') return this.stepMissile(p, dt, put);
      if (p.kind === 'rocket') { const k = Math.min(1, p.t / p.T), ox = p.x, oy = p.y, oz = p.z; p.x = p.sx + (p.tx - p.sx) * k; p.z = p.sz + (p.tz - p.sz) * k; p.y = 4 * (1 - k) + p.h * 4 * k * (1 - k); v.set(p.x - ox, p.y - oy, p.z - oz); place(R, nr++, p, 1.5); if (p.rib === undefined) p.rib = this.fx.trail(); if (p.rib) p.rib.put(ox, oy, oz, 0.5); else this.fx.smokeTrail(ox, oy, oz, 0.95, 0.95); if (p.t < 0.5) this.fx.smokeTrail(ox, oy, oz, 1.1, 0.95); if (k < 1) return true; if (p.rib) p.rib.busy = false; this.explode(p.tx, p.tz, p.r, p.dmg, { medium: 0.72 + rnd() * 0.2, by: p.by, arty: true }); return false; }
      if (p.kind === 'rpg') { const k = Math.min(1, p.t / p.T), ox = p.x, oy = p.y, oz = p.z; p.x = p.sx + (p.tx - p.sx) * k; p.z = p.sz + (p.tz - p.sz) * k; p.y = p.y0 * (1 - k) + (p.y1 ?? 0.6) * k + Math.sin(k * Math.PI) * 1.2; v.set(p.x - ox, p.y - oy, p.z - oz); place(R, nr++, p, 0.9); this.fx.smokeTrail(ox, oy, oz, 0.5, 0.85); if (k < 1) return true; if (p.air) { const h = p.air; if (h.alive && Math.hypot(h.x - p.tx, h.z - p.tz) < 5) { this.fx.small(h.x, h.alt - 1, h.z, 0.5); this.sfx('boom', h.x, h.z, { v: 0.7 }); this.hurtSquad(h, null, 190); } return false; } this.enemyBlast(p.tx, p.tz, 3.6, 125, { x: p.sx, z: p.sz }); return false; }
      if (p.kind === 'shell' || p.kind === 'bomb') { const k = Math.min(1, p.t / p.T); p.x = p.sx + (p.tx - p.sx) * k; p.z = p.sz + (p.tz - p.sz) * k; p.y = (p.h || 90) * (1 - k * (p.kind === 'bomb' ? k : 1)); v.set(p.tx - p.sx, -(p.h || 90) * (p.kind === 'bomb' ? 2 * k + 0.1 : 1), p.tz - p.sz).multiplyScalar(-1); if (p.kind === 'bomb') place(B, nb++, p, 1.7); else place(S, ns++, p, 1.6); if (k < 1) return true; this.explode(p.tx, p.tz, p.r, p.dmg, { medium: p.kind === 'bomb' ? 1.25 : 0.7, arty: true }); return false; }
      if (p.kind === 'plane') { const sp = 92; p.x += p.dx * sp * dt; p.z += p.dz * sp * dt; p.m.position.set(p.x, p.y, p.z); const along = (p.x - p.tx) * p.dx + (p.z - p.tz) * p.dz; while (p.n < 10 && along > -72 + p.n * 7.4) { const k = p.n++, X = p.tx + p.dx * (-34 + k * 7.6), Z = p.tz + p.dz * (-34 + k * 7.6); add.push({ kind: 'bomb', sx: p.x, sz: p.z, x: p.x, z: p.z, y: 36, h: 36, tx: X + (rnd() - 0.5) * 6, tz: Z + (rnd() - 0.5) * 6, t: 0, T: 1.15, r: 8.6 * this.mod.blast, dmg: 420 }); if (k === 0) this.sfx('whistle', X, Z); } if (along < 300) return true; this.scene.remove(p.m); return false; }
      if (p.kind === 'missile') return this.stepBallistic(p, dt);
      return false;
    }); this.proj.push(...add);
    for (let i = nr; i < R.m.count; i++) R.hide(i); for (let i = ns; i < S.m.count; i++) S.hide(i); for (let i = nb; i < B.m.count; i++) B.hide(i); for (let i = nc; i < this.rocks.m.count; i++) this.rocks.hide(i);
  }
  stepGas(dt) { this.gas = this.gas.filter((g) => { g.t -= dt; g.cd -= dt; if (g.cd <= 0) { g.cd = 0.09; const a = rnd() * TAU, d = Math.sqrt(rnd()) * g.r; this.fx.puff(g.x + Math.cos(a) * d, 0.7, g.z + Math.sin(a) * d, { r: 0.62, g: 0.74, b: 0.24, al: 0.34, s0: 2.2, s1: 4.4, life: 1.8, vy: 0.35, fin: 0.25, fout: 0.4 }); } g.hit = (g.hit || 0) - dt; if (g.hit <= 0) { g.hit = 0.5; for (const s of [...this.squads]) if (!s.garrison && !(s.alt > 2)) { if (s.veh) { if (Math.hypot(s.x - g.x, s.z - g.z) < g.r) this.hurtSquad(s, null, 5); } else for (const m of [...s.members]) if (Math.hypot(m.x - g.x, m.z - g.z) < g.r) this.hurtSquad(s, m, 7); } } return g.t > 0; }); }
  /** Los caídos se quedan en el campo; si son demasiados, se hunden los más antiguos. */
  trim() { const L = this.corpses, max = { low: 230, mid: 420 }[this.cal] || 650; for (let i = 0; i < L.length - max; i++) L[i].t = Math.max(L[i].t, 150); }
  stepCorpses(dt) { this.corpses = this.corpses.filter((q) => { q.t += dt; const fy = q.suelo ?? (this.campoN && q.t < 150 ? this.hondo(q.x, q.z) : 0); if (q.vy || q.y > (q.fy || fy)) { q.vy = (q.vy || 0) - 24 * dt; q.y += q.vy * dt; q.x += (q.vx || 0) * dt; q.z += (q.vz || 0) * dt; if (q.y <= fy) { q.y = fy; if (q.vy < -9 && !q.bnc) { q.bnc = 1; q.vy *= -0.24; q.vx *= 0.5; q.vz *= 0.5; this.ground.blood(q.x, q.z, 0.9); } else { q.vy = 0; q.vx = q.vz = 0; } } } if (q.t < 3) { q.an.step(dt); if (!q.sang && q.an.done) { q.sang = 1; const f = q.an.cur.fin; if (f && !q.y) { const S = Math.sin(q.yaw) * q.s, C = Math.cos(q.yaw) * q.s; this.ground.blood(q.x + f[0] * C + f[1] * S, q.z + f[1] * C - f[0] * S, q.d.heavy ? 2.2 : 0.8 + rnd() * 0.6); } } } else q.an.fijo = true; q.fl = Math.max(0, (q.fl || 0) - dt * 4); if (q.t > 150) q.y -= dt * 0.25; return q.t < 154; }); }
  stepHQ(dt) {
    const h = this.hq; if (!h.alive || this.over) return; h.hp = Math.min(h.maxHp, h.hp + 5 * dt); h.think = (h.think || 0) - dt; if (h.think <= 0) { h.think = 0.3; const T = []; this.near(h.x, h.z, 33, (q, d) => T.push([d, q])); h.T = T.sort((a, b) => a[0] - b[0]).slice(0, 4).map((a) => a[1]); } h.cd -= dt; const g = this.hqGun, q = g.visible && (h.T || []).find((o) => !o.dead);
    if (q) { const a = Math.atan2(q.x - g.position.x, q.z - g.position.z); h.yaw = angTo(h.yaw || 0, a, dt * 6); g.rotation.y = h.yaw; if (h.cd <= 0) { h.cd = 0.17 / (1 + h.level * 0.7); const s = this.hqS ||= { d: UNITS.turret, rank: 0, type: 'hq', veh: true, alive: true, speed: 0, kills: 0 }; s.turret = g; this.shoot(s, null, q, g.position.x, 3, g.position.z, 0.16); this.sfx('hmg', h.x, h.z); } }
  }
  hurtHQ(dmg, at) { const h = this.hq; if (at && !this.over) this.romper(h, dmg * 0.7, { x: at.x, z: at.z, y: 1 + rnd() * 1.6, r: 4 }); if (this.over || (this.mission && !this.mission.def.base)) return; h.hp -= dmg; h.hurt = 1; this.alert(h.x, h.z); this.emit('hq', 'hqhit'); if (h.hp < h.maxHp * 0.35 && !h.warned) { this.emit('hq', 'hqlow'); h.warned = true; this.emit('toast', '¡Tu base está cayendo!', 'bad'); } if (h.hp <= 0) { h.alive = false; this.finish(false); } }
  stepSectors(dt) {
    for (const s of this.sectors) {
      const zeds = this.count(s.x, s.z, s.r), men = this.squads.some((q) => !q.d.fixed && !q.d.npc && !q.d.air && Math.hypot(q.x - s.x, q.z - s.z) < s.r + (q.garrison ? 8 : 0)); s.zeds = zeds; s.contested = men && zeds > 0;
      if (!s.own) { if (men && zeds <= 1) { s.p += dt / 7; if (s.p >= 1) { s.p = 1; s.own = true; this.supply += 60; this.addXp(16); if (s.id === 'observatorio') this.radar(); this.emit('capture', s); } } else if (!men) s.p = Math.max(0, s.p - dt / 9); }
      else if (!men && zeds >= 3) { s.p -= dt / 14; if (s.p < 0.95 && !s.warn) { s.warn = true; this.lastAlert = { x: s.x, z: s.z }; this.emit('sectorAttack', s); } if (s.p <= 0) { s.p = 0; s.own = false; s.warn = false; this.emit('sectorLost', s); } } else { s.p = Math.min(1, s.p + dt / 6); if (s.p >= 1) s.warn = false; }
      if (s.id === 'hospital' && s.own) for (const q of this.squads) if (!q.veh && Math.hypot(q.x - s.x, q.z - s.z) < 24) for (const m of q.members) if (m.st === 'ok') m.hp = Math.min(m.maxHp, m.hp + 5 * dt);
    }
  }
  stepNests(dt) { for (const n of this.nests) if (n.alive) { n.pulse += dt; if (this.t - (n.hitT || -99) > 9) n.hp = Math.min(n.maxHp, n.hp + (n.bio === 'valle' ? 70 : 45) * dt); n.fl = Math.max(0, (n.fl || 0) - dt * 4); n.mesh.scale.set(1 + Math.sin(n.pulse * 1.7) * 0.012 + n.fl * 0.02, 1 + Math.sin(n.pulse * 1.7 + 0.6) * 0.03, 1 + Math.sin(n.pulse * 1.7) * 0.012 + n.fl * 0.02).multiplyScalar(n.big); n.cd -= dt; if (n.cd <= 0) { n.cd = 11; if (n.far && !this.squads.some((s) => !s.d.npc && Math.hypot(s.x - n.x, s.z - n.z) < 130)) continue; if (this.count(n.x, n.z, 24) < 30 * this.diff.horde) { const p = this.nav.free(n.x + 7, n.z + 7); { const z = this.emerge(pick(this.mix(n.bio)), p[0] + rnd() * 6 - 3, p[1] + rnd() * 6 - 3); if (z) z.hunt = false; } } } } }

  // ---------- zombis ----------
  stepZed(q, dt) {
    const d = q.d; q.fl = Math.max(0, q.fl - dt * 5); q.cd -= dt; q.think -= dt; q.rage = Math.max(0, q.rage - dt);
    if (q.burn > 0) { q.burn -= dt; q.hp -= 17 * dt * (d.heavy ? 2.4 : 1); if (rnd() < dt * 9) this.fx.flame(q.x, 1.4, q.z, { s0: 1, s1: 2, life: 0.4, vy: 1.6 }); if (q.hp <= 0) return this.killZed(q); }
    if (q.heave > 0) q.heave -= dt;
    if (q.busy > 0) { q.busy -= dt; q.an.step(dt); if ((q.kx || q.kz) && !q.rising) { const x = q.x + q.kx * dt, z = q.z + q.kz * dt, f = Math.exp(-dt * 5); if (!this.nav.isBlocked(x, z)) { q.x = x; q.z = z; } q.kx *= f; q.kz *= f; } if (q.busy <= 0) { q.an.speed = 1; q.rising = 0; if (q.down) this.levanta(q); } return; }
    if (q.think <= 0) { q.think = 0.22 + rnd() * 0.16; this.thinkZed(q); }
    let sp = 0; if (q.hunt && !q.hit) sp = q.sp * (1 + 0.12 * (this.nk || 0)) * (BIOMES[q.bio]?.zed || 1) * (q.off && !q.tgt && this.nav.flow[this.nav.i(q.x, q.z)] > 1150 ? 1.9 : 1) * (q.rage > 0 ? 1.65 : 1) * (q.fl > 0.3 && !d.heavy ? 0.6 : 1); else if (!q.hunt && q.wander) sp = q.sp * 0.4;
    const kc = this.campoN && !q.rising ? this.nav.campo[this.nav.i(q.x, q.z)] : 0; if (kc) { sp *= this.enCampo(q, kc, dt); if (q.dead || q.busy > 0) return; } else q.zan = 0;
    let vx = q.dx * sp, vz = q.dz * sp, n = 0; const R = d.r + 0.42 + (q.hunt && !q.tgt ? (this.memo.dispersa || 0) * 0.5 : 0); // separación con vecinos
    for (let i = this.head[q.c]; i >= 0 && n < 5; i = this.next[i]) { const o = this.zeds[i]; if (o === q || o.dead) continue; const ax = q.x - o.x, az = q.z - o.z, D = ax * ax + az * az, m = R + o.d.r * 0.6; if (D < m * m && D > 1e-5) { const l = Math.sqrt(D), f = (m - l) / l * (o.d.heavy ? 5 : 2.8); vx += ax * f; vz += az * f; n++; } }
    vx += q.kx; vz += q.kz; const f = Math.exp(-dt * 6); q.kx *= f; q.kz *= f; let nx = q.x + vx * dt, nz = q.z + vz * dt; q.wall = null; if (kc === 1 && !d.heavy) { if (this.nav.campo[this.nav.i(nx, nz)] !== 1) { q.trepa = (q.trepa || 0) + dt; if (q.trepa < 1.5) { nx = q.x; nz = q.z; } else if (q.trepa > 2) q.trepa = 0; } } else q.trepa = 0;
    const at = (x, z) => { const i = this.nav.i(x, z), b = this.nav.block[i]; if (b === 2) q.wall = this.nav.owner[i]; return !b && this.nav.inside(x, z); };
    if (at(nx, nz)) { q.x = nx; q.z = nz; } else if (at(nx, q.z)) q.x = nx; else if (at(q.x, nz)) q.z = nz; else if (this.nav.block[this.nav.i(q.x, q.z)]) { const p = this.nav.free(q.x, q.z, 5); q.x += (p[0] - q.x) * 0.2; q.z += (p[1] - q.z) * 0.2; }
    { const w = q.hit && !d.heavy && (q.hit.w || q.hit.g?.seg), y = w ? (q.pile || 0) : kc === 1 && !(q.trepa > 0.8) ? (d.heavy ? -0.9 : -1.37) : 0; q.y += (y - q.y) * Math.min(1, dt * (y < q.y && y < 0 ? 8 : 2.5)); if (y >= 0 && Math.abs(q.y) < 0.01) q.y = 0; }
    if (q.hit) { const T = q.hit; q.yaw = angTo(q.yaw, Math.atan2(T.x - q.x, T.z - q.z), dt * 8); if (q.cd <= 0) { q.cd = d.cd * (q.rage > 0 ? 0.7 : 1); q.an.play(q.crawl ? 'crawl_bite' : T.m && q.an.c.bite && rnd() < 0.3 ? 'bite' : 'attack', true); this.golpea(q, T); } if ((q.an.clip === 'attack' || q.an.clip === 'bite') && q.an.done) q.an.play('idle'); }
    else { if (sp > 0.1) q.yaw = angTo(q.yaw, Math.atan2(q.dx, q.dz), dt * 7); q.an.play(q.crawl ? 'crawl' : sp > 0.1 ? (q.rage > 0 && q.an.c.run ? 'run' : q.hunt ? d.clip : 'walk') : 'idle'); }
    q.an.step(dt * (q.crawl && sp < 0.1 && !q.hit ? 0 : sp > 0.1 && !q.hit ? q.an.pace(sp, q.s) : 1));
  }
  thinkZed(q) {
    const d = q.d; if (q.hit && (q.hit.w || q.hit.g?.seg)) { q.climb ??= rnd(); q.pile = Math.min(1.7, Math.max(0, this.count(q.x, q.z, 2.6) - 4) * 0.2) * q.climb; } q.hit = null; q.tgt = null; q.bio = biomeAt(q.x, q.z); let best = null, bd = 1e9;
    if (d.heavy && q.heave <= 0 && q.hunt && !q.down) { let T = null, td = 30; for (const s of this.squads) { const D = Math.hypot(s.x - q.x, s.z - q.z); if ((s.veh || s.garrison) && !s.d.unarmed && D > 9 && D < td) { td = D; T = s; } } if (T && this.ve(q.x, q.z, 1.6)) { this.heave(q, T); return; } q.heave = 1.5; }
    for (const s of this.squads) { if (s.alt > 2.5) continue; const g = s.garrison, h = this.odiado ? this.odia(s) : 1; if (g) { const D = this.rectDist(g, q.x, q.z); if (D * h < bd && D < 20) { bd = D * h; best = { s, g, x: g.x, z: g.z, D }; } continue; } const D0 = Math.hypot(s.x - q.x, s.z - q.z); if (D0 > (q.siege ? 9 : 24)) continue; if (s.veh) { const D = Math.max(0, D0 - s.d.radius); if (D * h < bd) { bd = D * h; best = { s, x: s.x, z: s.z, D }; } } else for (const m of s.members) { if (m.inside) continue; const D = Math.hypot(m.x - q.x, m.z - q.z) + (m.st === 'down' ? 3.5 : 0); if (D * h < bd) { bd = D * h; best = { s, m, x: m.x, z: m.z, D }; } } }
    for (const b of this.bandits) { const D = Math.hypot(b.x - q.x, b.z - q.z); if (D < 11 && D < bd && !b.dead && !b.tower) { bd = D; best = { b, m: b, x: b.x, z: b.z, D }; } }
    if (this.hq.alive) { const D = this.rectDist(this.hq, q.x, q.z); if (D < bd && D < 20) { bd = D; best = { hq: 1, x: HQ.x, z: HQ.z, D }; } }
    for (const b of this.sites) if (b.alive && !b.broken) { const D = this.rectDist(b, q.x, q.z); if (D < 15 && D < bd) { bd = D; best = { g: b, x: b.x, z: b.z, D }; } }
    if (!q.hunt) { if (best && best.D < 13 && this.nav.los(q.x, q.z, best.x, best.z, best.g?.id)) { q.hunt = true; this.noise(q.x, q.z, 9); if (rnd() < 0.4) this.grune(q); } else { if (rnd() < 0.05) { q.wander = rnd() < 0.5; const a = Math.atan2(q.hz - q.z, q.hx - q.x) + (rnd() - 0.5) * 3; q.dx = Math.cos(a); q.dz = Math.sin(a); } return; } }
    if (rnd() < 0.012) this.grune(q, 0.5);
    if (d.scream && best && (q.sc -= 0.3) <= 0) { q.sc = 13; q.busy = 1.5; q.an.play('scream', true); this.grune(q, 1, 'scream'); this.near(q.x, q.z, 26, (o) => { o.rage = 8; o.hunt = true; }); this.noise(q.x, q.z, 70); this.emit('scream', q); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; this.fx.puff(q.x, 1.6, q.z, { r: 0.8, g: 0.25, b: 0.2, al: 0.35, s0: 1, s1: 5, life: 0.8, vx: Math.cos(a) * 17, vz: Math.sin(a) * 17, drag: 1.5 }); } return; }
    if (best) { const reach = d.r + (best.g || best.hq ? 1.7 : best.m ? 1.1 : 0.9); q.tgt = best; if (best.D < reach) { q.hit = best; return; } if (best.D < 15 && (best.m || best.s?.veh) && this.nav.walk({ x: q.x, z: q.z }, best, false)) { const l = Math.hypot(best.x - q.x, best.z - q.z) || 1; q.dx = (best.x - q.x) / l; q.dz = (best.z - q.z) / l; return; } }
    if (q.wall !== null && q.wall >= 0) { const id = q.wall; if (id >= 5000) { const s = this.squads.find((o) => o.id === id - 5000); if (s) { q.hit = { s, x: s.x, z: s.z }; return; } } else if (id >= 1000 && id < 3000) { const w = this.map.wallById(id); if (w?.alive) { q.hit = { w, x: w.x, z: w.z }; return; } } }
    const nav = this.nav, c = nav.cx(q.x), r = nav.cx(q.z), F = q.siege && nav.siege[r * N + c] < 1e8 ? nav.siege : nav.flow; /* en los túneles no hay camino a la base: van a por quien haya bajado */ let bi = F[r * N + c], tx = 0, tz = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = c + a, v = r + b; if ((!a && !b) || u < 0 || v < 0 || u >= N || v >= N) continue; if (a && b && (nav.block[r * N + u] || nav.block[v * N + c])) continue; const f = F[v * N + u]; if (f < bi) { bi = f; tx = nav.wx(u) - q.x; tz = nav.wx(v) - q.z; } } const l = Math.hypot(tx, tz); if (l > 0.01) { q.dx = tx / l; q.dz = tz / l; } else if (bi < 1e8) { q.dx *= 0.5; q.dz *= 0.5; /* llegó al final del camino y no hay nadie: al rato sigue hacia la base */ if (!best && !q.siege && (q.solo = (q.solo || 0) + 0.3) > 16) q.siege = true; }
  }
  /** El zarpazo hace daño (y suena) cuando la mano o los dientes llegan, no al empezar el gesto. Si entretanto lo tumban o lo matan, no llega. */
  golpea(q, T) { const t = q.an.cur.imp || 0; this.after(t, () => { if (q.dead || q.busy > 0 || T.b?.dead || (T.w && !T.w.alive) || (T.g && !T.g.alive)) return; this.strike(q, T); }); }
  strike(q, T) { const k = q.d.dmg * (q.flojo || 1) * (0.8 + rnd() * 0.4) * (q.crawl ? 0.55 : 1) * (q.mask & 0x30 && q.mask & 0xC0 ? 0.6 : 1); if (T.w) { this.hitWall(T.w, k * (q.d.heavy ? 4 : 1)); if (!T.w.alive) q.hit = null; return; } if (T.hq) { this.hurtHQ(k * (q.d.heavy ? 1.4 : 1), q); this.sfx('thud', q.x, q.z, { v: 0.4 }); return; } if (T.g) { this.damageBuilding(T.g, k * (q.d.heavy ? 1.6 : 1), { x: q.x, z: q.z, y: q.d.heavy ? 2.2 : 1.2, r: q.d.heavy ? 6 : 3 }); if (rnd() < 0.2) this.fx.dust(q.x, q.z, 1, 0.7); this.sfx('thud', q.x, q.z, { v: 0.4 }); return; } if (T.b) { if (!T.b.dead && Math.hypot(T.b.x - q.x, T.b.z - q.z) < 4) { T.b.hp -= k; T.b.fl = 0.6; if (T.b.hp <= 0) this.killZed(T.b); } return; } if (!T.s?.alive) return; const m = T.m && !T.m.dead ? T.m : null; if (m && Math.hypot(m.x - q.x, m.z - q.z) > 3.4) return; if (q.d.heavy) { this.stage.shake += this.ve(q.x, q.z) ? 0.12 : 0; this.sfx('slam', q.x, q.z); this.fx.dust(T.x, T.z, 4, 1.2); if (!T.s.veh) { for (const o of [...T.s.members]) if (Math.hypot(o.x - q.x, o.z - q.z) < 3.6) this.hurtSquad(T.s, o, k * 0.7); return; } } else if (rnd() < 0.35) this.sfx('bite', q.x, q.z, { v: 0.6 }); this.hurtSquad(T.s, m, k); }

  // ---------- dibujo ----------
  /** Los cuerpos que caen con física, si el motor ya ha llegado. Solo cambia lo que se ve. */
  fisica(dt) { if (!FIS.lista || !FIS.on) return null; const F = this.fis ||= this.fx.fis = new Fisica(this); F.paso(dt); return F; }
  casco(t) { return CASCO[t]; }
  draw(dt = this.dt) {
    cuadro(dt, !!this.red);
    this.drawLamps();
    const C = this.crowd, st = this.stage; st.mide(); const on = (q) => st.cabe(q.x, q.z, 3, 5); const far = !st.per && st.zoom > (st.q === 'low' ? 24 : 40); VISTA.pon(st); for (const k in C) { C[k].begin(); C[k].lod(far); }
    this.drawIndustry(C, on); for (const q of this.guards) if (on(q)) { q.an.step(this.dt); C[q.ch].push(q.x, 0, q.z, q.yaw, q.an, SC, 1, 1, 1, 0); }
    for (const q of this.zeds) if (!q.dead && q.d.ch && on(q)) q.an.ojo = q.hit || q.tgt || null, C[q.d.ch].push(q.x, q.y, q.z, q.yaw, q.an, q.s, q.r + (q.rage > 0 ? 0.35 : 0), q.g, q.b, q.fl * 0.35 + (q.burn > 0 ? 0.25 : 0), q.mask, q.seed);
    this.dibujaGentio(C); const mio = VISTA.mio, F = this.fisica(dt); VISTA.mio = null; for (const q of this.corpses) { const v = on(q); if (F) F.mira(q, v); if (!v) continue; const k = q.char ? 0.28 : 0.85; C[q.d.ch].push(q.x, q.y, q.z, q.yaw, q.an, q.s, q.r * k, q.g * k, q.b * k, q.fl * 0.3, q.mask, q.seed); } this.drawGibs(C, on); VISTA.mio = mio;
    for (const s of this.squads) if (!s.veh) for (const m of s.members) if (!m.inside && on(m)) m.an.ojo = m.tgt || s.foe || m.aid || null, C[s.d.ch].push(m.x, m.y, m.z, m.yaw, m.an, SC, 1, 1, 1, m.fl * 0.4);
    for (const k in C) C[k].end();
  }
}
for (const M of [Frontier, Industry, Night, Gore, Arsenal, Misil, Poblar, Tactics, Guerrilla, Mando, Historia, Derribo, Rastro, Obras, Desembarco, Campo, Logistica, Plaga, Erosion, Gentio, Cuerpos, Conduce, Equipo]) Object.defineProperties(Game.prototype, Object.getOwnPropertyDescriptors(M));
