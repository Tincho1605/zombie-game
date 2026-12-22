// El mundo: el pueblo en el centro y, alrededor, el desierto con el cuartel, los campamentos de bandidos, aldeas y carreteras.
import { FieldPool, mesh } from '../engine/assets.js';
import { Nav } from './nav.js';

export const FOOT = { // ancho, fondo, altura de azotea, vida, plazas
  apt_a: [26, 12, 15.6, 3600, 2, 'apt_a_ruin'], apt_b: [22.5, 11.5, 18.6, 3800, 2, 'apt_b_ruin'], house_a: [11.6, 9.6, 6.3, 1300, 1, 'house_a_ruin'], house_b: [9.6, 8.6, 3.2, 1000, 1, 'house_b_ruin'],
  hut: [5.2, 4.2, 0, 300, 0, null], bunker: [16, 14, 0, 4200, 0, null], hospital: [8, 15, 0, 1e9, 0, null], fuel: [15, 12, 0, 1e9, 0, null], barracks: [9, 16, 0, 1e9, 0, null], radio: [12, 6, 0, 1e9, 0, null],
  shack: [7.4, 5.4, 0, 700, 0, null], watchtower: [3.6, 3.6, 0, 520, 0, null], miltent: [6, 9, 0, 1e9, 0, null], cont_1: [2.4, 6, 0, 1400, 0, null], cont_2: [2.4, 6, 0, 1400, 0, null], pumpjack: [3.4, 9, 0, 1e9, 0, null], tank: [7, 7, 0, 1e9, 0, null], windmill: [2.4, 2.4, 0, 500, 0, null],
};
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const SECTORS = [
  { id: 'mercado', name: 'Mercado', x: 30, z: 68, r: 11, income: 1.9, gives: 'Más suministros' },
  { id: 'hospital', name: 'Hospital de campaña', x: -46, z: 98, r: 11, income: 0.8, gives: 'Médicos · cura a quien esté cerca' },
  { id: 'deposito', name: 'Depósito de combustible', x: 92, z: 6, r: 12, income: 1, gives: 'Blindados y lanzacohetes' },
  { id: 'cuartel', name: 'Armería', x: -58, z: 22, r: 11, income: 0.8, gives: 'Tiradores y lanzallamas' },
  { id: 'radio', name: 'Antena de radio', x: 22, z: -52, r: 11, income: 0.8, gives: 'Bombardeo aéreo' },
  { id: 'control', name: 'Puesto de control', x: 206, z: 12, r: 12, income: 0.8, gives: 'Más escolta para los convoyes' },
  { id: 'granja', name: 'Granja', x: 34, z: 240, r: 13, income: 1.2, gives: 'Las reservas de la base duran más' },
  { id: 'pozos', name: 'Pozos de petróleo', x: -196, z: 84, r: 14, income: 2.8, gives: 'Muchos más suministros' },
];
export const NESTS = [{ x: -112, z: -30, name: 'Nido oeste' }, { x: 92, z: -106, name: 'Nido norte' }, { x: -146, z: 186, name: 'Nido sur' }, { x: -212, z: -196, name: 'Colmena madre' }];
/** Campamentos de bandidos: de aquí salen los asaltos a la base y las emboscadas a los convoyes. */
export const CAMPS = [{ x: 168, z: -52, name: 'El Desguace' }, { x: 196, z: 236, name: 'La Cantera' }, { x: -58, z: 236, name: 'Los Cuervos' }];
export const FORT = { x: 236, z: -206, name: 'Cuartel Centinela' };
/** Carreteras del cuartel a la base. */
export const ROUTES = [
  { name: 'la carretera del este', pts: [[236, -178], [234, -130], [220, -84], [208, -40], [206, 12], [198, 56], [166, 82], [140, 92], [122, 92]] },
  { name: 'la pista del sur', pts: [[236, -178], [252, -120], [264, -50], [262, 40], [250, 120], [214, 176], [164, 182], [138, 150], [134, 114], [122, 98]] },
];
export const HQ = { x: 104, z: 100 };

