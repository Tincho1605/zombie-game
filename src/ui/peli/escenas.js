// Platós del modo película: mundos montados solo para rodar, donde la batalla se alimenta sola y nadie pierde.
import { HQ } from '../../game/map.js'; import { DAY } from '../../game/night.js'; import { MOOD } from '../../game/biomes.js';
const TAU = Math.PI * 2, R0 = Math.random, hyp = Math.hypot, uno = (L) => L[R0() * L.length | 0], U = (a, b) => a + R0() * (b - a);
/** Hora del día, en segundos del reloj del juego. */
export const HORAS = { alba: ['Amanecer', 288], dia: ['Mediodía', 60], tarde: ['Atardecer', 173], noche: ['Noche', 222] };
/** Tiempo que hace: se mezcla con la luz propia del bioma. */
export const CLIMAS = { suyo: ['El de la zona'], claro: ['Despejado', { rain: 0, snow: 0, mist: 0 }], lluvia: ['Lluvia', { rain: 1, snow: 0, mist: 0.12 }, 0.62], nieve: ['Nevada', { snow: 1.4, rain: 0, mist: 0.2 }, 0.75], niebla: ['Niebla', { mist: 0.26, rain: 0 }, 0.75], arena: ['Tormenta de arena', { rain: 0, snow: 0 }, 0.8, 0.85] };
/**
 * at: centro de la acción; r: a qué distancia pelean; h: hora; mira: por dónde llega la horda, en radianes; tropa: escuadras que se reponen solas;
 * zed: infectados al ataque a la vez; band: bandidos a la vez; civ: grupos de vecinos huyendo; aire: helicópteros.
 */
