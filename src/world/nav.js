// Rejilla de navegación: bloqueos, A* para supervivientes, campo de flujo para la horda,
// y línea de visión.

class Heap {
  constructor(cap) {
    this.idx = new Int32Array(cap);
    this.pri = new Float32Array(cap);
    this.n = 0;
  }
  clear() { this.n = 0; }
  push(i, p) {
    if (this.n >= this.idx.length) {
      const ni = new Int32Array(this.idx.length * 2); ni.set(this.idx); this.idx = ni;
      const np = new Float32Array(this.pri.length * 2); np.set(this.pri); this.pri = np;
    }
    let k = this.n++;
    const I = this.idx, P = this.pri;
    while (k > 0) {
      const par = (k - 1) >> 1;
      if (P[par] <= p) break;
      I[k] = I[par]; P[k] = P[par];
      k = par;
    }
    I[k] = i; P[k] = p;
  }
  pop() {
    const I = this.idx, P = this.pri;
    const top = I[0];
    const li = I[--this.n], lp = P[this.n];
    let k = 0;
    const n = this.n;
    while (true) {
      let c = 2 * k + 1;
      if (c >= n) break;
      if (c + 1 < n && P[c + 1] < P[c]) c++;
      if (P[c] >= lp) break;
      I[k] = I[c]; P[k] = P[c];
      k = c;
    }
    I[k] = li; P[k] = lp;
    return top;
  }
  topPri() { return this.pri[0]; }
}

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142],
];

export class NavGrid {
  constructor(size) {
    this.size = size; // metros (y celdas, celda = 1 m)
    this.n = size;
    this.half = size / 2;
    const N = this.n * this.n;
    this.blocked = new Uint8Array(N); // 0 libre, 1 estático, 2 destruible
    this.opaque = new Uint8Array(N);
    this.owner = new Int32Array(N).fill(-1); // índice de destruible
    this.nearWall = new Uint8Array(N);
    this.heap = new Heap(N);
    this.gScore = new Float32Array(N);
    this.closed = new Uint8Array(N);
    this.parent = new Int32Array(N);
    this.flow = new Float32Array(N);
    this.flowTmp = new Float32Array(N);
    this.flowReady = false;
  }

  inside(cx, cz) { return cx >= 0 && cz >= 0 && cx < this.n && cz < this.n; }
  cellX(x) { return Math.floor(x + this.half); }
  cellZ(z) { return Math.floor(z + this.half); }
  idxW(x, z) {
    const cx = Math.floor(x + this.half), cz = Math.floor(z + this.half);
    if (cx < 0 || cz < 0 || cx >= this.n || cz >= this.n) return -1;
    return cz * this.n + cx;
  }
  centerX(cx) { return cx - this.half + 0.5; }
  centerZ(cz) { return cz - this.half + 0.5; }

  blockedAt(x, z) {
    const i = this.idxW(x, z);
    return i < 0 || this.blocked[i] !== 0;
  }

