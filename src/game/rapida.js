// Partida rápida: diez hordas, solo dinero, seis tropas, tres ataques y una bomba nuclear. Estas reglas se ponen encima de la partida
// normal únicamente en este modo; los demás modos no pasan por aquí.
import { rnd } from './azar.js'; import { Game } from './game.js'; import { UNITS, ZOMBIES } from './data.js'; import { HQ } from './map.js'; import { rumbo } from './ataque.js'; import { MODOS } from './mente.js';
const G = Game.prototype, hyp = Math.hypot, TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v)), nada = () => {};
export const HORDAS = 10;
/** Tropas en el orden de los botones. `h`: horda que las abre; `max`: cuántas caben. Cada una que ya tengas encarece la siguiente un 9 %. */
export const TROPA = [
  { id: 'rifle', n: 'Fusileros', c: 60, h: 1, max: 6 }, { id: 'mg', n: 'Ametralladora', c: 100, h: 1, max: 5 }, { id: 'turret', n: 'Torreta', c: 90, h: 1, max: 10 },
  { id: 'technical', n: 'Humvee', c: 170, h: 3, max: 4 }, { id: 'tank', n: 'Tanque', c: 380, h: 5, max: 4 }, { id: 'apache', n: 'Helicóptero', c: 520, h: 7, max: 3 },
];
/** Los botones de ataque. La nuclear no recarga: hay una por partida, desde la horda `h`, y alguna más si sale su carta. */
export const ATAQUES = [{ id: 'mortar', n: 'Morteros', cd: 24 }, { id: 'air', n: 'Bombardeo', cd: 46 }, { id: 'misil', n: 'Misil', cd: 62 }, { id: 'nuke', n: 'Nuclear', cd: 1, h: 4 }];
const PAGA = { man: 0.34, woman: 0.34, runner: 0.42, bloat: 1.4, scream: 3, brute: 20 };
/** Tamaño de cada horda, brutos que trae, por cuántos lados llega y durante cuántos segundos sigue llegando. */
const OLA = [[210, 0, 1, 15], [300, 0, 1, 19], [400, 1, 2, 24], [510, 2, 2, 31], [630, 4, 2, 34], [770, 6, 2, 37], [930, 8, 3, 40], [1100, 11, 3, 43], [1300, 14, 3, 47], [1600, 20, 3, 54]];
/** Cuánto aguantan: 1,5 y +0,3 por horda hasta la 5.0. Ahora la primera ya se nota y la última queda como estaba. */
const VIDA = 2.4;
const lista = (g, t) => g.squads.filter((s) => s.type === t).length, sobra = (g, t) => TROPA.find((q) => q.id === t).max - lista(g, t), regala = (t, n) => (m, g) => { for (let i = 0; i < n; i++) g.llega(t, i); };
/** Cartas entre horda y horda. `v`: lo único que se lee además del nombre. `si`: cuándo tiene sentido ofrecerla. */
export const CARTAS = [
  { id: 'dmg', n: 'Más daño', v: '+30 %', max: 5, f: (m) => { m.dmg *= 1.3; } },
  { id: 'rate', n: 'Más rápido', v: '+25 %', max: 4, f: (m) => { m.rate *= 1.25; } },
  { id: 'hp', n: 'Más vida', v: '+40 %', max: 4, f: (m, g) => { m.hp *= 1.4; m.vehHp *= 1.4; g.repon(); } },
  { id: 'range', n: 'Más lejos', v: '+15 %', max: 3, f: (m) => { m.range *= 1.15; } },
  { id: 'cash', n: 'Dinero', v: '+300', max: 99, f: (m, g) => { g.supply += 300; } },
  { id: 'inc', n: 'Más ingresos', v: '+50 %', max: 4, f: (m) => { m.income += 1.4; } },
  { id: 'fire', n: 'Balas de fuego', v: 'Queman', max: 1, si: (g) => g.wave > 1, f: (m) => { m.burn = 0.22; m.chain = true; } },
  { id: 'boom', n: 'Balas explosivas', v: '¡Bum!', max: 2, si: (g) => g.wave > 2, f: (m) => { m.boom += 0.08; } },
  { id: 'mortar', n: 'Más morteros', v: '+6', max: 3, f: (m) => { m.mortarN += 6; } },
  { id: 'cd', n: 'Ataques seguidos', v: '−25 %', max: 3, f: (m) => { m.powerCd *= 0.75; m.reload *= 0.75; } },
  { id: 'blast', n: 'Explosión mayor', v: '+25 %', max: 3, f: (m) => { m.blast *= 1.25; } },
  { id: 'twin', n: 'Dos aviones', v: '× 2', max: 1, si: (g) => g.wave > 2, f: (m) => { m.planes = 2; } },
  { id: 'mirv', n: 'Misil triple', v: '× 3', max: 1, si: (g) => g.wave > 3, f: (m) => { m.mirv = true; } },
  { id: 'nuke', n: 'Otra nuclear', v: '+1', max: 2, si: (g) => g.wave > 5, f: (m, g) => { g.rap.nukes++; } },
  { id: 'g_rifle', n: 'Refuerzos', v: '+2', max: 99, si: (g) => sobra(g, 'rifle') > 1, f: regala('rifle', 2) },
  { id: 'g_turret', n: 'Torretas', v: '+3', max: 99, si: (g) => sobra(g, 'turret') > 2, f: regala('turret', 3) },
  { id: 'g_tank', n: 'Tanque gratis', v: '+1', max: 2, si: (g) => g.wave > 3 && sobra(g, 'tank') > 0, f: regala('tank', 1) },
  { id: 'hq', n: 'Base como nueva', v: '100 %', max: 99, si: (g) => g.hq.hp < g.hq.maxHp * 0.7, f: (m, g) => { g.hq.hp = g.hq.maxHp; } },
];

