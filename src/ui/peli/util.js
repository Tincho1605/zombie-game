// Piezas pequeñas que comparten los archivos del modo película.
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mezcla = (a, b, k) => a + (b - a) * k;
export const mmss = (t) => `${t / 60 | 0}:${String(Math.max(0, Math.floor(t % 60))).padStart(2, '0')}`;
/** Baraja con memoria: devuelve un elemento según su peso. L: [[elemento, peso], …] */
export const sortea = (L) => { let r = Math.random() * L.reduce((a, q) => a + Math.max(0, q[1]), 0); for (const [e, p] of L) if ((r -= Math.max(0, p)) <= 0) return e; return L.at(-1)?.[0]; };
