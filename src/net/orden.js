// Órdenes que viajan. En cooperativo nada de lo que pide la pantalla cambia la partida al momento: se envía al anfitrión, que lo mete en el
// siguiente turno, y todos lo ejecutan a la vez. Aquí se decide qué órdenes existen y cómo se nombran las cosas del mapa en un mensaje.
import { enPaso } from '../game/azar.js';
/** Órdenes admitidas. Lo que no está en la lista no se ejecuta venga de quien venga. */
export const ORDENES = ['setAuto', 'setCmd', 'lift', 'setRally', 'cancela', 'override', 'stop', 'digIn', 'sector', 'smokeOut', 'order', 'buildWall', 'fortifica', 'planta', 'place', 'power', 'fire', 'sendMiners', 'recall', 'setSci', 'research', 'orderPiece', 'launch', 'recruit', 'cancel', 'upgradeHQ', 'callConvoy', 'pideVuelo', 'postura', 'aTajo', 'doctrina', 'turnoKit', 'elige', 'orden', 'nace'];
// lo que recibe la pantalla mientras la orden viaja: casi todo se da por bueno y, si no vale, el aviso llega con el turno
const YA = { order: () => 'move', fortifica: ([, , b]) => b, upgradeHQ: () => true, launch: () => false };
const num = (v) => typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' || v == null;
export function cifra(g, v) {
  if (num(v)) return typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v; if (Array.isArray(v)) return v.map((q) => cifra(g, q));
  if (v.members && v.d) return { $s: v.id }; if (v.inv && v.nec) return { $j: v.id }; let i = g.deps?.indexOf(v) ?? -1; if (i >= 0) return { $d: i }; i = g.nests.indexOf(v); if (i >= 0) return { $n: i };
  if (v.def && v.work !== undefined) return { $o: [v.id, v.x, v.z] }; if (v.slots !== undefined && v.id !== undefined) return { $b: v.id }; if (v.post !== undefined || v.st) for (const s of g.squads) { const k = s.members.indexOf(v); if (k >= 0) return { $m: [s.id, k] }; }
  const o = {}; for (const k in v) if (num(v[k])) o[k] = cifra(g, v[k]); return o;
}
/** Deshace la cifra. `n` es quien da la orden: de las escuadras solo quedan las suyas. */
export function descifra(g, v, n) {
  if (num(v)) return v; if (Array.isArray(v)) return v.map((q) => descifra(g, q, n)).filter((q) => q !== undefined);
  if ('$s' in v) return g.squads.find((s) => s.id === v.$s && (s.due || 0) === n && !s.d.npc); if ('$j' in v) return g.jug?.find((j) => j.id === v.$j && j.n === n); if ('$d' in v) return g.deps[v.$d]; if ('$n' in v) return g.nests[v.$n];
  if ('$o' in v) return g.obras.find((o) => o.id === v.$o[0] && o.x === v.$o[1] && o.z === v.$o[2]); if ('$b' in v) return g.map.buildings.find((b) => b.id === v.$b); if ('$m' in v) return g.squads.find((s) => s.id === v.$m[0] && (s.due || 0) === n)?.members[v.$m[1]];
  const o = {}; for (const k in v) o[k] = descifra(g, v[k], n); return o;
}
/** Cambia en esta partida las órdenes directas por peticiones a la red. */
export function envuelve(g, pide) {
  for (const k of ORDENES) { const f = g[k]; if (typeof f !== 'function') { console.error('orden desconocida', k); continue; } g[k] = (...a) => { if (enPaso()) return f.apply(g, a); pide(k, a.map((v) => cifra(g, v))); return YA[k] ? YA[k](a) : true; }; }
}
/** Ejecuta una orden llegada en un turno. */
export function ejecuta(g, n, k, a) {
  if (!ORDENES.includes(k) || !Array.isArray(a)) return; const A = a.map((v) => descifra(g, v, n)); for (let i = 0; i < A.length; i++) if (A[i] === undefined && a[i] != null) return; if (k === 'nace') A[1] = n; if (Array.isArray(a[0]) && a[0].length && !A[0].length) return; g[k](...A);
}
