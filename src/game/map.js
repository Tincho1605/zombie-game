// El mundo: el pueblo en el centro y, alrededor, el desierto con el cuartel, los campamentos de bandidos, aldeas y carreteras.
import { FieldPool, mesh } from '../engine/assets.js';
import { Nav, HALF, SOUTH } from './nav.js'; import { biomeAt, CITY } from './biomes.js'; import { Asfalto, FIRME } from '../engine/asfalto.js'; import { Ciudad, EST, PARTS, AUTOPISTAS, PUEBLOS } from './ciudad.js'; import { Barrio } from './barrio.js'; import { Urbano } from './urbano.js';

export const FOOT = {
  puesto: [6.4, 5.4, 0, 1300, 0, null], taller: [12, 9.6, 0, 2600, 0, null], polvorin: [8, 7.4, 0, 2400, 0, null], cisterna: [9.4, 7.6, 0, 1500, 0, null], torre: [4, 4, 5.55, 900, 1, null], // ancho, fondo, altura de azotea, vida, plazas
  apt_a: [26, 12, 15.6, 3600, 2, 'apt_a_ruin'], apt_b: [22.5, 11.5, 18.6, 3800, 2, 'apt_b_ruin'], house_a: [11.6, 9.6, 6.3, 1300, 1, 'house_a_ruin'], house_b: [9.6, 8.6, 3.2, 1000, 1, 'house_b_ruin'],
  hut: [5.2, 4.2, 0, 300, 0, null], bunker: [16, 14, 0, 4200, 0, null], hospital: [8, 15, 0, 1e9, 0, null], fuel: [15, 12, 0, 1e9, 0, null], barracks: [9, 16, 0, 1e9, 0, null], radio: [12, 6, 0, 1e9, 0, null],
  shack: [7.4, 5.4, 0, 700, 0, null], watchtower: [3.6, 3.6, 0, 520, 0, null], miltent: [6, 9, 0, 1e9, 0, null], cont_1: [2.4, 6, 0, 1400, 0, null], cont_2: [2.4, 6, 0, 1400, 0, null], pumpjack: [3.4, 9, 0, 1e9, 0, null], tank: [7, 7, 0, 1e9, 0, null], windmill: [2.4, 2.4, 0, 500, 0, null],
  lab: [15, 11, 0, 3600, 0, null], smelter: [13, 10, 0, 3200, 0, null], shelter: [13, 7, 0, 3000, 0, null], pad: [15, 15, 0, 1e9, 0, null], polar: [12, 12, 0, 1e9, 0, null], sawmill: [13, 9, 0, 1e9, 0, null], barn: [9, 12, 0, 1e9, 0, null], drill: [5.6, 5.6, 0, 1300, 0, null], refinery: [13, 9, 0, 1e9, 0, null], ruin: [8, 8, 0, 1e9, 0, null],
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
  { id: 'estacion', name: 'Estación polar', x: -20, z: -372, r: 14, income: 1, fwd: true, gives: 'Base avanzada · calor y reclutas en la nieve' },
  { id: 'aserradero', name: 'Aserradero', x: -386, z: 26, r: 14, income: 1, fwd: true, gives: 'Base avanzada en la selva' },
  { id: 'granero', name: 'Granja del valle', x: 30, z: 384, r: 14, income: 1.6, fwd: true, gives: 'Base avanzada en el valle' },
  { id: 'refineria', name: 'Refinería', x: 396, z: 48, r: 14, income: 2.4, fwd: true, gives: 'Base avanzada · muchos suministros' },
  { id: 'plaza', name: 'Plaza Mayor', x: 1022, z: -12, r: 15, income: 2, fwd: true, gives: 'Base avanzada en el corazón de la ciudad' },
  { id: 'comisaria', name: 'Comisaría Central', x: 878, z: -218, r: 13, income: 1.2, gives: 'Operadores de fuerzas especiales' },
  { id: 'renacer', name: 'Hospital Renacer', x: 1236, z: -299, r: 13, income: 1.2, gives: 'Cirujanos: los heridos sobreviven más tiempo' },
  { id: 'estacion_c', name: 'Estación Central', x: 814, z: 270, r: 14, income: 3, gives: 'Trenes de carga: muchos suministros' },
  { id: 'central', name: 'Central eléctrica', x: 1236, z: 266, r: 14, income: 1.4, gives: 'Luz en toda la ciudad y fábrica un 25 % más rápida' },
  { id: 'observatorio', name: 'Observatorio Hielo Negro', x: -92, z: -1062, r: 14, income: 1.6, fwd: true, gives: 'Base avanzada · radar que descubre el mapa' },
  { id: 'templo', name: 'Ruinas del templo', x: -1046, z: -92, r: 14, income: 1.6, fwd: true, gives: 'Base avanzada en la selva profunda' },
  { id: 'villa', name: 'Villa Serena', x: 88, z: 962, r: 14, income: 2.2, fwd: true, gives: 'Base avanzada · despensa del valle' },
];
export const NESTS = [{ x: -112, z: -30, name: 'Nido oeste' }, { x: 92, z: -106, name: 'Nido norte' }, { x: -146, z: 186, name: 'Nido sur' }, { x: -212, z: -196, name: 'Colmena madre', mother: 'desierto' },
  { x: 130, z: -400, name: 'Nido helado' }, { x: -150, z: -490, name: 'Madre de hielo', mother: 'nieve' }, { x: -430, z: -150, name: 'Nido de raíces' }, { x: -496, z: 176, name: 'Madre verde', mother: 'selva' },
  { x: 190, z: 440, name: 'Nido del arroyo' }, { x: -160, z: 494, name: 'Madre del valle', mother: 'valle' }, { x: 480, z: -140, name: 'Nido de las dunas' },
  { x: 955, z: 121, name: 'Nido del metro' }, { x: 1165, z: -89, name: 'Nido de la avenida' }, { x: 1305, z: 401, name: 'Nido del muelle' }, { x: 180, z: -960, name: 'Nido del glaciar' }, { x: -940, z: 210, name: 'Nido del pantano' }, { x: -160, z: 960, name: 'Nido del molino' }];
