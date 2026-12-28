// De un trozo del mapa del mundo a un barrio jugable. Los datos son de OpenStreetMap (© sus colaboradores, licencia ODbL):
// aquí se enderezan las calles, cada edificio se convierte en rectángulos que nuestros modelos pueden llenar y se busca el mejor hueco para la base.
/** Metros del juego por metro real: las calles se ensanchan un poco para que quepan los blindados. */
export const ESC = 1.25;
/** Medio lado del barrio, en metros del juego. */
export const LADO = 264;
const REAL = LADO / ESC + 52, TAU = Math.PI * 2, H = Math.PI / 2, hyp = Math.hypot, r1 = (v) => Math.round(v * 10) / 10, cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Ancho de cada clase de vía en metros reales y si circulan coches. */
const VIA = { motorway: [15, 2], trunk: [14, 2], primary: [13, 2], secondary: [11, 2], tertiary: [9, 1], unclassified: [7, 1], residential: [7, 1], living_street: [6, 1], service: [4.5, 1], pedestrian: [6, 0], footway: [2.6, 0], path: [2, 0], cycleway: [2.6, 0], steps: [2.6, 0], track: [3.4, 0] };
for (const k of ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']) VIA[k + '_link'] = [6, 1];

/** Lo que se pide al servidor de mapas. */
export function consulta(lat, lon) {
  const a = REAL / 110574, o = REAL / (111320 * Math.cos(lat * Math.PI / 180)), B = [lat - a, lon - o, lat + a, lon + o].map((v) => v.toFixed(5)).join(',');
  return `[out:json][timeout:30];(way["building"](${B});relation["building"]["type"="multipolygon"](${B}););out geom;(way["highway"](${B});way["leisure"~"^(park|garden|pitch|playground)$"](${B});way["landuse"~"^(grass|forest|cemetery)$"](${B});way["natural"~"^(water|coastline|wood)$"](${B});relation["natural"="water"](${B});way["waterway"~"^(river|canal|riverbank)$"](${B}););out geom(${B});`;
}
const area = (P) => { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return s / 2; };
const dentro = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
/** Rectángulo más pequeño que contiene un polígono: centro, giro, largo y ancho. */
export function caja(P) {
  let B = null; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], dx = q[0] - P[i][0], dz = q[1] - P[i][1], l = hyp(dx, dz); if (l < 1.2) continue; const c = dx / l, s = dz / l; let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const [x, z] of P) { const u = x * c + z * s, v = -x * s + z * c; if (u < a) a = u; if (u > b) b = u; if (v < e) e = v; if (v > f) f = v; } const A = (b - a) * (f - e); if (!B || A < B.A) B = { A, c, s, a, b, e, f }; }
  if (!B) return null; const u = (B.a + B.b) / 2, v = (B.e + B.f) / 2; let w = B.b - B.a, d = B.f - B.e, g = Math.atan2(B.s, B.c); if (d > w) { [w, d] = [d, w]; g += H; } return { x: u * B.c - v * B.s, z: u * B.s + v * B.c, g, w, d, A: B.A };
}
/** Trozo de un polígono a un lado de una recta que pasa por (px, pz) con normal (nx, nz). */
function corta(P, px, pz, nx, nz) { const O = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[0] - px) * nx + (a[1] - pz) * nz, db = (b[0] - px) * nx + (b[1] - pz) * nz; if (da >= 0) O.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); O.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return O; }
/** Deja libre el hueco de la base: un edificio que lo pisa se queda en la parte que sobra a su alrededor. */
function despeja(q, a, n, pon, R = 24) {
  const c = Math.cos(a), s = Math.sin(a), u = -q.x * c - q.z * s, v = q.x * s - q.z * c, du = Math.max(0, Math.abs(u) - q.w / 2), dv = Math.max(0, Math.abs(v) - q.d / 2); if (hyp(du, dv) >= R) return pon(q); if (n <= 0) return;
  const M = [[-q.w / 2, u - R, 0], [u + R, q.w / 2, 0], [-q.d / 2, v - R, 1], [v + R, q.d / 2, 1]].filter(([i, f]) => f - i > 8).sort((x, y) => (y[1] - y[0]) * (y[2] ? q.w : q.d) - (x[1] - x[0]) * (x[2] ? q.w : q.d))[0]; if (!M) return; const [i, f, e] = M, m = (i + f) / 2, izq = i === (e ? -q.d / 2 : -q.w / 2);
  const sub = (cu, cv, w, d) => ({ x: q.x + cu * c - cv * s, z: q.z + cu * s + cv * c, w, d }); if (e) { pon(sub(0, m, q.w, f - i)); const o = izq ? [f, q.d / 2] : [-q.d / 2, i]; despeja(sub(0, (o[0] + o[1]) / 2, q.w, o[1] - o[0]), a, n - 1, pon, R); } else { pon(sub(m, 0, f - i, q.d)); const o = izq ? [f, q.w / 2] : [-q.w / 2, i]; despeja(sub((o[0] + o[1]) / 2, 0, o[1] - o[0], q.d), a, n - 1, pon, R); }
}
/** Parte un edificio de planta irregular en rectángulos que lo cubren bien. */
function parte(P, n, out) {
  const A = Math.abs(area(P)); if (A < 30) return; const q = caja(P); if (!q || q.d < 4.6) return; if (n <= 0 || A / q.A > 0.8) { const k = Math.sqrt(cl(A / q.A, 0.62, 1)); out.push({ ...q, w: Math.max(5, q.w * k), d: Math.max(5, q.d * k) }); return; }
  let M = null; const c = Math.cos(q.g), s = Math.sin(q.g); for (const [nx, nz, L] of [[c, s, q.w], [-s, c, q.d]]) for (const t of [-0.25, -0.12, 0, 0.12, 0.25]) { const px = q.x + nx * L * t, pz = q.z + nz * L * t, a = corta(P, px, pz, nx, nz), b = corta(P, px, pz, -nx, -nz); if (a.length < 3 || b.length < 3) continue; const ca = caja(a), cb = caja(b); if (!ca || !cb) continue; const e = ca.A + cb.A; if (!M || e < M.e) M = { e, a, b }; }
  if (!M) { out.push(q); return; } parte(M.a, n - 1, out); parte(M.b, n - 1, out);
}
const plantas = (t, A, R) => { const l = parseFloat(t['building:levels']) || parseFloat(t.height) / 3.2 || 0; return l > 0 ? Math.max(1, l) : /^(garage|garages|shed|hut|roof|kiosk|carport)$/.test(t.building) ? 1 : /^(house|detached|bungalow|semidetached_house)$/.test(t.building) || A < 110 ? 1 + (R() < 0.4 ? 1 : 0) : 2 + (R() * 4 | 0); };

