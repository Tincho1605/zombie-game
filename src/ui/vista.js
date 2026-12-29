// Colores para quien distingue mal unos de otros: se traducen todos los de la interfaz y los del mapa, sin tocar el mundo. Lo bueno, lo malo y lo elegido quedan siempre en tres tonos separados.
export const VISTAS = { no: { n: 'Normal' }, rv: { n: 'Rojo y verde', v: [205, 0.95, 0.04], r: [14, 1, -0.02], a: [52, 1, 0.14] }, az: { n: 'Azul y amarillo', v: [172, 0.75, -0.04], r: [356, 1, 0], a: [330, 0.75, 0.12] } };
let P = null, hoja = null, puesto = false; const C = new Map();
const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; return [(M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, d / (1 - Math.abs(2 * l - 1)), l]; };
const rgb = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
/** Cambia el tono de un color; los grises y los apagados se quedan como están. */
function cambia(r, g, b) { const [h, s, l] = hsl(r, g, b); if (s < 0.32 || l < 0.12 || l > 0.93) return null; const q = h >= 62 && h < 165 ? P.v : h < 20 || h >= 335 ? P.r : h < 62 ? P.a : null; return q && rgb(q[0], Math.min(1, s * 0.4 + q[1] * 0.6), Math.max(0.1, Math.min(0.92, l + q[2]))); }
const RE = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi;
export const tinta = (t) => { if (!P || typeof t !== 'string') return t; let r = C.get(t); if (r !== undefined) return r; r = t.replace(RE, (x, h, a, b, c) => { if (h) { const L = h.length < 5 ? [...h].map((q) => q + q) : h.match(/../g), n = cambia(...L.slice(0, 3).map((q) => parseInt(q, 16))); return n ? '#' + n.map((q) => q.toString(16).padStart(2, '0')).join('') + (L[3] || '') : x; } const n = cambia(+a, +b, +c); return n ? x.replace(/\d+[\s,]+\d+[\s,]+\d+/, n.join(',')) : x; }); if (C.size > 4000) C.clear(); C.set(t, r); return r; };
/** Pone una de las VISTAS. */
export function vista(k) {
  P = VISTAS[k]?.v ? VISTAS[k] : null; C.clear(); hoja?.remove(); hoja = null; if (!P) return;
  let t = ''; for (const s of document.styleSheets) { if (s.ownerNode?.dataset?.vista) continue; try { for (const r of s.cssRules) if (r.type !== 5) t += r.cssText + '\n'; } catch { /* hoja de fuera */ } } hoja = document.createElement('style'); hoja.dataset.vista = k; hoja.textContent = tinta(t); document.head.append(hoja); C.clear();
  if (!puesto) { puesto = true; const K = CanvasRenderingContext2D.prototype; for (const f of ['fillStyle', 'strokeStyle']) { const d = Object.getOwnPropertyDescriptor(K, f); Object.defineProperty(K, f, { ...d, set(v) { d.set.call(this, P && this.canvas?.dataset?.color !== 'fiel' ? tinta(v) : v); } }); } }
}
