// Industria: mineros, fundición, laboratorio de armamento, supervivientes, clima, evolución de la plaga y Proyecto Aurora.
import { rnd } from './azar.js'; import { mesh } from '../engine/assets.js'; import { Anim } from '../engine/crowd.js'; import { DEPOSITS, HIDEOUTS, BASE, HQ } from './map.js'; import { biomeAt, BIOMES } from './biomes.js'; 
const TAU = Math.PI * 2, hyp = Math.hypot, GUNS = ['rifle', 'mg', 'sniper'];
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };

export const MATS = {
  hierro: { name: 'Hierro', col: '#c98a6a' }, cobre: { name: 'Cobre', col: '#e58a3c' }, carbon: { name: 'Carbón', col: '#8a8f98' }, acero: { name: 'Acero', col: '#c9d6df', made: true }, circuitos: { name: 'Circuitos', col: '#7fd08a', made: true },
  titanio: { name: 'Titanio', col: '#9fd0ff', rare: true }, resina: { name: 'Resina', col: '#ffb84a', rare: true }, uranio: { name: 'Uranio', col: '#a6f04a', rare: true }, litio: { name: 'Litio', col: '#e3a0ff', rare: true },
};
/** Lo que sale del laboratorio para la tropa. Cada unidad de equipo arma a una escuadra o un vehículo. */
export const KITS = {
  mk2: { name: 'Fusiles MK2', icon: 'rifle', cost: { acero: 5, circuitos: 1 }, time: 16, text: '+40 % de daño a fusileros, ametralladoras y tiradores' },
  vest: { name: 'Chalecos de placas', icon: 'shield', cost: { acero: 4, cobre: 3 }, time: 14, text: 'La infantería recibe un 38 % menos de daño' },
  mk3: { name: 'Fusiles gauss', icon: 'missile', cost: { acero: 4, circuitos: 5, uranio: 2 }, time: 30, tech: 'gauss', text: '+110 % de daño y +15 % de alcance' },
  plate: { name: 'Blindaje reactivo', icon: 'apc', cost: { acero: 9, titanio: 3 }, time: 28, tech: 'placas', text: 'Los vehículos reciben un 40 % menos de daño' },
};
export const TECHS = [
  { id: 'taladro', name: 'Brocas de acero', icon: 'gear', pts: 40, cost: { acero: 8 }, text: 'Las minas extraen un 45 % más' },
  { id: 'horno', name: 'Horno de inducción', icon: 'flame', pts: 45, cost: { acero: 8, cobre: 12 }, text: 'La fundición trabaja un 60 % más deprisa' },
  { id: 'volquetes', name: 'Volquetes pesados', icon: 'truck', pts: 50, cost: { acero: 12, circuitos: 3 }, text: 'Cargan el doble, corren más y aguantan más' },
  { id: 'profunda', name: 'Perforación profunda', icon: 'target', pts: 60, cost: { acero: 14, circuitos: 6 }, text: 'Permite extraer titanio, resina, uranio y litio' },
  { id: 'termica', name: 'Ropa térmica', icon: 'snow', pts: 45, cost: { cobre: 14, acero: 6 }, text: 'El frío tarda el triple en calar' },
  { id: 'machete', name: 'Equipo de jungla', icon: 'leaf', pts: 45, cost: { acero: 10, cobre: 8 }, text: 'La espesura ya casi no resta alcance' },
  { id: 'gafas', name: 'Visores de tormenta', icon: 'sun', pts: 40, cost: { circuitos: 6 }, text: 'Las tormentas de arena no te ciegan' },
  { id: 'filtros', name: 'Filtros de humo', icon: 'leaf', pts: 60, cost: { acero: 14, circuitos: 5 }, text: 'Tu industria contamina un 45 % menos' },
  { id: 'guardas', name: 'Minas fortificadas', icon: 'shield', pts: 70, cost: { acero: 22, circuitos: 6 }, text: 'Cada mina gana una ametralladora automática y el doble de vida' },
  { id: 'gauss', name: 'Aceleración magnética', icon: 'rifle', pts: 90, cost: { circuitos: 14, uranio: 4 }, need: 'profunda', text: 'El laboratorio puede fabricar fusiles gauss' },
  { id: 'placas', name: 'Placas reactivas', icon: 'apc', pts: 90, cost: { acero: 20, titanio: 6 }, need: 'profunda', text: 'El laboratorio puede blindar vehículos' },
  { id: 'antigeno', name: 'Antígeno', icon: 'medic', pts: 120, cost: { resina: 10, litio: 8 }, need: 'profunda', text: 'Los zombis nacen con un 18 % menos de vida' },
];
/** Piezas del cohete: cada una pide el material raro de un bioma y la muestra de su nido madre. */
export const PIECES = [
  { name: 'Motores', bio: 'nieve', cost: { acero: 40, titanio: 18 } }, { name: 'Depósitos', bio: 'selva', cost: { acero: 40, resina: 18 } }, { name: 'Reactor', bio: 'desierto', cost: { circuitos: 25, uranio: 18 } }, { name: 'Cápsula del antígeno', bio: 'valle', cost: { circuitos: 30, acero: 20, litio: 18 } },
];
export const GOAL = { mines: 3, steel: 30, kits: 4 };
export const CREW = 3, MINE_COST = 60, LAUNCH = 150;

