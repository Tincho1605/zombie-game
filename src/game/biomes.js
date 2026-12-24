// Los cinco biomas: dónde está cada uno, qué ventaja y qué inconveniente tiene, y el tiempo que hace.
import { HALF } from './nav.js';
export const BIO = ['desierto', 'nieve', 'selva', 'valle', 'ciudad'];
/** Límites de la ciudad y medida de sus manzanas (acera a acera) y calles. */
export const CITY = { x0: 640, z0: -544, nx: 11, nz: 15, pitch: 70, street: 14 }; CITY.x1 = CITY.x0 + CITY.nx * CITY.pitch; CITY.z1 = CITY.z0 + CITY.nz * CITY.pitch;
export const BIOMES = {
  desierto: { name: 'Desierto', icon: 'sun', col: '#c79a5e', rare: 'uranio', pro: 'Aire limpio: +8 % de alcance y vehículos más rápidos', con: 'Territorio bandido y tormentas de arena que ciegan', range: 1.08, veh: 1.15, zed: 1, horde: 1 },
  nieve: { name: 'Nieve', icon: 'snow', col: '#dfe9f5', rare: 'titanio', pro: 'Los zombis van un 32 % más lentos y son menos', con: 'Frío: la infantería se congela lejos del calor', range: 1, veh: 0.9, zed: 0.68, horde: 0.7 },
  selva: { name: 'Selva', icon: 'leaf', col: '#4f7a34', rare: 'resina', pro: 'Minas un 50 % más ricas; la tropa se cura y se cubre', con: 'Espesura: −28 % de alcance, más corredores y tóxicos', range: 0.72, veh: 0.8, zed: 1, horde: 1, mine: 1.5, heal: 1.4, cover: 0.75 },
  valle: { name: 'Valle', icon: 'wheat', col: '#a3ad55', rare: 'litio', pro: 'Fértil: más supervivientes y doble suministro por baja', con: 'Campo abierto: las hordas son un 40 % mayores', range: 1, veh: 1.05, zed: 1.05, horde: 1.4, sup: 2 },
  bajo: { name: 'Subsuelo', icon: 'dig', col: '#5d4630', rare: 'uranio', pro: 'A cubierto de la intemperie y de las hordas; atajo entre dos puntos del mapa', con: 'Combate a quemarropa, trampas y poca luz: −25 % de alcance', range: 0.75, veh: 0.5, zed: 1, horde: 1, cover: 0.85 },
  ciudad: { name: 'Ciudad', icon: 'city', col: '#85878a', rare: 'circuitos', pro: 'Edificios donde cubrirse, botín en cada portal y suministro ×1,5 por baja', con: 'Combate cercano: −12 % de alcance, infectados dentro de las casas y francotiradores', range: 0.88, veh: 0.95, zed: 1, horde: 1.2, cover: 0.8, sup: 1.5 },
};
const { sin, abs, max } = Math;
/** Índice de bioma. El desierto ocupa el centro y el este; nieve al norte, selva al oeste y valle al sur, con bordes irregulares. */
export function bioIndex(x, z) {
  const w = 15 * sin(x * 0.031 + z * 0.017) + 11 * sin(z * 0.043 - x * 0.021) + 6 * sin(x * 0.11 + z * 0.09), ax = abs(x), az = abs(z);
  if (x > CITY.x0 - 26 + w * 0.5 && x < CITY.x1 + 24 + w * 0.5 && z > CITY.z0 - 26 + w * 0.5 && z < CITY.z1 + 24 + w * 0.5) return 4;
  if (max(ax, az) + w < 302) return 0; if (ax + w * 1.6 > az) return x > 0 ? 0 : 2; return z < 0 ? 1 : 3;
}
export const GRID = HALF * 2 / 8, grid = new Uint8Array(GRID * GRID);
for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) grid[j * GRID + i] = bioIndex((i + 0.5) * 8 - HALF, (j + 0.5) * 8 - HALF);
const c = (v) => max(0, Math.min(GRID - 1, (v + HALF) / 8 | 0));
/** Bioma de un punto, por tabla: se consulta miles de veces por segundo. */
export const biomeAt = (x, z) => z > 1354 ? 'bajo' : BIO[grid[c(z) * GRID + c(x)]];
/** Mezcla suave de los pesos nieve, selva, valle y ciudad para teñir el suelo: dos pasadas de desenfoque sobre la tabla. */
export function biomePixels() {
  const p = new Uint8Array(GRID * GRID * 4), t = new Float32Array(GRID * GRID), K = [1, 2, 3, 2, 1], q = (v) => max(0, Math.min(GRID - 1, v));
  for (let b = 1; b < 5; b++) { for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { let s = 0; for (let k = -2; k <= 2; k++) if (grid[j * GRID + q(i + k)] === b) s += K[k + 2]; t[j * GRID + i] = s; } for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { let s = 0; for (let k = -2; k <= 2; k++) s += t[q(j + k) * GRID + i] * K[k + 2]; p[(j * GRID + i) * 4 + b - 1] = s / 81 * 255; } }
  return p;
}
/** Luz y tiempo de cada bioma para el render: sol, cielo, nieve, lluvia. */
export const MOOD = {
  desierto: { sun: [1, 0.91, 0.81, 4.0], sky: [0.71, 0.75, 0.88, 2.15], snow: 0, rain: 0, mist: 0 }, nieve: { sun: [0.92, 0.95, 1, 2.55], sky: [0.66, 0.78, 1, 1.75], snow: 1, rain: 0, mist: 0.16 },
  selva: { sun: [1, 0.96, 0.80, 3.3], sky: [0.66, 0.84, 0.78, 2.1], snow: 0, rain: 0.8, mist: 0.10 }, valle: { sun: [1, 0.94, 0.82, 3.9], sky: [0.72, 0.82, 0.94, 2.2], snow: 0, rain: 0, mist: 0 },
  ciudad: { sun: [1, 0.93, 0.84, 3.5], sky: [0.70, 0.77, 0.90, 2.3], snow: 0, rain: 0, mist: 0.05 }, bajo: { sun: [1, 0.85, 0.6, 0.02], sky: [0.95, 0.82, 0.68, 0.95], snow: 0, rain: 0, mist: 0.02 },
};
for (const k in MOOD) MOOD[k].cielo = k;
