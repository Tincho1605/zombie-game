// Azar de la simulación. En una partida suelta es el del navegador; en el cooperativo todos parten de la misma semilla y solo
// se gasta dentro de un paso de simulación: lo que se dibuja o se oye en cada pantalla nunca toca la partida de los demás.
const suelto = Math.random; let a = 0, dentro = false;
export const rnd = () => { if (!dentro) return suelto(); a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Azar solo para la vista: chispas, hojas, huellas. */
export const vista = suelto;
export const siembra = (s) => { a = s | 0; };
export const semilla = () => a;
export const enPaso = () => dentro;
/** Ejecuta algo como parte de la partida (true) o fuera de ella (false) y deja el estado como estaba. */
export const paso = (si, f) => { const v = dentro; dentro = si; try { return f(); } finally { dentro = v; } };
