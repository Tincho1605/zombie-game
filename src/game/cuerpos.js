// Los cuerpos ocupan sitio: los vehículos no se encajan unos en otros, la tropa rodea los cascos y nadie se queda encima de nadie.
/** Casco de cada vehículo en metros: [medio ancho, hacia atrás, hacia delante]. */
export const CASCO = { technical: [1.4, 2.9, 2.9], escort: [1.4, 2.9, 2.9], apc: [1.7, 3.9, 4.0], mlrs: [1.6, 4.3, 4.7], tel: [1.9, 6.8, 7.5], bradley: [1.9, 3.6, 3.5], excava: [2.0, 4.6, 3.6], tank: [2.0, 4.4, 4.3], paladin: [1.8, 4.0, 3.7], cram: [1.7, 3.0, 3.6], turret: [1.6, 1.0, 1.0], logi: [1.6, 4.2, 4.7], truck: [1.6, 4.2, 4.7], dumper: [1.8, 3.7, 4.2], raider: [1.2, 2.6, 2.6], apache: [1.3, 3.2, 4.6], blackhawk: [1.5, 3.2, 5.0] };
const HOLGURA = 0.35, SITIO = 0.55, quieto = (s) => s.d.fixed || s.d.air || s.state === 'deploy' || s.convoy;
/** Punto del segmento a→b más cercano a p. */
const cerca = (px, pz, a) => { const dx = a.x1 - a.x0, dz = a.z1 - a.z0, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((px - a.x0) * dx + (pz - a.z0) * dz) / l)) : 0; return [a.x0 + dx * t, a.z0 + dz * t]; };
export const Cuerpos = {
  stepCuerpos(dt) {
    const V = this.cascos ||= [], M = this.enPie ||= []; V.length = M.length = 0;
    for (const s of this.squads) {
      if (!s.alive) continue;
      if (s.veh) { const c = CASCO[s.type]; if (!c || s.alt > 1.2) continue; const [w, b, f] = c, sa = Math.sin(s.yaw), ca = Math.cos(s.yaw), e = s.eje ||= {}; e.s = s; e.w = w; e.b = b; e.f = f; e.sa = sa; e.ca = ca; e.r = Math.max(b, f); e.x0 = s.x - sa * (b - w); e.z0 = s.z - ca * (b - w); e.x1 = s.x + sa * (f - w); e.z1 = s.z + ca * (f - w); V.push(e); if (s.tapon > 0) s.tapon -= dt; }
      else if (!s.garrison && !s.aboard && !s.goHeli) for (const m of s.members) { if (m.tope > 0) m.tope -= dt; if ((!m.st || m.st === 'ok') && !m.inside && !(m.y > 0.6)) { m.de = s; M.push(m); } }
    }
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], b = V[j], R = a.r + b.r + 3; if (Math.abs(a.s.x - b.s.x) < R && Math.abs(a.s.z - b.s.z) < R) this.apartaCascos(a, b, dt); }
    for (const m of M) for (const v of V) { const dx = m.x - v.s.x, dz = m.z - v.s.z, R = v.r + HOLGURA; if (dx < R && dx > -R && dz < R && dz > -R) this.rodea(m, v, dx, dz, dt); }
    const k = Math.min(1, dt * 15); for (let v = 0; v < 2; v++) for (let i = 0; i < M.length; i++) { const a = M[i]; for (let j = i + 1; j < M.length; j++) { const b = M[j]; let dx = a.x - b.x; if (dx > SITIO || dx < -SITIO) continue; let dz = a.z - b.z; if (dz > SITIO || dz < -SITIO) continue; let d = Math.hypot(dx, dz); if (d >= SITIO) continue; if (d < 0.02) { dx = i & 1 ? 1 : -1; dz = j & 1 ? 0.6 : -0.6; d = 1.17; } const p = (SITIO - Math.min(d, SITIO - 0.1)) / 2 * k / d; this.corre(a, dx * p, dz * p); this.corre(b, -dx * p, -dz * p); } }
  },
  /** Mueve algo si el sitio está libre; si no, prueba solo a lo largo de un eje. */
  corre(o, x, z) { const n = this.nav; if (!n.isBlocked(o.x + x, o.z + z)) { o.x += x; o.z += z; } else if (!n.isBlocked(o.x + x, o.z)) o.x += x; else if (!n.isBlocked(o.x, o.z + z)) o.z += z; else return false; return true; },
  /** Dos cascos que se tocan se separan; el que llega frena y se abre hacia su derecha para rodear al otro. */
  apartaCascos(a, b, dt) {
    let D = 1e9, nx = 0, nz = 0; for (const [p, q, s] of [[a, b, 1], [b, a, -1]]) for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z1], [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2]]) { const c = cerca(x, z, q), dx = (x - c[0]) * s, dz = (z - c[1]) * s, d = Math.hypot(dx, dz); if (d < D) { D = d; nx = dx; nz = dz; } }
    const hueco = D - a.w - b.w - HOLGURA; if (hueco > 2.5) return; if (D < 0.3) { nx = a.s.x - b.s.x || 0.01; nz = a.s.z - b.s.z; } const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const A = a.s, B = b.s, va = !quieto(A) && A.path.length > 0, vb = !quieto(B) && B.path.length > 0, fa = -(a.sa * nx + a.ca * nz) * (A.v < -0.2 ? -1 : 1), fb = (b.sa * nx + b.ca * nz) * (B.v < -0.2 ? -1 : 1); const freno = hueco < 0.3 ? 0.1 : 0.4; if (va && fa > 0.5) { A.tapon = 0.2; A.freno = freno; } if (vb && fb > 0.5) { B.tapon = 0.2; B.freno = freno; } if (hueco >= 0) return;
    let ka = quieto(A) ? 0 : va || !vb ? 1 : 0.45, kb = quieto(B) ? 0 : vb || !va ? 1 : 0.45; const t = ka + kb; if (!t) return; ka /= t; kb /= t; const p = Math.min(-hueco, dt * (6 + (Math.abs(A.v || 0) + Math.abs(B.v || 0)) * 0.6));
    if (ka) { const g = va && fa > 0.4 ? 0.7 : 0; this.corre(A, (nx + a.ca * g) * p * ka, (nz - a.sa * g) * p * ka) || this.corre(B, -nx * p * kb, -nz * p * kb); } if (kb) { const g = vb && fb > 0.4 ? 0.7 : 0; this.corre(B, (-nx + b.ca * g) * p * kb, (-nz - b.sa * g) * p * kb); }
    // si el destino está ocupado, llegar al lado ya es llegar
    for (const [s, v] of [[A, va], [B, vb]]) if (v && s.path.length === 1 && Math.hypot(s.path[0].x - s.x, s.path[0].z - s.z) < 5.5) s.path.length = 0;
  },
  /** Quien está dentro de un casco sale por el costado más cercano; si iba a quedarse ahí, se conforma con el sitio de al lado. */
  rodea(m, v, dx, dz, dt) {
    const l = dx * v.ca - dz * v.sa, f = dx * v.sa + dz * v.ca, W = v.w + HOLGURA - Math.abs(l), F = v.f + HOLGURA - f, B = v.b + HOLGURA + f; if (W <= 0 || F <= 0 || B <= 0) return; const va = Math.abs(v.s.v || 0) > 0.5, L = l < 0 ? -1 : 1, sal = (va ? 9 + Math.abs(v.s.v) : 10) * dt; if (!m.de.path?.length) m.tope = 6;
    const lado = (k) => { const p = Math.min(k === L ? W : W + 2 * Math.abs(l), sal); return this.corre(m, v.ca * p * k, -v.sa * p * k); }, punta = (k) => { const p = Math.min(k > 0 ? F : B, sal); return this.corre(m, v.sa * p * k, v.ca * p * k); };
    if (W <= B * (va ? 2.5 : 1) && W <= F * (va ? 4 : 1)) lado(L) || punta(-1) || lado(-L); else (F < B ? punta(1) : punta(-1)) || lado(L);
  },
};