/** Yacimientos: qué se extrae y dónde. Los de cerca de la base bastan para empezar; los raros están en cada bioma. */
export const DEPOSITS = [
  { ore: 'hierro', x: 162, z: 118 }, { ore: 'cobre', x: 36, z: 160 }, { ore: 'carbon', x: 158, z: 14 }, { ore: 'hierro', x: -170, z: 132 }, { ore: 'cobre', x: 172, z: -116 },
  { ore: 'uranio', x: 452, z: -44 }, { ore: 'uranio', x: 440, z: 160 }, { ore: 'hierro', x: 350, z: 140 }, { ore: 'cobre', x: 380, z: -110 },
  { ore: 'titanio', x: -90, z: -410 }, { ore: 'titanio', x: 60, z: -480 }, { ore: 'carbon', x: 66, z: -350 }, { ore: 'hierro', x: -210, z: -400 },
  { ore: 'resina', x: -396, z: -56 }, { ore: 'resina', x: -430, z: 104 }, { ore: 'cobre', x: -350, z: 120 }, { ore: 'carbon', x: -500, z: -40 },
  { ore: 'litio', x: 90, z: 440 }, { ore: 'litio', x: -60, z: 430 }, { ore: 'hierro', x: 150, z: 366 }, { ore: 'carbon', x: -110, z: 370 },
  { ore: 'titanio', x: -160, z: -900 }, { ore: 'hierro', x: 120, z: -1060 }, { ore: 'resina', x: -930, z: -160 }, { ore: 'cobre', x: -900, z: 120 }, { ore: 'litio', x: 170, z: 900 }, { ore: 'carbon', x: -90, z: 860 }, { ore: 'uranio', x: 560, z: 220 }, { ore: 'hierro', x: 570, z: -190 },
].map((d, i) => ({ ...d, i }));
/** Industria de la base y plataforma de la Aurora. */
export const BASE = { lab: { x: 100, z: 134 }, smelter: { x: 80, z: 133 }, shelter: { x: 120, z: 136 }, pad: { x: 100, z: 172 }, dock: { x: 82, z: 122 }, heli1: { x: 142, z: 122 }, heli2: { x: 142, z: 144 } };
/** Grupos de supervivientes escondidos. */
export const HIDEOUTS = [[-6, 98, 3], [44, -72, 4], [-222, -56, 4], [-236, 214, 5], [252, 206, 4], [-156, -110, 4], [116, 256, 4], [90, -300 - 60, 4], [-110, -340, 5], [180, -470, 4], [-330, -90, 4], [-450, 30, 5], [-360, 200, 4], [110, 340, 5], [-60, 340, 5], [250, 470, 5], [-20, 500, 5], [340, -40, 4], [500, 60, 4], [360, 240, 5],
  [675, 191, 5], [955, -159, 6], [1095, 191, 6], [1375, -89, 5], [815, -439, 6], [1165, 401, 5], [1305, -439, 5], [-200, -820, 5], [140, -1180, 5], [-880, -260, 5], [-1180, 90, 5], [-250, 880, 6], [240, 1040, 6]];
/** Campamentos de bandidos: de aquí salen los asaltos a la base y las emboscadas a los convoyes. */
export const CAMPS = [{ x: 168, z: -52, name: 'El Desguace' }, { x: 196, z: 236, name: 'La Cantera' }, { x: -58, z: 236, name: 'Los Cuervos' }, { x: 560, z: 330, name: 'El Vertedero' }, { x: -560, z: -260, name: 'La Guarida' }, { x: -480, z: 860, name: 'El Matadero' }];
export const FORT = { x: 236, z: -206, name: 'Cuartel Centinela' };
/** Carreteras del cuartel a la base. */
export const ROUTES = [
  { name: 'la carretera del este', pts: [[236, -178], [234, -130], [220, -84], [208, -40], [206, 12], [198, 56], [166, 82], [140, 92], [122, 92]] },
  { name: 'la pista del sur', pts: [[236, -178], [252, -120], [264, -50], [262, 40], [250, 120], [214, 176], [164, 182], [138, 150], [134, 114], [122, 98]] },
];
export const HQ = { x: 104, z: 100 };