export const ESCENAS = [
  { id: 'zona', n: 'Zona Cero', d: 'La avenida donde empezó todo. Tanques contra la horda.', i: 'target', at: [70, 42], h: 'dia', mira: 3.6, tropa: ['rifle', 'rifle', 'mg', 'tank', 'technical', 'gren'], zed: 95, bruto: 2, aire: ['apache'] },
  { id: 'ciudad', n: 'Ciudad tomada', d: 'Un cruce rodeado de bloques y miles de vecinos.', i: 'city', at: [920, 16], h: 'tarde', mira: 0, tropa: ['rifle', 'op', 'mg', 'bradley', 'rifle', 'medic'], zed: 120, bruto: 1, aire: ['blackhawk'] },
  { id: 'noche', n: 'Noche en la base', d: 'Focos, bengalas y la muralla aguantando.', i: 'moon', at: [HQ.x - 26, HQ.z - 26], h: 'noche', mira: 3.93, tropa: ['rifle', 'mg', 'flame', 'rifle', 'tank', 'sniper'], fijo: ['turret', 'turret', 'cram'], zed: 110, bruto: 2 },
  { id: 'bandidos', n: 'Asalto', d: 'Bandidos y soldados, casa por casa.', i: 'grenade', at: [206, 24], h: 'alba', mira: 1.2, tropa: ['rifle', 'op', 'mg', 'technical', 'rifle'], zed: 26, band: 22 },
  { id: 'hielo', n: 'Frente del hielo', d: 'La estación polar, medio enterrada en la ventisca.', i: 'snow', at: [-20, -350], h: 'dia', clima: 'nieve', mira: 3.14, tropa: ['rifle', 'op', 'flame', 'apc', 'medic'], zed: 80, bruto: 2 },
  { id: 'selva', n: 'La selva', d: 'Lluvia, maleza y algo que se mueve entre los árboles.', i: 'leaf', at: [-378, 40], h: 'tarde', clima: 'lluvia', mira: 4.4, tropa: ['rifle', 'flame', 'mg', 'rifle', 'apc'], zed: 80, band: 6 },
  { id: 'huida', n: 'La huida', d: 'Vecinos corriendo hacia los últimos soldados.', i: 'people', at: [90, 818], h: 'tarde', clima: 'niebla', mira: 0.6, tropa: ['rifle', 'medic', 'technical', 'rifle'], zed: 75, civ: 4 },
];
const enSuelo = (g, x, z, veh) => g.nav.free(x, z, 16, veh);
const manda = (g, s, x, z) => { const p = enSuelo(g, x, z, s.veh); if (s.d.air) g.orderAir([s], p[0], p[1]); else g.move(s, p[0], p[1]); };
/** Prepara el mundo: nada de esto se guarda ni cuenta como partida. */
export function monta(g, E, o = {}) {
  g.peli = E; g.phase = 'peli'; g.nextWave = g.raidT = g.stormT = g.crateT = 1e9; g.convoyCd = 1e9; g.levelOff = true; g.horaPeli = HORAS[o.h || E.h][1]; g.dark = undefined; E.h = o.h || E.h; g.climaPeli = E.clima || 'suyo'; g.seen.fill(255); g.fogPix.fill(255); g.fogMap.needsUpdate = true; const [x, z] = E.at;
  for (const q of g.zeds) if (hyp(q.x - x, q.z - z) < 34) { q.dead = true; if (q.obj) g.scene.remove(q.obj); } g.zeds = g.zeds.filter((q) => !q.dead); g.vaciaCalles(x, z, 30); E.k = { t: 0, o: 4, b: 0, c: 1, a: 2, tropa: [], aire: [], civ: [], banda: null };
  E.tropa.forEach((t, i) => { const a = E.mira + Math.PI + (i / E.tropa.length - 0.5) * 2.6, s = pon(g, E, t, x + Math.sin(a) * U(8, 21), z + Math.cos(a) * U(8, 21)); for (let k = i % 3; k > 0; k--) g.promote(s, true); }); for (const t of E.fijo || []) { const p = g.nav.free(x + U(-16, 16), z + U(-16, 16), 10); g.squad(t, p[0], p[1], E.mira); }
  g.computeFlow(); g.nav.work(200); for (let i = 0; i < 4; i++) llegan(g, E, Math.round(E.zed / 7), E.mira + (i - 1.5) * 0.5, U(30, 46)); if (E.band) banda(g, E, Math.ceil(E.band * 0.6)); if (E.civ) for (let i = 0; i < 2; i++) huyen(g, E); if (E.aire) for (const t of E.aire) heli(g, E, t);
}
function pon(g, E, t, x, z) { const p = enSuelo(g, x, z, !!g.stage && /tank|technical|apc|bradley/.test(t)), s = g.squad(t, p[0], p[1], E.mira); s.elenco = true; g.stats.built--; E.k.tropa.push(s); return s; }
/** Oleada pequeña que llega andando desde fuera de cuadro. */
function llegan(g, E, n, a = E.mira + U(-0.9, 0.9), d = U(44, 60)) { const k = g.zeds.length, p = enSuelo(g, E.at[0] + Math.sin(a) * d, E.at[1] + Math.cos(a) * d); g.spawnPack(p[0], p[1], n, 11); for (const q of g.zeds.slice(k)) { q.siege = false; q.hunt = true; } }
/** Mantiene viva la escena: repone a quien cae, hace que se muevan y que siempre haya con quién pelear. */
export function mantiene(g, dt) {
  const E = g.peli; if (!E || !dt) return; const K = E.k, [x, z] = E.at; g.hq.hp = g.hq.maxHp; g.pending = 0; g.supply = 500; g.stock = 100; K.t -= dt; K.o -= dt; K.b -= dt; K.c -= dt; K.a -= dt; const cerca = g.zeds.filter((q) => !q.dead && !q.d.bandit && q.hunt && hyp(q.x - x, q.z - z) < 78);
  if (K.t <= 0) {
    K.t = 1.4; const n = E.zed * (K.mas > 0 ? 1.8 : 1); if (K.mas > 0) K.mas -= 1.4; if (cerca.length < n) llegan(g, E, Math.min(26, Math.round((n - cerca.length) * 0.4) + 3)); if (E.bruto && cerca.filter((q) => q.d.heavy).length < E.bruto && R0() < 0.09) { const a = E.mira + U(-0.6, 0.6), p = enSuelo(g, x + Math.sin(a) * 52, z + Math.cos(a) * 52); g.zed('brute', p[0], p[1]); }
    // los que se pierden hacia la base vuelven a la escena o se quedan dormidos
    for (const q of cerca) { const d = hyp(q.x - x, q.z - z); if (!q.tgt && d > 20 && (q.lz ??= 0) < g.t) { q.lz = g.t + 3; const s = uno(K.tropa.filter((w) => w.alive)); if (s) { q.dx = (s.x - q.x) / (d || 1); q.dz = (s.z - q.z) / (d || 1); } } }
    K.tropa = K.tropa.filter((s) => s.alive); for (const s of K.tropa) { for (const m of s.members) if (m.st === 'ok') m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.045); if (s.veh) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.02); s.mun = 1; if (s.gas !== undefined) s.gas = 1; s.frags = Math.max(s.frags || 0, 1); }
    const falta = E.tropa.filter((t, i) => K.tropa.filter((s) => s.type === t).length < E.tropa.slice(0, i + 1).filter((q) => q === t).length); if (falta.length && R0() < 0.5) { const a = E.mira + Math.PI + U(-0.5, 0.5), s = pon(g, E, falta[0], x + Math.sin(a) * 46, z + Math.cos(a) * 46); manda(g, s, x + U(-10, 10), z + U(-10, 10)); }
  }
  if (K.o <= 0) { K.o = U(3.5, 7); const L = K.tropa.filter((s) => s.alive && !s.d.air), s = uno(L); if (s) { const a = E.mira + Math.PI + U(-1.5, 1.5), d = U(3, 20); manda(g, s, x + Math.sin(a) * d, z + Math.cos(a) * d); } }
  if (E.band && K.b <= 0) { K.b = 5; const B = g.bandits.filter((q) => !q.dead && hyp(q.x - x, q.z - z) < 110); if (B.length < E.band * 0.6) banda(g, E, Math.ceil(E.band * 0.5)); }
  if (E.civ && K.c <= 0) { K.c = 6; K.civ = K.civ.filter((s) => s.alive); for (const s of [...K.civ]) if (hyp(s.x - s.fin[0], s.z - s.fin[1]) < 7) { s.alive = false; g.squads.splice(g.squads.indexOf(s), 1); } if (K.civ.length < E.civ) huyen(g, E); }
  if (E.aire && K.a <= 0) { K.a = U(9, 15); K.aire = K.aire.filter((s) => s.alive); for (const t of E.aire) if (!K.aire.some((s) => s.type === t)) heli(g, E, t); for (const s of K.aire) { s.hp = s.maxHp; s.ammo = 999; s.fuel = 999; const a = R0() * TAU; manda(g, s, x + Math.sin(a) * 24, z + Math.cos(a) * 24); } }
}
function heli(g, E, t) { const a = E.mira + Math.PI, s = g.squad(t, E.at[0] + Math.sin(a) * 95, E.at[1] + Math.cos(a) * 95, E.mira); s.x = E.at[0] + Math.sin(a) * 95; s.z = E.at[1] + Math.cos(a) * 95; s.alt = s.d.alt; g.stats.built--; E.k.aire.push(s); manda(g, s, E.at[0], E.at[1]); }
function banda(g, E, n) { const a = E.mira + U(-0.4, 0.4), p = enSuelo(g, E.at[0] + Math.sin(a) * 56, E.at[1] + Math.cos(a) * 56), b = g.band('hq', { x: p[0], z: p[1], alive: false, name: 'Bandidos' }, n); b.goal = { x: E.at[0], z: E.at[1] }; }
function huyen(g, E) { const a = E.mira + U(-0.7, 0.7), p = enSuelo(g, E.at[0] + Math.sin(a) * 34, E.at[1] + Math.cos(a) * 34), f = enSuelo(g, E.at[0] - Math.sin(a) * 42, E.at[1] - Math.cos(a) * 42), s = g.squad(R0() < 0.5 ? 'civ' : 'civ2', p[0], p[1]); g.stats.built--; s.fin = f; s.exit = { x: f[0], z: f[1] }; g.sendTo(s, f[0], f[1]); E.k.civ.push(s); }
/** Añade algo a la escena a petición de quien rueda. */
export function anade(g, E, que) {
  const [x, z] = E.at, K = E.k; ({ soldados: () => { for (const t of ['rifle', 'op']) { const s = pon(g, E, t, x + U(-9, 9), z + U(-9, 9)); manda(g, s, x + U(-14, 14), z + U(-14, 14)); } }, tanque: () => { const a = E.mira + Math.PI, s = pon(g, E, 'tank', x + Math.sin(a) * 26, z + Math.cos(a) * 26); manda(g, s, x, z); }, heli: () => heli(g, E, 'apache'), horda: () => { K.mas = 22; for (let i = 0; i < 4; i++) llegan(g, E, 24, E.mira + (i - 1.5) * 0.45, 46); }, bruto: () => { for (const s of [-1, 1]) { const p = enSuelo(g, x + Math.sin(E.mira + s * 0.3) * 36, z + Math.cos(E.mira + s * 0.3) * 36); g.zed('brute', p[0], p[1]); } }, bandidos: () => banda(g, E, 12), gente: () => { for (let i = 0; i < 3; i++) huyen(g, E); },
    misil: () => { const a = E.mira + Math.PI, p = enSuelo(g, x + Math.sin(a) * 88, z + Math.cos(a) * 88, true), s = g.squad('tel', p[0], p[1], E.mira); g.stats.built--; s.reload = 0; const tx = x + Math.sin(E.mira) * 40, tz = z + Math.cos(E.mira) * 40; g.fire(s, tx, tz); }, bombas: () => { const a = E.mira + Math.PI / 2; for (let i = 0; i < 2; i++) g.after(i * 0.9, () => g.plane(x + Math.sin(E.mira) * (30 + i * 14), z + Math.cos(E.mira) * (30 + i * 14), Math.sin(a), Math.cos(a))); } })[que]?.();
}
/** Luz y tiempo de la escena sobre los del bioma. Devuelve [mood, arena]. */
export function clima(g, b) { const M = MOOD[b], c = CLIMAS[g.climaPeli]; if (!c?.[1]) return [M, b === 'desierto' ? g.storm || 0 : 0]; const k = c[2] ?? 1; return [{ ...M, ...c[1], sun: [M.sun[0], M.sun[1], M.sun[2], M.sun[3] * k], sky: M.sky }, c[3] || 0]; }
export { DAY };
