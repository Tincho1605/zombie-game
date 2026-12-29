// El modo tren: una vuelta al mundo de estación en estación. Los vagones son unidades que siguen la vía, la tropa pelea encima y baja en las paradas.
// Como la Partida rápida, estas reglas se ponen encima de la partida normal solo en este modo.
import * as THREE from 'three'; import { mesh, FieldPool } from '../engine/assets.js'; import { rnd } from './azar.js'; import { Game } from './game.js'; import { biomeAt } from './biomes.js'; import { CELL } from './nav.js';
import { via, cerca, hasta, LARGO, PARADAS } from './via.js'; import { VAGONES, LOCO, MOTOR, SUBIR, BLINDAJES, ARMAS, TROPA_TREN, RUEDAS, PASO, PRIMERO, SUELO, TECHO, pisoDe } from './vagones.js'; import { Eventos } from './eventos_tren.js';
const G = Game.prototype, hyp = Math.hypot, TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v)), nada = () => {}, pick = (a) => a[rnd() * a.length | 0], turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + cl(d, -k, k); };
/** Metros que se adelanta la locomotora en la parada para que el andén quede a media altura del tren. */
const ADELANTE = 42, ANCHO = 1.5, LOMO = 5.7;
const RED_VEH = 0.5; // lo que hace un infectado corriente al acero, sobre lo que le hace a una persona
export const def = (c) => (c.k === 'loco' ? LOCO : VAGONES[c.k]);

/** Qué hay que hacer para liberar una estación. ini prepara el sitio; paso devuelve cuánto va hecho, de 0 a 1. */
export const TAREAS = {
  toma: { n: 'Toma la estación', d: 'Baja a la tropa y quédate dentro del círculo.', ini() {}, paso(g, T, O, dt) { const [n, z] = g.censo(O.at, O.r); O.lucha = n > 0 && z > 3 + n; if (n && !O.lucha) O.p += dt * (0.02 + 0.013 * n); else if (!n) O.p = Math.max(0, O.p - dt * 0.01); return O.p; } },
  aguanta: { n: 'Aguanta en la estación', d: 'No dejes solo el círculo hasta que acabe el tiempo.', oleadas: 1.5, ini(g, T, O) { O.T = 62 + Math.min(40, g.wave * 3); }, paso(g, T, O, dt) { const [n] = g.censo(O.at, O.r); O.lucha = !n; if (n) O.p += dt / O.T; return O.p; } },
  rescata: { n: 'Rescata a los vecinos', d: 'Ve a por cada grupo: te siguen hasta el tren.', ini(g, T, O) { O.gr = []; const [x, z, a] = via(O.s); for (let i = 0; i < 3; i++) { const k = i - 1, l = 40 * k + (rnd() - 0.5) * 12, d = -(30 + rnd() * 24), p = g.nav.free(x + Math.sin(a) * l + O.nx * -d, z + Math.cos(a) * l + O.nz * -d, 14), s = g.squad(i % 2 ? 'civ' : 'civ2', p[0], p[1]); s.espera = 1; O.gr.push(s); } O.n0 = 0; }, paso(g, T, O) { let v = 0; for (const s of O.gr) { if (s.salvo) { v++; continue; } if (!s.alive) { v += s.cae ? 0 : 0; continue; } if (s.espera) { if (g.squads.some((q) => !q.d.npc && !q.garrison && hyp(q.x - s.x, q.z - s.z) < 7)) { s.espera = 0; g.emit('float', s.x, s.z, '¡Al tren!'); g.sfx('order', s.x, s.z); } } } const vivos = O.gr.filter((s) => s.alive || s.salvo).length; if (!vivos) { O.p = 0; g.repite(); return 0; } return O.p = v / vivos; } },
  nido: { n: 'Destruye el nido', d: 'Ha crecido junto a la vía. Hasta que caiga no pararán de venir.', oleadas: 1.2, ini(g, T, O) { const [x, z, a] = via(O.s), l = (rnd() - 0.5) * 50, d = 36 + rnd() * 10, p = g.nav.free(x + Math.sin(a) * l + O.nx * d, z + Math.cos(a) * l + O.nz * d, 16); O.nido = g.makeNest({ x: p[0], z: p[1], name: 'Nido de la vía' }, 60 + T.tot % 30); O.nido.maxHp = O.nido.hp = (2600 + g.wave * 420) * g.diff.hp; O.nido.far = false; g.nests = [...g.deSuceso(), O.nido]; }, paso(g, T, O) { return O.p = O.nido.alive ? 1 - O.nido.hp / O.nido.maxHp : 1; } },
  bandidos: { n: 'Echa a los bandidos', d: 'Se han hecho fuertes en la estación.', oleadas: 0, ini(g, T, O) { const n = Math.min(26, 8 + Math.round(g.wave * 1.3)); O.banda = g.band('guard', { x: O.at.x, z: O.at.z, alive: false, name: 'Bandidos de la vía' }, n, g.wave >= 4 ? 1 : 0); O.n0 = O.banda.men.length; }, paso(g, T, O) { return O.p = 1 - O.banda.men.filter((q) => !q.dead).length / O.n0; } },
};
const PLAN = ['toma', 'toma', 'rescata', 'aguanta', 'bandidos', 'nido', 'rescata', 'toma', 'aguanta', 'nido', 'bandidos', 'aguanta', 'rescata', 'toma'];