export class GameMap {
  constructor(stage, ground, seed = 11) {
    this.stage = stage; this.scene = stage.scene; this.ground = ground; this.nav = new Nav(); this.R = rng(seed); this.buildings = []; this.walls = []; this.props = []; this.roads = []; this.way = []; this.view = {};
    const P = (n, max, cast) => new FieldPool(this.scene, n, max, cast);
    this.pool = { wall_1: P('wall_1', 620), wall_2: P('wall_2', 620), wall_broken: P('wall_broken', 900), trench: P('trench', 40), palm_1: P('palm_1', 220), palm_2: P('palm_2', 220), palm_3: P('palm_3', 220), bush: P('bush', 620, false), stall_1: P('stall_1', 12), stall_2: P('stall_2', 12), stall_3: P('stall_3', 12), car_1: P('car_1', 24), car_2: P('car_2', 24), car_3: P('car_3', 24), car_wreck: P('car_wreck', 110), barrel: P('barrel', 110), crate: P('crate', 80), sandbags: P('sandbags', 90), pole: P('pole', 90), lamp: P('lamp', 30), rocks: P('rocks', 460), flag: P('flag', 14), hut: P('hut', 30), scrapwall: P('scrapwall', 140), hesco: P('hesco', 90), campfire: P('campfire', 8), mesa_1: P('mesa_1', 60), mesa_2: P('mesa_2', 60), mesa_3: P('mesa_3', 90) };
    this.build();
  }
  building(type, x, z, ry = 0) {
    const [w, d, h, hp, slots, ruin] = FOOT[type], t = Math.abs(Math.round(ry / (Math.PI / 2))) % 2, W = t ? d : w, D = t ? w : d, id = this.buildings.length, m = mesh(type);
    m.position.set(x, 0, z); m.rotation.y = ry; this.scene.add(m); m.matrixAutoUpdate = false; m.updateMatrix();
    const b = { id, type, x, z, ry, w: W, d: D, h, hp, maxHp: hp, slots, squads: [], ruin, mesh: m, alive: true, building: true }; this.buildings.push(b); this.nav.rect(x, z, W, D, 1, true, id); this.ground.blob(x, z, Math.max(W, D) * 0.75, 'rgb(0,60,0)'); return b;
  }
  wall(x, z, ry) {
    const k = this.R() < 0.5 ? 'wall_1' : 'wall_2', broken = this.R() < 0.07, id = 1000 + this.walls.length, i = this.pool[broken ? 'wall_broken' : k].add(x, z, ry), w = { id, k, i, x, z, ry, hp: 160, alive: !broken, wall: true }; this.walls.push(w);
    if (!broken) { const v = Math.abs(Math.sin(ry)) > 0.5; this.nav.rect(x, z, v ? 1.4 : 4, v ? 4 : 1.4, 2, false, id); }
  }
  /** Recinto amurallado con accesos; gates: [lado(n,s,e,o), posición 0..1] */
  compound(x0, z0, x1, z1, gates) {
    const G = (s, t) => gates.some(([a, p]) => a === s && Math.abs(t - p) < 0.5), nx = Math.round((x1 - x0) / 4), nz = Math.round((z1 - z0) / 4);
    for (let i = 0; i < nx; i++) { const x = x0 + 2 + i * 4; if (!gates.some(([a, p]) => a === 'n' && i === p)) this.wall(x, z0, 0); if (!gates.some(([a, p]) => a === 's' && i === p)) this.wall(x, z1, 0); }
    for (let i = 0; i < nz; i++) { const z = z0 + 2 + i * 4; if (!gates.some(([a, p]) => a === 'o' && i === p)) this.wall(x0, z, Math.PI / 2); if (!gates.some(([a, p]) => a === 'e' && i === p)) this.wall(x1, z, Math.PI / 2); }
  }
  /** Traza una carretera y la recuerda para el minimapa y para no poner nada encima. */
  road(pts, w) { this.roads.push({ pts, w }); this.way.push(...this.ground.road(pts, w, this.R)); }
  onRoad(x, z, d) { return this.way.some((p) => Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d); }
  /** Valla de un material sobre un rectángulo, con huecos; bloquea el paso y no se puede derribar a mano. */
  fence(k, x0, z0, x1, z1, gaps) { const run = (ax, az, bx, bz, ry) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / 4); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (gaps.some((g) => Math.hypot(g[0] - x, g[1] - z) < g[2])) continue; this.prop(k, x, z, ry, 1, [4, 1.6]); } }; run(x0, z0, x1, z0, 0); run(x0, z1, x1, z1, Math.PI); run(x0, z0, x0, z1, Math.PI / 2); run(x1, z0, x1, z1, -Math.PI / 2); }
  mesa(k, x, z, ry, s) { const R = [0, 9, 6.5, 4.5][k] * s, id = 300 + (this.mesas = (this.mesas || 0) + 1); this.pool['mesa_' + k].add(x, z, ry, s); const c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)), L = k === 2 ? 1.5 : 1, a = R * (1 + (L - 1) * c), b = R * (1 + (L - 1) * n); this.nav.rect(x, z, a * 1.9, b * 1.2, 1, true, id); this.nav.rect(x, z, a * 1.2, b * 1.9, 1, true, id); this.ground.blob(x, z, Math.max(a, b) * 1.7, 'rgb(0,50,0)'); }
  cull(st) { const v = this.view, x = st.target.x, z = st.target.z, r = st.reach + 16, move = !v.r || Math.hypot(v.x - x, v.z - z) > 7 || Math.abs(v.r - r) > 5; if (move) Object.assign(v, { x, z, r }); for (const k in this.pool) { const p = this.pool[k]; if (move || p.dirty) p.cull(v.x, v.z, v.r + 8); } }
  palms(x0, z0, x1, z1, n) { for (let i = 0; i < n; i++) { const x = x0 + this.R() * (x1 - x0), z = z0 + this.R() * (z1 - z0); if (this.nav.isBlocked(x, z)) continue; const k = 'palm_' + (1 + (this.R() * 3 | 0)), s = 0.8 + this.R() * 0.35, ry = this.R() * 6.28; this.props.push({ kind: 'palm', k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true }); this.ground.blob(x, z, 2.5, 'rgb(0,45,0)'); } }
  prop(k, x, z, ry = 0, s = 1, block) { const p = { kind: k.startsWith('car') ? 'car' : k.startsWith('stall') ? 'stall' : k, k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true, id: 3000 + this.props.length }; this.props.push(p); if (block) { const v = Math.abs(Math.sin(ry)) > 0.7; this.nav.rect(x, z, v ? block[1] : block[0], v ? block[0] : block[1], 1, false, p.id); } return p; }
  build() {
    const g = this.ground, R = this.R, H = Math.PI / 2;
    // --- red de pistas ---
    this.road([[140, 60], [104, 58], [66, 54], [20, 52], [-20, 52], [-62, 50], [-104, 44], [-140, 40]], 8);
    this.road([[62, 140], [61, 104], [60, 60], [60, 20], [62, -20], [70, -62], [88, -100]], 8);
    this.road([[-18, 140], [-18, 96], [-17, 52], [-18, 6], [-20, -34], [-44, -76], [-66, -106]], 7);
    this.road([[62, -14], [22, -16], [-20, -18], [-60, -22], [-104, -30]], 7);
    this.road([[104, 88], [92, 74], [74, 66], [60, 62]], 6); this.road([[62, 14], [80, 10], [96, 14]], 6); this.road([[-18, 88], [-34, 92], [-46, 92]], 5); this.road([[22, -18], [24, -36], [22, -46]], 5); this.road([[-62, 50], [-60, 36], [-58, 30]], 5);
    for (let i = 0; i < 26; i++) { let a = R() * 6.28, x = (R() - 0.5) * 270, z = (R() - 0.5) * 270; const p = [[x, z]]; for (let k = 0; k < 7; k++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 16; z += Math.sin(a) * 16; p.push([x, z]); } g.tracks(p, R, 0.75 + R() * 0.4); }
    for (let i = 0; i < 46; i++) g.blob((R() - 0.5) * 270, (R() - 0.5) * 270, 3 + R() * 9, `rgb(0,${22 + R() * 45 | 0},0)`);
    // --- base ---
    this.hq = this.building('bunker', HQ.x, HQ.z);
    for (let i = 0; i < 9; i++) this.pool.trench.add(76 + i * 6, 76.5, 0); for (let i = 0; i < 7; i++) this.pool.trench.add(73, 81 + i * 6, H);
    for (const [x, z, r] of [[80, 71.5, Math.PI], [96, 71, Math.PI], [112, 72, Math.PI], [68, 90, -H], [68, 106, -H], [66, 120, -H]]) this.pool.sandbags.add(x, z, r);
    for (const [x, z] of [[118, 88], [119.5, 90], [117.4, 91.5], [90, 112], [91.6, 112.6]]) this.pool.crate.add(x, z, R() * 0.6); this.prop('hut', 122, 112, H, 1, [5, 4]);
    // --- centro: bloques ---
    this.building('apt_a', 40, 36); this.building('apt_b', 8, 34); this.building('apt_b', 44, 6, H); this.building('apt_a', 24, 2, H); this.building('apt_a', -40, 2, 0); this.building('apt_b', -2, 8, H); this.building('apt_b', 84, 38, 0);
    this.building('house_a', 98, 28 + 10, 0); this.building('house_b', 8, 14, 0);
    // --- mercado ---
    const st = [[20, 62], [27, 61], [35, 62], [42, 61], [18, 71], [25, 76], [34, 76], [42, 73], [14, 66]]; st.forEach(([x, z], i) => this.prop('stall_' + (1 + i % 3), x, z, (R() - 0.5) * 0.3 + (i > 4 ? Math.PI : 0), 1.1, [4, 3]));
    this.building('house_b', 8, 76, H); this.building('house_a', 48, 86, 0);
    // --- recintos ---
    this.compound(-14, 84, 26, 116, [['n', 6], ['e', 5], ['o', 3]]); this.building('house_a', 14, 104); this.prop('hut', -8, 110, 0, 1, [5, 4]); this.palms(-10, 88, 6, 104, 17);
    this.compound(-64, 58, -28, 82, [['n', 4], ['s', 6], ['e', 2]]); this.building('house_b', -36, 66, H); this.palms(-60, 62, -44, 78, 15);
    this.compound(-104, 60, -76, 92, [['e', 3], ['n', 2]]); this.building('house_a', -94, 82, H); this.palms(-90, 64, -80, 88, 10);
    this.compound(76, -40, 112, -12, [['o', 3], ['s', 4]]); this.building('house_a', 98, -28, -H); this.palms(80, -36, 90, -18, 9);
    this.compound(-66, -58, -34, -34, [['s', 3], ['e', 2]]); this.building('house_b', -54, -46, 0); this.palms(-48, -54, -38, -38, 9);
    this.compound(34, -84, 58, -60, [['o', 2], ['s', 2]]); this.building('house_b', 48, -74, 0); this.palms(38, -80, 44, -64, 6);
    this.building('house_a', -84, 14, 0); this.building('house_b', -84, 30, 0); this.building('house_b', -6, -36, H); this.building('house_a', -8, -58, 0); this.building('house_b', 112, -58, 0);
    this.palms(-134, 96, -92, 134, 20); this.palms(112, 26, 136, 48, 14); this.palms(-134, 0, -112, 28, 10); this.palms(20, 122, 54, 138, 12); this.palms(-30, -100, -8, -78, 9); this.palms(114, -30, 134, -4, 9);
    // --- edificios de los sectores ---
    this.building('hospital', -46, 114, 0); this.building('fuel', 94, -4 - 2, 0); this.building('barracks', -58, 4 - 1, 0); this.building('radio', 22, -66, 0);
    for (const s of SECTORS) this.pool.flag.add(s.x + 1.5, s.z - 3.5);
    // --- vida cotidiana detenida: coches, farolas, postes, bidones ---
    const cars = [[52, 47, 0.2], [30, 49.5, H + 0.1], [-6, 55, H], [-30, 48, H + 0.4], [64, 30, 0], [57, -4, 0.15], [-14, 22, 0.1], [-22, 70, -0.2], [4, 51, H - 0.3], [66, 78, 0.5], [-70, 44, H], [44, -18, H], [0, -14, H + 0.2], [-40, -24, H], [66, -44, 0.2], [96, 56, H], [-22, -6, 0], [58, 112, 0], [-90, 48, H + 0.7], [72, -78, 0.4], [30, 20, 0.05], [-52, 40, 0.3]];
    cars.forEach(([x, z, r], i) => this.prop(i % 5 < 2 ? 'car_wreck' : 'car_' + (1 + i % 3), x, z, r, 1.08, [2.2, 4.8]));
    for (let i = 0; i < 9; i++) this.pool.lamp.add(-96 + i * 22, 46.5 + Math.sin(i) * 2, i % 2 ? 0 : 0.2); for (let i = 0; i < 12; i++) this.pool.pole.add(68.5, -96 + i * 19, H);
    for (const [x, z] of [[104, 2], [105, 3.4], [84, -13], [103.8, 4.6], [-48, 12], [-47, 13], [34, -60], [52, 64], [53, 65], [-66, 12], [12, 60], [70, 40], [-24, 36], [50, 20], [-34, 88]]) this.prop('barrel', x, z, R() * 6);
    for (const [x, z] of [[-50, 9], [-51.5, 9.6], [30, -58], [84, 6], [-40, 106], [-38.6, 105], [38, 68]]) this.pool.crate.add(x, z, R());
    for (const [x, z, r] of [[-58, 34, Math.PI], [92, 20, 0], [22, -40, 0], [-60, 92, H], [46, 58, Math.PI]]) this.pool.sandbags.add(x, z, r);
    // --- desierto ---
    for (let i = 0; i < 120; i++) { const x = (R() - 0.5) * 300, z = (R() - 0.5) * 300; if (!this.nav.isBlocked(x, z)) this.pool.bush.add(x, z, R() * 6, 0.8 + R() * 0.9); }
    for (let i = 0; i < 110; i++) { const x = (R() - 0.5) * 310, z = (R() - 0.5) * 310; if (!this.nav.isBlocked(x, z)) this.pool.rocks.add(x, z, R() * 6, 0.6 + R() * 1.4); }
    for (let i = 0; i < 20; i++) { const x = -20 - R() * 110, z = (R() - 0.5) * 240; if (!this.nav.isBlocked(x, z)) g.crater(x, z, 1.3 + R() * 2.4); } for (let i = 0; i < 24; i++) g.blood((R() - 0.5) * 220, (R() - 0.5) * 220, 1 + R() * 1.6, 0.6);
    // el nido corrompe el suelo a su alrededor
    for (const n of NESTS) { for (let i = 0; i < 14; i++) g.blob(n.x + (R() - 0.5) * 26, n.z + (R() - 0.5) * 26, 5 + R() * 7, 'rgb(0,95,0)'); for (let i = 0; i < 9; i++) g.blood(n.x + (R() - 0.5) * 24, n.z + (R() - 0.5) * 24, 2 + R() * 2.4, 0.8); }
    this.frontier(); g.flush();
  }
  /** Todo lo que rodea al pueblo. */
  frontier() {
    const R = this.R, H = Math.PI / 2, g = this.ground, box = this.pool;
    for (const r of ROUTES) this.road(r.pts, 8);
    this.road([[140, 60], [172, 62], [198, 56]], 7); this.road([[-140, 40], [-168, 48], [-204, 52], [-240, 64], [-284, 78]], 7); this.road([[-18, 140], [-10, 176], [20, 196], [60, 206], [110, 196], [164, 182]], 7);
    this.road([[88, -100], [120, -150], [180, -172], [236, -178]], 7); this.road([[-66, -106], [-100, -150], [-150, -176], [-190, -186]], 6); this.road([[208, -40], [190, -48], [178, -50]], 5); this.road([[214, 176], [204, 204], [198, 222]], 5); this.road([[-10, 176], [-36, 204], [-50, 222]], 5); this.road([[-66, -106], [-30, -160], [-20, -230], [-30, -284]], 6); this.road([[250, 120], [284, 128]], 6);
    // --- cuartel militar: de aquí salen los convoyes ---
    const F = FORT; this.fence('hesco', F.x - 38, F.z - 32, F.x + 38, F.z + 28, [[F.x, F.z + 28, 7]]); this.building('bunker', F.x + 18, F.z - 14); this.building('barracks', F.x - 24, F.z - 16); this.building('miltent', F.x - 26, F.z + 8, H); this.building('miltent', F.x - 26, F.z + 18, H); this.building('miltent', F.x - 8, F.z - 20); this.building('cont_1', F.x + 30, F.z + 6); this.building('cont_2', F.x + 26, F.z + 6); this.building('cont_1', F.x + 28, F.z + 15, H); this.building('watchtower', F.x - 33, F.z + 24); this.building('watchtower', F.x + 33, F.z + 24);
    for (const [x, z] of [[14, 12], [15.6, 12.4], [14.8, 14], [-14, 2], [-12.4, 2]]) box.crate.add(F.x + x, F.z + z, R()); for (const [x, z, r] of [[-9, 32, 0], [9, 32, 0], [-14, 10, H]]) box.sandbags.add(F.x + x, F.z + z, r); box.flag.add(F.x, F.z - 6); for (let i = 0; i < 6; i++) g.blob(F.x + (R() - 0.5) * 50, F.z + (R() - 0.5) * 40, 8 + R() * 8, 'rgb(0,55,0)');
    // --- campamentos de bandidos ---
    this.towers = CAMPS.map((c, i) => { const s = [[-1, -1], [1, 1]], gate = [[22, 3], [2, -20], [6, -20]][i]; this.fence('scrapwall', c.x - 22, c.z - 20, c.x + 22, c.z + 20, [[c.x + gate[0], c.z + (gate[1] || 0), 7], [c.x - gate[0], c.z - (gate[1] || 0), 5]]); this.building('shack', c.x - 9, c.z - 12); this.building('shack', c.x + 10, c.z - 10, H); this.building('shack', c.x - 13, c.z + 9, -H); box.campfire.add(c.x + 1, c.z + 3); this.prop('car_wreck', c.x + 14, c.z + 7, 0.6, 1.08, [2.2, 4.8]); this.prop('car_wreck', c.x + 9, c.z + 14, 1.9, 1.08, [2.2, 4.8]); for (let k = 0; k < 5; k++) this.prop('barrel', c.x + 3 + R() * 9, c.z - 3 + R() * 3, R()); for (let k = 0; k < 8; k++) g.blob(c.x + (R() - 0.5) * 34, c.z + (R() - 0.5) * 30, 5 + R() * 7, 'rgb(0,70,0)'); return s.map(([a, b]) => this.building('watchtower', c.x + a * 17, c.z + b * 15)); });
    // --- lugares que se pueden tomar ---
    const S = (id) => SECTORS.find((q) => q.id === id), c = S('control'), f = S('granja'), p = S('pozos');
    this.building('hut', c.x + 11, c.z - 5, 0); this.building('cont_2', c.x - 12, c.z + 6); this.building('watchtower', c.x - 11, c.z - 7); for (const [x, z, r] of [[-7, 9, 0], [8, 9, 0], [-7, -10, Math.PI], [8, -10, Math.PI]]) box.sandbags.add(c.x + x, c.z + z, r); this.prop('car_2', c.x + 5, c.z - 16, 0.4, 1.08, [2.2, 4.8]);
    this.compound(f.x - 26, f.z - 24, f.x + 26, f.z + 24, [['n', 6], ['s', 5], ['e', 6], ['o', 5]]); this.building('house_a', f.x - 14, f.z - 14); this.building('house_b', f.x + 15, f.z + 14); this.building('windmill', f.x + 16, f.z - 12); this.palms(f.x - 23, f.z + 4, f.x - 8, f.z + 21, 14); this.palms(f.x + 6, f.z - 22, f.x + 23, f.z - 17, 6); for (let i = 0; i < 9; i++) g.stroke([[f.x - 8 + i * 2, f.z + 11], [f.x - 8 + i * 2, f.z + 21]], 1, 'rgb(0,130,0)', 0.2);
    this.building('pumpjack', p.x - 18, p.z - 12); this.building('pumpjack', p.x + 16, p.z - 16, 0.0); this.building('pumpjack', p.x - 20, p.z + 14); this.building('tank', p.x + 20, p.z + 6); this.building('tank', p.x + 20, p.z + 16); this.building('cont_1', p.x, p.z - 20, H); for (let i = 0; i < 6; i++) this.prop('barrel', p.x + 12 + R() * 4, p.z + 1 + R() * 10, R()); for (let i = 0; i < 12; i++) g.blob(p.x + (R() - 0.5) * 50, p.z + (R() - 0.5) * 44, 3 + R() * 6, 'rgb(0,120,0)');
    for (const s of [c, f, p]) box.flag.add(s.x + 1.5, s.z - 3.5);
    // --- aldeas abandonadas ---
    this.hamlets = [[-222, -56], [-60, -196], [150, -222], [252, 206], [-236, 214], [116, 256], [-156, -110], [20, -196], [-200, 0], [-208, 144], [-92, -244], [-250, -120]]; this.hamlets.forEach(([x, z], i) => { const a = (k) => 1 + (R() * k | 0); this.compound(x - 14, z - 12, x + 14, z + 12, [['n', a(5)], ['s', a(5)], ['e', a(4)], ['o', a(4)]]); this.building(i % 3 ? 'house_b' : 'house_a', x - 5, z - 4, i % 2 ? H : 0); if (i % 2) this.building('hut', x + 8, z + 6, 0); this.palms(x, z + 2, x + 11, z + 10, 6); this.prop(i % 2 ? 'car_wreck' : 'car_' + (1 + i % 3), x + 18, z + R() * 10 - 5, R() * 3, 1.08, [2.2, 4.8]); });
    // --- relieve: peñascos lejos de carreteras y lugares ---
    const spots = [...SECTORS, ...NESTS, ...CAMPS, FORT, ...this.hamlets.map(([x, z]) => ({ x, z }))], clear = (x, z, m) => (Math.abs(x) > 150 + m || Math.abs(z) > 146 + m) && !this.onRoad(x, z, 9 + m) && !spots.some((q) => Math.hypot(q.x - x, q.z - z) < (q === FORT ? 58 : 34) + m);
    for (let i = 0, n = 0; i < 1400 && n < 150; i++) { const x = (R() - 0.5) * 562, z = (R() - 0.5) * 562, k = R() < 0.35 ? 1 : R() < 0.5 ? 2 : 3, s = 0.75 + R() * 0.75; if (!clear(x, z, [0, 10, 9, 5][k] * s) || this.nav.isBlocked(x, z)) continue; this.mesa(k, x, z, Math.round(R() * 4) * H + (R() - 0.5) * 0.3, s); n++; if (R() < 0.4) { const a = R() * 6.28; box.rocks.add(x + Math.cos(a) * 14 * s, z + Math.sin(a) * 14 * s, R() * 6, 1.4 + R()); } }
    for (let i = 0; i < 14; i++) { const x = (R() - 0.5) * 540, z = (R() - 0.5) * 540; if (clear(x, z, -10)) this.palms(x - 9, z - 9, x + 9, z + 9, 9); }
    const out = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 146 && !this.nav.isBlocked(x, z);
    for (let i = 0; i < 560; i++) { const x = (R() - 0.5) * 590, z = (R() - 0.5) * 590; if (out(x, z)) { if (i % 2) box.bush.add(x, z, R() * 6, 0.8 + R()); else box.rocks.add(x, z, R() * 6, 0.6 + R() * 1.7); } }
    for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * 560, z = (R() - 0.5) * 560; if (out(x, z)) g.blob(x, z, 6 + R() * 16, `rgb(0,${20 + R() * 45 | 0},0)`); } for (let i = 0; i < 34; i++) { let a = R() * 6.28, x = (R() - 0.5) * 540, z = (R() - 0.5) * 540; const q = [[x, z]]; for (let k = 0; k < 8; k++) { a += (R() - 0.5) * 0.8; x += Math.cos(a) * 18; z += Math.sin(a) * 18; q.push([x, z]); } g.tracks(q, R, 0.75 + R() * 0.4); }
    for (let i = 0; i < 26; i++) { const w = this.way[R() * this.way.length | 0], x = w[0] + 5 + R() * 2, z = w[1] + R() * 3; if (out(x, z) && !this.onRoad(x, z, 3.4)) this.prop('car_wreck', x, z, R() * 3, 1.08, [2.2, 4.8]); } ROUTES[0].pts.slice(1, -2).forEach(([x, z]) => { if (!this.nav.isBlocked(x + 7, z)) box.pole.add(x + 7, z, 0); });
  }
  /** Daño a un edificio; al caer lo sustituye por su ruina horneada. Devuelve true si se derrumba. */
  hurtBuilding(b, dmg) { if (!b.alive || b.maxHp > 1e8) return false; b.hp -= dmg; if (b.hp > 0) return false; b.alive = false; this.scene.remove(b.mesh); this.nav.clear(b.id); if (b.ruin) { const m = mesh(b.ruin); m.position.set(b.x, 0, b.z); m.rotation.y = b.ry; this.scene.add(m); b.mesh = m; this.nav.rect(b.x, b.z, b.w * 0.7, b.d * 0.6, 1, false, b.id); } this.ground.scorch(b.x, b.z, Math.max(b.w, b.d) * 0.9, 0.6); return true; }
  breakWall(w) { if (!w.alive) return; w.alive = false; this.pool[w.k].hide(w.i); this.pool.wall_broken.add(w.x, w.z, w.ry + (Math.random() < 0.5 ? Math.PI : 0)); this.nav.clear(w.id); }
  wallById(id) { return this.walls[id - 1000]; }
}
