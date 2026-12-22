// Rejilla de navegación: obstáculos, visibilidad, A* para el jugador y campo de flujo para la horda.
export const CELL = 2, N = 144, HALF = CELL * N / 2;
const D8 = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
export class Nav {
  constructor() {
    this.block = new Uint8Array(N * N); this.tall = new Uint8Array(N * N); this.owner = new Int16Array(N * N).fill(-1); this.near = new Uint8Array(N * N);
    this.flow = new Int32Array(N * N); this.siege = new Int32Array(N * N).fill(1e9); this.goal = new Int16Array(N * N); this.g = new Float32Array(N * N); this.par = new Int32Array(N * N); this.stamp = new Uint32Array(N * N); this.sid = 0; this.heap = [];
    this.buckets = Array.from({ length: 256 }, () => []); this.dirty = true;
  }
  cx(x) { return Math.max(0, Math.min(N - 1, Math.floor((x + HALF) / CELL))); }
  i(x, z) { return this.cx(z) * N + this.cx(x); }
  wx(c) { return (c + 0.5) * CELL - HALF; }
  inside(x, z) { return Math.abs(x) < HALF - 2 && Math.abs(z) < HALF - 2; }
  rect(x, z, w, d, val, tall, owner = -1) {
    for (let c = this.cx(x - w / 2 + 0.4); c <= this.cx(x + w / 2 - 0.4); c++) for (let r = this.cx(z - d / 2 + 0.4); r <= this.cx(z + d / 2 - 0.4); r++) { const i = r * N + c; if (val === 2 && this.block[i] === 1) continue; this.block[i] = val; this.tall[i] = tall ? 1 : 0; this.owner[i] = owner; }
    this.dirty = true;
  }
  clear(owner) { for (let i = 0; i < N * N; i++) if (this.owner[i] === owner) { this.block[i] = 0; this.tall[i] = 0; this.owner[i] = -1; } this.dirty = true; }
  cells(owner) { const o = []; for (let i = 0; i < N * N; i++) if (this.owner[i] === owner) o.push(i); return o; }
  refresh() { if (!this.dirty) return; this.dirty = false; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let k = 0; for (const [a, b] of D8) { const u = x + a, v = z + b; if (u < 0 || v < 0 || u >= N || v >= N || this.block[v * N + u]) k = 1; } this.near[z * N + x] = k; } }
  isBlocked(x, z) { return this.block[this.i(x, z)] > 0 || !this.inside(x, z); }
  free(x, z, max = 14, wide = false) {
    const c = this.cx(x), r = this.cx(z); this.refresh();
    for (let R = 0; R <= max; R++) { let best = null, bd = 1e9; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== R) continue; const u = c + a, v = r + b; if (u < 1 || v < 1 || u > N - 2 || v > N - 2) continue; const i = v * N + u; if (this.block[i] || (wide && this.near[i])) continue; const d = (this.wx(u) - x) ** 2 + (this.wx(v) - z) ** 2; if (d < bd) { bd = d; best = [this.wx(u), this.wx(v)]; } } if (best) return R === 0 ? [x, z] : best; }
    return [x, z];
  }
  /** Línea de visión: solo tapan los edificios. */
  los(x0, z0, x1, z1, ignore = -1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1.3);
    for (let k = 1; k < n; k++) { const t = k / n, i = this.i(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (this.tall[i] && this.owner[i] !== ignore) return false; } return true;
  }
  path(sx, sz, tx, tz, wide = false) {
    this.refresh(); [sx, sz] = this.free(sx, sz, 6); const [gx, gz] = this.free(tx, tz, 14, wide); const S = this.i(sx, sz), T = this.i(gx, gz); if (S === T) return [{ x: gx, z: gz }];
    const id = ++this.sid, { g, par, stamp, block, near } = this, H = this.heap; H.length = 0; const tc = T % N, tr = (T / N) | 0, h = (i) => { const a = Math.abs(i % N - tc), b = Math.abs(((i / N) | 0) - tr); return (a + b) * 10 - 6 * Math.min(a, b); };
    const push = (i, f) => { let k = H.length; H.push([f, i]); while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= H[k][0]) break;[H[c], H[k]] = [H[k], H[c]]; k = c; } } return r; };
    const done = this.dn ||= new Uint32Array(N * N); g[S] = 0; par[S] = -1; stamp[S] = id; push(S, h(S)); let best = S, bh = h(S);
    while (H.length) {
      const [, i] = pop(); if (done[i] === id) continue; done[i] = id; if (i === T) { best = T; break; } const c = i % N, r = (i / N) | 0;
      for (const [a, b, w] of D8) { const u = c + a, v = r + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const j = v * N + u; if (block[j] || (a && b && (block[r * N + u] || block[v * N + c]))) continue; const n = g[i] + w + near[j] * (wide ? 60 : 3); if (stamp[j] !== id || n < g[j]) { stamp[j] = id; g[j] = n; par[j] = i; const q = h(j); if (q < bh) { bh = q; best = j; } push(j, n + q); } }
    }
    const P = []; for (let i = best; i >= 0; i = par[i]) P.push({ x: this.wx(i % N), z: this.wx((i / N) | 0) }); P.reverse(); if (best === T) P[P.length - 1] = { x: gx, z: gz }; P[0] = { x: sx, z: sz };
    const out = []; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !this.walk(P[i], P[j], wide)) j--; out.push(P[j]); i = j; } return out;
  }
  walk(a, b, wide) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8); for (let k = 1; k <= n; k++) { const t = k / n, i = this.i(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); if (this.block[i] || this.near[i]) return false; } return true; }
  /** Dijkstra multiorigen por cubos: distancia de cada celda al objetivo del jugador más cercano. */
  computeFlow(src, F = this.flow) {
    const G = this.goal, B = this.buckets; F.fill(1e9); G.fill(-1); this.refresh(); let count = 0;
    for (const s of src) { const c = Math.max(0, s.cost | 0); if (c < F[s.i]) { F[s.i] = c; G[s.i] = s.id; B[c & 255].push(s.i); count++; } }
    let d = Math.min(...src.map((s) => s.cost | 0)); if (!src.length) return;
    while (count > 0) {
      const L = B[d & 255];
      for (let q = 0; q < L.length; q++) { const i = L[q]; if (F[i] !== d) { if (F[i] < d) { count--; L[q] = -1; continue; } else continue; } count--; L[q] = -1; const c = i % N, r = (i / N) | 0;
        for (const [a, b, w] of D8) { const u = c + a, v = r + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const j = v * N + u, k = this.block[j]; if (k === 1) continue; if (a && b && (this.block[r * N + u] || this.block[v * N + c])) continue; const n = d + w + (k === 2 ? 110 : 0) + this.near[j] * 5; if (n < F[j]) { F[j] = n; G[j] = G[i]; B[n & 255].push(j); count++; } } }
      const rest = L.filter((x) => x >= 0); L.length = 0; for (const x of rest) L.push(x); d++; if (d > 60000) break;
    }
    for (const b of B) b.length = 0;
  }
}