export const Tren = {
  // ---------- montaje ----------
  monta(o = {}) {
    for (const q of this.zeds) { q.dead = true; if (q.obj) this.scene.remove(q.obj); } this.zeds = []; this.gentio = null; for (const c of this.crates) this.cratePool.hide(c.i); this.crates = [];
    for (const n of this.nests) { this.scene.remove(n.mesh); this.nav.clear(n.id); } for (const k of ['sectors', 'nests', 'camps', 'deps', 'hide', 'sites', 'nets', 'ieds', 'burrows', 'mines', 'casas', 'bandits', 'bands']) this[k] = [];
    for (const s of [...this.squads]) { s.alive = false; if (s.obj) this.scene.remove(s.obj); } this.squads = []; this.hq.alive = false; if (this.hqGun) this.hqGun.visible = false;
    this.seen.fill(255); this.fogPix.fill(255); this.fogMap.needsUpdate = true; this.phase = 'war'; this.nextWave = this.raidT = this.stormT = this.crateT = 1e9; this.storm = 0; this.levelOff = true; this.supply = 120; this.wave = 0;
    this.tiende(); const T = this.tren = { s: 0, v: 0, mando: 0, cars: [], comida: 40, fuel: 90, arm: 0, armas: [], lib: PARADAS.map(() => 0), vuelta: 0, tot: 0, est: 'estacion', en: 0, sig: 1, gente: 0, lab: 0, km: 0, lim: {}, topes: [], ev: [], hist: [], dir: 9, muro: 3, caza: 5, rez: [], bocina: 0, nv: 0, resueltos: 0, evT: 60 };
    if (o.sv) return this.cargaTren(o.sv);
    T.s = PARADAS[0][1] + ADELANTE; T.lib[0] = 1; T.tot = 0; for (const k of ['loco', 'tropa', 'torre', 'carga', 'cisterna']) this.engancha(k, 1, true); this.coloca(0, true); this.calculaTren();
    for (const [t, i] of [['rifle', 1], ['rifle', 1], ['mg', 3]]) { const s = this.squad(t, T.cars[i].s.x, T.cars[i].s.z); this.embarca(s, T.cars[i].b); this.asienta(s); } this.fueraNav(true); this.computeFlow(); this.nav.work(400); this.apunta();
  },
  /** Pone los raíles y las estaciones y quita lo que estorba: árboles, rocas, coches y peñascos que pisan la vía. */
  tiende() {
    const m = this.map, P = m.pool, L = []; for (const [k, n] of [['via', 420], ['anden', 60], ['marquesina', 40], ['estacion', 8], ['aguada', 8], ['senal', 24], ['cartel_est', 8], ['via_rota', 12]]) P[k] = new FieldPool(this.scene, k, n, k !== 'via');
    for (let s = 0; s < LARGO; s += 4) { const [x, z] = via(s); L.push([x, z, 2.7]); } this.paradas = PARADAS.map(([n, s], i) => { const [x, z, a] = via(s), k = Math.cos(a) - Math.sin(a) <= 0 ? 1 : -1, nx = Math.cos(a) * k, nz = -Math.sin(a) * k; for (let l = -26; l <= 26; l += 5) { const X = x + Math.sin(a) * l, Z = z + Math.cos(a) * l; L.push([X + nx * 4, Z + nz * 4, 3.4], [X + nx * 11, Z + nz * 11, 5.5], [X - nx * 6, Z - nz * 6, 3.4]); } return { n, s, x, z, a, nx, nz, i, bio: biomeAt(x, z) }; });
    // lo que estorba
    const R = {}, ancho = (k) => (R[k] ??= (() => { const g = P[k].m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2; })()), propios = new Set(['via', 'anden', 'marquesina', 'estacion', 'aguada', 'senal', 'cartel_est', 'via_rota']), fuera = new Set(), nav = this.nav, K = Object.keys(P).filter((k) => !propios.has(k) && P[k].n);
    for (const [x, z, r] of L) for (const k of K) { const p = P[k], w = ancho(k), roca = /^(mesa|cliff)_/.test(k); p.cerca(x, z, w * 1.7 + r, (i, a, b) => { const o = i * 16, e = hyp(p.all[o], p.all[o + 1], p.all[o + 2]); if (hyp(a - x, b - z) < w * e * (roca ? 0.98 : 0.6) + r) { const q = `${k}:${i}`; if (!fuera.has(q)) { fuera.add(q); if (roca) { const id = nav.owner[nav.i(a, b)]; if (id >= 10000 && id < 200000) nav.clear(id); } } } }); }
    for (const q of fuera) { const [k, i] = q.split(':'); P[k].hide(+i); } for (const p of m.props) if (p.alive && fuera.has(`${p.k}:${p.i}`)) { p.alive = false; nav.clear(p.id); }
    for (const b of m.buildings) if (b.alive && b.mesh && cerca(b.x, b.z)[1] < 40) { let d = 1e9; for (const [x, z, r] of L) d = Math.min(d, this.rectDist(b, x, z) - r + 0.6); if (d < 0) { b.alive = false; b.oculta = true; b.mesh.visible = false; nav.clear(b.id); } }
    const abre = []; for (const [x, z, r] of L) for (let u = -r; u <= r; u += 1) for (let v = -r; v <= r; v += 1) { const i = nav.i(x + u, z + v); if (nav.block[i]) { nav.block[i] = 0; nav.tall[i] = 0; nav.owner[i] = -1; abre.push(i); } } if (abre.length) nav.edge(abre, true);
    // balasto, raíles y estaciones
    for (let s = 0; s < LARGO; s += 96) { const pts = []; for (let k = 0; k <= 100 && k <= LARGO; k += 4) { const q = via(s + k); pts.push([q[0], q[1]]); } this.ground.stroke(pts, 5.4, 'rgb(110,0,0)', 1.4); this.ground.stroke(pts, 3.4, 'rgb(0,90,0)', 0.6); }
    this.tramos = []; const N = Math.floor(LARGO / 4); for (let i = 0; i < N; i++) { const s = (i + 0.5) * LARGO / N, a = via(s - 1.9), b = via(s + 1.9); this.tramos.push(P.via.add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]), 1, 0)); }
    for (const e of this.paradas) {
      const f = (l, d) => { const q = via(e.s + l), k = Math.cos(q[2]) * e.nx - Math.sin(q[2]) * e.nz > 0 ? 1 : -1; return [q[0] + Math.cos(q[2]) * k * d, q[1] - Math.sin(q[2]) * k * d, q[2] + (k > 0 ? 0 : Math.PI)]; }, pon = (n, l, d, y = 0, g = 0) => { const q = f(l, d); P[n].add(q[0], q[1], q[2] + g, 1, y); return q; };
      for (let l = -28; l <= 28.1; l += 8) pon('anden', l, 4.05, -0.72); for (const l of [-16, -8, 8, 16]) pon('marquesina', l, 4.3, -0.72 + 0.92); const c = pon('estacion', 0, 11.4); pon('cartel_est', 22, 5, 0.2); pon('aguada', 40, 3.6); pon('senal', 58, -2.9); pon('senal', -58, 2.9); e.cx = f(0, 8)[0]; e.cz = f(0, 8)[1]; e.dx = c[0]; e.dz = c[1];
      const C = [], sa = Math.sin(e.a), ca = Math.cos(e.a); for (let l = -12.6; l <= 12.7; l += 1) for (let d = -3.6; d <= 3.7; d += 1) C.push([c[0] + sa * l + ca * d, c[1] + ca * l - sa * d, 1, true]); this.nav.pon(90000 + e.i, C); const w = f(0, 17); e.at = { x: f(0, 3.8)[0], z: f(0, 3.8)[1] }; e.tras = { x: w[0], z: w[1] };
    }
  },
  // ---------- vagones ----------
  /** Añade un vagón a la cola (la locomotora, delante). */
  engancha(k, n = 1, ya) {
    const T = this.tren, D = k === 'loco' ? LOCO : VAGONES[k], obj = new THREE.Group(), casco = mesh(D.m); obj.add(casco); this.scene.add(obj); const c = { k, n, off: 0, sl: 0, fuego: 0, obj, casco, blind: null, id: this.uid };
    const s = c.s = { id: this.uid++, type: 'vagon', d: {}, x: 0, z: 0, yaw: 0, path: [], members: [], kills: 0, rank: 0, sel: false, garrison: null, cd: 0, think: rnd() * 0.3, targets: [], reload: 0, regen: 0, hurt: 0, state: 'idle', alive: true, veh: true, tren: c, vx: 0, vz: 0, speed: 0, tyaw: 0, obj, maxHp: D.hp, hp: D.hp };
    c.b = { id: 5000 + s.id, type: 'vagon', x: 0, z: 0, w: 11, d: 11, lw: ANCHO * 2, ld: k === 'loco' ? 14 : 11, h: D.abierto ? SUELO : TECHO, gir: [1, 0], ry: 0, slots: D.plazas, squads: [], alive: true, building: true, car: c }; T.cars.push(c); this.squads.push(s); this.viste(c); if (!ya) { this.coloca(0, true); this.calculaTren(); if (T.v < 0.05) this.fueraNav(true); } return c;
  },
  /** Torreta, blindaje y piezas móviles según el nivel. */
  viste(c) {
    const T = this.tren, s = c.s, A = ARMAS[c.k]?.[c.n - 1]; if (s.turret) c.obj.remove(s.turret); s.turret = null; if (A) { const t = s.turret = mesh(A.t); t.position.set(0, A.y, 0); c.obj.add(t); } if (c.k === 'mando' && !c.disco) { c.disco = mesh('tr_disco'); c.disco.position.set(0, TECHO, -3); c.obj.add(c.disco); } if (c.blind) c.obj.remove(c.blind); c.blind = null; if (T.arm) { c.blind = mesh(`${c.k === 'loco' ? 'tl' : 'ta'}_${T.arm}`); c.obj.add(c.blind); }
    if (c.k === 'drones') { c.dr ||= []; while (c.dr.length < c.n) { const o = mesh('tr_dron'); this.scene.add(o); c.dr.push({ o, x: s.x, z: s.z, y: 4, cd: rnd(), i: c.dr.length }); } }
    if (c.k === 'plana' && (c.ruta !== RUEDAS[c.n - 1] || !c.car?.alive)) { if (c.car?.alive) { this.dropSquad(c.car); this.scene.remove(c.car.obj); } c.ruta = RUEDAS[c.n - 1]; const v = c.car = this.squad(c.ruta, s.x, s.z, s.yaw); v.fab = v.d; this.subeCoche(c); }
  },
  /** Todo lo que depende de qué vagones hay: capacidad, daño, cadencia, vida. */
  calculaTren() {
    const T = this.tren, C = T.cars, de = (k) => C.filter((c) => c.k === k), niv = (k) => Math.max(0, ...de(k).map((c) => c.n)), sum = (k, L) => de(k).reduce((a, c) => a + L[c.n - 1], 0), B = BLINDAJES[T.arm - 1]; T.niv = niv; T.B = B;
    T.capFuel = 120 + sum('cisterna', [60, 100, 160]); T.capComida = 50 + sum('carga', [15, 25, 40]) + (niv('cocina') ? 20 : 0); T.capGente = sum('casa', [12, 20, 30]) + 4; T.cupo = 2 + sum('tropa', [2, 2, 3]) + sum('litera', [1, 2, 2]); T.peso = C.reduce((a, c) => a + (c.k === 'loco' ? 0 : VAGONES[c.k].peso * (1 + (B?.peso || 0))), 0); T.tira = MOTOR[C[0].n - 1].tira; T.botin = 1 + sum('carga', [0.25, 0.5, 0.75]);
    const gen = [1, 1.12, 1.25, 1.4][niv('genera')], ve = [1, 1.08, 1.15, 1.15][niv('mando')]; this.mod.dmg = (1 + T.lab) * [1, 1.1, 1.2, 1.32][niv('polvorin')]; this.mod.burn = niv('armas') > 2 ? 0.12 : 0;
    for (const c of C) { const D = def(c), A = ARMAS[c.k]?.[c.n - 1], s = c.s, hp = D.hp * (1 + (c.n - 1) * 0.35) * (1 + T.vuelta * 0.15), f = s.hp / s.maxHp; s.maxHp = hp; s.hp = f * hp; s.d = { name: D.n, icon: D.i, veh: [D.m, A?.t, [0, A?.y || 0, 0]], n: 1, hp, speed: 0, npc: true, fixed: true, tren: true, unarmed: !A, pop: 0, radius: c.k === 'loco' ? 5 : 4, range: 0, ...(A ? { ...A, rate: A.rate ? A.rate * gen : 0, reload: A.reload ? A.reload / gen : 0, range: A.range * ve } : {}), ...(c.k === 'fuego' ? { range: 11 + c.n * 1.6, dmg: 46 * [1, 1, 2][c.n - 1], rate: 6 } : c.k === 'drones' ? { range: 34, dmg: 11, rate: 5, quiet: true } : {}) }; s.type = A?.tipo || 'vagon'; c.b.slots = D.plazas + (c.k === 'tropa' && c.n > 2 ? 1 : 0); }
    T.fuel = Math.min(T.fuel, T.capFuel); T.comida = Math.min(T.comida, T.capComida);
  },
  /** Coloca cada vagón sobre la vía. */
  coloca(dt, ya) {
    const T = this.tren; let ob = 0; for (let i = 0; i < T.cars.length; i++) {
      const c = T.cars[i], s = c.s; ob = i === 0 ? 0 : i === 1 ? PRIMERO : ob + PASO; if (ya) c.off = ob; else if (c.sl) c.off += T.v * dt; else if (Math.abs(c.off - ob) > 0.01) { c.off += cl(ob - c.off, -2.6 * dt, 2.6 * dt); c.mueve = 1; if (T.nv) this.fueraNav(false); }
      const h = i ? 3.7 : 4.7, a = via(T.s - c.off + h), b = via(T.s - c.off - h), y0 = s.yaw; s.x = (a[0] + b[0]) / 2; s.z = (a[1] + b[1]) / 2; s.yaw = Math.atan2(a[0] - b[0], a[1] - b[1]); let g = s.yaw - y0; if (Math.abs(g) > 3) g = 0; s.tyaw += g; c.g = g; s.speed = T.v; const n = c.n0 = (T.s - c.off) * 0.52, f = T.v / 9;
      c.obj.position.set(s.x, 0.02 + Math.sin(n * 2.1 + i) * 0.018 * f, s.z); c.obj.rotation.set(Math.sin(n * 1.3 + i * 2) * 0.004 * f, s.yaw, Math.sin(n + i * 1.7) * 0.012 * f, 'YXZ'); const B = c.b; B.x = s.x; B.z = s.z; B.ry = s.yaw; B.gir = [Math.cos(s.yaw), Math.sin(s.yaw)]; B.w = 3 + 11 * Math.abs(Math.sin(s.yaw)); B.d = 3 + 11 * Math.abs(Math.cos(s.yaw)); if (c.disco) c.disco.rotation.y = this.t * 1.1;
      if (c.car?.carril) { const v = c.car; v.x = s.x; v.z = s.z; v.yaw = s.yaw; v.tyaw = (v.tyaw || 0) + g; v.obj.position.set(s.x, SUELO, s.z); v.obj.rotation.set(0, s.yaw, 0); }
    }
    T.guia = T.cars.map((c) => [c.s.x, c.s.z]); if (T.v > 0.6) for (let d = 14; d < 90; d += 9) T.guia.push(via(T.s + d));
  },
  /** Parado, el tren es un muro contra el que se choca; en marcha, no ocupa sitio en el mapa de caminos. */
  fueraNav(si) { const T = this.tren; if (!!T.nv === si) { if (!si) return; } T.nv = si ? 1 : 0; for (const c of T.cars) { this.nav.clear(5000 + c.s.id); if (!si) continue; const C = [], s = c.s, S = Math.sin(s.yaw), K = Math.cos(s.yaw), l = (c.b.ld + 0.6) / 2; for (let v = -l; v <= l; v += CELL / 2) for (const u of [-1.2, 0, 1.2]) C.push([s.x + S * v + K * u, s.z + K * v - S * u, 2, false]); this.nav.pon(5000 + s.id, C); } },
  // ---------- lo que en este modo no existe ----------
  stepStock: nada, stepObras: nada, stepLlegadas: nada, stepCampo: nada, stepLogistica: nada, stepPlaga: nada, stepIndustry: nada, stepPoblar: nada, stepSectors: nada, stepNests: nada, stepConvoy: nada, stepFog: nada, stepIeds: nada, stepTunnels: nada, stepErosion: nada, stepMando: nada, stepQueue: nada, stepHQ: nada, stepContagio: nada, dropCrate: nada, addXp: nada, testigo: nada, acosa: nada, aprende: nada, falto: nada, raid: nada, wakeNest: nada, hurtHQ: nada, launchWave: nada, curte: nada,
  get cuenta() { return false; }, get income() { return 0; }, get reloj() { return 62 + this.t * 0.3; }, get popCap() { return 99; },
  has() { return true; }, isLit(s) { return !!s.garrison || !!this.tren?.niv('genera') || G.isLit.call(this, s); }, setCmd: nada, setAuto: nada, setRally: nada, callConvoy: nada, unlocked() { return true; }, falta() { return ''; }, survives(s, m, d) { return !s.garrison?.car && G.survives.call(this, s, m, d); },
  get mias() { return this.squads.filter((s) => s.alive && !s.d.npc); },
  /** Cuánta tropa propia y cuántos infectados hay dentro de un círculo. */
  censo(at, r) { let n = 0, z = 0; for (const s of this.squads) if (!s.d.npc && !s.garrison && !s.carril && s.alive && hyp(s.x - at.x, s.z - at.z) < r + 2) n++; this.near(at.x, at.z, r, (q) => { if (!q.d.bandit) z++; }); return [n, z]; },
  // ---------- paso ----------
  stepMission(dt) { const T = this.tren; if (!T || this.over) return; this.marcha(dt); this.coloca(dt); this.arrolla(dt); this.aBordo(dt); this.sirve(dt); this.director(dt); if (T.obj) this.tarea(dt); this.stepEventos(dt); this.seSuben(dt); },
  /** Velocidad que da la máquina ahora mismo, a tope. */
  vmax(m = 2) { const T = this.tren; let v = (m === 1 ? 4.6 : 9.6) * MOTOR[T.cars[0].n - 1].v * cl(1.32 - 0.45 * T.peso / T.tira, 0.45, 1.08); for (const k in T.lim) v *= T.lim[k]; if (T.fuel <= 0) v = Math.min(v, 2.6); return v; },
  marcha(dt) {
    const T = this.tren; let vm = T.mando ? this.vmax(T.mando) : 0, d = 1e9, q = null; const mira = (s, o) => { const e = hasta(T.s, s); if (e < LARGO / 2 && e < d) { d = e; q = o; } else if (LARGO - e < 3) { d = 0; q = o; } };
    if (T.est === 'marcha') mira(PARADAS[T.sig][1] + ADELANTE, 'est'); for (const e of T.topes) if (!e.fin && e.tope !== 0) mira(e.s - 11, e); vm = Math.min(vm, Math.sqrt(3.6 * Math.max(0, d - 0.25))); T.v = T.v < vm ? Math.min(vm, T.v + dt * 1.15) : Math.max(vm, T.v - dt * 2.7); if (T.v < 0.02 && !vm) T.v = 0; const av = Math.min(T.v * dt, Math.max(0, d)); T.s = (T.s + av) % LARGO; T.km += av;
    if (T.v > 0.05) { if (T.nv) this.fueraNav(false); T.fuel = Math.max(0, T.fuel - av * (0.022 + 0.0034 * T.peso)); if (!T.fuel && !T.seco) { T.seco = 1; this.emit('seco'); } } else if (!T.nv && (T.qt = (T.qt || 0) + dt) > 0.4) { T.qt = 0; this.fueraNav(true); } if (T.fuel > 5) T.seco = 0;
    this.suenaTren(dt, vm);
    const c = T.cars[0], S = Math.sin(c.s.yaw), K = Math.cos(c.s.yaw); if ((T.hu = (T.hu || 0) - dt) <= 0) { T.hu = T.v > 0.5 ? 0.16 : 0.7; this.fx.puff(c.s.x + S * 2.2, 4.3, c.s.z + K * 2.2, { r: 0.2, g: 0.19, b: 0.18, s0: 0.7, s1: 3.4 + T.v * 0.25, life: 1.7, al: T.v < vm - 0.5 ? 0.62 : 0.34, vy: 3.2, vx: S * T.v * 0.35, vz: K * T.v * 0.35, drag: 0.8 }); if (T.v > 4 && rnd() < 0.5) { const w = pick(T.cars).s; this.fx.dust(w.x, w.z, 1, 1.1); } }
    if (q && d < 0.6 && T.v < 0.4) { T.v = 0; if (q === 'est') this.llega(); else { T.mando = 0; if (!q.visto) { q.visto = 1; this.emit('tope', q); } } }
    if (T.espera && !this.fuera().length) { T.mando = T.espera; T.espera = 0; this.dejaSitio(); this.parte(); }
  },
  /** Motor en la locomotora, ruedas en el vagón que más cerca se oye y chirrido al frenar de verdad. */
  suenaTren(dt, vm) { const T0 = this.tren, L = T0.cars[0]?.s, f = L ? L.hp / L.maxHp : 1; if (f < 0.3 && !T0.apurada && f > 0) { T0.apurada = true; this.emit('apurada'); } else if (f > 0.6) T0.apurada = false;
    const T = this.tren; if ((T.so = (T.so || 0) - dt) > 0) return; T.so = 0.25; const l = T.cars[0].s, v = T.v / 9.6, o = this.stage?.target || l; this.sfx('tren_motor', l.x, l.z, { v: 0.45 + v * 0.55, r: 0.78 + v * 0.3 });
    if (T.v > 0.4) { let c = l, d = 1e9; for (const q of T.cars) { const e = hyp(q.s.x - o.x, q.s.z - o.z); if (e < d) { d = e; c = q.s; } } this.sfx('tren_rueda', c.x, c.z, { v: Math.min(1, 0.25 + v * 0.8), r: 0.55 + v * 0.5 }); } if (T.v > 3 && vm < T.v - 1.2 && !T.chirria) { T.chirria = 1; this.sfx('tren_freno', l.x, l.z); } else if (T.v < 0.3 || vm > 4) T.chirria = 0;
  },
  /** Los que están en tierra y tienen que subir antes de salir. */
  fuera() { return this.mias.filter((s) => !s.garrison?.car && !s.carril); },
  /** Palanca de velocidad: 0 parar, 1 lento, 2 rápido. Si queda gente abajo, primero suben; pulsando otra vez se sale sin ellos. */
  pon(m) {
    const T = this.tren; if (this.over) return false; if (!m) { T.mando = 0; T.espera = 0; return true; } if (T.est === 'combate') return this.emit('deny', 'Libera antes la estación'), false; if (T.v < 0.3 && T.cars.some((c) => c.sl)) return this.emit('deny', 'Engancha antes la cola'), false; const F = this.fuera();
    if (F.length && !T.espera && T.v < 0.3) { T.espera = m; this.todosArriba(); this.emit('suben', F.length); return true; } T.espera = 0; T.mando = m; if (T.v < 0.3) this.dejaSitio(); this.parte(); return true;
  },
  /** Parados junto a algo de al lado de la vía y con la palanca en marcha: se deja como está y se sigue viaje. */
  dejaSitio() { const T = this.tren; for (const E of [...T.ev]) if (E.zona === 'lado' && T.topes.includes(E) && !E.manda) { const d = hasta(T.s, E.s); if (d < 16 || d > LARGO - 16) this.cierraEv(E, null); } },
  /** Sin escolta nadie podría reparar ni pelear: al rato, gente del propio tren coge los fusiles. */
  relevo(dt) { const T = this.tren; if (this.mias.length || T.rez.length) { T.sin = 0; return; } if ((T.sin = (T.sin || 0) + dt) < 20) return; T.sin = 0; const l = T.cars[0], p = this.nav.free(...this.junto(l, { x: l.s.x + 4, z: l.s.z }), 8), s = this.squad('rifle', p[0], p[1]); this.todosArriba([s]); this.emit('relevo', s); },
  parte() { const T = this.tren; if (T.est === 'estacion') { this.puntos.pop(); this.apunta(); /* lo comprado en el andén también se guarda */ T.est = 'marcha'; T.sig = (T.en + 1) % PARADAS.length; if (!T.sig && T.lib.every(Boolean)) { T.vuelta++; T.lib = PARADAS.map(() => 0); this.calculaTren(); } T.evT = 9 + rnd() * 6; T.nEv = 0; T.dir = 7; T.poblada = 0; this.emit('parte', T.sig); } if (T.v < 0.5) this.sfx('tren_pita', this.tren.cars[0].s.x, this.tren.cars[0].s.z, { far: 1 }); },
  llega() {
    const T = this.tren, e = T.sig; T.en = e; T.mando = 0; T.seco = 0; this.vuelvenRezagados(); if (T.lib[e]) { T.est = 'estacion'; return this.emit('anden', e); }
    if (!T.obj) this.puebla(e); T.est = 'combate'; this.emit('llega', e, T.obj);
  },
  // ---------- estaciones ----------
  /** Al acercarse se llena el sitio, para que ya estén allí cuando llegue el tren. */
  puebla(e) {
    const T = this.tren, P = this.paradas[e], W = this.wave, k = T.vuelta ? pick(Object.keys(TAREAS)) : PLAN[e], O = T.obj = { k, e, s: P.s, nx: P.nx, nz: P.nz, at: P.at, r: 15, p: 0, ola: 12 }, D = TAREAS[k]; D.ini(this, T, O);
    const n = Math.min(150, Math.round((k === 'bandidos' ? 6 + W : 22 + W * 6) * this.diff.horde)); for (let i = 0; i < n; i++) { const l = (rnd() - 0.5) * 90, d = 6 + rnd() * 30, lado = rnd() < 0.7 ? 1 : -0.6, p = this.nav.free(P.x + Math.sin(P.a) * l + P.nx * d * lado, P.z + Math.cos(P.a) * l + P.nz * d * lado, 10), q = this.zed(pick(this.mix(P.bio)), p[0], p[1], false); if (q) q.fijo = e; } if (W >= 3) for (let i = 0; i < 1 + (W > 7 ? 1 : 0); i++) { const p = this.nav.free(P.tras.x + rnd() * 20 - 10, P.tras.z + rnd() * 20 - 10, 12); this.zed('brute', p[0], p[1], false); }
  },
  tarea(dt) {
    const T = this.tren, O = T.obj, D = TAREAS[O.k]; if (T.est !== 'combate') return; O.t = (O.t || 0) + dt; const p = D.paso(this, T, O, dt); if (O !== T.obj) return;
    if ((O.ola -= dt) <= 0 && (D.oleadas ?? 1)) { O.ola = (15 + rnd() * 6) / (D.oleadas ?? 1); this.ronda(P0(this, O), Math.round((9 + this.wave * 2.5) * this.diff.horde * (O.k === 'aguanta' ? 1 + Math.min(0.35, this.wave * 0.04) : 1))); if (O.k === 'aguanta' && this.wave > 4 && rnd() < 0.3) this.bruto(P0(this, O)); }
    for (const s of O.gr || []) if (s.alive && !s.espera && !s.salvo) this.alTren(s); if (p >= 1) this.libera();
  },
  /** Todos los rescatados han caído: hay otra gente escondida, así que se puede volver a intentar. */
  repite() { const T = this.tren, O = T.obj; this.emit('toast', 'Han caído. Queda más gente escondida', 'bad'); TAREAS.rescata.ini(this, T, O); },
  /** Unos supervivientes corren al vagón más cercano y suben. */
  alTren(s) { const T = this.tren; let c = null, d = 1e9; for (const q of T.cars) { const e = this.rectDist(q.b, s.x, s.z); if (e < d) { d = e; c = q; } } if (d < 3.4) { s.salvo = 1; s.alive = false; const n = s.members.length; this.squads.splice(this.squads.indexOf(s), 1); T.gente = Math.min(T.capGente, T.gente + n); this.stats.saved = (this.stats.saved || 0) + n; this.emit('float', s.x, s.z, `+${n} a bordo`); return true; } if (!s.path.length || this.t > (s.rt || 0)) { s.rt = this.t + 3; const p = this.nav.free(...this.junto(c, s), 8); this.move(s, p[0], p[1]); } return false; },
  /** Punto junto a un vagón por el lado en el que está quien quiere subir. */
  junto(c, s) { const [u, v] = this.enEd(c.b, s.x, s.z); return this.deEd(c.b, u < 0 ? -3.4 : 3.4, cl(v, -4.5, 4.5)); },
  /** Nidos de sucesos aún abiertos: preparar o liberar una estación no los puede borrar de los blancos. */
  deSuceso() { return this.nests.filter((n) => n.alive && this.tren.ev.some((E) => E.nido === n)); },
  libera() {
    const T = this.tren, e = T.en, P = this.paradas[e], W = this.wave, O = T.obj; T.lib[e] = 1; T.tot++; T.obj = null; T.est = 'estacion'; this.nests = this.deSuceso(); for (const q of [...this.zeds]) if (!q.dead && hyp(q.x - P.x, q.z - P.z) < 150) { if (q.d.bandit) q.hp = 0; this.killZed(q); }
    const n = this.squads.filter((s) => s.d.civil && s.alive); for (const s of n) { T.gente = Math.min(T.capGente, T.gente + s.members.length); s.alive = false; s.salvo = 1; } this.squads = this.squads.filter((s) => s.alive); const oro = Math.round((95 + W * 16) * T.botin + T.gente * 2 * (T.niv('casa') ? 1.5 : 1)), com = 14 + (W >> 1), gas = 45 + W * 2; this.supply += oro; T.comida = Math.min(T.capComida, T.comida + com); T.fuel = Math.min(T.capFuel, T.fuel + gas); if (T.niv('armas')) T.lab += [0, 0.05, 0.08, 0.08][T.niv('armas')];
    for (const s of this.mias) { for (const m of s.members) if (m.st === 'down') { m.st = 'ok'; m.help = null; m.hp = m.maxHp * 0.5; } } this.wave = T.tot; this.calculaTren(); for (const c of T.cars) if (c.k === 'plana' && !c.car?.alive) this.viste(c); this.fx.dust(P.at.x, P.at.z, 12, 2); this.sfx('win'); const vuelta = T.lib.every(Boolean); this.emit('libera', e, { oro, com, gas, k: O?.k, vuelta }); this.apunta();
  },
  // ---------- infectados en camino ----------
  mix(b) { const w = this.wave, m = ['man', 'woman', 'man', 'woman', 'man', 'woman']; if (w >= 1) m.push('runner'); if (w >= 3) m.push('bloat', 'runner'); if (w >= 5) m.push('runner', 'scream'); if (b === 'selva') m.push('runner'); return m; },
  zed(type, x, z, hunt = true) { const q = G.zed.call(this, type, x, z, hunt); if (q && this.tren) { const v = this.tren.vuelta; q.sp *= type === 'runner' ? 1 : 1.16; q.hp = q.max *= (type === 'brute' ? 0.75 : 1) * (1 + v * 0.35); } return q; },
  ronda(at, n) { this.spawnPack(at[0], at[1], Math.min(64, n), 6, { rise: 0.3 }); }, bruto(at) { const p = this.nav.free(at[0], at[1], 12); this.zed('brute', p[0], p[1]); },
  /** Un punto a cierta distancia de la vía, por delante de la máquina. */
  delante(d, l) { const q = via(this.tren.s + d); return [q[0] + Math.cos(q[2]) * l, q[1] - Math.sin(q[2]) * l]; },
  director(dt) {
    const T = this.tren, W = this.wave; if ((T.limpia = (T.limpia || 0) - dt) <= 0) { T.limpia = 2.5; const l = T.cars[0].s, f = T.cars.at(-1).s; for (const q of this.zeds) if (!q.dead && q.fijo === undefined && !q.monta && Math.min(hyp(q.x - l.x, q.z - l.z), hyp(q.x - f.x, q.z - f.z)) > 125 && !T.ev.some((E) => E.x !== undefined && hyp(E.x - q.x, (E.z0 ?? E.z) - q.z) < 60) /* los de un suceso abierto esperan allí */ && !this.mias.some((s) => hyp(s.x - q.x, s.z - q.z) < 60)) { q.dead = true; if (q.obj) this.scene.remove(q.obj); } for (const q of this.zeds) if (q.fijo !== undefined && (T.est === 'marcha' && T.sig !== q.fijo) && T.en !== q.fijo) q.dead = true; }
    if (T.est !== 'marcha') return; const falta = hasta(T.s, PARADAS[T.sig][1]); if (!T.poblada && falta < 230) { T.poblada = 1; if (!T.lib[T.sig]) this.puebla(T.sig); } if (falta < 120) return; T.dir -= dt; if (T.dir > 0) return; const vivos = this.zeds.length, noche = 1 + 0.25 * (this.nk || 0), n = Math.round((6.5 + W * 2.1) * (0.7 + rnd() * 0.7) * this.diff.horde * noche);
    if (T.v < 1.5) { T.dir = 10 + rnd() * 5; if (vivos > 150) return; const a = rnd() * TAU, c = pick(T.cars).s, d = 46 + rnd() * 14; return this.ronda([c.x + Math.sin(a) * d, c.z + Math.cos(a) * d], n * 0.75); }
    T.dir = (4.6 + rnd() * 3.4) * (T.mando === 1 ? 1.35 : 1); if (vivos > 190 + W * 5) return; if (--T.muro <= 0) { T.muro = 4 + (rnd() * 4 | 0); const p = this.delante(74, 0); this.ronda(p, n * 1.7); if (W > 2 && rnd() < 0.5) this.bruto(p); return this.emit('muro', p); }
    if (W >= 2 && --T.caza <= 0) { T.caza = 6 + (rnd() * 5 | 0); return this.persigue(1 + (W > 5 ? 1 : 0) + (W > 10 ? 1 : 0)); } const l = (rnd() < 0.5 ? -1 : 1) * (9 + rnd() * 17); this.ronda(this.delante(50 + rnd() * 26, l), n); if (rnd() < W * 0.03) this.bruto(this.delante(66, l * 1.3));
  },
  /** Camionetas de bandidos que alcanzan al tren por detrás. */
  persigue(n) { const T = this.tren, c = T.cars.at(-1), q = via(T.s - c.off - 62), l = rnd() < 0.5 ? 14 : -14, p = this.nav.free(q[0] + Math.cos(q[2]) * l, q[1] - Math.sin(q[2]) * l, 14, true); const b = this.band('hq', { x: p[0], z: p[1], alive: false, name: 'Bandidos' }, 0, n); b.caza = 1; this.emit('caza', n, p); return b; },
  stepBands(dt) { const T = this.tren; for (const b of this.bands) if (b.caza && (b.ct = (b.ct || 0) - dt) <= 0) { b.ct = 1.1; const c = T.cars[Math.min(T.cars.length - 1, 1 + b.id % 3)], q = via(T.s - c.off + T.v * 1.6), l = b.id % 2 ? 13 : -13; b.goal = { x: q[0] + Math.cos(q[2]) * l, z: q[1] - Math.sin(q[2]) * l }; b.x = b.goal.x; b.z = b.goal.z; b.rt = 0; } G.stepBands.call(this, dt); },
  /** Por dónde alcanza un infectado al vagón: el punto más cercano de su costado. */
  flanco(b, q) { const [u, v] = this.enEd(b, q.x, q.z), p = this.deEd(b, cl(u, -b.lw / 2, b.lw / 2), cl(v, -b.ld / 2, b.ld / 2)); return { x: p[0], z: p[1] }; },
  /** De lejos van hacia el tren y, si está en marcha, hacia donde va a pasar. */
  thinkZed(q) {
    G.thinkZed.call(this, q); if (!q.hunt || q.hit || q.dead || q.d.bandit || q.busy > 0) return; const T = this.tren, va = T.v > 0.6; if (q.tgt && (!va || q.tgt.m) && q.tgt.D < 15) return; let b = null, bd = 1e9; for (const p of T.guia) { const d = hyp(p[0] - q.x, p[1] - q.z); if (d < bd) { bd = d; b = p; } } if (!b || bd < 1.2 || (!va && (bd > 48 || !this.nav.walk({ x: q.x, z: q.z }, { x: b[0], z: b[1] }, false)))) return; q.dx = (b[0] - q.x) / bd; q.dz = (b[1] - q.z) / bd;
  },
  // ---------- choques ----------
  arrolla(dt) {
    const T = this.tren, L = T.cars[0], S = Math.sin(L.s.yaw), K = Math.cos(L.s.yaw); if (T.v > 1.8) { const fx = L.s.x + S * 7.6, fz = L.s.z + K * 7.6; let n = 0; this.near(fx, fz, 2.5, (q) => { if (q.monta || q.d.bandit) return; if (q.d.heavy) { if ((q.tg || 0) > this.t) return; q.tg = this.t + 1.2; this.hitZed(q, 260 + T.v * 95, L.s, S * 9, K * 9); this.hurtSquad(L.s, null, 60); T.v *= 0.72; this.stage.shake += 0.4; this.sfx('slam', q.x, q.z); return; } if (n++ > 7) return; const l = rnd() < 0.5 ? 1 : -1; q.vx = S * T.v * 0.9 + K * l * 5; q.vz = K * T.v * 0.9 - S * l * 5; q.vy = 3 + rnd() * 3.5; q.crushed = true; this.hitZed(q, 60 + T.v * 45, L.s); q.crushed = false; if (!q.dead) { q.vy = 0; this.topple(q, 0.5); } this.sfx('crush', q.x, q.z); }); if (n) T.v *= 1 - Math.min(0.05, n * 0.006); }
    for (const c of T.cars) { const b = c.b, pin = c.k === 'pinchos' ? c.n : 0, h = b.ld / 2 + 0.2, w = ANCHO + 0.45; if (this.lejos(c.s.x, c.s.z) > 40) continue; this.near(c.s.x, c.s.z, 8.2, (q) => { if (q.monta || q.d.veh || q.dead) return; const [u, v] = this.enEd(b, q.x, q.z); if (Math.abs(v) > h || Math.abs(u) > w + (pin ? 0.5 : 0)) return; if (pin) q.hp -= 26 * pin * dt; if (Math.abs(u) > w) return; const p = this.deEd(b, (u < 0 ? -1 : 1) * (w + 0.02), v); q.x = p[0]; q.z = p[1]; if (T.v > 3 && !q.d.heavy) q.hp -= T.v * 7 * dt; if (q.hp <= 0) this.killZed(q, c.s); }); }
    for (const s of this.squads) if (!s.garrison && !s.tren && !s.carril && !s.veh) for (const c of T.cars) { if (hyp(s.x - c.s.x, s.z - c.s.z) > 16) continue; for (const m of s.members) { const [u, v] = this.enEd(c.b, m.x, m.z); if (Math.abs(v) < c.b.ld / 2 + 0.3 && Math.abs(u) < 2) { const p = this.deEd(c.b, u < 0 ? -2.05 : 2.05, v); m.x = p[0]; m.z = p[1]; } } if (T.v > 0.1) { const [u, v] = this.enEd(c.b, s.x, s.z); if (Math.abs(v) < c.b.ld / 2 + 0.3 && Math.abs(u) < 2.2) { const p = this.deEd(c.b, u < 0 ? -2.4 : 2.4, v); s.x = p[0]; s.z = p[1]; } } }
  },
  // ---------- tropa a bordo ----------
  /** Vagón que hay en un punto del suelo, contando que se señala con el ratón algo que está en alto. */
  vagonEn(x, z) { let b = null, bd = 1e9; for (const h of [0, 1.4, 2.8]) for (const c of this.tren.cars) { const [u, v] = this.enEd(c.b, x + h, z + h), d = Math.abs(u) + Math.max(0, Math.abs(v) - c.b.ld / 2) * 4; if (Math.abs(u) < 1.9 && Math.abs(v) < c.b.ld / 2 + 0.5 && d + h * 0.2 < bd) { bd = d + h * 0.2; b = c; } } return b; },
  libres(c) { let n = c.b.slots - c.b.squads.length; for (const s of this.squads) if (s.goBuilding === c.b && s.garrison !== c.b) n--; return c.s.alive && !c.sl ? n : 0; },
  /** Lleva una escuadra a un vagón: si ya va en el tren, cruza por los techos; si está abajo, va andando y trepa. */
  sube(s, c) { const b = c.b; if (s.veh) return false; if (s.garrison === b) return true; if (s.garrison?.car) { if (this.libres(c) < 1) return false; this.embarca(s, b); return true; } if (s.garrison) this.leave(s); if (this.libres(c) < 1) return false; s.attack = null; s.goBuilding = b; if (this.rectDist(b, s.x, s.z) < 3.6) { this.embarca(s, b); return true; } this.move(s, ...this.nav.free(...this.junto(c, s), 6)); return true; },
  todosArriba(L) { const T = this.tren; for (const s of L || this.fuera()) { if (s.veh) { const c = T.cars.find((q) => q.car === s); if (c) this.move(s, ...this.nav.free(...this.junto(c, s), 8, true)); s.vuelve = 1; continue; } if (s.goBuilding?.car && s.path.length) continue; const C = T.cars.filter((c) => this.libres(c) > 0).sort((a, b) => this.rectDist(a.b, s.x, s.z) - (a.k === 'tropa' ? 9 : 0) + (a.k === 'loco' ? 14 : 0) - this.rectDist(b.b, s.x, s.z) + (b.k === 'tropa' ? 9 : 0) - (b.k === 'loco' ? 14 : 0)); if (C[0]) this.sube(s, C[0]); } },
  /** Mientras se espera a que suban, se insiste a quien se haya quedado parado, y los vehículos se cargan solos. */
  seSuben(dt) {
    const T = this.tren; for (const c of T.cars) if (c.car?.alive && !c.car.carril && c.car.vuelve && T.v < 0.1 && this.rectDist(c.b, c.car.x, c.car.z) < 5.5) this.subeCoche(c);
    if ((T.ins = (T.ins || 0) - dt) > 0) return; T.ins = 1.5; this.relevo(1.5); for (const s of this.mias) if (s.goBuilding?.car && !s.garrison && !s.path.length) { if (!s.goBuilding.car.s.alive) s.goBuilding = null; else this.enter(s, s.goBuilding); } if (T.espera) this.todosArriba();
    if (T.v > 2) for (const s of this.fuera()) { const l = Math.min(...T.cars.map((c) => hyp(c.s.x - s.x, c.s.z - s.z))); if (l > 75) { s.sel = false; this.squads.splice(this.squads.indexOf(s), 1); if (s.obj) s.obj.visible = false; T.rez.push(s); this.emit('rezagada', s); } }
  },
  /** Quien se quedó en tierra aparece en la parada siguiente, en una dresina. */
  vuelvenRezagados() { const T = this.tren; if (!T.rez.length) return; const L = T.rez.splice(0); L.forEach((s, i) => { const p = this.nav.free(...this.delante(-34 - i * 5, 6), 12, s.veh); s.x = p[0]; s.z = p[1]; s.path = []; s.goBuilding = null; s.attack = null; if (s.obj) { s.obj.visible = true; if (s.fab) s.d = s.fab; } for (const m of s.members) { m.x = p[0] + rnd() * 3 - 1.5; m.z = p[1] + rnd() * 3 - 1.5; m.y = 0; m.post = m.way = null; } this.squads.push(s); }); this.emit('alcanzan', L.length); },
  embarca(s, b) {
    const c = b.car, T = this.tren, v = s.garrison; if (v) v.squads = v.squads.filter((q) => q !== s); s.garrison = b; b.squads.push(s); s.path = []; s.state = 'idle'; s.goBuilding = null; s.iba = false; for (const m of s.members) { if (!v?.car) { const [u, w] = this.enEd(b, m.x, m.z); m.ts = c.off - cl(w, -5, 5); m.tu = cl(u, -2.3, 2.3); m.y ||= 0; } m.post = m.way = null; m.cov = 0.35; m.vel = 0; if (m.st === 'down') { m.st = 'ok'; m.help = null; m.hp = Math.max(m.hp, m.maxHp * 0.3); } } this.sfx('garrison', b.x, b.z); this.emit('garrison', s, b);
  },
  /** Deja a la tropa ya en su sitio del vagón, sin verla trepar. */
  asienta(s) { const c = s.garrison.car; s.members.forEach((m, i) => { const [ts, tu] = this.asiento(s, c, i); m.ts = ts; m.tu = tu; m.y = this.piso(c, ts, tu); m.an.corta = true; }); this.aBordo(0); },
  asiento(s, c, i) { const n = s.members.length, k = c.b.squads.indexOf(s), P = Math.max(1, c.b.slots), o = def(c); if (c.k === 'loco') return [c.off + 5.2 - i * 0.9, i % 2 ? 0.55 : -0.55]; if (o.arma || c.k === 'grua') { const e = [4.7, -4.7, 3.7, -3.7][i % 4]; return [c.off - e, (i % 2 ? 1 : -1) * 0.85]; } const L = 9.2 / P, a = 4.6 - k * L; return [c.off - (a - (i + 0.5) * L / Math.max(n, 1)), (i % 2 ? 1 : -1) * 0.72]; },
  /** Altura a la que se pisa en ese punto del tren. */
  piso(c, ts, tu) { return pisoDe(c.k, def(c).abierto, c.off - ts, tu); },
  aBordo(dt) {
    const T = this.tren; for (const c of T.cars) for (const s of c.b.squads) {
      s.x = c.b.x; s.z = c.b.z; const g = c.g || 0; s.members.forEach((m, i) => {
        if (m.ts === undefined) { m.ts = c.off; m.tu = 0; } const [gs, gu] = this.asiento(s, c, i); let d = gs - m.ts; const sube = m.y < 0.9 * this.piso(c, gs, gu) && Math.abs(d) < 8 && Math.abs(m.tu) > 1; if (sube) d = 0; m.tw = Math.abs(d) > 0.3; const k = m.tw ? 4.5 * dt : 1.6 * dt; if (Math.abs(d) > 9 && m.ts > c.off + 60) m.ts = gs; m.ts += cl(d, -k, k); const e = this.carEn(m.ts), h = this.piso(e, m.ts, m.tu); m.y += cl(h - m.y, -5 * dt, (sube ? 3.3 : 5) * dt); if (!sube || m.y > h - 1.1) m.tu += cl((m.tw ? cl(m.tu, -0.5, 0.5) : gu) - m.tu, -2.4 * dt, 2.4 * dt);
        const q = via(T.s - m.ts), S = Math.sin(q[2]), K = Math.cos(q[2]); m.x = q[0] + K * m.tu; m.z = q[1] - S * m.tu; m.yaw += g; if (m.tw) m.yaw = turn(m.yaw, q[2] + (d > 0 ? Math.PI : 0), dt * 9); else if (!m.tgt && !s.targets.length) m.yaw = turn(m.yaw, q[2] + (m.tu < 0 ? -1.35 : 1.35), dt * 2.5); m.vx = m.vz = 0; this.lleva(m.an, S, K, dt);
      });
    }
  },
  /** Lo que el tren ha llevado a cada cuerpo: eso no son pasos suyos, y sin descontarlo «corren» en el sitio. */
  lleva(an, S, K, dt) { const v = this.tren.v * dt; an.lx = (an.lx || 0) + S * v; an.lz = (an.lz || 0) + K * v; },
  carEn(ts) { const C = this.tren.cars; let b = C[0], bd = 1e9; for (const c of C) { const d = Math.abs(c.off - ts); if (d < bd) { bd = d; b = c; } } return b; },
  pose(s, m, run, q, F, g, dt) { return G.pose.call(this, s, m, m.tw && s.garrison?.car ? 1 : run, q, F, g, dt); },
  enter(s, b) { if (!b.car) return G.enter.call(this, s, b); if (!b.car.s.alive || (b.squads.length >= b.slots && !b.squads.includes(s))) { s.goBuilding = null; return; } if (this.rectDist(b, s.x, s.z) < 4.6) return this.embarca(s, b); if (this.tren.v < 1.2) this.move(s, ...this.nav.free(...this.junto(b.car, s), 6)); },
  leave(s) {
    const b = s.garrison; if (!b?.car) return G.leave.call(this, s); b.squads = b.squads.filter((q) => q !== s); s.garrison = null; const H = this.hacia, e = H ? this.enEd(b, H.x, H.z)[0] : rnd() - 0.5, l = e < 0 ? -1 : 1, p = this.nav.free(...this.deEd(b, l * 3.6, (rnd() - 0.5) * 6), 10); s.x = p[0]; s.z = p[1]; s.members.forEach((m, i) => { const q = this.deEd(b, l * (2.5 + (i % 2) * 0.9), cl(b.car.off - m.ts, -5, 5)); m.x = q[0]; m.z = q[1]; m.tw = false; m.ts = undefined; m.vx = m.vz = 0; });
  },
  subeCoche(c) { const v = c.car; v.carril = c; v.vuelve = 0; v.path = []; v.state = 'idle'; v.v = 0; v.attack = null; v.d = { ...v.fab, fixed: true, turn: v.fab.turn || 5, muzzle: [v.fab.muzzle[0], v.fab.muzzle[1] + SUELO] }; v.x = c.s.x; v.z = c.s.z; },
  bajaCoche(v, x, z) { const c = v.carril, [u] = this.enEd(c.b, x, z), p = this.nav.free(...this.deEd(c.b, u < 0 ? -5.4 : 5.4, 0), 12, true); v.carril = null; v.d = v.fab; v.x = p[0]; v.z = p[1]; v.sus = null; this.fx.dust(p[0], p[1], 8, 1.6); this.sfx('thud', p[0], p[1]); },
  order(list, x, z, o = {}) {
    const T = this.tren, c = o.suelo ? null : this.vagonEn(x, z), L = list.filter((s) => s.alive && !s.d.npc); if (c) { const inf = L.filter((s) => !s.veh); let n = 0; const C = [c, ...T.cars.filter((q) => q !== c).sort((a, b) => Math.abs(a.off - c.off) - Math.abs(b.off - c.off))]; for (const s of inf) { if (s.garrison === c.b) { n++; continue; } const q = C.find((e) => this.libres(e) > 0); if (q && this.sube(s, q)) n++; } for (const s of L) if (s.veh && s.fab && !s.carril) { this.todosArriba([s]); n++; } if (!n && inf.length) this.emit('deny', 'No cabe nadie más'); if (n) this.emit('order', 'garrison', x, z, L); return n ? 'garrison' : null; }
    let F = L; if (T.v > 0.4) { F = L.filter((s) => !s.garrison?.car && !s.carril); if (!F.length) { this.emit('deny', 'Para el tren para bajar'); return null; } } if (T.espera) T.espera = 0; for (const s of F) if (s.carril) this.bajaCoche(s, x, z); this.hacia = { x, z }; const k = G.order.call(this, F, x, z, o); this.hacia = null; return k;
  },
  // ---------- golpes ----------
  /** Metal contra uñas: los infectados corrientes le hacen poco al acero; los brutos y las balas, más. */
  golpeaVagon(c, k, q) { const T = this.tren, B = T.B; if (B?.estalla && this.t > (c.rea || 0) && q) { c.rea = this.t + 9; this.mia = 1; this.explode(q.x, q.z, 3.6, 170, { small: 0.5, ff: 0, by: c.s }); this.mia = 0; } if (B?.espina && q) this.hitZed(q, 34, c.s); this.hurtSquad(c.s, null, k * (q && !q.d.heavy ? RED_VEH : 0.8)); },
  strike(q, T) {
    const c = T.g?.car || T.s?.tren; if (!c) return G.strike.call(this, q, T); const k = q.d.dmg * (q.fza || 1) * (0.8 + rnd() * 0.4); this.sfx('thud', q.x, q.z, { v: 0.35 }); if (q.d.heavy) { this.stage.shake += this.ve(q.x, q.z) ? 0.12 : 0; this.sfx('slam', q.x, q.z); } this.golpeaVagon(c, k, q); if (q.dead || q.d.heavy || q.crawl || q.d.gas) return; const B = this.tren.B; let n = 0; for (const o of this.zeds) if (o.monta && !o.dead) n++; if (n < 8 + this.wave && c.k !== 'pinchos' && c.k !== 'fuego' && rnd() < 0.3 * (B?.trepa ?? 1.15)) { const [u, v] = this.enEd(c.b, q.x, q.z); if (Math.abs(u) > 0.9) { q.monta = { ts: c.off - cl(v, -5, 5), tu: u < 0 ? -1.75 : 1.75, sube: 1, cd: 0.6 }; this.emit('monta', c); } }
  },
  damageBuilding(b, k, o) { if (b.car) return this.golpeaVagon(b.car, k * 0.5, null); return G.damageBuilding.call(this, b, k, o); },
  hurtSquad(s, m, d, e) { if (this.mia && (s.tren || s.garrison?.car || s.carril)) return; if (this.mia) d *= 0.3; if (s.tren) { const B = this.tren.B; d *= 1 - (B?.red || 0); if (this.dificil) d *= s.tren.k === 'loco' ? 0.7 * Math.sqrt(this.dificil) /* va delante y sola: en difícil ya la muerden más */ : this.dificil; } else if (s.d.npc) d *= s.espera ? 0.12 : 0.6; /* que dé tiempo a llegar hasta quien espera ayuda */ else d *= s.garrison?.car ? 0.55 : 0.72; G.hurtSquad.call(this, s, m, d, e); },
  explode(x, z, r, dmg, o = {}) { const v = this.mia; if (o.by || o.arty) this.mia = 1; const k = G.explode.call(this, x, z, r, dmg, o); this.mia = v; return k; },
  killZed(q, s, b) { if (q.dead) return; const a = this.supply; if (q.monta) { const [, , y] = via(this.tren.s - q.monta.ts), l = q.monta.tu < 0 ? -1 : 1; q.vx = Math.cos(y) * l * 4; q.vz = -Math.sin(y) * l * 4; q.vy = 1.5; } G.killZed.call(this, q, s, b); if (q.dead) this.supply = a + (this.over ? 0 : (q.d.veh ? 26 : q.d.heavy ? 14 : q.d.bandit ? 3 : 0.3) * (this.tren.botin || 1) ** 0.5); },
  /** Un vagón destrozado se queda en la vía; los que iban encima pasan al de al lado. */
  wreck(s) {
    const c = s.tren; if (!c) { if (s.fab) { const p = this.tren.cars.find((q) => q.car === s); if (p) p.car = null; s.carril = null; } return G.wreck.call(this, s); } const T = this.tren, i = T.cars.indexOf(c); if (c.k === 'loco') { s.hp = 1; if (!this.over) { this.explode(s.x, s.z, 9, 0, { huge: 0.5, by: s }); this.finish(false); } return; }
    s.alive = false; this.squads.splice(this.squads.indexOf(s), 1); this.nav.clear(5000 + s.id); T.cars.splice(i, 1); const v = T.cars[i] || T.cars[i - 1]; for (const q of [...c.b.squads]) { const w = this.libres(v) > 0 ? v : T.cars.find((e) => this.libres(e) > 0); if (w) this.embarca(q, w.b); else { this.leave(q); } } c.b.alive = false; if (c.car?.alive) { if (c.car.carril) { c.car.carril = null; c.car.d = c.car.fab; G.wreck.call(this, c.car); } } for (const d of c.dr || []) this.scene.remove(d.o);
    const gordo = c.k === 'cisterna' || c.k === 'polvorin'; this.explode(s.x, s.z, gordo ? 13 : 6, gordo ? 420 : 90, { medium: gordo ? 1.2 : 0.8, fuel: true, by: s }); if (gordo) for (const o of [T.cars[i - 1], T.cars[i]]) if (o) this.hurtSquad(o.s, null, 420); this.fx.burn(s.x, s.z, 30, 2.2, 0.9); c.casco.material = c.casco.material.clone(); c.casco.material.color?.setScalar(0.16); if (s.turret) c.obj.remove(s.turret); const n = this.nav, sa = Math.sin(s.yaw), ca = Math.cos(s.yaw), l = rnd() < 0.5 ? -3.6 : 3.6; c.obj.position.set(s.x + ca * l, -0.1, s.z - sa * l); c.obj.rotation.set(0.04, s.yaw + 0.12, l > 0 ? -0.5 : 0.5, 'YXZ'); this.after(70, () => this.scene.remove(c.obj)); this.stats.lost++; for (const e of [...T.ev]) if (e.car === c) this.cierraEv(e, false); this.calculaTren(); if (T.nv) this.fueraNav(true); this.emit('vagon', c);
  },
  // ---------- infectados sobre el tren ----------
  stepZed(q, dt) { if (!q.monta) return G.stepZed.call(this, q, dt); this.stepMonta(q, dt); },
  stepMonta(q, dt) {
    const T = this.tren, M = q.monta; q.fl = Math.max(0, q.fl - dt * 5); if (q.burn > 0) { q.burn -= dt; q.hp -= 17 * dt; } if (T.niv('genera') > 2) q.hp -= 55 * dt; if (q.hp <= 0) return this.killZed(q); const c = this.carEn(M.ts), alto = this.piso(c, M.ts, M.tu); q.c0 = c; if (c.k === 'pinchos') q.hp -= 60 * c.n * dt; const v = via(T.s - M.ts), S = Math.sin(v[2]), K = Math.cos(v[2]); this.lleva(q.an, S, K, dt);
    if (M.sube) { q.y += dt * 1.9; q.yaw = v[2] + (M.tu < 0 ? Math.PI / 2 : -Math.PI / 2); if (q.an.clip !== 'attack' || q.an.done) q.an.play('attack', true); if (q.y >= alto) { q.y = alto; M.sube = 0; } else if (q.y > alto - 0.7) M.tu *= 0.9; if (T.v > 8 && rnd() < dt * 0.12) { q.monta = null; this.topple(q, 0.8); q.y = 0; } }
    else {
      q.y += cl(alto - q.y, -6 * dt, 3 * dt); let b = null, bd = 1e9; for (const k of T.cars) if (Math.abs(k.off - M.ts) < 40) for (const s of k.b.squads) for (const m of s.members) { const d = Math.abs(m.ts - M.ts) + Math.abs(m.tu - M.tu) * 0.3; if (d < bd) { bd = d; b = [s, m]; } } M.cd -= dt; M.tu += cl((b && bd < 3 ? b[1].tu : 0) - M.tu, -1.2 * dt, 1.2 * dt); q.tgt = b ? { m: b[1], s: b[0], x: b[1].x, z: b[1].z, D: bd } : null;
      if (b && bd < 1.2) { const l = b[1].ts - M.ts; q.yaw = turn(q.yaw, v[2] + (l > 0 ? Math.PI : 0), dt * 8); if (M.cd <= 0) { M.cd = q.d.cd * 1.1; q.an.play('attack', true); this.after(0.35, () => { if (!q.dead && !b[1].dead && b[0].alive) { this.hurtSquad(b[0], b[1], q.d.dmg * 1.1); this.sfx('bite', q.x, q.z, { v: 0.5 }); } }); } }
      else { const l = b ? Math.sign(b[1].ts - M.ts) : M.ts > 3 ? -1 : 0; if (l) { M.ts += l * Math.min(q.sp, 3) * 0.8 * dt; q.yaw = turn(q.yaw, v[2] + (l > 0 ? Math.PI : 0), dt * 7); q.an.play(q.d.clip); } else { if (q.an.clip !== 'attack' || q.an.done) q.an.play('attack', true); if (M.cd <= 0) { M.cd = 1.2; this.golpeaVagon(c, q.d.dmg * 3, null); } } if (!b && M.cd <= 0) { M.cd = 1.5; this.golpeaVagon(c, q.d.dmg * 1.6, null); } }
    }
    q.x = v[0] + K * M.tu; q.z = v[1] - S * M.tu; q.kx = q.kz = 0; q.an.step(dt); const m = Math.max(...T.cars.map((e) => e.off)) + 5.4; if (M.ts > m) M.ts = m;
  },
  topple(q, k) { if (q.monta) { q.monta = null; q.y = 0; } return G.topple.call(this, q, k); },
  // ---------- lo que hace cada vagón ----------
  sirve(dt) {
    const T = this.tren, en = T.est === 'estacion', tal = T.cars.reduce((a, c) => a + (c.k === 'taller' ? c.n : 0), 0), med = T.niv('medico'), agua = T.niv('agua'); let come = 0;
    for (const c of T.cars) {
      const s = c.s; if (s.hp < s.maxHp && !c.fuego) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * dt * ((en ? 0.03 : 0) + tal * 0.0022 + 0.0004)); if (c.fuego > 0) { const g = c.b.squads.length, k = g * 0.05 + agua * 0.045 - 0.012; c.fuego = cl(c.fuego - k * dt, 0, 1); this.hurtSquad(s, null, s.maxHp * 0.0065 * c.fuego * dt * 2); if (rnd() < dt * 14 * (0.4 + c.fuego)) { const v = rnd() * 9 - 4.5, p = this.deEd(c.b, rnd() * 2 - 1, v); this.fx.flame(p[0], 1.6 + rnd() * 1.8, p[1], { s0: 1, s1: 2.6, life: 0.6, vy: 2.4 }); this.fx.puff(p[0], 4, p[1], { r: 0.12, g: 0.12, b: 0.12, s0: 1, s1: 5, life: 2, al: 0.4, vy: 3 }); } if (!s.alive) return; }
      if (c.k === 'huerto') T.comida = Math.min(T.capComida, T.comida + dt * 0.045 * c.n * (agua ? 1.4 : 1) * (en ? 0.3 : 1)); if (c.k === 'fuego') this.quemaLados(c, dt); if (c.k === 'drones') this.vuelan(c, dt); if (s.d.arty && s.reload <= 0 && s.state !== 'deploy' && (c.mt = (c.mt || 0) - dt) <= 0) { c.mt = 0.8; const g = this.grupo(s, s.d.min, 95, 7); if (g) this.fire(s, g.x, g.z); }
    }
    for (const s of this.mias) if (!s.veh) come += s.members.length; come += T.gente * 0.35; if (!en) T.comida = Math.max(0, T.comida - come * dt * 0.0042 / (1 + T.niv('cocina'))); T.hambre = T.comida <= 0; if (T.hambre && !T.avisaH) { T.avisaH = 1; this.emit('hambre'); } if (T.comida > 6) T.avisaH = 0;
    if (med) for (const c of T.cars) for (const s of c.b.squads) for (const m of s.members) { m.hp = Math.min(m.maxHp, m.hp + dt * 2.2 * med); if (m.fiebre) m.fiebre = Math.max(0, m.fiebre - dt * med * 2); }
    if (T.niv('mando') > 2 && T.est === 'marcha' && T.v > 2 && (T.aire = (T.aire ?? 25) - dt) <= 0) { const g = this.grupo(T.cars[0].s, 22, 80, 13); T.aire = g ? 75 : 3; if (g) { this.powers.air = 0; G.power.call(this, 'air', g.x, g.z); } }
  },
  /** El grupo más apretado de infectados entre dos distancias. */
  grupo(s, a, b, min) { let q = null, n = min - 1; for (let i = 0; i < 16 && this.zeds.length; i++) { const z = pick(this.zeds), d = hyp(z.x - s.x, z.z - s.z); if (z.dead || z.monta || !z.hunt || d < a || d > b) continue; const k = this.count(z.x, z.z, 6) + (z.d.heavy ? 5 : 0); if (k > n) { n = k; q = z; } } return q; },
  quemaLados(c, dt) { c.fc = (c.fc || 0) - dt; if (c.fc > 0) return; c.fc = 1 / 6; const s = c.s, R = s.d.range; for (const l of [-1, 1]) { let b = null, bd = R; this.near(s.x, s.z, R, (q) => { if (q.monta) return; const [u, v] = this.enEd(c.b, q.x, q.z); if (u * l < 1 || Math.abs(v) > R) return; const d = hyp(q.x - s.x, q.z - s.z); if (d < bd) { bd = d; b = q; } }); if (!b) continue; const p = this.deEd(c.b, l * 1.7, 0); this.flameShot(s, { x: p[0], z: p[1], y: 0.9 }, Math.atan2(b.x - p[0], b.z - p[1])); } },
  vuelan(c, dt) { const T = this.tren, F = this.fuera(); for (const d of c.dr) { const w = F.length ? F[d.i % F.length] : c.s, a = this.t * 0.55 + d.i * TAU / c.dr.length, X = w.x + Math.sin(a) * 9, Z = w.z + Math.cos(a) * 9, k = Math.min(1, dt * 1.8); d.x += (X - d.x) * k + (F.length ? 0 : Math.sin(c.s.yaw) * T.v * dt * (1 - k)); d.z += (Z - d.z) * k + (F.length ? 0 : Math.cos(c.s.yaw) * T.v * dt * (1 - k)); d.y += (8.5 + Math.sin(this.t * 1.7 + d.i) * 0.5 - d.y) * k; d.cd -= dt; if (!d.q || d.q.dead || hyp(d.q.x - d.x, d.q.z - d.z) > 30) { d.q = null; let bd = 27; this.near(d.x, d.z, 27, (q, e) => { const D = Math.sqrt(e); if (D < bd) { bd = D; d.q = q; } }); } const yaw = d.q ? Math.atan2(d.q.x - d.x, d.q.z - d.z) : a + 1.57; d.o.position.set(d.x, d.y, d.z); d.o.rotation.set(0.12, yaw, 0, 'YXZ'); if (d.q && d.cd <= 0) { d.cd = 0.2; this.shoot(c.s, null, d.q, d.x, d.y - 0.3, d.z, 0.12); this.sfx('mg', d.x, d.z, { v: 0.35 }); } } },
  /** A bordo o al lado del tren se curan y llegan relevos, mientras haya comida. */
  reinforce(s, dt) {
    if (s.d.npc || s.d.civil) return; const T = this.tren; s.safe = !!s.garrison?.car; if (!s.safe && !(T.est === 'estacion' && T.cars.some((c) => this.rectDist(c.b, s.x, s.z) < 30))) { s.regen = 0; return; } if (T.hambre) return; for (const m of s.members) if (m.st === 'ok') m.hp = Math.min(m.maxHp, m.hp + 2 * dt); if (s.members.length >= s.d.n || s.hurt > 0) { s.regen = 0; return; } s.regen += dt / (T.est === 'estacion' ? 3 : T.niv('tropa') > 1 ? 9 : 18); if (s.regen < 1 || T.comida < 2) return; s.regen = 0; T.comida -= 2; const U = new Set(s.members.map((m) => m.i)); let i = 0; while (U.has(i)) i++; this.addMember(s, i); const m = s.members.at(-1); if (s.garrison) { m.ts = s.garrison.car.off; m.tu = 0; m.y = s.garrison.h; }
  },
  // ---------- compras ----------
  precioMotor() { return MOTOR[this.tren.cars[0].n]?.c || 0; },
  precio(k) { const n = this.tren.cars.filter((c) => c.k === k).length; return Math.round(VAGONES[k].c * (1 + 0.35 * n) / 5) * 5; },
  precioNivel(c) { return c.k === 'loco' ? this.precioMotor() : c.n > 2 ? 0 : Math.round(VAGONES[c.k].c * SUBIR[c.n] / 5) * 5; },
  /** Por qué no se puede comprar un vagón, o vacío si se puede. */
  pega(k) { const T = this.tren, D = VAGONES[k]; if (T.tot < D.e) return D.e > 1 ? `Libera ${D.e} estaciones` : 'Libera una estación'; if (T.cars.filter((c) => c.k === k).length >= D.max) return 'Ya llevas el máximo'; if (T.cars.length - 1 >= T.tira) return 'La locomotora no puede con más'; if (this.supply < this.precio(k)) return 'Falta chatarra'; return ''; },
  compra(k) { const e = this.pega(k); if (e) return this.emit('deny', e), false; this.supply -= this.precio(k); this.engancha(k); this.sfx('build', this.tren.cars.at(-1).s.x, this.tren.cars.at(-1).s.z); this.emit('compra', k); return true; },
  mejora(i) { const c = this.tren.cars[i], p = this.precioNivel(c); if (!p) return false; if (this.supply < p) return this.emit('deny', 'Falta chatarra'), false; this.supply -= p; c.n++; this.calculaTren(); this.viste(c); c.s.hp = c.s.maxHp; this.sfx('build', c.s.x, c.s.z); this.emit('compra', c.k, c.n); return true; },
  mueve(i, d) { const C = this.tren.cars, j = i + d; if (i < 1 || j < 1 || j >= C.length) return false; [C[i], C[j]] = [C[j], C[i]]; this.recoloca(); return true; },
  vende(i) { const T = this.tren, c = T.cars[i]; if (!c || i < 1 || T.cars.length < 3) return false; const o = T.cars[i - 1] || T.cars[i + 1]; T.cars.splice(i, 1); for (const s of [...c.b.squads]) { const w = T.cars.find((e) => this.libres(e) > 0); if (w) this.embarca(s, w.b); else this.leave(s); } this.squads.splice(this.squads.indexOf(c.s), 1); c.s.alive = false; this.nav.clear(5000 + c.s.id); this.scene.remove(c.obj); if (c.car?.alive) { this.dropSquad(c.car); this.scene.remove(c.car.obj); } for (const d of c.dr || []) this.scene.remove(d.o); this.supply += Math.round(VAGONES[c.k].c * 0.5 * c.n * (c.s.hp / c.s.maxHp)); this.recoloca(); void o; return true; },
  recoloca() { const T = this.tren; this.coloca(0, true); this.calculaTren(); for (const c of T.cars) for (const s of c.b.squads) if (s.members[0]?.ts !== undefined) this.asienta(s); if (T.v < 0.05) this.fueraNav(true); },
  /** Fabrica un blindaje (si es la primera vez) y viste con él todo el tren. */
  blinda(id) { const T = this.tren, B = BLINDAJES[id - 1]; if (id && !T.armas.includes(id)) { if (T.tot < B.e) return this.emit('deny', `Libera ${B.e} estaciones`), false; if (this.supply < B.c) return this.emit('deny', 'Falta chatarra'), false; this.supply -= B.c; T.armas.push(id); } T.arm = id; this.calculaTren(); for (const c of T.cars) this.viste(c); this.sfx('build', T.cars[0].s.x, T.cars[0].s.z); this.emit('blinda', id); return true; },
  contrata(t) { const T = this.tren, D = TROPA_TREN.find((q) => q.id === t), c = this.precioTropa(t); if (T.tot < D.e) return this.emit('deny', `Libera ${D.e} estaciones`), false; if (this.mias.filter((s) => !s.fab).length >= T.cupo) return this.emit('deny', 'No cabe más tropa: falta un vagón de tropa'), false; if (this.supply < c) return this.emit('deny', 'Falta chatarra'), false; this.supply -= c; const P = this.paradas[T.en], s = this.squad(t, P.at.x + rnd() * 6 - 3, P.at.z + rnd() * 6 - 3); if (T.niv('litera') > 2) this.promote(s, true); this.todosArriba([s]); this.emit('ready', s); return true; },
  precioTropa(t) { return Math.round(TROPA_TREN.find((q) => q.id === t).c * (1 + 0.12 * this.mias.filter((s) => s.type === t).length) / 5) * 5; },
  despide(s) { if (!s.alive || s.d.npc || s.fab || this.mias.length < 2) return false; this.supply += Math.round(this.precioTropa(s.type) * 0.4); this.dropSquad(s); return true; },
  /** Llena los depósitos: 1 de chatarra por cada 2 de combustible o por cada unidad de comida. */
  reposta(q) { const T = this.tren, f = q === 'fuel', cap = f ? T.capFuel : T.capComida, falta = cap - (f ? T.fuel : T.comida), n = Math.min(falta, this.supply * (f ? 2 : 1), f ? 60 : 25); if (n < 1) return this.emit('deny', falta < 1 ? 'Ya está lleno' : 'Falta chatarra'), false; this.supply -= n / (f ? 2 : 1); T[f ? 'fuel' : 'comida'] += n; this.sfx('crate', T.cars[0].s.x, T.cars[0].s.z); return true; },
  // ---------- final, guardar y volver ----------
  finish(win) { if (this.over) return; this.over = win ? 'win' : 'lose'; const T = this.tren; T.v = 0; this.medals = Math.max(1, Math.round(T.tot * 0.7 + this.stats.kills / 400)); this.sfx(win ? 'win' : 'lose'); this.after(3.2, () => this.emit('end', win)); },
  porDonde() { return null; },
  guardaTren() {
    const T = this.tren, r = (v) => Math.round(v * 10) / 10; return { modo: 'tren', dif: this.diffId, t: r(this.t), wave: this.wave, supply: Math.floor(this.supply), stats: this.stats, hq: [1, 1], tren: { en: T.en, lib: T.lib, vuelta: T.vuelta, tot: T.tot, comida: r(T.comida), fuel: r(T.fuel), arm: T.arm, armas: T.armas, gente: T.gente, lab: Math.round(T.lab * 1000) / 1000, km: Math.round(T.km), res: T.resueltos, hist: T.hist.slice(-40), cars: T.cars.map((c) => [c.k, c.n, Math.round(c.s.hp / c.s.maxHp * 100) / 100]) },
      squads: this.mias.concat(T.rez).filter((s) => !s.fab).map((s) => [s.type, s.garrison?.car ? T.cars.indexOf(s.garrison.car) : -1, s.rank, s.kills, s.members.length]) };
  },
  cargaTren(sv) {
    const T = this.tren, d = sv.tren; Object.assign(this, { t: sv.t, wave: sv.wave, supply: sv.supply }); Object.assign(this.stats, sv.stats); Object.assign(T, { en: d.en, sig: (d.en + 1) % PARADAS.length, lib: [...d.lib], vuelta: d.vuelta, tot: d.tot, arm: d.arm, armas: [...d.armas], gente: d.gente, lab: d.lab, km: d.km, resueltos: d.res || 0, hist: d.hist || [], s: PARADAS[d.en][1] + ADELANTE });
    for (const [k, n] of d.cars) this.engancha(k, n, true); this.coloca(0, true); this.calculaTren(); d.cars.forEach(([, , f], i) => { const s = T.cars[i].s; s.hp = s.maxHp * f; }); T.comida = d.comida; T.fuel = d.fuel; for (const [t, i, rank, kills, n] of sv.squads) { const c = T.cars[i] && this.libres(T.cars[i]) > 0 ? T.cars[i] : T.cars.find((e) => this.libres(e) > 0), s = this.squad(t, T.cars[0].s.x, T.cars[0].s.z); while (s.rank < rank) this.promote(s, true); s.kills = kills; while (s.members.length > Math.max(1, n)) s.members.pop(); if (c) { this.embarca(s, c.b); this.asienta(s); } }
    this.fueraNav(true); this.computeFlow(); this.nav.work(400); this.puntos = [...(sv.previos || []), ...(sv.punto ? [sv] : [])]; if (!this.puntos.length) this.apunta();
  },
};
/** De dónde sale la oleada siguiente de una estación: alguno de los lados, nunca encima del tren. */
function P0(g, O) { const P = g.paradas[O.e], a = P.a + pick([0, Math.PI, 0.9, -0.9, Math.PI + 0.9, Math.PI - 0.9]), d = 62 + rnd() * 12; return [P.x + Math.sin(a) * d + P.nx * 14, P.z + Math.cos(a) * d + P.nz * 14]; }
/** Convierte una partida recién creada en un viaje en tren. */
export function tren(g, o) { Object.defineProperties(g, Object.getOwnPropertyDescriptors(Eventos)); Object.defineProperties(g, Object.getOwnPropertyDescriptors(Tren)); g.dificil = { easy: 0.7, normal: 1.1, hard: 1.7 }[g.diffId] || 1; g.monta(o); return g; }