/** Convierte la respuesta del servidor en un barrio: `null` si ahí no hay calles suficientes. */
export function traza(osm, lat, lon, nombre) {
  let sd = Math.abs(Math.round(lat * 1e4) * 7919 + Math.round(lon * 1e4) * 104729) >>> 0 || 7; const R = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  const kx = 111320 * Math.cos(lat * Math.PI / 180) * ESC, kz = 110574 * ESC, pr = (g) => g.map((p) => (p ? [(p.lon - lon) * kx, -(p.lat - lat) * kz] : null)), sin2 = (P) => { if (P.length > 1 && hyp(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 0.1) P.pop(); return P; };
  let casas = [], vias = [], verdes = []; const agua = [], costa = [], rios = [];
  /** Une los tramos sueltos de un contorno en anillos cerrados. */
  const anillos = (L) => { const S = L.map((m) => m.slice()), O = []; const eq = (a, b) => hyp(a[0] - b[0], a[1] - b[1]) < 0.5; while (S.length) { let r = S.pop(), ok = true; while (ok && !eq(r[0], r.at(-1))) { ok = false; for (let i = 0; i < S.length; i++) { const q = S[i]; if (eq(r.at(-1), q[0])) r = r.concat(q.slice(1)); else if (eq(r.at(-1), q.at(-1))) r = r.concat(q.slice(0, -1).reverse()); else continue; S.splice(i, 1); ok = true; break; } } if (r.length > 3) O.push(sin2(r)); } return O; };
  const tramos = (G) => { const O = []; let c = []; for (const p of G) if (p) c.push(p); else { if (c.length > 1) O.push(c); c = []; } if (c.length > 1) O.push(c); return O; };
  for (const e of osm.elements || []) {
    const t = e.tags || {}; if (e.type === 'relation') { const M = (e.members || []).filter((m) => m.geometry && (m.role !== 'inner' || t.natural === 'water')).flatMap((m) => tramos(pr(m.geometry))); if (t.building) for (const P of anillos(M)) casas.push({ P, t }); else if (t.natural === 'water') agua.push(...M); continue; }
    if (!e.geometry) continue; const G = pr(e.geometry), T = tramos(G); if (!T.length) continue; const entero = T.length === 1 && T[0].length === G.length ? sin2(T[0].slice()) : null;
    if (t.building) { if (entero?.length > 2 && t.building !== 'no' && !(t.location === 'underground')) casas.push({ P: entero, t }); }
    else if (t.highway) { const v = VIA[t.highway]; if (!v || t.tunnel === 'yes' || +t.layer < 0 || t.indoor === 'yes' || t.area === 'yes' || /^(sidewalk|crossing)$/.test(t.footway || '')) continue; const real = parseFloat(t.width) || (parseInt(t.lanes) || 0) * 3.2; for (const P of T) vias.push({ P, w: cl(real || v[0], v[0] * 0.75, 22) * ESC * (v[1] ? 1.06 : 1), k: v[1], n: t.name || '', br: t.bridge && t.bridge !== 'no' ? 1 : 0 }); }
    else if (t.natural === 'coastline') costa.push(...T); else if (t.natural === 'water' || t.waterway === 'riverbank') { if (entero) agua.push([...entero, entero[0]]); else agua.push(...T); } else if (t.waterway && (!t.tunnel || t.tunnel === 'no')) for (const P of T) rios.push({ P, w: (parseFloat(t.width) || (t.waterway === 'river' ? 16 : 9)) * ESC }); else if (entero?.length > 2) verdes.push({ P: entero, bosque: /forest|wood|park/.test((t.landuse || '') + (t.natural || '') + (t.leisure || '')) });
  }
  if (vias.filter((v) => v.k).length < 2 && vias.length < 4) return null;
  // --- enderezar: la dirección que más se repite en las fachadas y calles pasa a ser la de la cuadrícula ---
  const Q = new Float32Array(90), suma = (P, k) => { for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = hyp(dx, dz); if (l < 3) continue; const a = ((Math.atan2(dz, dx) * 180 / Math.PI) % 90 + 90) % 90; Q[Math.floor(a) % 90] += Math.min(60, l) * k; } }; for (const c of casas) suma(c.P, 1); for (const v of vias) if (v.k) suma(v.P, 1.5);
  let g = 0, gm = -1; for (let i = 0; i < 90; i++) { let s = 0; for (let j = -3; j <= 3; j++) s += Q[(i + j + 90) % 90] * (4 - Math.abs(j)); if (s > gm) { gm = s; g = i + 0.5; } } if (g > 45) g -= 90; const ga = -g * Math.PI / 180, C = Math.cos(ga), S = Math.sin(ga), gira = (P) => P.map(([x, z]) => [x * C - z * S, x * S + z * C]);
  for (const c of casas) c.P = gira(c.P); for (const v of vias) v.P = gira(v.P); for (const v of verdes) v.P = gira(v.P); for (const L of [agua, costa]) for (let i = 0; i < L.length; i++) L[i] = gira(L[i]); for (const r of rios) r.P = gira(r.P);
  // --- dónde va la base: el sitio más despejado cerca del punto pedido ---
  const c2 = 3, n = Math.ceil(LADO * 2 / c2), lleno = new Uint8Array(n * n), ix = (v) => Math.floor((v + LADO) / c2); const pinta = (P, v) => { let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const [x, z] of P) { a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, z); f = Math.max(f, z); } for (let j = Math.max(0, ix(e)); j <= Math.min(n - 1, ix(f)); j++) for (let i = Math.max(0, ix(a)); i <= Math.min(n - 1, ix(b)); i++) if (dentro(P, (i + 0.5) * c2 - LADO, (j + 0.5) * c2 - LADO)) lleno[j * n + i] = v; };
  for (const c of casas) pinta(c.P, 1); const mojado = hazAgua(agua, costa, rios, vias, casas, (x, z) => { const m = REAL * ESC - 3, a = cl(x * C + z * S, -m, m), b = cl(z * C - x * S, -m, m); return [a * C - b * S, a * S + b * C]; }); if (mojado) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (mojado.en((i + 0.5) * c2 - LADO, (j + 0.5) * c2 - LADO)) lleno[j * n + i] = 3;
  let B = null; for (let bz = -96; bz <= 96; bz += 4) for (let bx = -96; bx <= 96; bx += 4) { const D = hyp(bx, bz); if (D > 96) continue; let s = 0; for (let j = ix(bz - 27); j <= ix(bz + 27); j++) for (let i = ix(bx - 27); i <= ix(bx + 27); i++) { const x = (i + 0.5) * c2 - LADO - bx, z = (j + 0.5) * c2 - LADO - bz, d = hyp(x, z); if (d < 27) s += lleno[j * n + i] * (d < 16 ? 1.5 : 1); } s += D * 0.7; if (!B || s < B.s) B = { s, x: bx, z: bz }; }
  const mueve = (P) => P.map(([x, z]) => [x - B.x, z - B.z]), L2 = LADO - 14;
  // --- edificios: rectángulos rectos si casi lo están, para que casen entre sí ---
  const E = []; for (const c of casas) {
    const A = Math.abs(area(c.P)); if (A < 24) continue; const O = []; parte(mueve(c.P), A > 900 ? 5 : A > 300 ? 4 : 3, O); const p = plantas(c.t, A / ESC / ESC, R);
    for (const q of O) { if (Math.max(Math.abs(q.x), Math.abs(q.z)) > L2) continue; let a = q.g % Math.PI; const m = Math.round(a / H) * H; if (Math.abs(a - m) < 0.075) a = m; despeja({ x: q.x, z: q.z, w: q.w, d: q.d }, a, 3, (t) => E.push([r1(t.x), r1(t.z), Math.round(a * 1000) / 1000, r1(t.w), r1(t.d), Math.round(p)])); }
  }
  // --- calles, recortadas al barrio ---
  const V = []; for (const v of vias.sort((a, b) => a.k - b.k || a.w - b.w)) { let c = []; const deja = () => { if (c.length > 1) { let l = 0; for (let i = 1; i < c.length; i++) l += hyp(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); if (l > 7) V.push([v.k, r1(v.w), v.n, v.br, c.flat().map(r1)]); } c = []; }; for (const [x, z] of densa(mueve(v.P), 14)) if (Math.max(Math.abs(x), Math.abs(z)) < LADO + 16) c.push([x, z]); else deja(); deja(); }
  if (V.length < 3) return null; const Z = verdes.map((v) => ({ P: mueve(v.P), b: v.bosque })).filter((v) => Math.abs(area(v.P)) > 60 && v.P.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < LADO)).map((v) => [v.b ? 1 : 0, v.P.flat().map(r1)]);
  return { v: 1, n: nombre, lat: Math.round(lat * 1e4) / 1e4, lon: Math.round(lon * 1e4) / 1e4, giro: Math.round(ga * 1000) / 1000, e: E.slice(0, 1100), c: V, z: Z, a: mojado ? mojado.guarda(B.x, B.z) : null };
}
/** Puntos intermedios para que ningún tramo mida más de `m`. */
export function densa(P, m) { const O = [P[0]]; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [x, z] = P[i], l = hyp(x - a, z - b), k = Math.ceil(l / m); for (let j = 1; j <= k; j++) O.push([a + (x - a) * j / k, b + (z - b) * j / k]); } return O; }
/** Agua en una rejilla de 4 m: lagos y ríos con contorno, cauces dibujados como línea y mar (queda a la derecha de la costa). Los puentes no se mojan. */
const CA = 4, NA = Math.ceil((LADO + 110) * 2 / CA), OA = -NA * CA / 2;
function hazAgua(L, costa, rios, vias, casas, dato) {
  if (!L.length && !costa.length && !rios.length) return null; const M = new Uint8Array(NA * NA), cel = (v) => Math.floor((v - OA) / CA), cerr = (P) => hyp(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 0.5, S = []; for (const P of L) if (cerr(P)) for (let i = 1; i < P.length; i++) S.push([P[i - 1], P[i]]);
  for (let j = 0; j < NA; j++) { const z = OA + (j + 0.5) * CA + 0.013, X = []; for (const [a, b] of S) if ((a[1] > z) !== (b[1] > z)) X.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - OA) / CA - 0.5)); i <= Math.min(NA - 1, Math.floor((X[k + 1] - OA) / CA - 0.5)); i++) M[j * NA + i] = 1; }
  const linea = (P, w, v) => { for (const [x, z] of densa(P, 3)) for (let j = Math.floor((z - w / 2 - OA) / CA); j <= (z + w / 2 - OA) / CA; j++) for (let i = Math.floor((x - w / 2 - OA) / CA); i <= (x + w / 2 - OA) / CA; i++) if (i >= 0 && j >= 0 && i < NA && j < NA && hyp(OA + (i + 0.5) * CA - x, OA + (j + 0.5) * CA - z) < w / 2 + 1) M[j * NA + i] = v; }, abiertas = L.filter((P) => !cerr(P)); if (!L.length) for (const r of rios) linea(r.P, r.w, 1);
  // un río que sigue más allá de lo pedido llega con las orillas cortadas: parten el terreno en trozos, y es agua el trozo por el que va el cauce o en el que no hay ni casas ni calles
  if (abiertas.length) {
    const Z = new Int32Array(NA * NA), F = new Int32Array(NA * NA); for (const P of abiertas) for (const [x, z] of densa(P, 1.3)) { const i = cel(x), j = cel(z); if (i >= 0 && j >= 0 && i < NA && j < NA) Z[j * NA + i] = -1; } for (let j = 0; j < NA; j++) for (let i = 0; i < NA; i++) { const x = OA + (i + 0.5) * CA, z = OA + (j + 0.5) * CA, [u, v] = dato(x, z); if (hyp(u - x, v - z) > 1) Z[j * NA + i] = -2; }
    const voto = [0], hay = (P, k) => { for (const [x, z] of densa(P, 4)) { const i = cel(x), j = cel(z); if (i < 0 || j < 0 || i >= NA || j >= NA) continue; const c = Z[j * NA + i]; if (c > 0) voto[c] += k; } }; let nz = 0; for (let s = 0; s < Z.length; s++) if (!Z[s]) { nz++; voto.push(0); let a = 0, b = 1; F[0] = s; Z[s] = nz; while (a < b) { const c = F[a++], i = c % NA; for (const d of [i ? c - 1 : -1, i < NA - 1 ? c + 1 : -1, c - NA, c + NA]) if (d >= 0 && d < Z.length && !Z[d]) { Z[d] = nz; F[b++] = d; } } voto[nz] -= b < 6 ? 1e6 : 0; }
    for (const r of rios) hay(r.P, 3); for (const c of casas) hay(c.P, -2); for (const v of vias) if (!v.br && v.k) hay(v.P, -1); const moja = (c) => c > 0 && voto[c] >= 0; for (let c = 0; c < Z.length; c++) if (moja(Z[c]) || (Z[c] === -1 && (moja(Z[c - 1]) || moja(Z[c + 1]) || moja(Z[c - NA]) || moja(Z[c + NA])))) M[c] = 1;
    for (const P of L) if (cerr(P) && P.length > 3) { let x = 0, z = 0; for (const [a, b] of P) { x += a / P.length; z += b / P.length; } const i = cel(x), j = cel(z); if (i > 0 && j > 0 && i < NA && j < NA && voto[Math.max(0, Z[j * NA + i])] >= 0 && Z[j * NA + i] > 0 && casas.some((c) => dentro(P, ...c.P[0]))) for (let b = 0; b < NA; b++) for (let a = 0; a < NA; a++) if (dentro(P, OA + (a + 0.5) * CA, OA + (b + 0.5) * CA)) M[b * NA + a] = 0; }
    for (let j = 0; j < NA; j++) for (let i = 0; i < NA; i++) if (Z[j * NA + i] === -2) { const [u, v] = dato(OA + (i + 0.5) * CA, OA + (j + 0.5) * CA); M[j * NA + i] = M[cel(v) * NA + cel(u)]; }
  }
  if (costa.length) { const T = []; for (const P of costa) for (let i = 1; i < P.length; i++) T.push([...P[i - 1], ...P[i]]); for (let j = 0; j < NA; j++) for (let i = 0; i < NA; i++) { const x = OA + (i + 0.5) * CA, z = OA + (j + 0.5) * CA; let d = 1e9, lado = 0; for (const [a, b, c, e] of T) { const dx = c - a, dz = e - b, q = cl(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1), D = hyp(a + dx * q - x, b + dz * q - z); if (D < d) { d = D; lado = dx * (z - b) - dz * (x - a); } } if (lado > 0) M[j * NA + i] = 1; } }
  for (const v of vias) if (v.br || v.k) linea(v.P, v.w + (v.br ? 3 : 1), 0); if (!M.some((v) => v)) return null; const en = (x, z) => { const i = Math.floor((x - OA) / CA), j = Math.floor((z - OA) / CA); return i >= 0 && j >= 0 && i < NA && j < NA && M[j * NA + i]; };
  return { en, guarda(bx, bz) { const n = Math.ceil((LADO + 40) * 2 / CA), o = -n * CA / 2; let s = '', c = 0, k = 0, alguno = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = en(o + (i + 0.5) * CA + bx, o + (j + 0.5) * CA + bz) ? 1 : 0; alguno |= v; if (v === c) k++; else { s += k.toString(36) + ','; k = 1; c = v; } } return alguno ? [n, CA, s + k.toString(36)] : null; } };
}
/** Rejilla de agua guardada, de vuelta a una lista de celdas. */
export function lagua([n, c, s]) { const M = new Uint8Array(n * n); let i = 0, v = 0; for (const k of s.split(',')) { const m = parseInt(k, 36); if (v) M.fill(1, i, i + m); i += m; v ^= 1; } return { n, c, o: -n * c / 2, M }; }
