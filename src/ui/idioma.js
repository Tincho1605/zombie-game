// Inglés: el juego se escribe en español y esto lo traduce al vuelo, en el único sitio por el que pasa todo lo que se lee: el texto de la página y el de los carteles del mapa.
// El diccionario (assets/en.json) va de frase a frase; «§» es un hueco (un número, un nombre) que se traduce aparte. En español no se carga ni se ejecuta nada.
let D = null, m = null, P = []; const C = new Map(), letras = (t) => t.replace(/[^\p{L}]/gu, '').length, may = (t) => t.charAt(0).toUpperCase() + t.slice(1), min = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const suelto = (t) => { // frase exacta, o la misma con otras mayúsculas
  if (Object.hasOwn(D, t)) return D[t]; const q = m.get(t.toLowerCase()); if (q === undefined) return null; const f = t.replace(/[^\p{L}]/gu, ''); return f.length > 1 && f === f.toUpperCase() ? q.toUpperCase() : /^\p{Ll}/u.test(t) ? min(q) : may(q);
};
const huecos = (t, n) => { if (n > 3) return null; for (const [re, en, corto] of P) { const r = re.exec(t); if (!r || (corto && !r.slice(1).some((x) => !/\p{L}/u.test(x) || suelto(x.trim()) !== null))) continue; let i = 0; return en.replace(/§/g, () => trad(r[++i] ?? '', n + 1)); } return null; };
/** Traduce un texto suelto; si no lo conoce, lo deja como está. */
export function trad(t, n = 0) {
  if (!D || !t || !/\p{L}{2}/u.test(t)) return t; const y = C.get(t); if (y !== undefined) return y; const a = /^\s*/.exec(t)[0], z = /\s*$/.exec(t)[0], s = t.trim().replace(/\s+/g, ' '); let r = suelto(s) ?? huecos(s, n);
  if (r === null) { const k = /^((?:\d+\. )?[^\p{L}\d]*)(.*?)([.:…·,\s]*)$/u.exec(s); if (k && (k[1] || k[3])) { const q = suelto(k[2]); if (q !== null) r = k[1] + q + k[3]; } }
  if (r === null) for (const sep of [' · ', ', ', '. ']) if (s.includes(sep) && n < 3) { const L = s.split(sep), T = L.map((x) => trad(x, n + 1)); if (T.some((x, i) => x !== L[i])) { r = T.join(sep); break; } }
  r = r === null ? t : a + r + z; if (C.size > 6000) C.clear(); C.set(t, r); return r;
}
export const ingles = () => !!D;
const ATR = ['aria-label', 'title', 'placeholder'], pone = (n) => { const p = n.parentElement; if (p && (p.closest('[translate=no],.jug b,.marcas span,.eqj b') || p.tagName === 'STYLE' || p.tagName === 'SCRIPT')) return; const v = n.nodeValue, r = v === n._en ? v : trad(v); if (r !== v) { n._en = r; n.nodeValue = r; } }, atr = (e) => { for (const k of ATR) { const v = e.getAttribute?.(k); if (v) { const r = trad(v); if (r !== v) e.setAttribute(k, r); } } };
const barre = (n) => { if (n.nodeType === 3) return pone(n); if (n.nodeType !== 1) return; atr(n); const W = document.createTreeWalker(n, 5); while (W.nextNode()) (W.currentNode.nodeType === 3 ? pone : atr)(W.currentNode); };
/** Carga el inglés y lo mantiene puesto. */
export async function enIngles() {
  const r = await fetch('assets/en.json'); if (!r.ok) return false; usa(await r.json()); document.documentElement.lang = 'en'; barre(document.body); new MutationObserver((L) => { for (const q of L) if (q.type === 'characterData') pone(q.target); else if (q.type === 'attributes') atr(q.target); else for (const n of q.addedNodes) barre(n); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR });
  const K = CanvasRenderingContext2D.prototype; for (const f of ['fillText', 'strokeText', 'measureText']) { const g = K[f]; K[f] = function (t, ...a) { return g.call(this, typeof t === 'string' ? trad(t) : t, ...a); }; } return true;
}
/** Prepara un diccionario (también para comprobarlo fuera del juego). */
export function usa(d) {
  D = d; m = new Map(); C.clear(); P = []; const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); for (const [e, v] of Object.entries(d)) { if (!e.includes('§')) { if (!m.has(e.toLowerCase())) m.set(e.toLowerCase(), v); continue; } const n = letras(e), su = e.replace(/^§+|§+$/g, '').trim(), sv = v.replace(/^§+|§+$/g, '').trim(); if (n > 3 && !su.includes('§') && !m.has(su.toLowerCase())) m.set(su.toLowerCase(), sv); if (n) P.push([new RegExp('^' + e.replace(/§§+/g, '§').split('§').map(esc).join('(.+?)') + '$', 'iu'), v.replace(/§§+/g, '§'), n < 6, n]); } P.sort((a, b) => b[3] - a[3]);
}
