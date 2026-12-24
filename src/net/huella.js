// Huella de una partida: un número que solo coincide si dos ordenadores han simulado exactamente lo mismo.
import { semilla } from '../game/azar.js';
const F = new Float64Array(1), U = new Uint32Array(F.buffer); let h = 0;
const m = (v) => { F[0] = +v || 0; h = Math.imul(h ^ U[0], 16777619); h = Math.imul(h ^ U[1], 16777619); };
/** Con `det`, además devuelve las partes por separado para localizar una diferencia. */
export function huella(g, det) {
  h = 2166136261 | 0; const P = {}, corte = (k) => { if (det) { P[k] = h >>> 0; h = 2166136261 | 0; } };
  m(g.t); m(g.supply); m(g.hq.hp); m(g.uid); m(g.phase === 'war' ? 1 : 0); m(g.nextWave); corte('base'); m(semilla()); corte('azar');
  for (const z of g.zeds) { m(z.x); m(z.z); m(z.hp); m(z.yaw); } for (const b of g.gentio || []) m(b.v); corte('zeds');
  for (const s of g.squads) { m(s.x); m(s.z); m(s.hp); m(s.mun); for (const q of s.members) { m(q.x); m(q.z); m(q.hp); } } corte('tropa');
  for (const b of g.map.buildings) m(b.hp); corte('casas'); for (const n of g.nests) m(n.hp); for (const s of g.sectors) m(s.p); corte('sitios');
  if (g.vida) { m(g.vida.off); for (const j of g.jug) { m(j.m.x); m(j.m.z); m(j.m.hp); m(j.inv.length); for (const k in j.nec) m(j.nec[k]); } for (const s of g.sacos) m(s.x); corte('gente'); }
  return det ? P : h >>> 0;
}