  // Marca un rectángulo orientado (cx,cz centro, w,d tamaño, rot).
  markRect(x, z, w, d, rot, value, opaque, owner = -1) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const r = Math.ceil(Math.sqrt(w * w + d * d) / 2) + 1;
    const x0 = this.cellX(x - r), x1 = this.cellX(x + r);
    const z0 = this.cellZ(z - r), z1 = this.cellZ(z + r);
    const cells = [];
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (!this.inside(cx, cz)) continue;
        const px = this.centerX(cx) - x, pz = this.centerZ(cz) - z;
        const lx = px * c - pz * s, lz = px * s + pz * c;
        if (Math.abs(lx) <= w / 2 + 0.05 && Math.abs(lz) <= d / 2 + 0.05) {
          const i = cz * this.n + cx;
          if (value !== 0 && this.blocked[i] === 1) continue; // no sobrescribir estáticos
          this.blocked[i] = value;
          if (opaque !== undefined) this.opaque[i] = opaque ? 1 : 0;
          this.owner[i] = value === 2 ? owner : -1;
          cells.push(i);
        }
      }
    }
    return cells;
  }

  clearCells(cells) {
    for (const i of cells) {
      if (this.blocked[i] === 2) { this.blocked[i] = 0; this.opaque[i] = 0; this.owner[i] = -1; }
    }
  }

  computeNearWall() {
    const n = this.n;
    this.nearWall.fill(0);
    for (let cz = 0; cz < n; cz++) {
      for (let cx = 0; cx < n; cx++) {
        const i = cz * n + cx;
        if (this.blocked[i]) continue;
        for (const [dx, dz] of DIRS) {
          const x = cx + dx, z = cz + dz;
          if (!this.inside(x, z) || this.blocked[z * n + x] === 1) { this.nearWall[i] = 1; break; }
        }
      }
    }
  }

  nearestFree(cx, cz, maxR = 12) {
    if (this.inside(cx, cz) && !this.blocked[cz * this.n + cx]) return [cx, cz];
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const x = cx + dx, z = cz + dz;
          if (this.inside(x, z) && !this.blocked[z * this.n + x]) return [x, z];
        }
      }
    }
    return null;
  }

  // Componente conexa alcanzable desde un punto (para colocar objetivos accesibles).
  computeReach(x, z) {
    const n = this.n;
    const reach = new Uint8Array(n * n);
    const s = this.nearestFree(this.cellX(x), this.cellZ(z), 10);
    if (!s) return;
    const q = new Int32Array(n * n);
    let h = 0, t = 0;
    q[t++] = s[1] * n + s[0];
    reach[q[0]] = 1;
    while (h < t) {
      const cur = q[h++];
      const cx = cur % n, cz = (cur / n) | 0;
      for (let k = 0; k < 4; k++) {
        const d = DIRS[k];
        const x2 = cx + d[0], z2 = cz + d[1];
        if (x2 < 0 || z2 < 0 || x2 >= n || z2 >= n) continue;
        const ni = z2 * n + x2;
        if (reach[ni] || this.blocked[ni]) continue;
        reach[ni] = 1;
        q[t++] = ni;
      }
    }
    this.reach = reach;
  }

  reachable(x, z) {
    if (!this.reach) return true;
    const i = this.idxW(x, z);
    return i >= 0 && this.reach[i] === 1;
  }

  // A* (8 direcciones, sin cortar esquinas). Devuelve puntos del mundo suavizados.
  // wide: unidades grandes (vehículos) evitan las celdas pegadas a obstáculos.
  // Celda con algún obstáculo (estático o destructible) alrededor: un vehículo no cabe.
  tight(x, z) {
    const n = this.n;
    for (const [dx, dz] of DIRS) {
      const xx = x + dx, zz = z + dz;
      if (xx < 0 || zz < 0 || xx >= n || zz >= n || this.blocked[zz * n + xx]) return true;
    }
    return false;
  }

  findPath(sx, sz, tx, tz, wide = false, maxIter = 40000, strict = wide) {
    const n = this.n;
    let s = this.nearestFree(this.cellX(sx), this.cellZ(sz), 4);
    let t = this.nearestFree(this.cellX(tx), this.cellZ(tz), 14);
    if (!s || !t) return null;
    const si = s[1] * n + s[0], ti = t[1] * n + t[0];
    if (si === ti) return [{ x: tx, z: tz }];
    const g = this.gScore, closed = this.closed, par = this.parent, heap = this.heap;
    g.fill(Infinity);
    closed.fill(0);
    heap.clear();
    g[si] = 0;
    par[si] = -1;
    const h = (i) => {
      const dx = Math.abs((i % n) - t[0]), dz = Math.abs(((i / n) | 0) - t[1]);
      return (dx + dz) + (1.4142 - 2) * Math.min(dx, dz);
    };
    heap.push(si, h(si));
    let found = false, iter = 0;
    let best = si, bestH = h(si);
    while (heap.n > 0 && iter++ < maxIter) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === ti) { found = true; break; }
      const cx = cur % n, cz = (cur / n) | 0;
      for (const [dx, dz, cost] of DIRS) {
        const x = cx + dx, z = cz + dz;
        if (x < 0 || z < 0 || x >= n || z >= n) continue;
        const ni = z * n + x;
        if (this.blocked[ni] || closed[ni]) continue;
        if (dx && dz && (this.blocked[cz * n + x] || this.blocked[z * n + cx])) continue;
        if (strict && Math.max(Math.abs(x - s[0]), Math.abs(z - s[1])) > 2 && Math.max(Math.abs(x - t[0]), Math.abs(z - t[1])) > 3 && this.tight(x, z)) continue;
        const ng = g[cur] + cost + this.nearWall[ni] * (wide ? 6 : 0.6);
        if (ng < g[ni]) {
          g[ni] = ng;
          par[ni] = cur;
          const hh = h(ni);
          if (hh < bestH) { bestH = hh; best = ni; }
          heap.push(ni, ng + hh);
        }
      }
    }
    // Si el vehículo no cabe por ningún sitio, ruta normal (podrá embestir o quedarse cerca).
    if (!found && strict) return this.findPath(sx, sz, tx, tz, wide, maxIter, false);
    let end = found ? ti : best;
    const cells = [];
    while (end !== -1) { cells.push(end); end = par[end]; }
    cells.reverse();
    const pts = cells.map((i) => ({ x: this.centerX(i % n), z: this.centerZ((i / n) | 0) }));
    if (found) pts[pts.length - 1] = this.blockedAt(tx, tz) ? pts[pts.length - 1] : { x: tx, z: tz };
    return this.smooth(pts, wide ? 1.1 : 0.45);
  }

  smooth(pts, rad = 0.45) {
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.walkLine(pts[i].x, pts[i].z, pts[j].x, pts[j].z, rad)) j--;
      out.push(pts[j]);
      i = j;
    }
    return out.slice(1);
  }

  walkLine(x0, z0, x1, z1, rad) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dz * dz);
    const steps = Math.ceil(len / 0.35);
    const nx = -dz / (len || 1) * rad, nz = dx / (len || 1) * rad;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = x0 + dx * t, z = z0 + dz * t;
      if (this.blockedAt(x + nx, z + nz) || this.blockedAt(x - nx, z - nz)) return false;
    }
    return true;
  }

  // Línea de visión (DDA sobre celdas opacas).
  los(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dz * dz);
    const steps = Math.ceil(len / 0.7);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const i = this.idxW(x0 + dx * t, z0 + dz * t);
      if (i >= 0 && this.opaque[i]) return false;
    }
    return true;
  }

  // Campo de flujo multi-origen (Dijkstra). Los destruibles cuestan más pero son
  // atravesables: los zombies irán hacia ellos y los golpearán.
  computeFlow(sources) {
    const n = this.n, N = n * n;
    const dist = this.flowTmp;
    dist.fill(Infinity);
    const heap = this.heap;
    heap.clear();
    for (const s of sources) {
      const i = this.idxW(s.x, s.z);
      if (i < 0) continue;
      const base = s.bias || 0;
      if (base < dist[i]) { dist[i] = base; heap.push(i, base); }
    }
    const closed = this.closed;
    closed.fill(0);
    let iter = 0;
    while (heap.n > 0 && iter++ < N * 3) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % n, cz = (cur / n) | 0;
      const dc = dist[cur];
      if (dc > 220) continue;
      for (let k = 0; k < 8; k++) {
        const d = DIRS[k];
        const x = cx + d[0], z = cz + d[1];
        if (x < 0 || z < 0 || x >= n || z >= n) continue;
        const ni = z * n + x;
        const b = this.blocked[ni];
        if (b === 1) continue;
        if (k >= 4 && (this.blocked[cz * n + x] === 1 || this.blocked[z * n + cx] === 1)) continue;
        const nd = dc + d[2] * (b === 2 ? 7 : 1) + this.nearWall[ni] * 0.8;
        if (nd < dist[ni]) { dist[ni] = nd; heap.push(ni, nd); }
      }
    }
    // intercambiar buffers
    const tmp = this.flow; this.flow = dist; this.flowTmp = tmp;
    this.flowReady = true;
  }

  // Dirección descendente del campo en una posición. Devuelve null si no hay.
  flowDir(x, z, out) {
    if (!this.flowReady) return null;
    const n = this.n;
    const cx = this.cellX(x), cz = this.cellZ(z);
    if (!this.inside(cx, cz)) return null;
    const ci = cz * n + cx;
    let best = this.flow[ci], bx = 0, bz = 0;
    for (let k = 0; k < 8; k++) {
      const d = DIRS[k];
      const nx = cx + d[0], nz = cz + d[1];
      if (!this.inside(nx, nz)) continue;
      const v = this.flow[nz * n + nx];
      if (v < best) { best = v; bx = d[0]; bz = d[1]; }
    }
    if (bx === 0 && bz === 0) return null;
    // apuntar al centro de la celda destino para suavizar
    const tx = this.centerX(cx + bx) - x, tz = this.centerZ(cz + bz) - z;
    const l = Math.sqrt(tx * tx + tz * tz) || 1;
    out.x = tx / l; out.z = tz / l;
    out.cost = best;
    return out;
  }

  flowAt(x, z) {
    const i = this.idxW(x, z);
    return i < 0 ? Infinity : this.flow[i];
  }
}