export const Rapida = {
  /** Deja el terreno limpio, planta la base y prepara las diez hordas. o: nivel y ayuda (0 a 0,3) tras perder. */
  monta(o = {}) {
    const N = o.nivel || 1; for (const q of this.zeds) q.dead = true; this.zeds = []; this.gentio = null; for (const c of this.crates) this.cratePool.hide(c.i); this.crates = [];
    for (const k of ['sectors', 'nests', 'camps', 'deps', 'hide', 'sites', 'nets', 'ieds', 'burrows', 'mines', 'casas']) this[k] = [];
    this.seen.fill(255); this.fogPix.fill(255); this.fogMap.needsUpdate = true; this.phase = 'war'; this.nextWave = this.raidT = 1e9; this.storm = 0; this.supply = 190; this.hq.maxHp = this.hq.hp = 9000; this.mod.powerCd = 1;
    const R = this.rap = { N, k: (0.82 + 0.17 * (N - 1)) * (1 - (o.ayuda || 0)), est: 'espera', t: 16, lados: [], tot: 0, sale: 0, ult: [], toma: 0, nukes: 1, lim: [110, 170] };
    // por dónde pueden llegar: puntos a unos 84 m con camino hasta la base, nunca por abajo, donde tapan los botones
    R.sitios = this.sitios();
    const tel = this.squad('tel', 118, 108, 3.6); tel.d = { ...UNITS.tel, min: 16, reload: ATAQUES[2].cd }; R.tel = tel; if (o.sv) this.cargaRapida(o.sv); else { for (const [t, x, z] of [['rifle', 92, 84], ['rifle', 84, 92], ['mg', 90, 90]]) this.squad(t, x, z); this.elige(); this.siembra(); } this.computeFlow(); this.nav.work(400); this.forma(true);
  },
  /** Manchas de residuos cerca de la base: hay que contar con ellas al colocar gente, y quien las cruza infectado sale más duro. */
  siembra() { const L = []; for (let i = 0; i < 40; i++) { const a = rnd() * TAU, r = 48 + rnd() * 24, p = this.nav.free(HQ.x + Math.sin(a) * r, HQ.z + Math.cos(a) * r, 6); if (Math.sin(a) + Math.cos(a) < 0.5) L.push(p); } this.siembraTox(L, 2, 8, 12, 18); },
  sitios() { const out = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; if (Math.sin(a) + Math.cos(a) > 0.3) continue; const x = HQ.x + Math.sin(a) * 84, z = HQ.z + Math.cos(a) * 84, p = this.nav.free(x, z, 9); if (this.nav.isBlocked(...p) || hyp(p[0] - x, p[1] - z) > 10) continue; const C = this.nav.path(p[0], p[1], HQ.x + Math.sin(a) * 17, HQ.z + Math.cos(a) * 17); let L = 0, q = { x: p[0], z: p[1] }; for (const c of C) { L += hyp(c.x - q.x, c.z - q.z); q = c; } if (C.length && hyp(q.x - HQ.x, q.z - HQ.z) < 26 && L < 135) out.push({ x: p[0], z: p[1], a }); } return out; },
  // ---------- lo que en este modo no existe ----------
  stepStock: nada, stepObras: nada, stepLlegadas: nada, stepCampo: nada, stepLogistica: nada, stepPlaga: nada, stepIndustry: nada, stepPoblar: nada, stepSectors: nada, stepNests: nada, stepBands: nada, stepConvoy: nada, stepFog: nada, stepIeds: nada, stepTunnels: nada, stepErosion: nada, stepMando: nada, stepQueue: nada, dropCrate: nada, addXp: nada, testigo: nada, noise: nada, acosa: nada, aprende: nada, falto: nada,
  get cuenta() { return false; }, get income() { return this.over || !this.rap ? 0 : 2.8 + this.mod.income; }, get reloj() { return this.t * 0.52; },
  has() { return true; }, survives() { return false; }, sightMul() { return 1; }, isLit() { return true; }, setCmd: nada, setAuto: nada, setRally: nada, callConvoy: nada,
  // ---------- hordas ----------
  /** Escoge los lados de la próxima horda: cuanto más avanzada la partida, más frentes y más separados. */
  elige() {
    const R = this.rap, n = OLA[Math.min(HORDAS - 1, this.wave)][2], libres = [...R.sitios], out = []; const sep = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const sabe = this.wave >= 3 && this.mente; while (out.length < n && libres.length) { const L = libres.filter((s) => out.every((q) => sep(q.a, s.a) > 0.9) && !(out.length === 0 && R.ult.some((u) => sep(u, s.a) < 0.7))), P = L.length ? L : libres, s = sabe ? P.map((s) => [sabe.gana(rumbo(s.x, s.z)) + rnd() * 0.35, s]).sort((a, b) => b[0] - a[0])[0][1] : P[rnd() * P.length | 0]; libres.splice(libres.indexOf(s), 1); out.push(s); }
    R.lados = out; R.ult = out.map((s) => s.a);
  },
  mix() { const w = this.wave, m = ['man', 'woman', 'man', 'woman', 'man', 'woman']; if (w >= 2) m.push('runner'); if (w >= 3) m.push('runner', 'bloat'); if (w >= 6) m.push('runner', 'runner'); if (w === 6 || w >= 8) m.push('scream'); return m; },
  zed(type, x, z, hunt = true) { const q = G.zed.call(this, type, x, z, hunt); if (q) { const w = this.wave; q.sp *= (type === 'runner' ? 0.92 : 1.32) * (1 + w * 0.035); q.max = q.hp = ZOMBIES[type].hp * (type === 'brute' ? 0.7 : 0.67) * (1 + w * 0.1) * (VIDA + w * 0.24) * (0.7 + 0.3 * this.rap.k); } return q; },
  oleada() {
    this.apunta(); this.creceTox(); const R = this.rap, i = this.wave++, [n, br, , dur] = OLA[i], tot = Math.round(n * Math.min(1.6, R.k) * this.presion), S = R.lados; this.foto(); this.grupos = S.map((s) => { const r = rumbo(s.x, s.z); return { r, m: this.mente.forma(r, this.wave, i < 3 ? 0 : 1), n: 0, v: 0, salen: 0, red: -1, papel: 'golpe' }; }); R.est = 'horda'; R.t = 0; R.tot = tot + Math.round(br * Math.max(1, R.k * 0.85)); R.sale = R.tot; const B = R.tot - tot;
    S.forEach((s, j) => { const k = Math.floor(tot / S.length) + (j < tot % S.length ? 1 : 0), P = Math.max(2, Math.ceil(k / 16)); for (let p = 0; p < P; p++) { const m = Math.floor(k / P) + (p < k % P ? 1 : 0), w = (rnd() - 0.5) * 26, x = s.x + Math.cos(s.a) * w, z = s.z - Math.sin(s.a) * w; this.after(0.2 + p / P * dur, () => { R.sale -= m; if (!this.over) this.spawnPack(x, z, m, 8, { rise: 0.22, gr: this.grupos[j], mix: p % 2 && this.grupos[j].m ? MODOS[this.grupos[j].m].mix : null }); }); } });
    for (let b = 0; b < B; b++) { const s = S[b % S.length]; this.after(3 + (b + 0.5) / B * dur, () => { R.sale--; if (this.over) return; const p = this.nav.free(s.x + rnd() * 10 - 5, s.z + rnd() * 10 - 5, 9); this.zed('brute', p[0], p[1]); }); }
    this.sfx('horn', undefined, undefined, { v: 0.9 }); this.emit('oleada', this.wave, R.tot, S);
  },
  /** Cuántos quedan de la horda en curso, contando los que aún no han aparecido. */
  get quedan() { let n = this.rap.sale; for (const q of this.zeds) if (!q.dead && !q.guarda) n++; return n; },
  stepMission(dt) {
    const R = this.rap; if (!R || this.over) return; R.t += R.est === 'horda' ? dt : -dt; if ((R.f = (R.f || 0) - dt) <= 0) { R.f = 0.6; this.forma(); }
    if (R.est === 'espera') { if (R.t <= 0) this.oleada(); return; }
    if (R.sale > 0 || this.nuke) return; const q = this.quedan, fin = this.wave >= this.hordas; if (q <= 2 || (R.t > R.lim[fin ? 1 : 0] && q < R.tot * 0.12)) { for (const z of [...this.zeds]) if (!z.dead && !z.guarda) this.killZed(z); this.gana(); }
  },
  /** Se acabó la horda: dinero, tropa y muros como nuevos, y a elegir carta. */
  gana() {
    const R = this.rap, w = this.wave; if (w >= this.hordas) return this.finish(true); this.juzga(); const p = 50 + w * 18; this.supply += p; this.repon(); this.hq.hp = Math.min(this.hq.maxHp, this.hq.hp + this.hq.maxHp * 0.12); for (const m of this.map.walls) if (m.alive && m.firm) m.hp = m.maxHp;
    R.est = 'espera'; R.t = 15; R.carta = true; this.elige(); this.emit('ronda', w, p, TROPA.filter((t) => t.h === w + 1)); this.after(1.3, () => { if (!this.over) this.pending = 1; });
  },
  /** Que venga ya la siguiente: cada segundo que se adelanta se paga. */
  adelanta() { const R = this.rap; if (R.est !== 'espera' || this.over || this.pending) return 0; const p = this.prisa; this.supply += p; R.t = 0; return p; },
  get prisa() { return Math.max(0, Math.floor(Math.min(this.rap.tope || 99, this.rap.t)) * 3); }, get hordas() { return this.rap?.H || HORDAS; },
  // ---------- dinero y tropa ----------
  get popCap() { return 99; },
  abierta(t) { return TROPA.find((q) => q.id === t).h <= this.wave + (this.rap.est === 'espera' ? 1 : 0); }, unlocked() { return true; }, falta() { return ''; },
  cost(t) { const d = TROPA.find((q) => q.id === t); return d ? Math.round(d.c * (1 + 0.09 * lista(this, t)) / 5) * 5 : 0; },
  lleno(t) { return sobra(this, t) <= 0; },
  recruit(t) {
    if (this.over || !this.abierta(t)) return false; if (this.lleno(t)) return this.emit('deny', 'Completo'), false; const c = this.cost(t); if (this.supply < c) return this.emit('deny', 'Falta dinero'), false;
    this.supply -= c; this.llega(t); return true;
  },
  /** Una tropa que aparece en la puerta de la base y va sola a su sitio. */
  llega(t, i = 0) {
    if (t === 'turret') { const p = this.hueco(); if (p) this.plantaT(p.x, p.z); return; } if (this.lleno(t)) return; const a = this.rap.lados[0]?.a ?? 3.9, s = this.squad(t, HQ.x + Math.sin(a) * 14 + i * 4, HQ.z + Math.cos(a) * 14, a);
    if (s.d.air) { s.d = { ...s.d, ammo: 0 }; s.x = s.pad.x; s.z = s.pad.z; } this.forma(true); this.emit('ready', s); return s;
  },
  plantaT(x, z) { const s = this.squad('turret', x, z, this.rap.lados[0]?.a ?? 3.9); this.nav.rect(x, z, 2, 2, 2, false, 5000 + s.id); this.fx.dust(x, z, 8, 1.4); this.sfx('build', x, z); this.emit('placed', s); return s; },
  /** Un hueco libre para una torreta regalada, mirando hacia donde llega la horda. */
  hueco() { const L = this.rap.lados; for (let k = 0; k < 40; k++) { const s = L[k % L.length], a = s.a + (rnd() - 0.5) * 1.5, r = 21 + rnd() * 12, x = HQ.x + Math.sin(a) * r, z = HQ.z + Math.cos(a) * r; if (this.canPlace(x, z)) return { x, z }; } return null; },
  /** Hasta dónde se pueden plantar torretas. */
  get alcance() { return 52; },
  canPlace(x, z) { return !this.nav.isBlocked(x, z) && !this.enZona(x, z, 1) && hyp(x - HQ.x, z - HQ.z) < this.alcance && !this.squads.some((s) => hyp(s.x - x, s.z - z) < (s.veh ? s.d.radius + 2 : 2.4)); },
  place(x, z) { if (this.lleno('turret')) return this.emit('deny', 'Completo'), false; const c = this.cost('turret'); if (this.supply < c) return this.emit('deny', 'Falta dinero'), false; if (!this.canPlace(x, z)) return this.emit('deny', 'Aquí no'), false; this.supply -= c; this.plantaT(x, z); return true; },
  /** Cura y completa a toda la tropa. */
  repon() { for (const s of this.squads) if (!s.veh) while (s.members.length < s.d.n) { const U = new Set(s.members.map((m) => m.i)); let i = 0; while (U.has(i)) i++; this.addMember(s, i); } this.healAll(); },
  /** Cerca de la base se curan y reponen bajas en cuanto dejan de pegarles. */
  reinforce(s, dt) { s.safe = true; if (!this.acogida(s)) return; for (const m of s.members) m.hp = Math.min(m.maxHp, m.hp + 5 * dt); if (s.members.length >= s.d.n || s.hurt > 0) { s.regen = 0; return; } s.regen += dt / 3.2; if (s.regen >= 1) { s.regen = 0; const U = new Set(s.members.map((m) => m.i)); let i = 0; while (U.has(i)) i++; this.addMember(s, i); } },
  acogida(s) { return hyp(s.x - HQ.x, s.z - HQ.z) <= this.alcance + 10; },
  /** Las órdenes de quien juega valen hasta que cambia el lado por el que llega la horda. */
  override(L) { for (const s of L) s.fijo = this.wave + (this.rap.est === 'espera' ? 1 : 0); },
  /** Reparte en arco, de cara a la horda, a quien no tenga órdenes: blindados delante, infantería detrás. */
  forma(ya) {
    const R = this.rap, S = R.lados, w = this.wave + (R.est === 'espera' ? 1 : 0), L = this.squads.filter((s) => s.alive && !s.d.fixed && !s.d.arty && s.fijo !== w), key = `${w}:${L.map((s) => s.id).join()}`; if (!S.length || (key === R.key && !ya)) return; R.key = key;
    S.forEach((D, j) => { const Q = L.filter((s, i) => i % S.length === j), fila = [Q.filter((s) => s.d.air), Q.filter((s) => s.veh && !s.d.air), Q.filter((s) => !s.veh)]; fila.forEach((F, f) => { const r = [16, 37, 29][f], paso = [0.5, 0.24, 0.23][f]; F.forEach((s, i) => { const k = i - (F.length - 1) / 2, a = D.a + k * paso, x = HQ.x + Math.sin(a) * r, z = HQ.z + Math.cos(a) * r, p = s.d.air ? [x, z] : this.nav.free(x, z, 10, s.veh); s.puesto = p; if (hyp(p[0] - s.x, p[1] - s.z) < 4) return; if (s.garrison) this.leave(s); s.attack = null; if (s.d.air) this.orderAir([s], p[0], p[1]); else this.move(s, p[0], p[1]); }); }); });
  },
  // ---------- ataques ----------
  espera(id) { if (id === 'nuke') return this.rap.nukes > 0 && this.wave >= ATAQUES[3].h ? 0 : 1; if (id !== 'misil') return this.powers[id] / (ATAQUES.find((a) => a.id === id).cd * this.mod.powerCd); const s = this.rap.tel; return !s.alive ? 1 : s.state === 'deploy' ? 1 : s.reload / (s.reloadMax || 1); },
  power(id, x, z) { const N = id === 'nuke'; if (N && this.espera(id)) return this.emit('deny', this.rap.nukes ? `Desde la horda ${ATAQUES[3].h}` : 'Ya la has usado'), false; if (!G.power.call(this, id, x, z)) return false; if (N) { this.rap.nukes--; this.powers.nuke = 0; return true; } this.powers[id] = ATAQUES.find((a) => a.id === id).cd * this.mod.powerCd; return true; },
  misil(x, z) { const s = this.rap.tel; const r = this.aim(s, x, z); if (r !== 'ok') { this.emit('deny', r === 'close' ? 'Demasiado cerca' : 'Recargando'); return false; } return this.fire(s, x, z); },
  /** Los ataques propios no hieren a los tuyos ni tiran sus muros: aquí se viene a disparar sin miedo. */
  explode(x, z, r, dmg, o = {}) { this.limpio = true; const k = G.explode.call(this, x, z, r, dmg, { ...o, ff: 0 }); this.limpio = false; return k; },
  hitWall(w, k) { if (!this.limpio) G.hitWall.call(this, w, k * 0.6); }, hurtHQ(d, at) { G.hurtHQ.call(this, d * 0.55, at); },
  hurtSquad(s, m, d, e) { if (this.limpio || s === this.rap?.tel) return; G.hurtSquad.call(this, s, m, d * 0.6, e); },
  killZed(q, s, b) { if (q.dead) return; const a = this.supply; G.killZed.call(this, q, s, b); if (q.dead) this.supply = a + (this.over ? 0 : PAGA[q.type] || 1.5); },
  take(c) { G.take.call(this, c); this.rap.carta = false; },
  // ---------- guardar y volver ----------
  /** Lo que hace falta para seguir desde la calma antes de una horda. */
  guardaRapida() {
    const R = this.rap, r = (v) => Math.round(v * 10) / 10; return { modo: this.modo, mente: this.guardaMente(), t: r(this.t), wave: this.wave, supply: Math.floor(this.supply), hq: [Math.round(this.hq.hp), this.hq.maxHp], mod: this.mod, cards: this.cards, stats: this.stats, powers: this.powers, rotos: this.guardaDerribo(), zonas: this.guardaZonas(), walls: this.map.walls.map((w) => (w.alive ? Math.round(w.hp) : 0)),
      squads: this.squads.filter((s) => s.alive && s !== R.tel && !s.d.npc && !s.d.civil).map((s) => [s.type, r(s.x), r(s.z), s.rank, s.kills, s.veh ? r(s.hp) : s.members.length]), rap: { N: R.N, k: R.k, nukes: R.nukes, carta: R.carta ? 1 : 0, lados: R.lados.map((s) => [r(s.x), r(s.z)]), tel: R.tel.alive ? r(R.tel.reload) : -1 }, casas: this.casas.map((c) => [c.b.id, c.n, c.est === 'caida' ? 1 : 0]), ...(this.barrio ? { bn: this.barrio.n, b: this.barrio.id || this.barrio } : {}) };
  },
  cargaRapida(s) {
    const R = this.rap; Object.assign(this, { t: s.t, wave: s.wave, supply: s.supply, cards: { ...s.cards } }); Object.assign(this.mod, s.mod); Object.assign(this.stats, s.stats); Object.assign(this.powers, s.powers); [this.hq.hp, this.hq.maxHp] = s.hq; this.cargaMente(s.mente); this.cargaDerribo(s.rotos); this.cargaZonas(s.zonas); R.nukes = s.rap.nukes ?? 1; s.walls.forEach((hp, i) => { const w = this.map.walls[i]; if (!w?.alive) return; if (hp) w.hp = Math.min(w.maxHp ?? hp, hp); else this.map.breakWall(w); });
    for (const [t, x, z, rank, kills, hp] of s.squads) { const u = this.squad(t, x, z); while (u.rank < rank) this.promote(u, true); u.kills = kills; if (u.veh) u.hp = Math.min(u.maxHp, hp); else while (u.members.length > Math.max(1, hp)) u.members.pop(); if (t === 'turret') this.nav.rect(x, z, 2, 2, 2, false, 5000 + u.id); if (u.d.air) { u.d = { ...u.d, ammo: 0 }; u.x = u.pad.x; u.z = u.pad.z; } }
    this.nextWave = this.raidT = 1e9; R.N = s.rap.N; R.k = s.rap.k; R.t = s.wave ? 15 : R.t; if (s.rap.tel > 0) { R.tel.reload = s.rap.tel; R.tel.reloadMax = R.tel.d.reload * this.mod.reload; } R.lados = s.rap.lados.map(([x, z]) => R.sitios.reduce((a, b) => (hyp(b.x - x, b.z - z) < hyp(a.x - x, a.z - z) ? b : a))); R.ult = R.lados.map((q) => q.a); if (!R.lados.length) this.elige(); if (s.rap.carta) { R.carta = true; this.pending = 1; } this.puntos = [...(s.previos || []), ...(s.punto ? [s] : [])];
  },
  // ---------- cartas ----------
  offer(n = 3) { const P = CARTAS.filter((c) => (this.cards[c.id] || 0) < c.max && (!c.si || c.si(this))), out = []; while (out.length < n && P.length) out.push(P.splice(rnd() * P.length | 0, 1)[0]); return out; },
  /** De una a tres estrellas según lo que quede de la base. */
  get estrellas() { const k = this.hq.hp / this.hq.maxHp; return cl(1 + (k > 0.4) + (k > 0.8), 1, 3); },
};
/** Convierte una partida recién creada en Partida rápida. */
export function rapida(g, o) { Object.defineProperties(g, Object.getOwnPropertyDescriptors(Rapida)); g.monta(o); return g; }
