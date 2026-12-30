// Rejilla de navegación: obstáculos, visibilidad, A* para las órdenes y campos de flujo repartidos entre fotogramas para la horda.
export const CELL = 2, N = 1536, HALF = CELL * N / 2;
/** Límite sur de la superficie: más allá, en la misma rejilla y fuera de la vista, están las galerías subterráneas. */
export const SOUTH = 1340, isDeep = (z) => z > SOUTH + 14;
/** Alcance de los campos de flujo (coste) y rejilla gruesa para los viajes largos. */
/** Lo que cuesta a la tropa atravesar cada obstáculo propio. */
const PASO = [0, 6, 130, 320, 24];
const LIM = 4600, CK = 8, CN = N / CK, LONG = 230;
const D8 = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]], OFF = Int32Array.from(D8, ([a, b]) => b * N + a), FAR = 1e9;
export class Nav {
  constructor() {
    const n = N * N; this.block = new Uint8Array(n); this.tall = new Uint8Array(n); this.owner = new Int32Array(n).fill(-1); /* obstáculos que se cruzan: 1 trinchera, 2 alambre, 3 foso, 4 erizo */ this.campo = new Uint8Array(n); /* lo que la plaga ha aprendido a evitar */ this.pena = new Uint8Array(n); this.near = new Uint8Array(n); /* segundo anillo: a menos de 4 m de un obstáculo, para que los vehículos no vayan pegados */ this.dos = new Uint8Array(n); this.own = new Map(); this.road = new Uint8Array(n); this.rpt = new Map(); this.cost = new Float32Array(CN * CN).fill(1); this.stale = new Set(); this.cgs = new Float32Array(CN * CN); this.cpar = new Int32Array(CN * CN);
    this.flow = new Int32Array(n).fill(FAR); this.siege = new Int32Array(n).fill(FAR); this.spare = new Int32Array(n); this.g = new Float32Array(n); this.par = new Int32Array(n); this.stamp = new Uint32Array(n); this.dn = new Uint32Array(n); this.sid = 0;
    this.hf = new Float32Array(1 << 20); this.hi = new Int32Array(1 << 20); this.hn = 0; this.buckets = Array.from({ length: 256 }, () => []); this.jobs = []; this.job = null;
    for (let i = 0; i < N; i++) for (const c of [i, (N - 1) * N + i, i * N, i * N + N - 1]) this.near[c] = 1;
  }
  cx(x) { return Math.max(0, Math.min(N - 1, Math.floor((x + HALF) / CELL))); }
  i(x, z) { return this.cx(z) * N + this.cx(x); }
  wx(c) { return (c + 0.5) * CELL - HALF; }
  inside(x, z) { return Math.abs(x) < HALF - 2 && Math.abs(z) < HALF - 2; }
  /** Marca una carretera: se circula más deprisa y los viajes largos la prefieren. pts va cada pocos metros. */
  pave(pts, w) { for (const [x, z] of pts) { const a = this.cx(x - w / 2), b = this.cx(x + w / 2), c = this.cx(z - w / 2), d = this.cx(z + w / 2); for (let r = c; r <= d; r++) for (let u = a; u <= b; u++) this.road[r * N + u] = 1; const k = this.ci(x, z), o = this.rpt.get(k), m = (k % CN + 0.5) * CK * CELL - HALF, n = ((k / CN | 0) + 0.5) * CK * CELL - HALF; if (!o || (x - m) ** 2 + (z - n) ** 2 < (o[0] - m) ** 2 + (o[1] - n) ** 2) this.rpt.set(k, [x, z]); this.stale.add(k); } }
  onRoad(x, z) { return this.road[this.i(x, z)] > 0; }
  ci(x, z) { return (this.cx(z) / CK | 0) * CN + (this.cx(x) / CK | 0); }
  /** Al poner un obstáculo solo se marcan sus alrededores; al quitarlo hay que volver a mirarlos. */
  edge(cells, quita) {
    const { near, dos, block } = this; let ult = -1; this.ver = (this.ver | 0) + 1;
    for (const i of cells) {
      const c = i % N, r = (i / N) | 0, k = (r / CK | 0) * CN + (c / CK | 0); if (k !== ult) this.stale.add(ult = k);
      if (!quita) { for (let v = Math.max(0, r - 2); v <= Math.min(N - 1, r + 2); v++) for (let u = Math.max(0, c - 2); u <= Math.min(N - 1, c + 2); u++) { const j = v * N + u; dos[j] = 1; if (u - c < 2 && c - u < 2 && v - r < 2 && r - v < 2 && j !== i) near[j] = 1; } continue; }
      for (let v = Math.max(3, r - 2); v <= Math.min(N - 4, r + 2); v++) for (let u = Math.max(3, c - 2); u <= Math.min(N - 4, c + 2); u++) { const j = v * N + u; let a = 0, b = 0; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (block[j + y * N + x]) { b = 1; if (x < 2 && x > -2 && y < 2 && y > -2 && (x || y)) a = 1; } near[j] = a; dos[j] = b; }
    }
  }
  rect(x, z, w, d, val, tall, owner = -1) {
    const L = this.own.get(owner) || [], from = L.length;
    for (let c = this.cx(x - w / 2 + 0.4); c <= this.cx(x + w / 2 - 0.4); c++) for (let r = this.cx(z - d / 2 + 0.4); r <= this.cx(z + d / 2 - 0.4); r++) { const i = r * N + c; if (val === 2 && this.block[i] === 1) continue; this.block[i] = val; this.tall[i] = tall ? 1 : 0; this.owner[i] = owner; L.push(i); }
    this.own.set(owner, L); this.edge(L.slice(from));
  }
  /** Marca celdas sueltas: [x, z, valor, alto]. No pisa lo que ya es de otro. */
  pon(owner, C) { const L = this.own.get(owner) || [], n = L.length; for (const [x, z, val, tall] of C) { const i = this.i(x, z); if (this.block[i] && this.owner[i] !== owner) continue; this.block[i] = val; this.tall[i] = tall ? 1 : 0; this.owner[i] = owner; L.push(i); } this.own.set(owner, L); this.edge(L.slice(n)); }
  clear(owner) { const L = (this.own.get(owner) || []).filter((i) => this.owner[i] === owner); for (const i of L) { this.block[i] = 0; this.tall[i] = 0; this.owner[i] = -1; } this.own.delete(owner); this.edge(L, true); }
  isBlocked(x, z) { return this.block[this.i(x, z)] > 0 || !this.inside(x, z); }
  free(x, z, max = 14, wide = false) {
    const c = this.cx(x), r = this.cx(z);
    for (let R = 0; R <= max; R++) { let best = null, bd = 1e9; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== R) continue; const u = c + a, v = r + b; if (u < 1 || v < 1 || u > N - 2 || v > N - 2) continue; const i = v * N + u; if (this.block[i] || (wide && (this.near[i] || this.campo[i]))) continue; const d = (this.wx(u) - x) ** 2 + (this.wx(v) - z) ** 2; if (d < bd) { bd = d; best = [this.wx(u), this.wx(v)]; } } if (best) return R === 0 ? [x, z] : best; }
    return [x, z];
  }
  /** Paso de una sola casilla entre dos obstáculos: por ahí no cabe un vehículo. */
  angosto(i) { const B = this.block; return (B[i - 1] && B[i + 1]) || (B[i - N] && B[i + N]) ? 1 : 0; }
  /** Sitio libre junto a un obstáculo, del lado desde el que se llega, para no rodearlo entero sin necesidad. */
  alLado(x, z, o) {
    const D = Math.hypot(o.x - x, o.z - z); if (D < 1 || !this.isBlocked(x, z)) return this.free(x, z, 14, true); const u = (o.x - x) / D, v = (o.z - z) / D;
    for (let k = 1; k < Math.min(D, 60); k += 1) { const X = x + u * k, Z = z + v * k, i = this.i(X, Z); if (!this.block[i] && !this.near[i] && !this.campo[i]) return [X, Z]; } return this.free(x, z, 14, true);
  }
  /** Tramo recto para un vehículo: 0 despejado, 1 roza un obstáculo, 2 no se puede. `roce` se queda con los metros que van pegados. */
  anda(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.8); let c = 0; for (let k = 1; k <= n; k++) { const t = k / n, i = this.i(ax + (bx - ax) * t, az + (bz - az) * t), q = this.campo[i]; if (this.block[i] || (q && q !== 2) || (this.near[i] && this.angosto(i))) return 2; c += this.near[i]; } this.roce = n ? c * d / n : 0; return c ? 1 : 0;
  }
  /** Línea de visión: solo tapan los edificios y los peñascos, salvo aquel al que está subido el blanco. */
  los(x0, z0, x1, z1, ignore = -1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1.3), e = this.i(x1, z1), up = this.tall[e] && this.owner[e] >= 0 ? this.owner[e] : ignore;
    for (let k = 1; k < n; k++) { const t = k / n, i = this.i(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (this.tall[i] && this.owner[i] !== ignore && this.owner[i] !== up) return false; } return true;
  }
  push(f, i) { const F = this.hf, I = this.hi; let k = this.hn; if (k >= F.length) return; this.hn++; while (k) { const p = (k - 1) >> 1; if (F[p] <= f) break; F[k] = F[p]; I[k] = I[p]; k = p; } F[k] = f; I[k] = i; }
  pop() { const F = this.hf, I = this.hi, out = I[0], n = --this.hn, f = F[n], i = I[n]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; F[k] = F[c]; I[k] = I[c]; k = c; } F[k] = f; I[k] = i; return out; }
  path(sx, sz, tx, tz, wide = false) { return Math.hypot(tx - sx, tz - sz) > LONG ? this.route(sx, sz, tx, tz, wide) : this.astar(sx, sz, tx, tz, wide); }
  /** Viaje largo: plan grueso por celdas de 16 m que aprovecha las carreteras y detalle tramo a tramo. */
  route(sx, sz, tx, tz, wide) {
    const { cost, cgs, cpar, block, road } = this; for (const k of this.stale) { let b = 0, w = 0; const c0 = (k % CN) * CK, r0 = (k / CN | 0) * CK; for (let r = r0; r < r0 + CK; r++) for (let c = c0; c < c0 + CK; c++) { const i = r * N + c; if (block[i]) b++; w += road[i]; } const f = b / (CK * CK); cost[k] = this.rpt.has(k) && w > 6 ? 0.55 + f * 0.5 : f > 0.8 ? 1e6 : 1 + f * 7; } this.stale.clear();
    const S = this.ci(sx, sz), T = this.ci(tx, tz), tc = T % CN, tr = T / CN | 0, h = (i) => { const a = Math.abs(i % CN - tc), b = Math.abs((i / CN | 0) - tr); return (a + b - 0.6 * Math.min(a, b)) * 0.55; }; cgs.fill(FAR); cgs[S] = 0; cpar[S] = -1; this.hn = 0; this.push(h(S), S); let ok = false;
    while (this.hn) { const i = this.pop(); if (i === T) { ok = true; break; } const c = i % CN, r = i / CN | 0, g = cgs[i]; for (let q = 0; q < 8; q++) { const u = c + D8[q][0], v = r + D8[q][1]; if (u < 0 || v < 0 || u >= CN || v >= CN) continue; const j = v * CN + u, n = g + (D8[q][2] / 10) * (j === T ? 1 : (cost[i] > 1e5 ? 1 : cost[i]) + cost[j]) / 2; if (n < cgs[j]) { cgs[j] = n; cpar[j] = i; this.push(n + h(j), j); } } }
    if (!ok) return this.astar(sx, sz, tx, tz, wide);
    const W = []; for (let i = T; i !== S && i >= 0; i = cpar[i]) W.push(i); W.reverse(); const at = (k) => (k === W.length - 1 ? [tx, tz] : this.rpt.get(W[k]) || [(W[k] % CN + 0.5) * CK * CELL - HALF, ((W[k] / CN | 0) + 0.5) * CK * CELL - HALF]);
    const out = []; let p = { x: sx, z: sz }, k = 0; while (k < W.length) { const onR = this.rpt.has(W[k]); let j = -1; for (const e of onR ? [2, 1, 0] : [6, 4, 2]) { const q = Math.min(W.length - 1, k + e), [x, z] = at(q); if (q < W.length - 1 && this.isBlocked(x, z)) continue; if (this.walk(p, { x, z })) { j = q; out.push(p = { x, z }); break; } }
      if (j < 0) { let q = Math.min(W.length - 1, k + (onR ? 2 : 6)); if (!onR) for (let e = k; e <= q; e++) if (this.rpt.has(W[e])) { q = e; break; } const [x, z] = at(q), L = this.astar(p.x, p.z, x, z, wide); out.push(...L); p = L.at(-1) || p; j = q; } k = j + 1; }
    return out;
  }
  astar(sx, sz, tx, tz, wide = false) {
    [sx, sz] = this.free(sx, sz, 6); const [gx, gz] = this.free(tx, tz, 14, wide), S = this.i(sx, sz), T = this.i(gx, gz); if (S === T) return [{ x: gx, z: gz }];
    // en trayectos largos se tolera un camino algo peor a cambio de explorar muchas menos celdas
    const id = ++this.sid, { g, par, stamp, block, near, dos, dn, campo, zona } = this, tc = T % N, tr = (T / N) | 0, far = Math.hypot(S % N - tc, ((S / N) | 0) - tr) > 60 ? (Math.hypot(S % N - tc, ((S / N) | 0) - tr) > 170 ? 1.7 : 1.25) : 1, h = (i) => { const a = Math.abs(i % N - tc), b = Math.abs(((i / N) | 0) - tr); return ((a + b) * 10 - 6 * Math.min(a, b)) * far; };
    this.hn = 0; g[S] = 0; par[S] = -1; stamp[S] = id; this.push(h(S), S); let best = S, bh = h(S);
    // si el destino está cerrado, sin este tope se recorrería el mapa entero y la partida daría un tirón: se va hasta lo más cerca que se haya encontrado
    let tope = 50000 + 400 * Math.hypot(S % N - tc, ((S / N) | 0) - tr);
    while (this.hn && tope-- > 0) {
      const i = this.pop(); if (dn[i] === id) continue; dn[i] = id; if (i === T) { best = T; break; } const c = i % N, r = (i / N) | 0;
      for (let q = 0; q < 8; q++) { const a = D8[q][0], b = D8[q][1], u = c + a, v = r + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const j = i + OFF[q]; if (block[j] || (q > 3 && (block[r * N + u] || block[v * N + c]))) continue; const cj = campo[j]; if (wide && cj && cj !== 2) continue; const n = g[i] + D8[q][2] + (wide ? near[j] * (this.angosto(j) ? 660 : 60) + dos[j] * 10 : near[j] * 3) + PASO[cj] + (zona ? zona[j] : 0); if (stamp[j] !== id || n < g[j]) { stamp[j] = id; g[j] = n; par[j] = i; const w = h(j); if (w < bh) { bh = w; best = j; } this.push(n + w, j); } }
    }
    const P = []; for (let i = best; i >= 0; i = par[i]) P.push({ x: this.wx(i % N), z: this.wx((i / N) | 0) }); P.reverse(); if (best === T) P[P.length - 1] = { x: gx, z: gz }; P[0] = { x: sx, z: sz };
    if (wide) return this.estira(P); const out = []; let i = 0; while (i < P.length - 1) { let j = i + 1; for (const s of [32, 16, 8, 4, 2, 1]) while (j + s < P.length && this.walk(P[i], P[j + s])) j += s; out.push(P[j]); i = j; } return out;
  }
  /** Deja solo las esquinas de una ruta de vehículo. Donde hay que pasar pegado se admite, pero sin ir más pegado que la ruta original. */
  estira(P) {
    const n = P.length, ac = [0]; for (let k = 1; k < n; k++) ac.push(ac[k - 1] + (this.near[this.i(P[k].x, P[k].z)] ? Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z) : 0));
    const vale = (a, b) => { const r = this.anda(P[a].x, P[a].z, P[b].x, P[b].z); return r === 0 || (r === 1 && this.roce <= ac[b] - ac[a] + 1.7); }; const out = []; let i = 0;
    while (i < n - 1) { let j = i + 1; for (const s of [32, 16, 8, 4, 2, 1]) while (j + s < n && vale(i, j + s)) j += s; out.push(P[j]); i = j; } return out;
  }
  walk(a, b, ojo = true) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8); for (let k = 1; k <= n; k++) { const t = k / n, i = this.i(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); if (this.block[i] || this.near[i] || (ojo && (this.campo[i] || (this.zona && this.zona[i] && !this.zona[this.i(a.x, a.z)])))) return false; } return true; }
  /** Encarga un campo de flujo nuevo; el anterior sigue en uso hasta que el nuevo está completo. Con `firma`, si nada ha cambiado desde el último (ni los orígenes ni los obstáculos) no se rehace. */
  request(name, src, firma) {
    if (!src.length) return; if (firma) { let h = this.ver | 0; for (const s of src) h = Math.imul(h ^ s.i, 16777619) ^ Math.imul(s.cost | 0, 40503); const K = this.fir ||= {}; if (K[name] === h && (this.rep = (this.rep || 0) + 1) % 12) return; K[name] = h; }
    this.jobs = this.jobs.filter((j) => j.name !== name); this.jobs.push({ name, src });
  }
  /** Avanza el cálculo pendiente durante unos milisegundos (Dijkstra multiorigen por cubos). */
  work(ms = 2, cupo = 0) { // con cupo, se cuentan casillas en vez de tiempo: así avanza igual en todos los equipos
    if (this.firme && !cupo) cupo = 1e12; const end = cupo ? 0 : performance.now() + ms; let van = 0; let J = this.job, B = this.buckets;
    for (;;) {
      if (!J) { const n = this.jobs.shift(); if (!n) return; J = this.job = { name: n.name, F: this.spare.fill(FAR), d: Infinity, count: 0, q: 0 }; for (const s of n.src) { const c = Math.max(0, s.cost | 0); if (c < J.F[s.i]) { J.F[s.i] = c; B[c & 255].push(s.i); J.count++; if (c < J.d) J.d = c; } } }
      const { F } = J, { block, near, pena } = this; let guard = 0;
      while (J.count > 0) {
        const d = J.d, L = B[d & 255];
        for (; J.q < L.length; J.q++) {
          if (cupo ? ++van > cupo : (++guard & 255) === 0 && performance.now() > end) return; const i = L[J.q]; J.count--; if (F[i] !== d) continue; const c = i % N; if (c < 1 || c > N - 2 || i < N || i >= N * (N - 1)) continue;
          // los cuatro lados y luego las esquinas, que solo se doblan si los dos lados están libres
          const e = i + 1, w = i - 1, s = i + N, n = i - N, be = block[e], bw = block[w], bs = block[s], bn = block[n]; let v, k;
          if (be !== 1 && (v = d + 10 + (be === 2 ? 110 : 0) + near[e] * 5 + pena[e]) < F[e] && v < LIM) { F[e] = v; B[v & 255].push(e); J.count++; }
          if (bw !== 1 && (v = d + 10 + (bw === 2 ? 110 : 0) + near[w] * 5 + pena[w]) < F[w] && v < LIM) { F[w] = v; B[v & 255].push(w); J.count++; }
          if (bs !== 1 && (v = d + 10 + (bs === 2 ? 110 : 0) + near[s] * 5 + pena[s]) < F[s] && v < LIM) { F[s] = v; B[v & 255].push(s); J.count++; }
          if (bn !== 1 && (v = d + 10 + (bn === 2 ? 110 : 0) + near[n] * 5 + pena[n]) < F[n] && v < LIM) { F[n] = v; B[v & 255].push(n); J.count++; }
          if (!be) { if (!bs && (k = block[s + 1]) !== 1 && (v = d + 14 + (k === 2 ? 110 : 0) + near[s + 1] * 5 + pena[s + 1]) < F[s + 1] && v < LIM) { F[s + 1] = v; B[v & 255].push(s + 1); J.count++; } if (!bn && (k = block[n + 1]) !== 1 && (v = d + 14 + (k === 2 ? 110 : 0) + near[n + 1] * 5 + pena[n + 1]) < F[n + 1] && v < LIM) { F[n + 1] = v; B[v & 255].push(n + 1); J.count++; } }
          if (!bw) { if (!bs && (k = block[s - 1]) !== 1 && (v = d + 14 + (k === 2 ? 110 : 0) + near[s - 1] * 5 + pena[s - 1]) < F[s - 1] && v < LIM) { F[s - 1] = v; B[v & 255].push(s - 1); J.count++; } if (!bn && (k = block[n - 1]) !== 1 && (v = d + 14 + (k === 2 ? 110 : 0) + near[n - 1] * 5 + pena[n - 1]) < F[n - 1] && v < LIM) { F[n - 1] = v; B[v & 255].push(n - 1); J.count++; } }
        }
        L.length = 0; J.q = 0; J.d++;
      }
      for (const b of B) b.length = 0; this.spare = this[J.name]; this[J.name] = F; this.job = J = null; if (!cupo && performance.now() > end) return;
    }
  }
}
