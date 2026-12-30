// La campaña de una ciudad por barrios, sin pantalla ni partida: qué barrios son tuyos, cuáles amenaza la plaga, qué se gana y qué se compra.
// Cada combate es un día. Al acabar, la plaga elige barrios tuyos de la frontera y avisa con tres días de margen.
import { rnd } from './azar.js';
/** Mejoras que duran toda la campaña. `f` se aplica a la partida al entrar en un barrio, con el nivel comprado. */
export const MEJORAS = [
  { id: 'arma', i: 'ammo', n: 'Armamento', v: '+12 % de daño', c: 110, max: 5, f: (g, k) => { g.mod.dmg *= 1 + 0.12 * k; } },
  { id: 'vida', i: 'shield', n: 'Protección', v: '+15 % de vida', c: 100, max: 5, f: (g, k) => { g.mod.hp *= 1 + 0.15 * k; g.mod.vehHp *= 1 + 0.15 * k; } },
  { id: 'vista', i: 'eye', n: 'Miras', v: '+6 % de alcance', c: 120, max: 3, f: (g, k) => { g.mod.range *= 1 + 0.06 * k; } },
  { id: 'art', i: 'grenade', n: 'Artillería', v: 'Ataques un 10 % antes', c: 130, max: 4, f: (g, k) => { g.mod.powerCd *= 1 - 0.1 * k; g.mod.reload *= 1 - 0.1 * k; } },
  { id: 'caja', i: 'coin', n: 'Fondos', v: '+70 al entrar', c: 90, max: 5, f: (g, k) => { g.supply += 70 * k; } },
  { id: 'base', i: 'hq', n: 'Base', v: '+20 % de resistencia', c: 90, max: 4, f: (g, k) => { g.hq.maxHp = g.hq.hp = Math.round(g.hq.maxHp * (1 + 0.2 * k)); } },
  { id: 'trans', i: 'truck', n: 'Transporte', v: '2 unidades más viajan contigo', c: 100, max: 4 },
];
/** Lugares de verdad que ayudan mientras el barrio es tuyo. */
export const ENCLAVES = {
  1: { n: 'Puerto', v: '+90 al entrar en cada barrio', f: (g) => { g.supply += 90; } },
  7: { n: 'Faro de Punta Carretas', v: '+8 % de alcance', f: (g) => { g.mod.range *= 1.08; } },
  10: { n: 'Hospital de Clínicas', v: '+15 % de vida de la infantería', f: (g) => { g.mod.hp *= 1.15; } },
  34: { n: 'Talleres de Peñarol', v: 'Vehículos con un 20 % más de vida', f: (g) => { g.mod.vehHp *= 1.2; } },
  35: { n: 'Fortaleza del Cerro', v: 'Explosiones un 15 % mayores', f: (g) => { g.mod.blast *= 1.15; } },
  38: { n: 'Refinería de La Teja', v: 'Más ingresos en cada barrio', f: (g) => { g.mod.income += 0.8; } },
  41: { n: 'Palacio Legislativo', v: '+10 % de daño', f: (g) => { g.mod.dmg *= 1.1; } },
  50: { n: 'Terminal Tres Cruces', v: '2 unidades más viajan contigo', cupo: 2 },
  60: { n: 'Aeropuerto de Melilla', v: 'Bombardeo con dos aviones', f: (g) => { g.mod.planes = 2; } },
};
export const MARGEN = 3, GUARDIA = 3, DIF = [['recluta', 'Recluta', 0.78], ['normal', 'Normal', 1], ['veterano', 'Veterano', 1.22]];
/** Una campaña nueva: el barrio de origen es el primero que hay que liberar. */
export const nueva = (dif = 'normal') => ({ v: 1, dif, o: 0, dia: 1, f: 0, b: {}, am: {}, m: {}, t: [], gan: 0, per: 0, intentos: {}, fin: 0 });
/** El tiempo que hará al entrar en un barrio ese día: hora del reloj y cielo. El primer combate, de día y despejado. */
export const TIEMPO = { sol: 'Despejado', nubes: 'Niebla', lluvia: 'Lluvia', tarde: 'Al atardecer', noche: 'De noche', nochell: 'De noche y con lluvia' };
export function tiempo(C, n) { if (!libres(C).length) return { k: 'sol', hora: 0 }; const h = ((C.dia * 73 + n * 37 + C.dia * n * 11) % 97 + 97) % 97, k = h < 38 ? 'sol' : h < 50 ? 'nubes' : h < 66 ? 'lluvia' : h < 80 ? 'tarde' : h < 92 ? 'noche' : 'nochell'; return { k, hora: k === 'tarde' ? 170 : k[0] === 'n' && k !== 'nubes' ? 196 : 0, cielo: k === 'nubes' ? 'niebla' : k === 'lluvia' || k === 'nochell' ? 'lluvia' : '' }; }
export const libre = (C, n) => !!C.b[n];
export const libres = (C) => Object.keys(C.b).map(Number);
const de = (P, n) => P.b.find((q) => q.n === n);
/** Barrios a los que se puede entrar: los vecinos de los tuyos; el primer día, cualquiera. */
export function abiertos(C, P) { const L = libres(C); return L.length ? new Set(L.flatMap((n) => de(P, n).v).filter((n) => !C.b[n])) : new Set(P.b.map((q) => q.n)); }
/** Pasos de barrio en barrio desde el de origen. */
export function lejos(C, P, n) { if (!C.o) return 0; const D = new Map([[C.o, 0]]), Q = [C.o]; while (Q.length) { const a = Q.shift(); if (a === n) break; for (const b of de(P, a).v) if (!D.has(b)) { D.set(b, D.get(a) + 1); Q.push(b); } } return D.get(n) ?? 6; }
/** Dureza de 1 a 10: cuanto más lejos y más barrios tienes, más concentrada está la plaga en los que quedan. */
export const nivel = (C, P, n) => Math.max(1, Math.min(10, 1 + Math.floor(lejos(C, P, n) * 0.6 + libres(C).length / 9 + (de(P, n).e > 85 ? 0.6 : 0))));
/** Lo que cuesta de verdad: la dureza del barrio y la de la campaña, en el factor que usa la partida. */
export const fuerza = (C, P, n) => (0.8 + 0.13 * (nivel(C, P, n) - 1)) * (DIF.find((d) => d[0] === C.dif) || DIF[1])[2] * (1 - Math.min(0.3, (C.intentos[n] || 0) * 0.1));
export const focosDe = (C, P, n) => Math.min(6, 3 + (nivel(C, P, n) > 2) + (nivel(C, P, n) > 5) + (de(P, n).k > 3));
export const premio = (C, P, n) => Math.round((55 + de(P, n).e * 0.45 + nivel(C, P, n) * 9) / 5) * 5;
export const cupo = (C) => 3 + 2 * (C.m.trans || 0) + libres(C).reduce((a, n) => a + (ENCLAVES[n]?.cupo || 0), 0);
export const precio = (C, id) => { const q = MEJORAS.find((m) => m.id === id), k = C.m[id] || 0; return k >= q.max ? 0 : Math.round(q.c * (1 + 0.9 * k) / 5) * 5; };
export const precioGuardia = (C, n) => ((C.b[n]?.g || 0) >= GUARDIA ? 0 : 40 + 30 * (C.b[n]?.g || 0));
export function compra(C, id) { const p = precio(C, id); if (!p || C.f < p) return false; C.f -= p; C.m[id] = (C.m[id] || 0) + 1; return true; }
export function guardia(C, n) { const p = precioGuardia(C, n); if (!C.b[n] || !p || C.f < p) return false; C.f -= p; C.b[n].g++; return true; }
/** Un barrio con todos sus vecinos en tus manos está cercado: se puede limpiar pagando, sin jugarlo. */
export const cercado = (C, P, n) => !C.b[n] && de(P, n).v.every((q) => C.b[q]);
export const precioLimpia = (C, P, n) => (cercado(C, P, n) ? 100 + nivel(C, P, n) * 20 : 0);
export function limpia(C, P, n) { const p = precioLimpia(C, P, n); if (!p || C.f < p) return false; C.f -= p; delete C.intentos[n]; C.b[n] = { g: 0, d: C.dia }; if (libres(C).length === P.b.length) { C.fin = C.dia; C.am = {}; } return true; }
/** Prepara una partida recién montada con lo comprado y lo conquistado. */
export function aplica(C, g) { for (const q of MEJORAS) if (C.m[q.id] && q.f) q.f(g, C.m[q.id]); for (const n of libres(C)) ENCLAVES[n]?.f?.(g); }
/** Cierra un combate. r: { gana, defensa, focos (quedan), tropa }. Devuelve lo que ha pasado, para contarlo. */
export function cierra(C, P, n, r) {
  const I = { n, gana: r.gana, defensa: r.defensa, fondos: 0, renta: 0, aguantan: [], caen: [], amenazan: [], enclave: null, fin: false }; C.t = (r.tropa || []).slice(0, cupo(C));
  if (r.gana) { I.fondos = Math.round(premio(C, P, n) * (r.defensa ? 0.5 : r.focos ? 0.75 : 1)); C.f += I.fondos; C.gan++; delete C.intentos[n]; delete C.am[n]; if (!r.defensa) { C.o ||= n; C.b[n] = { g: r.focos ? 0 : 1, d: C.dia }; I.enclave = ENCLAVES[n] || null; } } else { C.per++; C.intentos[n] = (C.intentos[n] || 0) + 1; if (r.defensa) { delete C.am[n]; if (n !== C.o) { delete C.b[n]; I.caen.push(n); } } }
  if (libres(C).length === P.b.length) { C.fin = C.dia; C.am = {}; I.fin = true; return I; }
  return pasaDia(C, P, I, n);
}
/** Termina el día: rentas, asaltos que se cumplen y amenazas nuevas. */
export function pasaDia(C, P, I = { aguantan: [], caen: [], amenazan: [] }, salvo = 0) {
  C.dia++; I.renta = libres(C).length * 2; C.f += I.renta;
  for (const k of Object.keys(C.am)) { const n = +k; if (n === salvo) continue; if (--C.am[k] > 0) continue; delete C.am[k]; if (!C.b[n]) continue; if (C.b[n].g > 0) { C.b[n].g--; I.aguantan.push(n); } else { delete C.b[n]; I.caen.push(n); } }
  const L = libres(C), tope = L.length < 3 ? 0 : L.length < 14 ? 1 : 2, F = L.filter((n) => n !== C.o && n !== salvo && !C.am[n] && !I.aguantan.includes(n)).map((n) => [n, de(P, n).v.filter((q) => !C.b[q]).length]).filter((q) => q[1]);
  let hay = Object.keys(C.am).length; while (hay < tope && F.length && rnd() < 0.5) { let s = rnd() * F.reduce((a, q) => a + q[1] ** 2, 0), i = 0; while (i < F.length - 1 && (s -= F[i][1] ** 2) > 0) i++; const [n] = F.splice(i, 1)[0]; C.am[n] = MARGEN; I.amenazan.push(n); hay++; }
  return I;
}
/** ¿Sirve lo guardado? Un estado a medias o de otra versión no debe romper el menú. */
export const vale = (C) => !!C && C.v === 1 && typeof C.b === 'object' && typeof C.am === 'object' && Array.isArray(C.t);
