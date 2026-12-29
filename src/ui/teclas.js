// Teclas a gusto: el juego piensa siempre en la tecla de fábrica («e» es toda la tropa). Aquí se traduce la que pulsa cada uno y se escribe la suya en los carteles.
export const ACCIONES = [
  ['Cámara', [['w', 'Arriba'], ['s', 'Abajo'], ['a', 'Izquierda'], ['d', 'Derecha'], ['q', 'Ir a la última alerta'], ['h', 'Ir a tu base'], ['m', 'Mapa grande'], ['u', 'Superficie o túnel']]],
  ['Tropa', [['e', 'Toda la tropa'], ['l', 'Alto'], ['o', 'Cambiar postura'], ['i', 'Humo'], ['t', 'Parapeto o hundir un túnel'], ['y', 'Sector de tiro'], ['g', 'Subir o bajar del Black Hawk'], ['f', 'Mover la artillería'], ['enter', 'Conducir un vehículo'], ['j', 'Modo automático de la selección'], ['k', 'Mando automático de todos']]],
  ['Base y apoyo', [['z', 'Morteros'], ['x', 'Bombardeo'], ['c', 'Torreta'], ['b', 'Muralla'], ['r', 'Girar una obra o punto de reunión'], ['v', 'Convoy'], ['n', 'Industria'], [' ', 'Pausa táctica'], ['p', 'Pausa']]],
];
const TODAS = new Set(ACCIONES.flatMap(([, L]) => L.map(([k]) => k))), ALIAS = { intro: 'enter', espacio: ' ', space: ' ' }, NO = /^(escape|f\d+|[0-9]|arrow.*|control|alt|altgraph|meta|os|dead|process|unidentified|tab|\+|-|=)$/;
let M = {}, V = {}, obs = null; // M: de fábrica → la puesta; V: al revés
/** Cómo se escribe una tecla en un cartel. */
export const nombre = (k) => { const q = M[k] || k; return { ' ': 'Espacio', enter: 'Intro', backspace: 'Retroceso', delete: 'Supr', shift: 'Mayús', capslock: 'Bloq Mayús', pageup: 'Re Pág', pagedown: 'Av Pág', home: 'Inicio', end: 'Fin', insert: 'Insert' }[q] || q.toUpperCase(); };
/** De la tecla pulsada a la de fábrica. Vacío si esa tecla ya no hace nada. */
export const canon = (k) => V[k] ?? (M[k] && M[k] !== k ? '' : k);
export const sirve = (k) => !NO.test(k);
/** Pone una tecla a una acción; si la tenía otra, se las cambian. */
export function cambia(o, acc, k) { if (!sirve(k) || !TODAS.has(acc)) return o; const n = { ...o }, de = n[acc] || acc, otra = [...TODAS].find((q) => q !== acc && (n[q] || q) === k); n[acc] = k; if (otra) n[otra] = de; for (const q in n) if (n[q] === q) delete n[q]; return n; }
const pinta = (e) => {
  if (e.dataset.fija) return; if (e._p !== e.textContent) e._c = e.textContent; const t = e._c.trim(), k1 = ALIAS[t.toLowerCase()] || t.toLowerCase();
  const r = TODAS.has(k1) ? (M[k1] ? nombre(k1) : e._c) : / /.test(t) && t.split(' ').every((q) => TODAS.has(q.toLowerCase())) ? t.split(' ').map((q) => nombre(q.toLowerCase())).join(' ') : e._c; e._p = r; if (e.textContent !== r) e.textContent = r;
};
const barre = (n) => { if (n.nodeType === 3) n = n.parentElement; if (n?.nodeType !== 1) return; if (n.tagName === 'KBD') pinta(n); else for (const e of n.querySelectorAll('kbd')) pinta(e); };
/** Aplica las teclas guardadas y repasa los carteles que ya se ven. */
export function pon(o = {}) {
  M = {}; V = {}; for (const k in o) if (TODAS.has(k) && typeof o[k] === 'string' && sirve(o[k])) { M[k] = o[k]; V[o[k]] = k; }
  if (Object.keys(M).length && !obs) { obs = new MutationObserver((L) => { for (const q of L) { if (q.type === 'characterData') barre(q.target); else if (q.target.tagName === 'KBD') pinta(q.target); else q.addedNodes.forEach(barre); } }); obs.observe(document.body, { subtree: true, childList: true, characterData: true }); } if (obs) barre(document.body);
}
