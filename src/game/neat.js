// Neuroevolución: redes pequeñas que se cruzan, mutan y ganan conexiones según lo bien que les va (NEAT, Stanley y Miikkulainen, 2002).
// Adaptado de TinyNEAT, de Weaver Goldman (licencia MIT, https://github.com/We-Gold/tinyneat), con el azar de la partida para que en cooperativo todos calculen lo mismo.
// Un genoma es { n: nudos, g: [[de, a, peso, activa], …], f: nota }. Entradas 0…E-1, salida E, y detrás los nudos que van apareciendo.
import { rnd } from './azar.js';
const act = (v) => 2 / (1 + Math.exp(-v)) - 1, alea = (k = 1) => (rnd() * 2 - 1) * k, copia = (G) => ({ n: G.n, g: G.g.map((c) => [...c]), f: 0 }), r3 = (v) => Math.round(v * 1000) / 1000;
export const nuevo = (E) => ({ n: E + 1, g: Array.from({ length: E }, (_, i) => [i, E, alea(), 1]), f: 0 });
/** Lo que responde la red. Los nudos se calculan cuando tienen todo lo que les llega; nunca hay ciclos. */
const V = new Float64Array(64);
function orden(G, E) { const falta = Array.from({ length: G.n }, () => []); for (const c of G.g) if (c[3]) falta[c[1]].push(c); const ya = new Set(Array.from({ length: E }, (_, i) => i)), o = []; for (let k = 0; k < G.n; k++) for (let i = E; i < G.n; i++) if (!ya.has(i) && falta[i].every((c) => ya.has(c[0]))) { ya.add(i); o.push(i, falta[i].length); for (const c of falta[i]) o.push(c[0], c[2]); } Object.defineProperty(G, 'o', { value: Float64Array.from(o), configurable: true, enumerable: false }); }
export function piensa(G, X) {
  const E = X.length; if (!G.o) orden(G, E); const o = G.o; for (let i = 0; i < E; i++) V[i] = X[i]; for (let k = 0; k < o.length;) { const i = o[k++]; let n = o[k++], s = 0; while (n--) { s += V[o[k]] * o[k + 1]; k += 2; } V[i] = act(s); } return V[E];
}
/** ¿Se llega de `a` a `b`? Una conexión nueva no puede cerrar un círculo. */
const llega = (G, a, b) => { const P = [a], ya = new Set(); while (P.length) { const q = P.pop(); if (q === b) return true; if (ya.has(q)) continue; ya.add(q); for (const c of G.g) if (c[0] === q) P.push(c[1]); } return false; };
export function muta(G, E, k = 1) {
  const H = copia(G), a = rnd(); for (const c of H.g) if (rnd() < 0.35) c[2] = r3(rnd() < 0.1 ? alea(2) : c[2] + alea(0.6 * k));
  if (a < 0.10 && H.n < E + 9) { const c = H.g[rnd() * H.g.length | 0]; if (c[3]) { c[3] = 0; H.g.push([c[0], H.n, 1, 1], [H.n, c[1], c[2], 1]); H.n++; } }
  else if (a < 0.24) { const d = rnd() < 0.8 ? rnd() * E | 0 : E + 1 + (rnd() * (H.n - E - 1) | 0), p = H.n > E + 1 ? E + (rnd() * (H.n - E) | 0) : E; if (d !== p && d < H.n && !llega(H, p, d)) { const c = H.g.find((q) => q[0] === d && q[1] === p); if (c) c[3] = 1; else H.g.push([d, p, r3(alea()), 1]); } }
  return H;
}
/** Cruce: la forma la pone el mejor de los dos; los pesos que comparten salen de uno u otro, o a medias. */
export function cruza(A, B) { if (B.f > A.f) [A, B] = [B, A]; const H = copia(A), M = new Map(B.g.map((c) => [c[0] * 64 + c[1], c])); for (const c of H.g) { const q = M.get(c[0] * 64 + c[1]); if (!q) continue; const a = rnd(); if (a < 0.3) c[2] = q[2]; else if (a < 0.6) c[2] = r3((c[2] + q[2]) / 2); } return H; }
/** Una generación: se queda con los mejores y rellena con sus hijos. */
export function evoluciona(P, E, salvan = 0.4, k = 1) { const L = [...P].sort((a, b) => b.f - a.f), n = L.length, m = Math.max(2, Math.round(n * salvan)), O = L.slice(0, m).map(copia); while (O.length < n) { const a = L[rnd() * rnd() * m | 0], b = L[rnd() * m | 0]; O.push(rnd() < 0.3 ? muta(a, E, k) : muta(cruza(a, b), E, k)); } return O; }
