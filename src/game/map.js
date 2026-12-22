// El pueblo: distribución de calles, edificios, recintos amurallados, palmerales y sectores.
import { A, Pool, mesh } from '../engine/assets.js';
import { Nav } from './nav.js';

export const FOOT = { // ancho, fondo, altura de azotea, vida, plazas
  apt_a: [26, 12, 15.6, 3600, 2, 'apt_a_ruin'], apt_b: [22.5, 11.5, 18.6, 3800, 2, 'apt_b_ruin'], house_a: [11.6, 9.6, 6.3, 1300, 1, 'house_a_ruin'], house_b: [9.6, 8.6, 3.2, 1000, 1, 'house_b_ruin'],
  hut: [5.2, 4.2, 0, 300, 0, null], bunker: [16, 14, 0, 4200, 0, null], hospital: [8, 15, 0, 1e9, 0, null], fuel: [15, 12, 0, 1e9, 0, null], barracks: [9, 16, 0, 1e9, 0, null], radio: [12, 6, 0, 1e9, 0, null],
};
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const SECTORS = [
  { id: 'mercado', name: 'Mercado', x: 30, z: 68, r: 11, income: 1.9, gives: 'Más suministros' },
  { id: 'hospital', name: 'Hospital de campaña', x: -46, z: 98, r: 11, income: 0.8, gives: 'Médicos · cura a quien esté cerca' },
  { id: 'deposito', name: 'Depósito de combustible', x: 92, z: 6, r: 12, income: 1, gives: 'Blindados y lanzacohetes' },
  { id: 'cuartel', name: 'Armería', x: -58, z: 22, r: 11, income: 0.8, gives: 'Tiradores y lanzallamas' },
  { id: 'radio', name: 'Antena de radio', x: 22, z: -52, r: 11, income: 0.8, gives: 'Bombardeo aéreo' },
];
export const NESTS = [{ x: -112, z: -30, name: 'Nido oeste' }, { x: 92, z: -106, name: 'Nido norte' }, { x: -66, z: -112, name: 'Colmena madre' }];
export const HQ = { x: 104, z: 100 };

export class GameMap {
  constructor(stage, ground, seed = 11) {
    this.stage = stage; this.scene = stage.scene; this.ground = ground; this.nav = new Nav(); this.R = rng(seed); this.buildings = []; this.walls = []; this.props = [];
    const P = (n, max, cast) => new Pool(this.scene, n, max, cast);
    this.pool = { wall_1: P('wall_1', 260), wall_2: P('wall_2', 260), wall_broken: P('wall_broken', 260), trench: P('trench', 40), palm_1: P('palm_1', 70), palm_2: P('palm_2', 70), palm_3: P('palm_3', 70), bush: P('bush', 170, false), stall_1: P('stall_1', 12), stall_2: P('stall_2', 12), stall_3: P('stall_3', 12), car_1: P('car_1', 14), car_2: P('car_2', 14), car_3: P('car_3', 14), car_wreck: P('car_wreck', 46), barrel: P('barrel', 50), crate: P('crate', 40), sandbags: P('sandbags', 60), pole: P('pole', 40), lamp: P('lamp', 30), rocks: P('rocks', 130), flag: P('flag', 8), hut: P('hut', 16) };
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
  palms(x0, z0, x1, z1, n) { for (let i = 0; i < n; i++) { const x = x0 + this.R() * (x1 - x0), z = z0 + this.R() * (z1 - z0); if (this.nav.isBlocked(x, z)) continue; const k = 'palm_' + (1 + (this.R() * 3 | 0)), s = 0.8 + this.R() * 0.35, ry = this.R() * 6.28; this.props.push({ kind: 'palm', k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true }); this.ground.blob(x, z, 2.5, 'rgb(0,45,0)'); } }
  prop(k, x, z, ry = 0, s = 1, block) { const p = { kind: k.startsWith('car') ? 'car' : k.startsWith('stall') ? 'stall' : k, k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true, id: 3000 + this.props.length }; this.props.push(p); if (block) { const v = Math.abs(Math.sin(ry)) > 0.7; this.nav.rect(x, z, v ? block[1] : block[0], v ? block[0] : block[1], 1, false, p.id); } return p; }
  build() {
    const g = this.ground, R = this.R, H = Math.PI / 2;
    // --- red de pistas ---
    g.road([[140, 60], [104, 58], [66, 54], [20, 52], [-20, 52], [-62, 50], [-104, 44], [-140, 40]], 8, R);
    g.road([[62, 140], [61, 104], [60, 60], [60, 20], [62, -20], [70, -62], [88, -100]], 8, R);
    g.road([[-18, 140], [-18, 96], [-17, 52], [-18, 6], [-20, -34], [-44, -76], [-66, -106]], 7, R);
    g.road([[62, -14], [22, -16], [-20, -18], [-60, -22], [-104, -30]], 7, R);
    g.road([[104, 88], [92, 74], [74, 66], [60, 62]], 6, R); g.road([[62, 14], [80, 10], [96, 14]], 6, R); g.road([[-18, 88], [-34, 92], [-46, 92]], 5, R); g.road([[22, -18], [24, -36], [22, -46]], 5, R); g.road([[-62, 50], [-60, 36], [-58, 30]], 5, R);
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
    g.flush(); this.nav.refresh();
  }
  /** Daño a un edificio; al caer lo sustituye por su ruina horneada. Devuelve true si se derrumba. */
  hurtBuilding(b, dmg) { if (!b.alive || b.maxHp > 1e8) return false; b.hp -= dmg; if (b.hp > 0) return false; b.alive = false; this.scene.remove(b.mesh); this.nav.clear(b.id); if (b.ruin) { const m = mesh(b.ruin); m.position.set(b.x, 0, b.z); m.rotation.y = b.ry; this.scene.add(m); b.mesh = m; this.nav.rect(b.x, b.z, b.w * 0.7, b.d * 0.6, 1, false, b.id); } this.ground.scorch(b.x, b.z, Math.max(b.w, b.d) * 0.9, 0.6); return true; }
  breakWall(w) { if (!w.alive) return; w.alive = false; this.pool[w.k].hide(w.i); this.pool.wall_broken.add(w.x, w.z, w.ry + (Math.random() < 0.5 ? Math.PI : 0)); this.nav.clear(w.id); }
  wallById(id) { return this.walls[id - 1000]; }
}