const TAU = Math.PI * 2;
export class GameMap {
  constructor(stage, ground, seed = 11, barrio = null) {
    this.stage = stage; this.scene = stage.scene; this.ground = ground; this.nav = new Nav(); this.R = rng(seed); this.buildings = []; this.towers2 = []; this.walls = []; this.props = []; this.grid = new Map(); this.roads = []; this.way = []; this.wg = new Map(); this.asf = new Asfalto(stage, ground); this.view = {};
    const P = (n, max, cast) => new FieldPool(this.scene, n, max, cast);
    this.lampWalls = []; this.pool = { ramp_1: P('ramp_1', 700), ramp_2: P('ramp_2', 700), ramp_lamp: P('ramp_lamp', 400), ramp_broken: P('ramp_broken', 900), wall_1: P('wall_1', 900), wall_2: P('wall_2', 900), wall_broken: P('wall_broken', 900), trench: P('trench', 40), palm_1: P('palm_1', 220), palm_2: P('palm_2', 220), palm_3: P('palm_3', 220), bush: P('bush', 1100, false), stall_1: P('stall_1', 12), stall_2: P('stall_2', 12), stall_3: P('stall_3', 12), car_1: P('car_1', 24), car_2: P('car_2', 24), car_3: P('car_3', 24), car_wreck: P('car_wreck', 190), barrel: P('barrel', 160), crate: P('crate', 160), sandbags: P('sandbags', 130), pole: P('pole', 90), lamp: P('lamp', 30), rocks: P('rocks', 900), flag: P('flag', 20), hut: P('hut', 60), scrapwall: P('scrapwall', 140), hesco: P('hesco', 90), campfire: P('campfire', 40), mesa_1: P('mesa_1', 170), mesa_2: P('mesa_2', 170), mesa_3: P('mesa_3', 190), pine_1: P('pine_1', 420), pine_2: P('pine_2', 420), pine_3: P('pine_3', 120), snowrock: P('snowrock', 200), drift: P('drift', 260, false), giant_1: P('giant_1', 340), giant_2: P('giant_2', 420), fern: P('fern', 900, false), broad: P('broad', 520, false), oak_1: P('oak_1', 260), oak_2: P('oak_2', 110), poplar: P('poplar', 180), tuft: P('tuft', 1100, false), bale: P('bale', 90) };
    for (const k of 'nsv') for (const i of [1, 2]) this.pool[`cliff_${k}${i}`] = P(`cliff_${k}${i}`, 170); for (const k of new Set(DEPOSITS.map((d) => d.ore))) this.pool['ore_' + k] = P('ore_' + k, 8);
    for (const e in EST) for (const p of PARTS) this.pool[`${e}_${p}`] = P(`${e}_${p}`, p[0] === 'p' ? 340 : 170); for (const [k, n] of [['escombro_1', 90], ['escombro_2', 90], ['bus', 60], ['jersey', 260], ['semaforo', 90], ['basura', 160], ['gasolinera', 6], ['panel', 20], ['cuarentena', 16], ['quiosco', 20], ['fuente', 6], ['cascote_1', 420], ['cascote_2', 420], ['cascote_3', 420], ['placa', 200], ['adobe', 300], ['andamio', 90], ['acopio', 40], ['zanja_piso', 420], ['zanja_pared', 560], ['zanja_sacos', 420], ['zanja_esquina', 260], ['zanja_poste', 260], ['zanja_codo', 200], ['alambre', 150], ['alambre_roto', 90], ['sacos', 260], ['sacos_roto', 120], ['gavion', 120], ['gavion_roto', 60], ['erizo', 160], ['foso', 90], ['foso_tapa', 90], ['bengala', 90]]) this.pool[k] = P(k, n);
    if (barrio) { this.barrio(barrio); return; } this.build(); this.aparta(); this.fijos = this.buildings.length;
  }
  building(type, x, z, ry = 0) {
    const [w, d, h, hp, slots, ruin] = FOOT[type], t = Math.abs(Math.round(ry / (Math.PI / 2))) % 2, W = t ? d : w, D = t ? w : d, id = this.buildings.length, m = mesh(type);
    m.position.set(x, 0, z); m.rotation.y = ry; this.scene.add(m); m.matrixAutoUpdate = false; m.updateMatrix();
    const b = { id, type, x, z, ry, w: W, d: D, h, hp, maxHp: hp, slots, squads: [], ruin, mesh: m, alive: true, building: true }; this.buildings.push(b); this.nav.rect(x, z, W, D, 1, true, id); this.ground.blob(x, z, Math.max(W, D) * 0.75, 'rgb(0,60,0)'); return b;
  }
  /** Al terminar el mapa, corre al sitio libre más cercano los edificios que hayan caído encima de una carretera. */
  aparta() {
    const pisa = (b, x, z, m) => { let n = 0, t = 0; const a = Math.max(2, Math.ceil(b.w / 2)), c = Math.max(2, Math.ceil(b.d / 2)); for (let i = 0; i <= a; i++) for (let j = 0; j <= c; j++) { t++; if (this.onRoad(x - b.w / 2 + b.w * i / a, z - b.d / 2 + b.d * j / c, m)) n++; } return n / t; };
    const libre = (b, x, z) => { const w = b.w / 2 + 2.5, d = b.d / 2 + 2.5; for (let u = -w; u <= w + 0.1; u += w / Math.ceil(w / 1.8)) for (let v = -d; v <= d + 0.1; v += d / Math.ceil(d / 1.8)) if (this.nav.isBlocked(x + u, z + v)) return false; let ok = true; this.propsNear(x, z, Math.max(w, d), () => { ok = false; }); return ok; };
    for (const b of this.buildings) {
      if (b.tower || !b.mesh || b.ind || pisa(b, b.x, b.z, 2.6) < 0.15) continue; this.nav.clear(b.id); let P = null;
      for (let r = 3; r < 46 && !P; r += 1.5) for (let k = 0, n = Math.ceil(r * 1.6); k < n; k++) { const x = b.x + Math.cos(k / n * TAU) * r, z = b.z + Math.sin(k / n * TAU) * r; if (!pisa(b, x, z, 4.6) && libre(b, x, z)) { P = [x, z]; break; } }
      if (P) { [b.x, b.z] = P; b.mesh.position.set(b.x, 0, b.z); b.mesh.updateMatrix(); this.ground.blob(b.x, b.z, Math.max(b.w, b.d) * 0.75, 'rgb(0,60,0)'); } this.nav.rect(b.x, b.z, b.w, b.d, 1, true, b.id);
    }
  }
  /** Tramo de muro; firm marca los que levanta el jugador, reforzados con acero. */
  wall(x, z, ry, firm) {
    const nf = firm ? (this.firmN = (this.firmN || 0) + 1) : 0, k = firm ? (nf % 4 === 2 ? 'ramp_lamp' : nf % 2 ? 'ramp_1' : 'ramp_2') : this.R() < 0.5 ? 'wall_1' : 'wall_2', broken = !firm && this.R() < 0.07, id = 1000 + this.walls.length, i = this.pool[broken ? 'wall_broken' : k].add(x, z, ry), w = { id, k, i, x, z, ry, firm, hp: firm ? 900 : 160, maxHp: firm ? 900 : 160, alive: !broken, wall: true }; this.walls.push(w);
    const v = Math.abs(Math.sin(ry)) > 0.5, t = firm ? 2.2 : 1.4; if (!broken) this.nav.rect(x, z, v ? t : 4, v ? 4 : t, 2, false, id);
    if (firm) { w.post = { id, seg: w, x, z, w: v ? 2.2 : 4, d: v ? 4 : 2.2, h: 2.1, slots: 1, squads: [], alive: true }; if (k === 'ramp_lamp') this.lampWalls.push(w); }
  }
  /** Recinto amurallado con accesos; gates: [lado(n,s,e,o), posición 0..1] */
  compound(x0, z0, x1, z1, gates) {
    const G = (s, t) => gates.some(([a, p]) => a === s && Math.abs(t - p) < 0.5), nx = Math.round((x1 - x0) / 4), nz = Math.round((z1 - z0) / 4);
    for (let i = 0; i < nx; i++) { const x = x0 + 2 + i * 4; if (!gates.some(([a, p]) => a === 'n' && i === p)) this.wall(x, z0, 0); if (!gates.some(([a, p]) => a === 's' && i === p)) this.wall(x, z1, 0); }
    for (let i = 0; i < nz; i++) { const z = z0 + 2 + i * 4; if (!gates.some(([a, p]) => a === 'o' && i === p)) this.wall(x0, z, Math.PI / 2); if (!gates.some(([a, p]) => a === 'e' && i === p)) this.wall(x1, z, Math.PI / 2); }
  }
  /** Traza una pista de tierra y la recuerda para el minimapa y para no poner nada encima. */
  road(pts, w) { this.roads.push({ pts, w }); this.addWay(this.ground.road(pts, w, this.R), w); }
  /** Da de alta los puntos de una vía (cada 3 m) en la red de rutas. */
  addWay(P, w, city) { this.nav.pave(P, w); for (const p of P) { if (!city) this.way.push(p); const k = (Math.floor(p[0] / 32) + 99) * 256 + Math.floor(p[1] / 32) + 99; let L = this.wg.get(k); if (!L) this.wg.set(k, L = []); L.push(p); } }
  onRoad(x, z, d) { const a = Math.floor((x - d) / 32), b = Math.floor((x + d) / 32), c = Math.floor((z - d) / 32), e = Math.floor((z + d) / 32); for (let i = a; i <= b; i++) for (let j = c; j <= e; j++) { const L = this.wg.get((i + 99) * 256 + j + 99); if (L) for (const p of L) if (Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d) return true; } return false; }
  /** Objetos del decorado, en parcelas de 32 m para encontrarlos deprisa. */
  reg(p) { this.props.push(p); const k = Math.floor(p.x / 32) * 4096 + Math.floor(p.z / 32); let L = this.grid.get(k); if (!L) this.grid.set(k, L = []); L.push(p); return p; }
  propsNear(x, z, r, f) { for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) { const L = this.grid.get(i * 4096 + j); if (L) for (const p of L) if (p.alive && Math.hypot(p.x - x, p.z - z) < r) f(p); } }
  addTree(k, x, z, ry, s) { this.reg({ kind: 'palm', k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true }); this.ground.blob(x, z, 3, 'rgb(0,60,0)'); }
  /** Valla de un material sobre un rectángulo, con huecos; bloquea el paso y no se puede derribar a mano. */
  fence(k, x0, z0, x1, z1, gaps) { const run = (ax, az, bx, bz, ry) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / 4); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (gaps.some((g) => Math.hypot(g[0] - x, g[1] - z) < g[2])) continue; this.prop(k, x, z, ry, 1, [4, 1.6]); } }; run(x0, z0, x1, z0, 0); run(x0, z1, x1, z1, Math.PI); run(x0, z0, x0, z1, Math.PI / 2); run(x1, z0, x1, z1, -Math.PI / 2); }
  mesa(k, x, z, ry, s) { const R = [0, 9, 6.5, 4.5][k] * s, id = 10000 + (this.mesas = (this.mesas || 0) + 1); this.pool['mesa_' + k].add(x, z, ry, s); const c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)), L = k === 2 ? 1.5 : 1, a = R * (1 + (L - 1) * c), b = R * (1 + (L - 1) * n); this.nav.rect(x, z, a * 1.9, b * 1.2, 1, true, id); this.nav.rect(x, z, a * 1.2, b * 1.9, 1, true, id); this.ground.blob(x, z, Math.max(a, b) * 1.7, 'rgb(0,50,0)'); }
  /** Las construcciones lejanas no se dibujan. */
  cull(st) {
    st.mide(); const v = this.view, V = st.vis, tam = V.per ? V.R : V.a, M = V.per ? 14 : 7 + tam * 0.05, move = !v.r || Math.hypot(v.x - V.x, v.z - V.z) > M - 1 || Math.abs(v.r - tam) > tam * 0.045 || v.per !== V.per || (V.cono ? 1 : 0) !== v.c || (V.cono && (v.dx * V.dx + v.dz * V.dz < 0.9985 || Math.abs(v.cono - V.cono) > 0.04 || Math.hypot(v.cx - V.cx, v.cz - V.cz) > 8));
    if (move) { v.x = V.x; v.z = V.z; v.r = tam; v.per = V.per; v.c = V.cono ? 1 : 0; v.dx = V.dx; v.dz = V.dz; v.cx = V.cx; v.cz = V.cz; v.cono = V.cono; for (const b of this.buildings) if (b.mesh) b.mesh.visible = !b.oculta && st.cabe(b.x, b.z, Math.hypot(b.w || 20, b.d || 20) * 0.6 + M + 6, 26); }
    for (const k in this.pool) { const p = this.pool[k]; if (move || p.dirty) p.cull(st, M + (V.cono ? V.R * 0.03 : 0)); }
  }
  palms(x0, z0, x1, z1, n) { for (let i = 0; i < n; i++) { const x = x0 + this.R() * (x1 - x0), z = z0 + this.R() * (z1 - z0); if (this.nav.isBlocked(x, z)) continue; const k = 'palm_' + (1 + (this.R() * 3 | 0)), s = 0.8 + this.R() * 0.35, ry = this.R() * 6.28; this.reg({ kind: 'palm', k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true }); this.ground.blob(x, z, 2.5, 'rgb(0,45,0)'); } }
  prop(k, x, z, ry = 0, s = 1, block) { const p = { kind: k.startsWith('car') ? 'car' : k.startsWith('stall') ? 'stall' : k, k, i: this.pool[k].add(x, z, ry, s), x, z, ry, s, alive: true, id: 200000 + this.props.length }; this.reg(p); if (block) { const v = Math.abs(Math.sin(ry)) > 0.7; this.nav.rect(x, z, v ? block[1] : block[0], v ? block[0] : block[1], 1, false, p.id); } return p; }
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
    const D = this.deco = [], pon = (k, ...a) => D.push([k, this.pool[k].add(...a)]); for (let i = 0; i < 9; i++) pon('trench', 76 + i * 6, 76.5, 0); for (let i = 0; i < 7; i++) pon('trench', 73, 81 + i * 6, H);
    for (const [x, z, r] of [[80, 71.5, Math.PI], [96, 71, Math.PI], [112, 72, Math.PI], [68, 90, -H], [68, 106, -H], [66, 120, -H]]) pon('sandbags', x, z, r);
    for (const [x, z] of [[118, 88], [119.5, 90], [117.4, 91.5], [90, 112], [91.6, 112.6]]) pon('crate', x, z, R() * 0.6); this.cabana = this.prop('hut', 122, 112, H, 1, [5, 4]);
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
    for (let i = 0; i < 110; i++) { const x = (R() - 0.5) * 310, z = (R() - 0.5) * 310; if (!this.nav.isBlocked(x, z)) this.pool.rocks.add(x, z, R() * 6, 0.5 + R() * 0.65); }
    for (let i = 0; i < 20; i++) { const x = -20 - R() * 110, z = (R() - 0.5) * 240; if (!this.nav.isBlocked(x, z)) g.crater(x, z, 1.3 + R() * 2.4); } for (let i = 0; i < 24; i++) g.blood((R() - 0.5) * 220, (R() - 0.5) * 220, 1 + R() * 1.6, 0.6);
    // el nido corrompe el suelo a su alrededor
    for (const n of NESTS) { for (let i = 0; i < 14; i++) g.blob(n.x + (R() - 0.5) * 26, n.z + (R() - 0.5) * 26, 5 + R() * 7, 'rgb(0,95,0)'); for (let i = 0; i < 9; i++) g.blood(n.x + (R() - 0.5) * 24, n.z + (R() - 0.5) * 24, 2 + R() * 2.4, 0.8); }
    this.frontier(); this.wilds(); this.asf.build(); g.flush();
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
    this.towers = CAMPS.map((c, i) => { const s = [[-1, -1], [1, 1]], gate = [[22, 3], [2, -20], [6, -20], [-22, 3], [22, 3], [2, -20]][i]; this.fence('scrapwall', c.x - 22, c.z - 20, c.x + 22, c.z + 20, [[c.x + gate[0], c.z + (gate[1] || 0), 7], [c.x - gate[0], c.z - (gate[1] || 0), 5]]); this.building('shack', c.x - 9, c.z - 12); this.building('shack', c.x + 10, c.z - 10, H); this.building('shack', c.x - 13, c.z + 9, -H); box.campfire.add(c.x + 1, c.z + 3); this.prop('car_wreck', c.x + 14, c.z + 7, 0.6, 1.08, [2.2, 4.8]); this.prop('car_wreck', c.x + 9, c.z + 14, 1.9, 1.08, [2.2, 4.8]); for (let k = 0; k < 5; k++) this.prop('barrel', c.x + 3 + R() * 9, c.z - 3 + R() * 3, R()); for (let k = 0; k < 8; k++) g.blob(c.x + (R() - 0.5) * 34, c.z + (R() - 0.5) * 30, 5 + R() * 7, 'rgb(0,70,0)'); return s.map(([a, b]) => this.building('watchtower', c.x + a * 17, c.z + b * 15)); });
    // --- lugares que se pueden tomar ---
    const S = (id) => SECTORS.find((q) => q.id === id), c = S('control'), f = S('granja'), p = S('pozos');
    this.building('hut', c.x + 11, c.z - 5, 0); this.building('cont_2', c.x - 12, c.z + 6); this.building('watchtower', c.x - 11, c.z - 7); for (const [x, z, r] of [[-7, 9, 0], [8, 9, 0], [-7, -10, Math.PI], [8, -10, Math.PI]]) box.sandbags.add(c.x + x, c.z + z, r); this.prop('car_2', c.x + 5, c.z - 16, 0.4, 1.08, [2.2, 4.8]);
    this.compound(f.x - 26, f.z - 24, f.x + 26, f.z + 24, [['n', 6], ['s', 5], ['e', 6], ['o', 5]]); this.building('house_a', f.x - 14, f.z - 14); this.building('house_b', f.x + 15, f.z + 14); this.building('windmill', f.x + 16, f.z - 12); this.palms(f.x - 23, f.z + 4, f.x - 8, f.z + 21, 14); this.palms(f.x + 6, f.z - 22, f.x + 23, f.z - 17, 6); for (let i = 0; i < 9; i++) g.stroke([[f.x - 8 + i * 2, f.z + 11], [f.x - 8 + i * 2, f.z + 21]], 1, 'rgb(0,130,0)', 0.2);
    this.building('pumpjack', p.x - 18, p.z - 12); this.building('pumpjack', p.x + 16, p.z - 16, 0.0); this.building('pumpjack', p.x - 20, p.z + 14); this.building('tank', p.x + 20, p.z + 6); this.building('tank', p.x + 20, p.z + 16); this.building('cont_1', p.x, p.z - 20, H); for (let i = 0; i < 6; i++) this.prop('barrel', p.x + 12 + R() * 4, p.z + 1 + R() * 10, R()); for (let i = 0; i < 12; i++) g.blob(p.x + (R() - 0.5) * 50, p.z + (R() - 0.5) * 44, 3 + R() * 6, 'rgb(0,120,0)');
    for (const s of [c, f, p]) box.flag.add(s.x + 1.5, s.z - 3.5);
    // --- aldeas abandonadas ---
    this.hamlets = [[-222, -56], [-60, -196], [150, -222], [252, 206], [-236, 214], [116, 256], [-156, -110], [20, -196], [-200, 0], [-208, 144], [-92, -244], [-250, -120]]; this.hamlets.forEach(([x, z], i) => { const a = (k) => 1 + (R() * k | 0); this.compound(x - 14, z - 12, x + 14, z + 12, [['n', a(5)], ['s', a(5)], ['e', a(4)], ['o', a(4)]]); this.building(i % 3 ? 'house_b' : 'house_a', x - 5, z - 4, i % 2 ? H : 0); if (i % 2) this.building('hut', x + 8, z + 6, 0); this.palms(x, z + 2, x + 11, z + 10, 6); this.prop(i % 2 ? 'car_wreck' : 'car_' + (1 + i % 3), x + 18, z + R() * 10 - 5, R() * 3, 1.08, [2.2, 4.8]); });
    // --- relieve: peñascos lejos de carreteras y lugares ---
    const spots = this.spots = [...SECTORS, ...NESTS, ...CAMPS, FORT, ...DEPOSITS, ...Object.values(BASE), ...HIDEOUTS.map(([x, z]) => ({ x, z })), ...this.hamlets.map(([x, z]) => ({ x, z }))], clear = (x, z, m) => (Math.abs(x) > 150 + m || Math.abs(z) > 146 + m) && !this.onRoad(x, z, 9 + m) && !spots.some((q) => Math.hypot(q.x - x, q.z - z) < (q === FORT ? 58 : 34) + m);
    for (let i = 0, n = 0; i < 1400 && n < 150; i++) { const x = (R() - 0.5) * 562, z = (R() - 0.5) * 562, k = R() < 0.35 ? 1 : R() < 0.5 ? 2 : 3, s = 0.75 + R() * 0.75; if (!clear(x, z, [0, 10, 9, 5][k] * s) || this.nav.isBlocked(x, z)) continue; this.mesa(k, x, z, Math.round(R() * 4) * H + (R() - 0.5) * 0.3, s); n++; if (R() < 0.4) { const a = R() * 6.28, X = x + Math.cos(a) * 14 * s, Z = z + Math.sin(a) * 14 * s; box.rocks.add(X, Z, R() * 6, 1.4 + R()); if (!this.nav.isBlocked(X, Z)) this.nav.rect(X, Z, 2.4, 2.4, 1, false, 10000 + (this.mesas = (this.mesas || 0) + 1)); } }
    for (let i = 0; i < 14; i++) { const x = (R() - 0.5) * 540, z = (R() - 0.5) * 540; if (clear(x, z, -10)) this.palms(x - 9, z - 9, x + 9, z + 9, 9); }
    const out = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 146 && !this.nav.isBlocked(x, z);
    for (let i = 0; i < 560; i++) { const x = (R() - 0.5) * 590, z = (R() - 0.5) * 590; if (out(x, z)) { if (i % 2) box.bush.add(x, z, R() * 6, 0.8 + R()); else box.rocks.add(x, z, R() * 6, 0.5 + R() * 0.7); } }
    for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * 560, z = (R() - 0.5) * 560; if (out(x, z)) g.blob(x, z, 6 + R() * 16, `rgb(0,${20 + R() * 45 | 0},0)`); } for (let i = 0; i < 34; i++) { let a = R() * 6.28, x = (R() - 0.5) * 540, z = (R() - 0.5) * 540; const q = [[x, z]]; for (let k = 0; k < 8; k++) { a += (R() - 0.5) * 0.8; x += Math.cos(a) * 18; z += Math.sin(a) * 18; q.push([x, z]); } g.tracks(q, R, 0.75 + R() * 0.4); }
    for (let i = 0; i < 26; i++) { const w = this.way[R() * this.way.length | 0], x = w[0] + 5 + R() * 2, z = w[1] + R() * 3; if (out(x, z) && !this.onRoad(x, z, 3.4)) this.prop('car_wreck', x, z, R() * 3, 1.08, [2.2, 4.8]); } ROUTES[0].pts.slice(1, -2).forEach(([x, z]) => { if (!this.nav.isBlocked(x + 7, z)) box.pole.add(x + 7, z, 0); });
  }
  /** Las tres regiones que rodean al desierto y las dunas del este: caminos, avanzadas, bosques y montañas. */
  wilds() {
    this.fires = []; const R = this.R, H = Math.PI / 2, g = this.ground, box = this.pool, S = (id) => SECTORS.find((q) => q.id === id), U = (a, b) => a + R() * (b - a);
    // --- base: industria y refugio ---
    this.lab = this.building('lab', BASE.lab.x, BASE.lab.z); this.smelter = this.building('smelter', BASE.smelter.x, BASE.smelter.z); this.shelter = this.building('shelter', BASE.shelter.x, BASE.shelter.z); this.pad = this.building('pad', BASE.pad.x, BASE.pad.z); for (const b of [this.lab, this.smelter, this.shelter]) b.ind = true;
    this.road([[122, 100], [112, 122], [92, 124], [70, 122], [61, 110]], 5); this.road([[100, 142], [100, 158]], 5);
    // --- caminos ---
    this.road([[-30, -284], [-14, -326], [-20, -362], [-52, -420], [-108, -462], [-140, -480]], 6); this.road([[-14, -326], [40, -350], [90, -384], [122, -396]], 6); this.road([[-52, -420], [0, -462], [56, -474]], 5);
    this.road([[-284, 78], [-332, 48], [-372, 32], [-420, 60], [-460, 120], [-486, 164]], 6); this.road([[-372, 32], [-392, -30], [-404, -90], [-424, -138]], 6); this.road([[-420, 60], [-470, 10], [-500, -30]], 5);
    this.road([[60, 206], [52, 270], [38, 330], [30, 372], [-20, 420], [-90, 462], [-150, 486]], 6); this.road([[30, 372], [80, 412], [130, 430], [180, 438]], 6); this.road([[38, 330], [-40, 350], [-104, 366]], 5);
    this.road([[284, 128], [334, 104], [384, 62], [424, 6], [444, -36], [474, -128]], 7); this.road([[334, 104], [350, 134], [400, 150], [438, 156]], 5); this.road([[424, 6], [392, -60], [380, -104]], 5);
    // --- autopistas y ciudad ---
    this.spots.push(...PUEBLOS.map(([x, z]) => ({ x, z }))); for (const a of AUTOPISTAS) this.autopista(a); this.road([[-60, -1040], [-82, -1056]], 6); this.road([[-1010, -44], [-1040, -76]], 6); this.road([[56, 940], [80, 956]], 6); this.road([[480, 610], [520, 420], [552, 346]], 6); this.road([[-640, -400], [-590, -320], [-566, -282]], 6); this.road([[-400, 700], [-450, 780], [-476, 838]], 6); this.road([[-20, -900], [90, -930], [160, -946]], 5); this.road([[-764, 200], [-860, 214], [-918, 208]], 5); this.road([[30, 900], [-70, 930], [-140, 952]], 5);
    const near = (x, z, d, me) => this.way.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < d * d && !me.has(p)); for (const a of AUTOPISTAS) { const me = new Set(a.P); this.asf.cinta(a.P, 10, FIRME.carretera, (x, z) => (near(x, z, 9, me) ? 0 : 1)); }
    this.ciudad(); this.pueblos();
    // --- avanzadas ---
    const e = S('estacion'), a = S('aserradero'), v = S('granero'), f = S('refineria'); this.building('polar', e.x - 14, e.z - 12); this.building('miltent', e.x + 15, e.z - 9); this.building('cont_1', e.x + 15, e.z + 7, H); for (const [x, z] of [[-6, 6], [7, -3], [12, 13]]) { box.campfire.add(e.x + x, e.z + z); this.fires.push([e.x + x, e.z + z]); }
    this.building('sawmill', a.x + 4, a.z - 17); this.building('hut', a.x - 14, a.z + 3, H); this.building('cont_2', a.x + 15, a.z + 6); this.building('ruin', a.x - 34, a.z - 26); this.building('barn', v.x - 16, v.z - 12); this.building('windmill', v.x + 15, v.z - 13); this.building('house_a', v.x + 17, v.z + 10); this.building('refinery', f.x - 2, f.z - 18); this.building('tank', f.x + 17, f.z - 6); this.building('tank', f.x + 17, f.z + 4); this.building('pumpjack', f.x - 18, f.z - 3); this.building('pumpjack', f.x + 14, f.z + 20);
    { const o = S('observatorio'), t = S('templo'), l = S('villa'); this.building('polar', o.x - 16, o.z - 13); this.building('radio', o.x + 12, o.z - 16); this.building('miltent', o.x + 17, o.z + 4); for (const [x, z] of [[-6, 7], [8, -3]]) { box.campfire.add(o.x + x, o.z + z); this.fires.push([o.x + x, o.z + z]); } for (const [x, z] of [[-18, -14], [18, -12], [-20, 14]]) this.building('ruin', t.x + x, t.z + z); this.building('hut', t.x + 15, t.z + 11, H); this.building('barn', l.x - 17, l.z - 12); this.building('house_a', l.x + 16, l.z - 14); this.building('house_a', l.x + 18, l.z + 10); this.building('windmill', l.x - 16, l.z + 14); }
    for (const s of [e, a, v, f, ...['observatorio', 'templo', 'villa', 'plaza', 'comisaria', 'renacer', 'estacion_c', 'central'].map(S)]) { box.flag.add(s.x + 1.5, s.z - 3.5); for (const [x, z, r] of [[-8, 11, 0], [8, 11, 0], [-12, 0, H]]) box.sandbags.add(s.x + x, s.z + z, r); for (let i = 0; i < 5; i++) box.crate.add(s.x + U(-9, 9), s.z + U(-9, 2), R()); for (let i = 0; i < 5; i++) g.blob(s.x + U(-18, 18), s.z + U(-16, 16), U(6, 12), 'rgb(0,60,0)'); }
    for (const [x, z] of [[-26, -40], [40, 30]]) this.building('ruin', -430 + x * 2, 0 + z * 2 + 20); for (let i = 0; i < 26; i++) { const x = v.x + U(-60, 70), z = v.z + U(-40, 50); if (!this.nav.isBlocked(x, z) && !this.onRoad(x, z, 4)) box.bale.add(x, z, R() * 6, U(0.9, 1.15)); } for (let k = 0; k < 4; k++) { const x = v.x + [-52, 44, -44, 56][k], z = v.z + [-6, -34, 34, 28][k]; for (let i = 0; i < 9; i++) g.stroke([[x - 14, z - 12 + i * 3], [x + 14, z - 12 + i * 3]], 1.4, 'rgb(0,120,0)', 0.3); }
    // --- escondites de supervivientes, nidos y yacimientos ---
    for (const [x, z] of HIDEOUTS) { const b = biomeAt(x, z); if (b !== 'ciudad' && Math.max(Math.abs(x), Math.abs(z)) > 290) { this.building(b === 'nieve' ? 'miltent' : b === 'selva' ? 'hut' : 'house_b', x - 7, z - 5, R() < 0.5 ? H : 0); if (R() < 0.6) this.building('hut', x + 7, z - 4, 0); this.prop('car_' + (1 + (R() * 3 | 0)), x + 9, z + 6, R() * 3, 1.08, [2.2, 4.8]); for (let i = 0; i < 3; i++) box.crate.add(x + U(-4, 5), z + U(-2, 3), R()); } box.campfire.add(x, z + 2); this.fires.push([x, z + 2]); g.blob(x, z, 13, 'rgb(0,70,0)'); }
    for (const n of NESTS) if (Math.max(Math.abs(n.x), Math.abs(n.z)) > 290) { for (let i = 0; i < 14; i++) g.blob(n.x + U(-14, 14), n.z + U(-14, 14), U(5, 12), 'rgb(0,95,0)'); }
    for (const d of DEPOSITS) { box['ore_' + d.ore].add(d.x, d.z, R() * 6, 1.15); for (let i = 0; i < 5; i++) g.blob(d.x + U(-6, 6), d.z + U(-6, 6), U(5, 9), 'rgb(0,85,0)'); }
    // --- cordillera que cierra el mundo y relieve interior ---
    const wall = (x, z, s) => { const b = biomeAt(x, z), k = R() < 0.6 ? 1 : 2; if (b === 'ciudad') return; if (b === 'desierto') this.mesa(k, x, z, Math.round(R() * 4) * H + U(-0.15, 0.15), s); else this.cliff(b[0], k, x, z, Math.round(R() * 4) * H + U(-0.15, 0.15), s); };
    for (let t = -HALF + 6; t < HALF; t += 15) for (const [x, z] of [[t, -HALF + 7], [t, SOUTH], [-HALF + 7, t], [HALF - 7, t]]) if (z <= SOUTH) for (const e of [0, 11]) wall(x + U(-3, 3) + (Math.abs(x) > HALF - 9 ? -Math.sign(x) * e : 0), z + U(-4, 4) + (z < -HALF + 9 ? e : z === SOUTH ? -e : 0), U(1.05, 1.6));
    const sg = new Map(), sk = (x, z) => Math.floor(x / 64) * 4096 + Math.floor(z / 64); for (const q of this.spots) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = sk(q.x + i * 64, q.z + j * 64); if (!sg.has(k)) sg.set(k, []); sg.get(k).push(q); } const NO = [], spot = (x, z) => sg.get(sk(x, z)) || NO;
    const clear = (x, z, m) => !this.onRoad(x, z, 8 + m) && !spot(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < 30 + m), out = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 288, any = () => U(-HALF + 24, HALF - 24), anz = () => U(-HALF + 24, SOUTH - 20);
    for (let i = 0, n = 0; i < 15000 && n < 1050; i++) { const x = any(), z = anz(), s = U(0.7, 1.35); if (!out(x, z) || biomeAt(x, z) === 'ciudad' || !clear(x, z, 9 * s) || this.nav.isBlocked(x, z)) continue; wall(x, z, s); n++; }
    // --- vegetación: arboledas densas con claros ---
    const grove = (x, z) => Math.sin(x * 0.042 + 1.3) * Math.sin(z * 0.037 + x * 0.013) + 0.5 * Math.sin(x * 0.09 - z * 0.071), tree = (k, x, z, s) => { this.addTree(k, x, z, R() * 6.28, s); };
    for (let i = 0; i < 60000; i++) {
      const x = any(), z = anz(), b = biomeAt(x, z); if (b === 'ciudad' || (b === 'desierto' && !out(x, z))) continue; if (this.nav.isBlocked(x, z)) continue; const q = grove(x, z), r = R(), road = this.onRoad(x, z, 6.5), far = !road && !spot(x, z).some((p) => Math.abs(p.x - x) < 21 && Math.abs(p.z - z) < 19);
      if (road) continue; if (b === 'desierto') { if (i % 3 === 0) { const m = r < 0.45, s = U(0.7, 2); (m ? box.bush : box.rocks).add(x, z, R() * 6, m ? s : 0.3 + s * 0.42); } else if (q > 0.75 && far && r < 0.4) tree('palm_' + (1 + (R() * 3 | 0)), x, z, U(0.8, 1.15)); }
      else if (b === 'nieve') { if (q > -0.1 && far && r < 0.62) tree(r < 0.06 ? 'pine_3' : r < 0.34 ? 'pine_1' : 'pine_2', x, z, U(0.75, 1.3)); else if (r > 0.86) box.drift.add(x, z, R() * 6, U(0.7, 1.7)); else if (r > 0.78) box.snowrock.add(x, z, R() * 6, U(0.6, 1.5)); }
      else if (b === 'selva') { if (q > -0.45 && far && r < 0.6) tree(r < 0.26 ? 'giant_1' : 'giant_2', x, z, U(0.75, 1.2)); else if (far) (r < 0.8 ? box.fern : box.broad).add(x, z, R() * 6, U(0.8, 1.7)); }
      else if (q > 0.25 && far && r < 0.5) tree(r < 0.24 ? 'oak_1' : r < 0.36 ? 'oak_2' : 'poplar', x, z, U(0.8, 1.25)); else if (r > 0.3) box.tuft.add(x, z, R() * 6, U(0.8, 1.6)); else if (r > 0.26) box.rocks.add(x, z, R() * 6, U(0.5, 1.2));
    }
    for (let i = 0; i < 260; i++) { let q = R() * 6.28, x = any(), z = anz(); if (!out(x, z) || biomeAt(x, z) === 'ciudad') continue; const p = [[x, z]]; for (let k = 0; k < 8; k++) { q += U(-0.4, 0.4); x += Math.cos(q) * 18; z += Math.sin(q) * 18; p.push([x, z]); } g.tracks(p, R, U(0.75, 1.15)); }
    for (let i = 0; i < 60; i++) { const w = this.way[R() * this.way.length | 0], x = w[0] + U(5, 7), z = w[1] + R() * 3; if (out(x, z) && !this.nav.isBlocked(x, z) && !this.onRoad(x, z, 3.4) && !this.spots.some((q) => Math.hypot(q.x - x, q.z - z) < 24)) this.prop('car_wreck', x, z, R() * 3, 1.08, [2.2, 4.8]); }
  }
  cliff(b, k, x, z, ry, s) { const r = [0, 8.5, 5.5][k] * s, id = 10000 + (this.mesas = (this.mesas || 0) + 1); this.pool[`cliff_${b}${k}`].add(x, z, ry, s); const c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)), L = k === 2 ? 1.4 : 1, a = r * (1 + (L - 1) * c), d = r * (1 + (L - 1) * n); this.nav.rect(x, z, a * 1.8, d * 1.2, 1, true, id); this.nav.rect(x, z, a * 1.2, d * 1.8, 1, true, id); this.ground.blob(x, z, Math.max(a, d) * 1.6, 'rgb(0,60,0)'); }
  /** Tramo de sacos o de gaviones: puede ir en cualquier dirección y marca las celdas que pisa. */
  muro(kind, x, z, ry) { if (this.walls.length > 1990) return null; const g = kind === 'gavion', id = 1000 + this.walls.length, k = g ? 'gavion' : 'sacos', hp = g ? 1500 : 300, w = { id, k, i: this.pool[k].add(x, z, ry), x, z, ry, campo: kind, hp, maxHp: hp, alive: true, wall: true }, L = [], c = Math.cos(ry), s = -Math.sin(ry), h = g ? 1.7 : 0.8; for (let t = -h; t <= h + 0.01; t += 0.8) for (const o of g ? [-0.5, 0.5] : [0]) L.push([x + c * t + s * o, z + s * t - c * o, 2, g]); this.walls.push(w); this.nav.pon(id, L); return w; }
  breakWall(w) { if (!w.alive) return; w.alive = false; if (w.post) w.post.alive = false; this.pool[w.k].hide(w.i); if (w.campo) { this.pool[w.k + '_roto'].add(w.x, w.z, w.ry); this.nav.clear(w.id); return; } this.pool[w.firm ? 'ramp_broken' : 'wall_broken'].add(w.x, w.z, w.ry + (Math.random() < 0.5 ? Math.PI : 0)); this.nav.clear(w.id); }
  wallById(id) { return this.walls[id - 1000]; }
}
Object.assign(GameMap.prototype, Ciudad, Barrio, Urbano);
