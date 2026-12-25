// Cuándo toca cada movimiento: en qué instante pisa cada pie, cuándo da el cuerpo en el suelo, cuándo llega el golpe y cuándo entra el cargador.
// Se mide en las propias capturas al cargarlas, así el sonido sale en el mismo fotograma en que se ve. Nada de esto toca la partida, salvo `imp`,
// que dice cuánto tarda en llegar un zarpazo y es igual en todos los ordenadores porque sale de los mismos datos.
const suave = (v, n, bucle) => v.map((_, i) => { let s = 0, k = 0; for (let j = -n; j <= n; j++) { const q = bucle ? (i + j + v.length) % v.length : i + j; if (q >= 0 && q < v.length) { s += v[q]; k++; } } return s / k; });
/** Punto del cuerpo (en reposo) llevado por el hueso b en el fotograma f. */
const punto = (M, b, P, f, k) => { const o = (f * 16 + b) * 12 + k * 4; return (M[o] * P[0] + M[o + 1] * P[1] + M[o + 2] * P[2]) / 32767 + M[o + 3] / 4096; };

/** Pisadas de un ciclo: el pie baja, se queda quieto respecto al suelo y ese es el instante. Devuelve la fase (0 a 1). */
function pies(c, M, J, rum) {
  const n = c.n, L = [], paso = c.dist / n, sx = Math.sin(rum), sz = Math.cos(rum);
  for (const [b, lado] of [[10, 0], [13, 1]]) {
    const P = [J[b][0], 0.02, J[b][2] + 0.05], y = [], v = []; for (let f = 0; f < n; f++) y.push(punto(M, b, P, c.start + f, 1));
    for (let f = 0; f < n; f++) { const g = (f + 1) % n, dx = punto(M, b, P, c.start + g, 0) - punto(M, b, P, c.start + f, 0), dz = punto(M, b, P, c.start + g, 2) - punto(M, b, P, c.start + f, 2); v.push(Math.hypot(dx + paso * sx, dz + paso * sz) / paso); }
    // en el aire el pie va más rápido que el cuerpo; apoyado, no se mueve sobre el suelo
    const Y = suave(y, 1, true), V = suave(v, 1, true), lo = Math.min(...Y), hi = Math.max(...Y), aire = V.map((q, f) => q > 0.85 || Y[f] > lo + (hi - lo) * 0.45);
    for (let f = 0; f < n; f++) if (aire[(f + n - 1) % n] && !aire[f]) { let k = 1; while (k < n && !aire[(f + k) % n]) k++; if (k >= Math.max(2, n * 0.05)) L.push([f / n, 'paso', lado]); }
  }
  L.sort((a, b) => a[0] - b[0]); return L.filter((e, i) => { const p = L[(i + L.length - 1) % L.length]; return L.length < 2 || e[2] !== p[2] || (e[0] - p[0] + 1) % 1 > 0.12; });
}
/** Instante en que la cadera deja de caer. */
function caida(c, M, J) {
  const y = suave(Array.from({ length: c.n }, (_, f) => Math.min(punto(M, 0, J[0], c.start + f, 1), punto(M, 2, J[2], c.start + f, 1) + 0.1)), 1), fin = y[c.n - 1], alto = y[0]; if (alto - fin < 0.25) return null; let f = 1; while (f < c.n - 1 && y[f] > fin + (alto - fin) * 0.14) f++; return f / (c.n - 1);
}
/** Alcance de las manos hacia delante: el golpe llega cuando más estiradas y rápidas van. */
function alcance(c, M, J, boca) {
  let m = 0.4, mv = -9; const n = c.n, zs = [5, 7].map((b) => { const a = J[b - 1], e = J[b], P = e.map((v, k) => v + (v - a[k]) * 0.95); return Array.from({ length: n }, (_, f) => (boca ? punto(M, 3, [J[3][0], J[3][1] + 0.12, J[3][2] + 0.1], c.start + f, 2) : punto(M, b, P, c.start + f, 2))); });
  for (const z of zs) { const Z = suave(z, 1), lo = Math.min(...Z); for (let f = 2; f < n * 0.85; f++) { const v = Z[f] - Z[f - 2]; if (Z[f] - lo + v * 2 > mv) { mv = Z[f] - lo + v * 2; m = f / (n - 1); } } } if (boca) { const Z = zs[0], hi = Math.max(...Z); m = Z.findIndex((v) => v > hi * 0.93) / (n - 1); } return Math.min(0.8, Math.max(0.12, m));
}
/** Golpes de pico o de martillo dentro de un ciclo: la mano llega abajo de golpe. */
function golpes(c, M, J) {
  const n = c.n, P = J[7].map((v, k) => v + (v - J[6][k]) * 0.95), y = suave(Array.from({ length: n }, (_, f) => punto(M, 7, P, c.start + f, 1)), 1, true), lo = Math.min(...y), hi = Math.max(...y), L = []; if (hi - lo < 0.12) return L;
  const u = lo + (hi - lo) * 0.15; for (let f = 0; f < n; f++) if (y[(f + n - 1) % n] > u && y[f] <= u && y[(f + n - 4) % n] - y[f] > (hi - lo) * 0.2) L.push([f / n, 'golpe']); return L;
}
/** Apunta en cada movimiento `ev`: [cuándo, qué, pie]. En los que se repiten, «cuándo» es la fase; en los de una vez, los segundos. */
export function contactos(k) {
  const M = k.mat, J = k.J; if (!J[13]) return k;
  for (const c of Object.values(k.clips)) {
    const n = c.name.split('~')[0], rum = { I: Math.PI / 2, A: Math.PI, D: -Math.PI / 2 }[n.at(-1)] || 0;
    if (c.loop && c.dist && !/^(crawl|drag)/.test(n)) c.ev = pies(c, M, J, rum); else if (/^(crawl|drag)/.test(n)) c.ev = [[0.25, 'arrastra'], [0.75, 'arrastra']];
    else if (n === 'giro') c.ev = [[0.2, 'paso', 0], [0.7, 'paso', 1]]; else if (/^(die_|fall)/.test(n)) { const t = caida(c, M, J); if (t !== null) c.ev = [[t * c.dur, 'cae']]; }
    else if (/^(attack|bite|throw)$/.test(n)) c.imp = alcance(c, M, J, n === 'bite') * c.dur; else if (n === 'mine') c.ev = golpes(c, M, J); else if (n === 'reload') c.ev = [[c.dur * 0.2, 'car_sale'], [c.dur * 0.55, 'car_entra'], [c.dur * 0.84, 'cerrojo']];
    if (n === 'crawl_bite') c.imp = alcance(c, M, J) * c.dur;
    if (n === 'getup' || n === 'rise') c.ev = [[c.dur * 0.3, 'arrastra'], [c.dur * 0.75, 'paso', 0]];
  }
  return k;
}