export const Industry = {
  initIndustry() {
    const m = this.map; this.mats = { hierro: 16, cobre: 12, carbon: 8, titanio: 0, resina: 0, uranio: 0, litio: 0, acero: 6, circuitos: 2 }; this.people = 8; this.sci = 2; this.kits = { mk2: 0, vest: 0, mk3: 0, plate: 0 }; this.make = { mk2: true, vest: true, mk3: true, plate: true }; this.job = null; this.want = []; this.smelt = [0, 0];
    this.tech = {}; this.study = null; this.poll = 0; this.evo = 0; this.rate = 0; this.samples = {}; this.pieces = [0, 0, 0, 0]; this.total = { acero: 0, kits: 0, saved: 0 }; this.mineT = 170; this.growT = 60; this.indT = 0; this.storm = 0; this.stormT = 210; this.rally = null;
    this.sites = [m.lab, m.smelter, m.shelter].filter(Boolean); this.deps = DEPOSITS.map((d) => ({ ...d, bio: biomeAt(d.x, d.z), rare: !!MATS[d.ore].rare, state: 'free', p: 0, buf: 0, wait: 0, seen: false }));
    this.hide = HIDEOUTS.map(([x, z, n], i) => { const p = this.nav.free(x, z + 3); return { i, x: p[0], z: p[1], n, found: false, men: Array.from({ length: n }, (_, k) => ({ ch: (k + i) % 2 ? 'c_civ' : 'c_civ2', x: p[0] + Math.cos(k * 2.1) * 1.7, z: p[1] + Math.sin(k * 2.1) * 1.7, yaw: rnd() * TAU, an: new Anim((k + i) % 2 ? 'c_civ' : 'c_civ2', 'idle') })) }; });
    this.folk = [['sci', -5.5, 7.2, 3.1], ['sci', 4.2, 7.4, 2.8], ['sci', 6, 6.6, 0.4], ['sci', -1, 7.6, 3.3], ['sci', -7.6, 6.5, 2], ['sci', 2.2, 8.4, 0.2]].map(([k, x, z, yaw], i) => ({ ch: 'c_sci', k, i, x: BASE.lab.x + x, z: BASE.lab.z + z, yaw, an: new Anim('c_sci', i % 2 ? 'work' : 'idle') }));
    for (let i = 0; i < 8; i++) { const c = i % 2 ? 'c_civ' : 'c_civ2'; this.folk.push({ ch: c, k: 'free', i, x: BASE.shelter.x - 6 + i * 1.75, z: BASE.shelter.z + 5.6 + (i * 7 % 3), yaw: i * 2.3, an: new Anim(c, i % 3 === 1 ? 'work' : 'idle') }); }
    this.lairs = []; const L = (x, z, n, r, o = {}) => this.lairs.push({ x, z, n, r, ...o }); this.nests.forEach((n) => { if (n.far) L(n.x, n.z, 44, 18, { nest: n, brute: n.mother ? 3 : 1 }); }); for (const s of this.sectors) if (s.fwd) L(s.x, s.z, 40, 15); for (const d of this.deps) if (hyp(d.x, d.z) > 290) L(d.x, d.z, d.rare ? 24 : 14, 13); for (const h of this.hide) if (hyp(h.x, h.z) > 290) L(h.x + 16, h.z + 10, 9, 9);
    this.wildLairs((x, z, n, r) => L(x, z, n, r));
    for (const d of this.deps.slice(0, 3)) this.reveal(d.x, d.z, 20); this.fogPix.set(this.seen); this.fires = m.fires || []; this.rocketM = [];
  },
  // ---------- gente y materiales ----------
  get crewed() { return this.squads.reduce((a, s) => a + (s.type === 'miner' ? s.members.length : 0), 0); },
  get idle() { return Math.max(0, this.people - this.crewed - this.sci); },
  has2(c) { return Object.entries(c).every(([k, v]) => this.mats[k] >= v); },
  pay(c) { for (const k in c) this.mats[k] -= c[k]; },
  setSci(n) { this.sci = Math.max(0, Math.min(10, this.sci + this.idle, n)); },
  mineCost(d) { return Math.round(MINE_COST * (d.bio === 'valle' ? 0.6 : 1)); },
  canMine(d) { return d.state !== 'free' ? 'Ya hay mineros en camino o trabajando' : !this.explored(d.x, d.z) ? 'Explora antes esa zona' : d.rare && !this.tech.profunda ? 'Investiga antes la Perforación profunda' : this.idle < (this.cero ? 1 : CREW) ? (this.cero ? 'No queda nadie libre: trae más gente' : `Faltan manos: hacen falta ${CREW} supervivientes libres`) : this.supply < this.mineCost(d) ? 'Faltan suministros' : null; },
  sendMiners(d) {
    const no = this.canMine(d); if (no) return this.emit('deny', no), false; this.supply -= this.mineCost(d); this.crew(d); d.state = 'go'; d.p = 0; this.emit('miners', d); return true;
  },
  crew(d) { const n = Math.min(CREW, Math.max(1, this.idle)), s = this.squad('miner', BASE.shelter.x - 4 + rnd() * 8, BASE.shelter.z + 8, 0); while (s.members.length > n) s.members.pop(); this.stats.built--; s.dep = d; d.crew = s; this.sendTo(s, d.x + 5.5, d.z + 5.5); return s; },
  sendTo(s, x, z) { s.path = this.nav.path(s.x, s.z, x, z, s.veh); s.state = 'move'; },
  recall(d) { if (d.state === 'free') return; const s = d.crew; if (s?.alive) { s.dep = null; s.home = true; s.work = null; this.sendTo(s, BASE.shelter.x, BASE.shelter.z + 8); } d.crew = null; this.closeMine(d); },
  closeMine(d) { if (d.b) { this.sites = this.sites.filter((b) => b !== d.b); d.b.alive = false; this.scene.remove(d.b.mesh); this.scene.remove(d.head); this.nav.clear(d.b.id); d.b = null; } if (d.truck?.alive) d.truck.last = true; d.truck = null; if (d.gun?.alive) this.wreck(d.gun); d.gun = null; d.state = 'free'; d.p = 0; d.buf = 0; },
  openMine(d) {
    d.state = 'on'; d.p = 1; d.buf = 0; d.tcd = 0; const b = d.b = this.map.building('drill', d.x, d.z); b.ind = true; if (this.tech.guardas) b.hp = b.maxHp = b.maxHp * 2; b.dep = d; this.sites.push(b); const h = d.head = mesh('drill_head'); h.position.set(d.x, 0, d.z); this.scene.add(h); this.guard(d);
    // quien estuviera encima se aparta
    for (const s of this.squads) for (const m of s.members) if (hyp(m.x - d.x, m.z - d.z) < 4) { const p = this.nav.free(m.x, m.z); m.x = p[0]; m.z = p[1]; }
  },
  guard(d) { if (!this.tech.guardas || d.gun?.alive) return; const g = d.gun = this.squad('turret', d.x - 5.5, d.z + 5.5, 3.9); g.mine = d; this.stats.built--; },
  // ---------- paso ----------
  stepIndustry(dt) {
    for (const d of this.deps) this.stepMine(d, dt); this.stepSmelter(dt); this.stepLab(dt); this.stepAurora(dt); this.stepClimate(dt); const T = this.tech;
    if ((this.indT -= dt) > 0) return; const k = 0.5; this.indT = k;
    // reparaciones, equipo, supervivientes
    for (const b of this.sites) { if (this.count(b.x, b.z, 16)) continue; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.012 * k); if (b.broken && b.hp > b.maxHp * 0.4 && !b.dep) { b.broken = false; this.emit('toast', `${b.nombre || { lab: 'Laboratorio', smelter: 'Fundición', shelter: 'Refugio', pad: 'Plataforma' }[b.type]}: en marcha otra vez`, 'good'); } }
    for (const w of this.map.walls) if (w.firm && w.alive && w.hp < w.maxHp && !this.count(w.x, w.z, 9)) w.hp = Math.min(w.maxHp, w.hp + w.maxHp * 0.015 * k);
    for (const s of this.squads) if (!s.d.npc && !s.d.fixed) this.equip(s); const ours = this.squads.filter((s) => !s.d.npc && !s.d.fixed);
    for (const h of this.hide) if (!h.found && ours.some((s) => hyp(s.x - h.x, s.z - h.z) < 11) && this.count(h.x, h.z, 12) < 3) this.rescue(h);
    for (const l of this.lairs) if (!l.done && ours.some((s) => hyp(s.x - l.x, s.z - l.z) < 128)) this.stir(l); for (const d of this.deps) if (!d.seen && this.explored(d.x, d.z)) { d.seen = true; if (this.phase !== 'intro' && hyp(d.x - HQ.x, d.z - HQ.z) > 75) this.emit('deposit', d); }
    // las granjas y el mercado atraen gente
    if ((this.growT -= k) <= 0) { this.growT = 75; const n = ['mercado', 'granero'].filter((i) => this.has(i)).length; if (n && this.phase === 'war' && this.people < 60) { this.people += n; this.emit('float', BASE.shelter.x, BASE.shelter.z + 6, `+${n} ${n > 1 ? 'vecinos' : 'vecino'}`); } }
    // contaminación: despierta y endurece a la plaga
    const on = this.deps.filter((d) => d.state === 'on'); this.rate = (on.length + (this.smelting ? 2 : 0) + (this.job ? 1 : 0)) * (T.filtros ? 0.55 : 1); if (this.phase === 'war') this.poll += (this.rate + 0.6) * k; this.evo = 1 - Math.exp(-this.poll / 9500);
    if (this.phase === 'war' && on.length && (this.mineT -= k * (0.6 + this.rate * 0.07)) <= 0) { this.mineT = 105 * this.diff.gap; this.raidMine(on); }
  },
  /** El humo de una mina atrae a los infectados del nido más cercano. */
  raidMine(on) { const d = on[rnd() * on.length | 0], n = this.nests.filter((q) => q.alive).sort((a, b) => hyp(a.x - d.x, a.z - d.z) - hyp(b.x - d.x, b.z - d.z))[0]; if (!n) return; const D = hyp(n.x - d.x, n.z - d.z), k = Math.min(1, 105 / D), x = d.x + (n.x - d.x) * k, z = d.z + (n.z - d.z) * k, c = Math.round((7 + this.wave * 0.9 + this.evo * 16) * this.diff.horde * BIOMES[d.bio].horde); this.spawnPack(x, z, c, 8); this.lastAlert = { x: d.x, z: d.z }; this.emit('mineAttack', d, c); },
  stir(l) { l.done = true; if (l.nest && !l.nest.alive) return; const c = ['man', 'woman', 'man', 'woman', 'runner', 'man'], b = biomeAt(l.x, l.z); if (b === 'selva') c.push('runner', 'bloat'); if (l.n > 20) c.push('bloat', 'runner'); if (l.n > 30) c.push('scream'); const n = l.n * this.diff.horde * BIOMES[b].horde * (0.8 + this.evo * 0.7); for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = 4 + Math.sqrt(rnd()) * l.r, p = this.nav.free(l.x + Math.cos(a) * d, l.z + Math.sin(a) * d, 6); this.zed(c[rnd() * c.length | 0], p[0], p[1], false); } for (let i = 0; i < (l.brute || 0); i++) { const p = this.nav.free(l.x + 9 + i * 4, l.z + 9, 6); this.zed('brute', p[0], p[1], false); } },
  stepMine(d, dt) {
    if (d.state === 'free') return; let s = d.crew;
    if (s && !s.alive) { d.crew = s = null; d.wait = 22; if (d.state !== 'on') { d.state = 'free'; d.p = 0; this.emit('toast', `Has perdido a los mineros de ${MATS[d.ore].name.toLowerCase()}`, 'bad'); return; } this.emit('toast', `La mina de ${MATS[d.ore].name.toLowerCase()} se queda sin mineros`, 'bad'); }
    if (!s && d.state === 'on') { d.wait -= dt; if (d.wait <= 0) { d.wait = 8; if (this.idle >= (this.cero ? 1 : CREW)) this.crew(d); } }
    const here = s && hyp(s.x - d.x, s.z - d.z) < 11; if (s && !here && !s.path.length) { s.rt = (s.rt || 0) - dt; if (s.rt <= 0) { s.rt = 3; this.sendTo(s, d.x + 5.5, d.z + 5.5); } } if (s) s.work = here && !s.path.length ? d : null;
    if (d.state === 'go') { if (s?.work) d.state = 'build'; return; }
    if (d.state === 'build') { if (s?.work) d.p += dt / 11 * (0.4 + 0.2 * s.members.length); if (d.p >= 1) { this.openMine(d); this.fx.dust(d.x, d.z, 14, 3); this.sfx('build', d.x, d.z); this.addXp(12); this.emit('mineUp', d); } return; }
    const b = d.b; if (b.broken) { this.fx.medium(d.x, d.z, 1); this.fx.burn(d.x, d.z, 25, 1.6, 0.8); this.sfx('collapse', d.x, d.z, { far: true }); if (s) { s.home = true; s.dep = s.work = null; this.sendTo(s, BASE.shelter.x, BASE.shelter.z + 8); } d.crew = null; this.closeMine(d); this.lastAlert = { x: d.x, z: d.z }; this.emit('mineLost', d); return; }
    const vis = this.ve(d.x, d.z, 1.2); d.run = !!s?.work && d.buf < 130; if (d.run) { d.buf += 0.42 * (this.tech.taladro ? 1.45 : 1) * (BIOMES[d.bio].mine || 1) * (s.members.length / CREW) * dt; d.head.rotation.y += dt * 5; d.head.position.y = Math.sin(this.t * 1.4) * 0.35 - 0.3; if (vis && rnd() < dt * 5) this.fx.dust(d.x + rnd() * 2 - 1, d.z + rnd() * 2 - 1, 1, 1.1); if (vis && rnd() < dt * 4) this.fx.puff(d.x + 3.2, 3.6, d.z - 0.7, { r: 0.22, g: 0.21, b: 0.2, al: 0.5, s0: 0.5, s1: 2.6, life: 2.4, vy: 2, vx: 0.8 }); }
    this.stepDumper(d, dt);
  },
  stepDumper(d, dt) {
    let t = d.truck; const cap = this.tech.volquetes ? 80 : 40;
    if (t && !t.alive) { d.truck = t = null; d.tcd = 26; this.emit('toast', `Volquete de ${MATS[d.ore].name.toLowerCase()} destruido`, 'bad'); }
    if (!t) { d.tcd = (d.tcd || 0) - dt; if (d.tcd <= 0 && (d.first || this.supply >= 30)) { if (d.first) this.supply -= 30; d.first = true; t = d.truck = this.squad('dumper', BASE.dock.x - 8 + rnd() * 6, BASE.dock.z + 3, 1.6); this.stats.built--; t.load = 0; t.mine = d; const L = t.cargo = mesh('oreload'); L.material = L.material.clone(); L.material.color.set(MATS[d.ore].col); L.visible = false; t.obj.add(L); if (this.tech.volquetes) t.hp = t.maxHp *= 1.8; this.sendTo(t, d.x - 6, d.z + 7); t.go = 'mine'; } return; }
    t.pace = this.tech.volquetes ? 1.35 : 1; if (t.go === 'mine') { if (hyp(t.x - d.x, t.z - d.z) < 13 && !t.path.length) { const k = Math.min(cap - t.load, d.buf, dt * 14); t.load += k; d.buf -= k; t.cargo.visible = t.load > 4; if (t.load >= cap - 0.5) { t.go = 'dock'; this.sendTo(t, BASE.dock.x, BASE.dock.z); } } else if (!t.path.length) this.retry(t, d.x - 6, d.z + 7, dt); }
    else if (hyp(t.x - BASE.dock.x, t.z - BASE.dock.z) < 12 && (hyp(t.x - BASE.dock.x, t.z - BASE.dock.z) < 7 || !t.path.length)) { const n = Math.round(t.load); this.mats[d.ore] += n; t.load = 0; t.cargo.visible = false; this.emit('float', t.x, t.z, `+${n} ${MATS[d.ore].name.toLowerCase()}`, MATS[d.ore].col); this.sfx('crate', t.x, t.z, { v: 0.5 }); this.fx.dust(t.x, t.z, 4, 1.4); t.go = 'mine'; this.sendTo(t, d.x - 6, d.z + 7); } else if (!t.path.length) this.retry(t, BASE.dock.x, BASE.dock.z, dt);
  },
  retry(s, x, z, dt) { s.rt = (s.rt || 0) - dt; if (s.rt <= 0) { s.rt = 2.5; this.sendTo(s, x, z); } },
  smokeAt(x, y, z, dt, r = 5, k = 1) { if (rnd() < dt * r && this.ve(x, z, 1.3)) { const c = 0.16 + rnd() * 0.12; this.fx.puff(x, y, z, { r: c, g: c, b: c, al: 0.55, s0: 0.9 * k, s1: 5 * k, life: 4.5, vy: 2.6, vx: 1.3, vz: -0.4 }); } },
  stepSmelter(dt) {
    const b = this.map.smelter, M = this.mats; this.smelting = false; if (b.broken || this.phase === 'intro') return; const v = this.tech.horno ? 1.6 : 1;
    // dos líneas en paralelo; cada una reparte la mena para no dejar seca a la otra
    [['acero', { hierro: 3, carbon: 1 }, 3.4, 2], ['circuitos', { hierro: 1, cobre: 2 }, 3, 1]].forEach(([k, c, T, n], i) => { if (M[k] >= 200 || (i && M[k] >= 8 && M.cobre < 16) || !this.has2(c)) return; this.smelting = true; this.smelt[i] += dt * v / T; if (this.smelt[i] >= 1) { this.smelt[i] = 0; this.pay(c); M[k] += n; if (!i) this.total.acero += n; } });
    if (this.smelting) { this.smokeAt(b.x - 3.8, 10, b.z - 2, dt, 6, 1.1); this.smokeAt(b.x - 1.4, 8.6, b.z - 2, dt, 5, 0.9); }
  },
  labSpeed() { return this.map.lab.broken || this.phase === 'intro' ? 0 : (0.3 + this.sci * 0.2) * (this.has('central') ? 1.25 : 1); },
  stepLab(dt) {
    const v = this.labSpeed(); if (!v) return; if (!this.job) this.job = this.nextJob(); const J = this.job;
    if (J && (J.t += dt * v) >= J.max) { this.job = null; if (J.k in KITS) { this.kits[J.k]++; this.total.kits++; this.emit('kit', J.k); } else this.raise(J.i); }
    const S = this.study; if (S && (S.p += dt * this.sci * 0.3) >= S.pts) { this.study = null; this.tech[S.id] = 1; if (S.id === 'guardas') for (const d of this.deps) if (d.state === 'on') { d.b.maxHp *= 2; d.b.hp *= 2; this.guard(d); } this.emit('tech', TECHS.find((t) => t.id === S.id)); }
    if ((J || S) && rnd() < dt * 3 && this.ve(BASE.lab.x, BASE.lab.z, 1.2)) this.fx.puff(BASE.lab.x + 1.2, 7, BASE.lab.z - 1.8, { r: 0.4, g: 0.95, b: 1, al: 0.8, s0: 0.5, s1: 1.8, life: 0.25 });
  },
  nextJob() {
    const p = this.want[0]; if (p !== undefined && this.has2(PIECES[p].cost)) { this.want.shift(); this.pay(PIECES[p].cost); return { k: 'pieza', i: p, t: 0, max: 55 }; }
    const o = ['mk3', 'plate', 'mk2', 'vest'].filter((k) => this.make[k] && this.kits[k] < 3 && (!KITS[k].tech || this.tech[KITS[k].tech]) && this.has2(KITS[k].cost) && (p === undefined || !Object.keys(KITS[k].cost).some((m) => m in PIECES[p].cost))).sort((a, b) => this.kits[a] - this.kits[b])[0]; if (!o) return null; this.pay(KITS[o].cost); return { k: o, t: 0, max: KITS[o].time };
  },
  research(id) { const t = TECHS.find((q) => q.id === id); if (this.tech[id]) return false; if (this.study) return this.emit('deny', 'El laboratorio ya está investigando'), false; if (t.need && !this.tech[t.need]) return this.emit('deny', `Investiga antes: ${TECHS.find((q) => q.id === t.need).name}`), false; if (!this.sci) return this.emit('deny', 'Asigna científicos al laboratorio'), false; if (!this.has2(t.cost)) return this.emit('deny', 'Faltan materiales'), false; this.pay(t.cost); this.study = { id, p: 0, pts: t.pts }; return true; },
  /** Reparte equipo a la tropa que pasa por la base, una avanzada o recién salida del cuartel. */
  equip(s) {
    if (!(hyp(s.x - HQ.x, s.z - HQ.z) < 48 || this.sectors.some((q) => q.fwd && q.own && hyp(s.x - q.x, s.z - q.z) < 26))) return; const K = this.kits, G = s.gear ||= { w: 0, v: 0 }, give = (k, f, v) => { K[k]--; G[f] = v; this.emit('float', s.x, s.z, KITS[k].name.toUpperCase(), '#8ff0ff'); this.emit('equip', s, k); };
    if (s.veh) { if (!G.v && K.plate > 0) give('plate', 'v', 1); return; } if (GUNS.includes(s.type)) { if (G.w < 2 && K.mk3 > 0) give('mk3', 'w', 2); else if (!G.w && K.mk2 > 0) give('mk2', 'w', 1); } if (!G.v && K.vest > 0) give('vest', 'v', 1);
  },
  // ---------- supervivientes ----------
  rescue(h) { h.found = true; for (let i = 0; i < 2; i++) { const n = i ? h.n >> 1 : h.n - (h.n >> 1), s = this.squad(i ? 'civ2' : 'civ', h.x + i * 2 - 1, h.z); while (s.members.length > n) s.members.pop(); s.home = true; this.stats.built--; this.sendTo(s, BASE.shelter.x - 4 + i * 6, BASE.shelter.z + 8); } this.addXp(10); this.emit('rescue', h); },
  stepCivil(s, dt) {
    s.hurt = Math.max(0, s.hurt - dt); s.targets = []; const lag = s.members.reduce((a, m) => Math.max(a, hyp(m.x - s.x, m.z - s.z)), 0), mv = this.stepMove(s, dt, s.d.speed * (lag > 6 ? 0.4 : 1)); if (s.want !== undefined) s.yaw = turn(s.yaw, s.want, dt * 6); const W = s.work;
    for (const m of s.members) {
      m.fl = Math.max(0, m.fl - dt * 5); let tx, tz, run = false; if (W) { const a = 0.35 + m.i * 0.62, r = W.b ? 5.4 : 3.6; tx = W.x + Math.cos(a) * r; tz = W.z + Math.sin(a) * r; } else { const o = this.slot(s, m.i); tx = s.x + o[0]; tz = s.z + o[1]; }
      const dx = tx - m.x, dz = tz - m.z, D = hyp(dx, dz); if (D > 0.45) { const v = Math.min(D, s.d.speed * Math.min(1.3, Math.max(0.45, mv ? D / 1.1 : 0.4 + D * 0.5)) * dt), nx = m.x + dx / D * v, nz = m.z + dz / D * v; if (!this.nav.isBlocked(nx, nz) || D > 5) { m.x = nx; m.z = nz; run = true; } else if (!this.nav.isBlocked(nx, m.z)) { m.x = nx; run = true; } else if (!this.nav.isBlocked(m.x, nz)) { m.z = nz; run = true; } m.yaw = turn(m.yaw, Math.atan2(dx, dz), dt * 10); }
      if (W && !run) m.yaw = turn(m.yaw, Math.atan2(W.x - m.x, W.z - m.z), dt * 6); m.an.play(run ? (mv && s.d.speed > 4 ? 'run' : 'walk') : W ? 'mine' : s.oculto ? 'kneel' : 'idle'); m.an.step(dt);
    }
    if (s.home && !mv) { if (hyp(s.x - BASE.shelter.x, s.z - BASE.shelter.z) < 16) { const n = s.members.length; s.alive = false; this.squads.splice(this.squads.indexOf(s), 1); if (s.type !== 'miner') { this.people += n; this.total.saved += n; this.emit('people', n); } } else this.retry(s, BASE.shelter.x, BASE.shelter.z + 8, dt); }
  },
  /** Baja de un civil: la población solo cuenta a quien ya vivía en la base. */
  civilDown(s) { if (s.type === 'miner') this.people = Math.max(0, this.people - 1); },
  // ---------- clima ----------
  stepClimate(dt) {
    if (this.phase === 'war' || this.phase === 'tide') { this.stormT -= dt; if (this.stormT <= 0) { if (this.stormOn) { this.stormOn = false; this.stormT = 190 + rnd() * 80; } else { this.stormOn = true; this.stormT = 36; this.emit('storm'); } } } this.storm += ((this.stormOn ? 1 : 0) - this.storm) * Math.min(1, dt * 0.5);
    if ((this.cliT = (this.cliT || 0) - dt) > 0) return; const k = 0.5; this.cliT = k; const T = this.tech, hot = this.squads.filter((s) => s.veh && !s.d.fixed);
    for (const s of [...this.squads]) {
      const b = s.bio = biomeAt(s.x, s.z); s.lit = this.nk < 0.05 || this.isLit(s); if (s.veh || s.d.npc) continue; s.cold ||= 0;
      const warm = b !== 'nieve' || s.garrison || this.fires.some(([x, z]) => hyp(x - s.x, z - s.z) < 15) || this.sectors.some((q) => q.fwd && q.own && hyp(q.x - s.x, q.z - s.z) < 36) || this.sites.some((q) => q.dep && hyp(q.x - s.x, q.z - s.z) < 18) || hot.some((q) => hyp(q.x - s.x, q.z - s.z) < 9);
      const c0 = s.cold; s.cold = Math.max(0, Math.min(1, s.cold + (warm ? -k / 7 : k / (T.termica ? 190 : 62)))); if (c0 < 0.55 && s.cold >= 0.55) this.emit('cold', s); if (s.cold >= 1) for (const m of [...s.members]) { if (m.st !== 'down') m.hp -= 1.3; if (m.hp <= 0) this.hurtSquad(s, m, 1); }
      if (b === 'selva' && !s.hurt && s.alive) for (const m of s.members) if (m.st === 'ok') m.hp = Math.min(m.maxHp, m.hp + 1.6 * k);
    }
  },
  /** Multiplicador de alcance por bioma y tormenta. */
  sightMul(s) { const b = s.bio || 'desierto', B = BIOMES[b]; return (b === 'selva' && this.tech.machete ? 0.92 : B.range) * (b === 'desierto' && !this.tech.gafas ? 1 - 0.3 * this.storm : 1) * (s.gear?.w === 2 ? 1.15 : 1) * (this.nk > 0.05 && !s.lit && !s.d.nvg ? 1 - 0.18 * this.nk : 1); },
  gearDmg(s) { return [1, 1.4, 2.1][s.gear?.w || 0]; },
  gearHurt(s) { return (s.gear?.v ? (s.veh ? 0.6 : 0.62) : 1) * (s.bio === 'selva' && !s.veh ? 0.75 : 1); },
  /** Base avanzada tuya más cercana a un punto, o el cuartel general. */
  setRally(x, z) { const L = [{ x: HQ.x, z: HQ.z, name: 'la base' }, ...this.sectors.filter((s) => s.fwd && s.own)], b = L.reduce((p, q) => (hyp(p.x - x, p.z - z) < hyp(q.x - x, q.z - z) ? p : q)); this.rally = b.fwd ? b : null; this.emit('toast', `Los reclutas saldrán en ${b.name}`, 'good'); return this.rally; },
  // ---------- muralla ----------
  wallPlan(a, b) { const h = Math.abs(b.x - a.x) >= Math.abs(b.z - a.z), n = Math.min(24, Math.max(1, Math.round((h ? Math.abs(b.x - a.x) : Math.abs(b.z - a.z)) / 4))), sg = Math.sign(h ? b.x - a.x : b.z - a.z) || 1, x0 = Math.round(a.x / 2) * 2, z0 = Math.round(a.z / 2) * 2; return Array.from({ length: n }, (_, i) => { const x = h ? x0 + sg * (i * 4 + 2) : x0, z = h ? z0 : z0 + sg * (i * 4 + 2); return { x, z, ry: h ? 0 : Math.PI / 2, ok: this.canPlace(x, z) && !this.nav.isBlocked(x + (h ? 1.5 : 0), z + (h ? 0 : 1.5)) }; }); },
  buildWall(a, b) { const L = this.wallPlan(a, b).filter((q) => q.ok); if (!L.length) return this.emit('deny', 'Solo cerca de tu base, una mina o un sector tuyo'), false; const n = Math.min(L.length, this.mats.acero); if (!n) return this.emit('deny', 'Cada tramo de muralla cuesta 1 de acero'), false; if (this.map.walls.length + n > 1990) return false; for (const q of L.slice(0, n)) { this.mats.acero--; this.map.wall(q.x, q.z, q.ry, true); this.fx.dust(q.x, q.z, 3, 1); } this.sfx('build', a.x, a.z); this.emit('walls', n); return true; },
  // ---------- Proyecto Aurora ----------
  get stage4() { const mines = this.deps.filter((d) => d.state === 'on').length; this.maxMines = Math.max(this.maxMines || 0, mines); return this.maxMines < GOAL.mines || this.total.acero < GOAL.steel || this.total.kits < GOAL.kits ? 0 : Object.keys(this.samples).length < 4 ? 1 : this.pieces.some((p) => p < 2) ? 2 : 3; },
  goal() {
    const s = this.stage4, n = (v, m) => `${Math.min(m, Math.floor(v))}/${m}`; if (this.phase === 'tide') return { i: 4, title: 'Defiende el cohete', lines: [['Plataforma', `${Math.max(0, Math.round(this.map.pad.hp / this.map.pad.maxHp * 100))} %`, false]] };
    if (this.cero && this.maxMines < 1) { const L = [['puesto', 'Puesto de mando'], ['cuartel', 'Barracones'], ['refugio', 'Refugio'], ['lab', 'Laboratorio'], ['fundicion', 'Fundición']].map(([k, t]) => { const o = this.obras.find((q) => q.id === k), ok = this.tiene(k); return [t, ok ? 'Listo' : o ? `${Math.floor(o.p * 100)} %` : 'Por hacer', ok]; }); if (L.some((q) => !q[2])) return { i: 0, title: 'Levanta la base', lines: L }; }
    if (s === 0) return { i: 1, title: 'Levanta la industria', lines: [['Minas abiertas', n(this.maxMines, GOAL.mines), this.maxMines >= GOAL.mines], ['Acero fundido', n(this.total.acero, GOAL.steel), this.total.acero >= GOAL.steel], ['Equipos fabricados', n(this.total.kits, GOAL.kits), this.total.kits >= GOAL.kits]] };
    if (s === 1) return { i: 2, title: 'Muestras de los nidos madre', lines: Object.entries(BIOMES).map(([k, b]) => [b.name, this.samples[k] ? 'Conseguida' : 'Pendiente', !!this.samples[k]]) };
    if (s === 2) return { i: 3, title: 'Construye el cohete Aurora', lines: PIECES.map((p, i) => [p.name, ['Pendiente', 'Encargada', 'Montada'][this.pieces[i]], this.pieces[i] > 1]) }; return { i: 4, title: 'Lanza el Aurora', lines: [['El cohete está listo', 'Pulsa N', false]] };
  },
  canPiece(i) { const p = PIECES[i]; return !this.tiene('plataforma') ? 'Construye antes la plataforma Aurora' : this.pieces[i] ? 'Ya está encargada' : !this.samples[p.bio] ? `Falta la muestra del nido madre: ${BIOMES[p.bio].name}` : !this.has2(p.cost) ? 'Faltan materiales' : null; },
  orderPiece(i) { const no = this.canPiece(i); if (no) return this.emit('deny', no), false; this.pieces[i] = 1; this.want.push(i); return true; },
  raise(i, quiet) { this.pieces[i] = 2; const m = mesh('aurora_' + (i + 1)); m.position.set(BASE.pad.x, 0, BASE.pad.z); this.scene.add(m); this.rocketM[i] = m; if (quiet) return; this.fx.dust(BASE.pad.x, BASE.pad.z, 16, 4); this.sfx('build', BASE.pad.x, BASE.pad.z); this.emit('piece', i, this.pieces.filter((p) => p > 1).length); },
  launch() { if (this.phase === 'tide' || this.fly) return false; if (this.pieces.some((p) => p < 2)) return this.emit('deny', 'Faltan piezas del cohete'), false; const b = this.map.pad; b.ind = true; b.broken = false; b.hp = b.maxHp = 13000; if (!this.sites.includes(b)) this.sites.push(b); this.startTide(); return true; },
  stepAurora(dt) {
    const b = this.map.pad; if (this.phase === 'tide' && !this.fly) {
      this.smokeAt(b.x, 1, b.z, dt, 8, 1.4);
      if (b.broken) { this.phase = 'war'; this.nextWave = this.t + 70; this.tideId = 0; this.sites = this.sites.filter((q) => q !== b); this.pieces[3] = 0; if (this.rocketM[3]) this.scene.remove(this.rocketM[3]); this.explode(b.x, b.z - 14, 9, 200, { medium: 1.4 }); b.broken = false; this.emit('abort'); }
      else if (this.t > this.tideEnd) { this.fly = 0.001; this.sfx('launch', b.x, b.z, { far: true }); this.emit('liftoff'); }
    }
    if (this.fly) { this.fly += dt; const y = Math.max(0, this.fly - 1.2) ** 2.3 * 2.2; for (const m of this.rocketM) if (m) m.position.y = y; this.stage.shake = Math.max(this.stage.shake, 0.5); for (let i = 0; i < 3; i++) { const a = rnd() * TAU; this.fx.puff(b.x, 1, b.z, { s0: 3, s1: 10, life: 3, al: 0.85, vx: Math.cos(a) * 20 * rnd(), vz: Math.sin(a) * 20 * rnd(), vy: 0.8, drag: 1.6 }); } this.fx.flame(b.x, y + 0.6, b.z, { s0: 4, s1: 7, life: 0.3 }); if (y > 3) this.fx.smokeTrail(b.x, y, b.z, 2.4, 0.95); if (this.fly > 6.5 && !this.over) this.finish(true); }
  },
  drawIndustry(C, on) {
    for (const q of this.folk) if (q.on && on(q) && (q.k !== 'sci' || this.cero || !this.map.lab.broken)) { C[q.ch].push(q.x, 0, q.z, q.yaw, q.an, 1.42, 1, 1, 1, 0); }
    for (const h of this.hide) if (!h.found && on(h)) for (const q of h.men) { q.an.step(this.dt); C[q.ch].push(q.x, 0, q.z, q.yaw, q.an, 1.42, 1, 1, 1, 0); }
  },
};
