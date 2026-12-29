// Conducción: los vehículos toman las curvas como un conductor. Frenan antes de la esquina, no giran más cerrado de lo que dan sus ruedas, maniobran
// marcha atrás cuando no caben y el casco nunca se mete en una pared. Sirve igual para los nuestros, los convoyes y las camionetas bandidas.
import { CASCO } from './cuerpos.js'; import { CELL, HALF, N } from './nav.js';
const PI = Math.PI, hyp = Math.hypot, cl = (v, a, b) => (v < a ? a : v > b ? b : v), dif = (a, b) => { let d = (a - b) % (2 * PI); if (d > PI) d -= 2 * PI; else if (d < -PI) d += 2 * PI; return d; };
/** Radio de giro (m) y velocidad de giro (rad/s). Con cadenas se gira en el sitio. */
const TREN = { technical: [3, 2.5], escort: [3, 2.5], raider: [3, 2.6], apc: [3.8, 2.1], mlrs: [4.2, 2], tel: [5.5, 1.5], logi: [4.2, 2], truck: [4.2, 2], dumper: [4, 2.1], bradley: [0, 1.9], tank: [0, 1.7], excava: [0, 1.5], paladin: [0, 1.7] }, NORMAL = [3.6, 2.1];
export { TREN, NORMAL };
export const Conduce = {
  /** Avanza un paso por su ruta. `vm` es la velocidad que podría llevar en recta. Devuelve los metros recorridos. */
  conduceRuta(s, dt, vm, tipo = s.type) {
    const n = this.nav, P = s.path, [R, W] = TREN[tipo] || NORMAL, C = CASCO[tipo] || CASCO.technical; s.v ||= 0; if (!P.length) return 0;
    // esquinas ya superadas y atajos que se han abierto
    s.mira = (s.mira || 0) - dt; if (P.length > 1) {
      let a = P[0], b = P[1], L = hyp(a.x - s.x, a.z - s.z); const pasa = (s.x - a.x) * (b.x - a.x) + (s.z - a.z) * (b.z - a.z) > 0;
      if (L < 1.4 || (L < 9 && pasa && n.anda(s.x, s.z, b.x, b.z) < 2) || (s.mira <= 0 && L < 16 && n.anda(s.x, s.z, b.x, b.z) === 0)) P.shift(); if (s.mira <= 0) s.mira = 0.2;
    }
    const p = P[0], q = P[1], dx = p.x - s.x, dz = p.z - s.z, L = hyp(dx, dz), fin = !q; if (L < 0.6 || (fin && L < Math.abs(s.v || 0) * dt + 0.1)) { P.shift(); if (!P.length) return 0; }
    const e = dif(Math.atan2(dx, dz), s.yaw), ae = Math.abs(e); if (fin && ae > 1.1 && L < Math.max(2.2, R * 0.8)) { P.length = 0; return 0; } // ya está al lado: no da la vuelta por medio metro
    // marcha atrás: destino corto a la espalda, o curva que no cabe
    const pide = L / (2 * Math.max(0.05, Math.sin(Math.min(ae, PI / 2)))), corto = fin && L < 13 && ae > 2; if (s.rev > 0) { s.rev -= dt; if (!corto && (ae < 0.5 || (ae < 1.2 && pide > R * 1.3))) s.rev = 0; } else if (R && (corto || (ae > 1 && pide < R * 1.05) || ae > 1.9)) s.rev = corto ? 3 : 2.4;
    let v, w; const atras = s.rev > 0 && this.hayPaso(s, C, -1); if (s.rev > 0 && !atras) s.rev = 0;
    if (atras) { const g = corto ? dif(Math.atan2(-dx, -dz), s.yaw) : e; v = -Math.min(vm * 0.55, corto ? Math.sqrt(8 * L) + 0.6 : 4.2); w = cl(g * 3.5, -W, W); if (corto && Math.abs(g) > 0.9) v *= 0.4; }
    else {
      w = cl(e * 4.2, -W, W); v = ae > 1.4 ? (R ? 1.6 : 0) : Math.min(vm, ae > 0.06 ? 0.8 * W * pide : vm);
      if (q) { const g = Math.abs(dif(Math.atan2(q.x - p.x, q.z - p.z), Math.atan2(dx, dz))); if (g > 0.12) { const c = 1 / Math.cos(Math.min(g, 2.6) / 2) - 1, vc = Math.max(1.8, Math.min(vm, W * 1.3 / Math.max(0.02, c))); v = Math.min(v, Math.sqrt(vc * vc + 15 * L)); } } else v = Math.min(v, Math.sqrt(11 * L) + 0.5);
    }
    if (s.tapon > 0) v *= s.freno; const v0 = s.v || 0, dv = v - v0; s.v = v0 + (dv * v0 < 0 || Math.abs(v) < Math.abs(v0) ? cl(dv, -17 * dt, 17 * dt) : dv * Math.min(1, dt * 2.6)); return this.rodar(s, dt, w, R, C, vm);
  },
  /** Mueve el casco lo que toca en este paso: gira según las ruedas, avanza si no hay nada delante y se separa de las paredes. */
  rodar(s, dt, w, R, C, vm) {
    const n = this.nav, va = Math.abs(s.v); if (R) w = cl(w, -va / R - 0.45, va / R + 0.45); s.gira = (s.gira || 0) + (w - (s.gira || 0)) * Math.min(1, dt * 12); s.yaw += s.gira * dt;
    const m = s.v * dt, X = s.x + Math.sin(s.yaw) * m, Z = s.z + Math.cos(s.yaw) * m, x0 = s.x, z0 = s.z; if (!n.isBlocked(X, Z) && !(s.barrera && this.corta(s, X, Z))) { s.x = X; s.z = Z; } else s.v *= 0.4;
    if (!(s.cuela > 0)) this.apartaMuro(s, C, dt); else s.cuela -= dt; if (vm) this.vigila(s, dt, x0, z0, vm); return Math.abs(m);
  },
  /** ¿Hay sitio detrás (o delante) para moverse? */
  hayPaso(s, [w, b, f], k) { const S = Math.sin(s.yaw) * k, C = Math.cos(s.yaw) * k, l = (k < 0 ? b : f) + 0.8; for (const o of [-w * 0.7, w * 0.7]) if (this.nav.isBlocked(s.x + S * l + C * o, s.z + C * l - S * o)) return false; return true; },
  /** El casco se palpa en seis puntos (esquinas y costados): se separa de las casillas ocupadas y enfila el hueco. */
  apartaMuro(s, [w, b, f], dt) {
    const n = this.nav, B = n.block, r = 0.7, S = Math.sin(s.yaw), C = Math.cos(s.yaw), lat = w * 0.95 - r; let px = 0, pz = 0, nx = 0, nz = 0, g = 0, hay = false;
    for (let h = 0; h < 6; h++) {
      const o = h < 2 ? f - r : h < 4 ? r - b : (f - b) / 2, l = h & 1 ? lat : -lat, x = s.x + S * o + C * l, z = s.z + C * o - S * l, c = n.cx(x), q = n.cx(z), i = q * N + c; if (!B[i] && (!n.near[i] || n.angosto(i))) continue;
      let ax = 0, az = 0, d2 = -1; if (B[i]) { ax = s.x - x; az = s.z - z; const d = hyp(ax, az) || 1; ax *= 0.9 / d; az *= 0.9 / d; } else for (let v = Math.max(0, q - 1); v <= Math.min(N - 1, q + 1); v++) for (let u = Math.max(0, c - 1); u <= Math.min(N - 1, c + 1); u++) {
        if (!B[v * N + u]) continue; const x0 = u * CELL - HALF, z0 = v * CELL - HALF; let ex = x - cl(x, x0, x0 + CELL), ez = z - cl(z, z0, z0 + CELL), d = hyp(ex, ez); if (d < 1e-4) { ex = (s.x - x) * 1e-3; ez = (s.z - z) * 1e-3; d = hyp(ex, ez) || 1; } if (d >= r || r - d <= d2) continue; d2 = r - d; ax = ex / d * d2; az = ez / d * d2;
      }
      if (!ax && !az) continue; hay = true; px = Math.max(px, ax); nx = Math.min(nx, ax); pz = Math.max(pz, az); nz = Math.min(nz, az); const a = S * ax + C * az, c2 = C * ax - S * az; g += (c2 * o - a * l) / (o * o + l * l + 1);
    }
    s.toca = hay; if (!hay) return; px += nx; pz += nz; const L = hyp(px, pz); if (L > 0.001) { const k = Math.min(1, dt * 11 / L); this.corre(s, px * k, pz * k); const cara = -(S * px + C * pz) / L * Math.sign(s.v || 1); if (cara > 0.6) s.v *= 1 - Math.min(1, dt * 5); } s.yaw += cl(g * 0.7, -1.2 * dt, 1.2 * dt);
  },
  /** Si no avanza, primero busca otra ruta, luego recula y al final se cuela como pueda: nunca se queda dando vueltas. */
  vigila(s, dt, x0, z0, vm) {
    if (s.vx0 === undefined || hyp(s.x - s.vx0, s.z - s.vz0) > 2.5) { s.vx0 = s.x; s.vz0 = s.z; s.vt = 0; if (s.nudo && (s.nudoT = (s.nudoT || 0) + 1) > 4) s.nudo = s.nudoT = 0; return; }
    s.vt += dt; if (s.vt < 1.6 + Math.min(3, 4 / Math.max(1, vm))) return; s.vt = 0; s.nudoT = 0; s.nudo = (s.nudo || 0) + 1; const e = s.path.at(-1); if (!e) return; const D = hyp(e.x - s.x, e.z - s.z);
    if (D < 7 && s.nudo > 1) { s.path.length = 0; s.nudo = 0; return; } if (s.nudo > 2) s.cuela = 2.2; if (s.nudo === 2) s.rev = 1.2; s.path = this.nav.path(s.x, s.z, e.x, e.z, true); s.vx0 = undefined;
  },
};
