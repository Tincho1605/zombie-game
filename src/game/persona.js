// Cada soldado es una persona: tiene su carácter, sus reflejos y su paso, decide por su cuenta cuándo moverse y no se mueve si no hay motivo.
// La escuadra solo da la intención (ir allí, aguantar aquí, buscar cobertura); el puesto, el momento y el camino los elige cada uno.
import { rnd } from './azar.js';
const hyp = Math.hypot, TAU = Math.PI * 2, FRENO = [1, 0.8, 0.32, 0.5, 0.9];
const gap = (a, b) => { const d = Math.abs(a - b) % TAU; return d > Math.PI ? TAU - d : d; }, giro = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };

export const Persona = {
  /** Carácter con el que nace cada uno. Son diferencias pequeñas, pero hacen que dos soldados nunca hagan lo mismo a la vez. */
  caracter(m) {
    m.pe = { reac: 0.18 + rnd() * 0.5, paso: 0.93 + rnd() * 0.14, temple: rnd(), rodilla: rnd(), hueco: 2.6 + rnd() * 1.6, ojos: 0.22 + rnd() * 0.3, fase: rnd() * 40, lado: rnd() < 0.5 ? -1 : 1 };
    m.can = m.miedo = 0; m.vx = m.vz = 0; m.pz = rnd() * 0.6; m.mt = -99; m.lat = 0; m.nada = 0; return m;
  },
  /** Orden de marcha: al salir, cada cual ocupa el sitio que ya le pilla de paso, y arranca cuando reacciona. Nadie se cruza con nadie. */
  sale(s, L) {
    const p = s.path[0]; if (!p) return; const a = Math.atan2(p.x - s.x, p.z - s.z), S = Math.sin(a), C = Math.cos(a), f = (m) => (m.x - s.x) * S + (m.z - s.z) * C, l = (m) => (m.x - s.x) * C - (m.z - s.z) * S;
    [...L].sort((p, q) => f(q) - f(p)).forEach((m, i) => { const e = l(m); m.fila = i; m.lado = Math.abs(e) > 0.7 ? Math.sign(e) : i & 1 ? 1 : -1; m.arr = this.t + m.pe.reac * (0.5 + i * 0.45); }); if (L.length > 1 && L.every((m) => m.lado === L[0].lado)) L[L.length - 1].lado *= -1;
    s.rastro = [{ x: s.x - S * 0.01, z: s.z - C * 0.01, a }];
  },
  /** Migas que deja la escuadra al andar: los de atrás pisan por donde pasó el primero en lugar de girar todos en bloque. */
  miga(s) { const R = s.rastro ||= [], u = R[R.length - 1]; if (!u || hyp(s.x - u.x, s.z - u.z) > 0.7) { R.push({ x: s.x, z: s.z, a: u ? giro(u.a, Math.atan2(s.x - u.x, s.z - u.z), 0.35) : s.yaw }); if (R.length > 26) R.shift(); } },
  /** Punto de la marcha que le toca a este soldado, o null si debe esperar a que le pasen. */
  hilera(s, m, estrecho, dt) {
    if (s.huye > this.t || s.tac.id === 'peel') { /* huyendo no hay fila que valga: cada uno corre por su lado */ const p = s.path[0]; if (!p) return null; const a = Math.atan2(p.x - m.x, p.z - m.z), l = m.lado * (0.8 + m.pe.hueco * 0.5), D = hyp(p.x - m.x, p.z - m.z), r = Math.min(D, 6), X = m.x + Math.sin(a) * r + Math.cos(a) * l * 0.3, Z = m.z + Math.cos(a) * r - Math.sin(a) * l * 0.3; return D < 1.2 ? null : this.nav.isBlocked(X, Z) ? [p.x, p.z, D] : [X, Z, Math.max(D, 4)]; }
    if (this.t < m.arr) return null; const R = s.rastro; if (!R?.length) return null; let resta = m.fila * m.pe.hueco * (estrecho ? 0.9 : 0.8), x = s.x, z = s.z, a = R[R.length - 1].a; for (let i = R.length - 1; i >= 0 && resta > 0; i--) { const d = hyp(x - R[i].x, z - R[i].z); if (d >= resta) { x += (R[i].x - x) / d * resta; z += (R[i].z - z) / d * resta; a = R[i].a; resta = 0; break; } resta -= d; x = R[i].x; z = R[i].z; a = R[i].a; }
    if (resta > 0.3) return null; const quiere = m.lado * (estrecho ? 0.7 : 1.5 + m.pe.hueco * 0.35) * (m.fila ? 1 : 0.35); m.lat += (quiere - m.lat) * Math.min(1, dt * 0.9); let X = x + Math.cos(a) * m.lat, Z = z - Math.sin(a) * m.lat; if (this.nav.isBlocked(X, Z)) { m.lat *= 1 - Math.min(1, dt * 5); X = x; Z = z; if (this.nav.isBlocked(X, Z)) { X = s.x; Z = s.z; } }
    // si el sitio le queda detrás, espera andando despacio: nadie se da la vuelta para «formar»
    const dx = X - m.x, dz = Z - m.z; if (dx * Math.sin(a) + dz * Math.cos(a) < 0.1 && hyp(dx, dz) < 7) return null; return [X, Z, hyp(dx, dz)];
  },
  /** Anda de verdad: acelera, frena, se aparta de quien tiene al lado y rodea lo que haya en medio. Devuelve la velocidad que lleva. */
  anda(s, m, x, z, tope, dt) {
    const V = this.nav; if (m.way) { const p = m.way[0]; if (!p || hyp(m.way.at(-1).x - x, m.way.at(-1).z - z) > 6) m.way = null; else if (hyp(p.x - m.x, p.z - m.z) < 0.6) m.way.shift(); if (m.way?.[0]) { x = m.way[0].x; z = m.way[0].z; } }
    const dx = x - m.x, dz = z - m.z, D = hyp(dx, dz); if (this.campoN) tope *= FRENO[V.campo[V.i(m.x, m.z)]]; let ux = D > 0.01 ? dx / D : 0, uz = D > 0.01 ? dz / D : 0; const v = Math.min(tope, m.way ? tope : D * 2.6);
    for (const o of s.members) if (o !== m && !o.dead) { const ox = m.x - o.x, oz = m.z - o.z, d = hyp(ox, oz); if (d < 1.25 && d > 0.05) { const k = (1.25 - d) * 0.75 / d; ux += ox * k; uz += oz * k; } } const n = hyp(ux, uz); if (n > 1) { ux /= n; uz /= n; }
    const gx = ux * v - m.vx, gz = uz * v - m.vz, g = hyp(gx, gz), a = (v < hyp(m.vx, m.vz) ? 13 : 8.5) * dt, k = g > a ? a / g : 1; m.vx += gx * k; m.vz += gz * k; return this.paso(m, x, z, D, dt);
  },
  paso(m, x, z, D, dt) {
    const V = this.nav, X = m.x + m.vx * dt, Z = m.z + m.vz * dt, v = hyp(m.vx, m.vz); if (v < 0.03) return 0;
    if (!V.isBlocked(X, Z) || V.isBlocked(m.x, m.z)) { m.x = X; m.z = Z; m.stuck = 0; return v; } m.stuck += dt; if (!V.isBlocked(X, m.z)) { m.x = X; m.vz *= 0.5; } else if (!V.isBlocked(m.x, Z)) { m.z = Z; m.vx *= 0.5; } else m.vx = m.vz = 0;
    if (m.stuck > 0.25 && D > 1.5 && this.duck < 4) { this.duck++; m.stuck = 0; m.way = V.astar(m.x, m.z, x, z); } return v;
  },
  /** Se detiene en un par de pasos en lugar de clavarse. */
  frena(m, dt) { const k = Math.max(0, 1 - dt * 7); m.vx *= k; m.vz *= k; if (hyp(m.vx, m.vz) < 0.25) { m.vx = m.vz = 0; return 0; } return this.paso(m, m.x, m.z, 0, dt); },

  // ---------- qué hace cada uno cuando la escuadra está en su sitio ----------
  /** ¿Se cruza un compañero en la línea de tiro? */
  tapa(s, m, x, z, q) { const dx = q.x - x, dz = q.z - z, L = hyp(dx, dz) || 1; for (const o of s.members) if (o !== m && o.st === 'ok') { const t = ((o.x - x) * dx + (o.z - z) * dz) / L; if (t > 0.6 && t < Math.min(L, 9) && Math.abs((o.x - x) * dz - (o.z - z) * dx) / L < 0.5) return true; } return false; },
  /** Puesto propio cerca de la escuadra: prefiere quedarse donde está, a cubierto, con sitio alrededor y sin taparse con nadie. */
  puesto(s, m, F, R = 3 + s.members.length * 0.7) {
    const V = this.nav, T = m.tgt || (F && !F.nest ? F : null), libre = (x, z) => { let w = 0; for (const o of s.members) if (o !== m) { const P = o.post || o, d = hyp(P.x - x, P.z - z); if (d < 2.5) w += (2.5 - d) * 7; } return w; }, nota = (x, z, cov) => { const d = hyp(x - s.x, z - s.z); return hyp(x - m.x, z - m.z) * 0.9 + (d > R ? (d - R) * 3 : 0) + libre(x, z) - cov * (F?.k === 'gun' ? 9 : 3.5) + (T && this.tapa(s, m, x, z, T) ? 5 : 0); };
    let b = V.isBlocked(m.x, m.z) ? null : { x: m.x, z: m.z, cov: 0 }, w = b ? nota(m.x, m.z, 0) - 0.8 : 1e9; const ex = F ? F.x : s.x + Math.sin(m.sec) * 40, ez = F ? F.z : s.z + Math.cos(m.sec) * 40, c = this.cover(m.x, m.z, ex, ez, F?.k === 'gun' ? 9 : 4.5, s.members.map((o) => (o !== m ? o.post : null))); if (c && hyp(c.x - s.x, c.z - s.z) < R + 5) { const n = nota(c.x, c.z, c.cov); if (n < w) { w = n; b = c; } }
    for (let i = 0; i < 7; i++) { const a = rnd() * TAU, r = R * (0.35 + rnd() * 0.65), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (V.isBlocked(x, z)) continue; const n = nota(x, z, 0); if (n < w) { w = n; b = { x, z, cov: 0 }; } }
    if (!b) { const p = V.free(s.x + rnd() * 4 - 2, s.z + rnd() * 4 - 2, 5); b = { x: p[0], z: p[1], cov: 0 }; } b.ex ??= ex; b.ez ??= ez; return b;
  },
  ocupa(m, P, prisa = 0) { m.post = P; m.mt = this.t; m.nada = 0; m.prisa = prisa; },
  /** El pensamiento de cada uno, a su propio ritmo. Solo devuelve un puesto nuevo si hay un motivo: cobertura, visión, espacio o supervivencia. */
  piensa(s, m, L, F, dt) {
    const e = m.pe, t = this.t, firme = s.stance === 'firme', T = s.targets; m.nada = T.length && !m.tgt && !m.load ? m.nada + dt : 0; if ((m.pz -= dt) > 0) return; m.pz = 0.45 + e.reac * (0.8 + rnd() * 0.8);
    if (!m.post) { this.ocupa(m, this.puesto(s, m, F), F ? 1 : 0); return; } if (m.post.zan) return; const lleva = t - m.mt, andando = L.reduce((n, o) => n + (o !== m && hyp(o.vx, o.vz) > 0.8 ? 1 : 0), 0), P = m.post;
    if (F?.k === 'gun') {
      const nuevo = P.gun !== s.csince, mal = P.cov < 0.45, da = gap(Math.atan2(P.ex - P.x, P.ez - P.z), Math.atan2(F.x - P.x, F.z - P.z)) > 0.9; P.gun = s.csince;
      // al primer disparo cada cual se tira a la cobertura que ve; después, uno se mueve mientras los demás cubren
      if ((mal && nuevo) || (!firme && lleva > 3.5 + e.temple * 3 && !andando && ((da && P.cov > 0) || (mal && m.sup > 0.25)))) { const c = this.cover(m.x, m.z, F.x, F.z, nuevo ? 9 : 7, L.map((o) => (o !== m ? o.post : null))); if (c && c.cov > P.cov - (da ? 1 : 0) && hyp(c.x - (s.base?.x ?? s.x), c.z - (s.base?.z ?? s.z)) < 15) { c.gun = s.csince; this.ocupa(m, c, 1); } else m.mt = t; } return;
    }
    if (F) {
      let n = 0, ax = 0, az = 0, dn = 1e9; this.near(m.x, m.z, 6.5, (q, d2) => { if (q.d.bandit || q.dead) return; const d = Math.sqrt(d2) || 0.1; n++; if (d < dn) dn = d; ax += (m.x - q.x) / (d * d); az += (m.z - q.z) / (d * d); });
      // se le echan encima: retrocede unos pasos de cara al enemigo, hacia los suyos
      if (n && !firme && lleva > 1.1 && dn < 2.4 + (1 - e.temple) * 1.8 && (n > 1 || m.load > 0 || dn < 2) && s.type !== 'flame') { const cx = s.x - m.x, cz = s.z - m.z, c = hyp(cx, cz) || 1, a0 = Math.atan2(ax + cx / c * 0.15, az + cz / c * 0.15); let b = null, bw = 1e9; for (const da of [0, 0.6, -0.6, 1.2, -1.2]) { const r = 3.2 + rnd() * 1.6, x = m.x + Math.sin(a0 + da) * r, z = m.z + Math.cos(a0 + da) * r; if (this.nav.isBlocked(x, z) || hyp(x - (s.base?.x ?? s.x), z - (s.base?.z ?? s.z)) > 11) continue; const w = this.count(x, z, 4) * 2 + Math.abs(da) + (hyp(x - s.x, z - s.z) > 7 ? 2 : 0); if (w < bw) { bw = w; b = { x, z, cov: 0, ex: F.x, ez: F.z, atras: 1 }; } } if (b) return this.ocupa(m, b, 1); }
      // no ve a nadie, o tiene a un compañero delante: se busca la vida unos metros más allá
      const tapado = m.tgt && !m.load && this.tapa(s, m, m.x, m.z, m.tgt); if (lleva > (tapado ? 1.6 : 2.5) + e.temple * 1.5 && !andando && (tapado || m.nada > 1.2)) { const q = m.tgt || T[0], b = this.asoma(s, m, q); if (b) this.ocupa(m, b, 1); else m.mt = t; } return;
    }
    if (lleva > 6 + e.fase * 0.2 && !andando && s.calm > 4 && hyp(P.x - s.x, P.z - s.z) > 9) this.ocupa(m, this.puesto(s, m, null));
  },
  /** Un sitio cercano desde el que sí se ve el blanco. */
  asoma(s, m, q) { const V = this.nav, a = Math.atan2(q.x - m.x, q.z - m.z); let b = null, bw = 1e9; for (const [f, l] of [[0, 1.5], [0, -1.5], [1, 2.2], [1, -2.2], [0, 3.4], [0, -3.4], [2.5, 0]]) { const x = m.x + Math.sin(a) * f + Math.cos(a) * l, z = m.z + Math.cos(a) * f - Math.sin(a) * l; if (V.isBlocked(x, z) || hyp(x - s.x, z - s.z) > 9 || (!q.nest && !V.los(x, z, q.x, q.z, -1)) || this.tapa(s, m, x, z, q)) continue; let w = Math.abs(f) + Math.abs(l) + (Math.sign(l) === m.pe.lado ? 0 : 0.4); for (const o of s.members) if (o !== m && hyp(o.x - x, o.z - z) < 1.8) w += 3; if (w < bw) { bw = w; b = { x, z, cov: 0, ex: q.x, ez: q.z }; } } return b; },
  /** Hacia dónde vigila cada uno: se reparten el horizonte según dónde están, no por orden de lista. */
  sectores(s, L, F) {
    const n = L.length; if (!n) return; if (F && !F.ring && F.k !== 'gun') { const a = Math.atan2(F.x - s.x, F.z - s.z), C = Math.cos(a), S = Math.sin(a); for (const m of L) { const l = (m.x - s.x) * C - (m.z - s.z) * S; m.sec = a + Math.max(-0.5, Math.min(0.5, l * 0.11)); } return; }
    if (s.arc) { const P = [...L].sort((p, q) => ((p.x - s.x) * Math.cos(s.arc.a) - (p.z - s.z) * Math.sin(s.arc.a)) - ((q.x - s.x) * Math.cos(s.arc.a) - (q.z - s.z) * Math.sin(s.arc.a))); P.forEach((m, k) => { m.sec = s.arc.a + ((k + 0.5) / n - 0.5) * s.arc.w * 1.6; }); return; }
    const P = [...L].sort((p, q) => Math.atan2(p.x - s.x, p.z - s.z) - Math.atan2(q.x - s.x, q.z - s.z)), a0 = Math.atan2(P[0].x - s.x, P[0].z - s.z); P.forEach((m, k) => { const g = a0 + k / n * TAU; if (m.sg === undefined || gap(m.sg, g) > 0.8) m.sg = g; m.sec = m.sg; });
  },
};
