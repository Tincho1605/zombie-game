// Al volante: cámara baja detrás del vehículo, WASD para conducir, el ratón apunta la torreta y el botón dispara. Intro coge el volante de lo que esté elegido y lo suelta.
import * as THREE from 'three'; import { conducible } from '../game/volante.js';
const TAU = Math.PI * 2, dif = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, cl = (v, a, b) => Math.max(a, Math.min(b, v)), V = new THREE.Vector3();
const TALLA = { tank: [12.5, 5.6], bradley: [11.5, 5.4], apc: [11.5, 5.4], technical: [8.6, 4.1], excava: [13, 6] }, $ = (s, r) => r.querySelector(s);
export class AlVolante {
  constructor(app) {
    this.app = app; this.on = null; const e = this.el = document.createElement('div'); e.id = 'vol'; e.hidden = true; document.body.append(e);
    e.innerHTML = '<i class="cruz"></i><i class="boca"></i><div class="tab"><div class="vel"><b>0</b><span>km/h</span></div><div class="b hp"><span>Blindaje</span><u><i></i></u></div><div class="b ca"><span>Cañón</span><u><i></i></u></div><div class="b mu"><span>Munición</span><u><i></i></u></div><p><kbd>W A S D</kbd> conducir <kbd>Ratón</kbd> apuntar <kbd>Clic</kbd> disparar <kbd>Rueda</kbd> cámara <kbd>Intro</kbd> salir</p></div>';
    this.lej = 1; addEventListener('keydown', (k) => { if (this.on && k.key === ' ') k.preventDefault(); });
  }
  /** Coge el volante de un vehículo. */
  entra(s) {
    const A = this.app, g = A.game; if (this.on || !g || g.rap || g.tren || g.over || A.state !== 'play' || A.peli?.on) return false; if (!conducible(s) || !g.squads.includes(s)) { g.emit('deny', 'Elige un vehículo: Humvee, Stryker, Bradley, Abrams…'); return false; }
    g.alVolante(s, true); this.on = s; this.f = false; this.cy = s.yaw; this.off = 0; this.t = this.env = 0; this.p = null; A.ctl.follow = null; A.ctl.mode = null; A.ctl.box = null; A.ctl.p.clear(); A.overlay.hide = true; document.body.classList.add('alvolante'); this.el.hidden = false; this.el.classList.toggle('sin', !s.d.muzzle || !!s.d.unarmed); $('.ca', this.el).hidden = !s.d.cannon;
    this.v = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, fov: 56, R: 210, S: 54 }; this.mira(1); A.stage.toma(this.v); g.emit('volante', s); return true;
  }
  sal() {
    const s = this.on, A = this.app, g = A.game; if (!s) return; this.on = null; this.f = false; if (g?.squads.includes(s)) g.alVolante(s, false); A.overlay.hide = false; document.body.classList.remove('alvolante'); this.el.hidden = true; if (A.stage.per === this.v) { A.stage.toma(null); A.stage.look(s.x, s.z, true); } if (s.alive && g && !g.over) A.ctl.select([s]);
  }
  key(k) { if (k === 'escape' || k === 'enter') this.sal(); else if (k === 'p') this.app.ctl.fire('pause'); }
  pulsa(b, v) { if (b === 0) this.f = v; }
  rueda(d) { this.lej = cl(this.lej * (d > 0 ? 1.12 : 0.89), 0.62, 2); }
  /** Coloca la cámara detrás, más cerca si hay una casa en medio. */
  mira(k) {
    const s = this.on, g = this.app.game, o = s.obj.position, [D0, H] = TALLA[s.type] || [11.5, 5.2], a = this.cy + this.off, S = Math.sin(a), C = Math.cos(a), v = this.v; let D = D0 * this.lej; for (let q = 3; q < D; q += 0.8) if (g.nav.tall[g.nav.i(s.x - S * q, s.z - C * q)]) { D = Math.max(4, q - 1.2); break; }
    this.D = this.D && k < 1 ? this.D + (D - this.D) * (D < this.D ? 0.3 : 0.04) : D; const h = H * (0.45 + 0.55 * this.lej) + (D0 * this.lej - this.D) * 0.22; v.x = o.x - S * this.D; v.z = o.z - C * this.D; v.y = o.y + h; v.tx = o.x + S * 9; v.tz = o.z + C * 9; v.ty = o.y + 2.1; v.fov = 56 + Math.min(9, Math.abs(s.v || 0) * 0.7);
  }
  /** Punto del suelo bajo la cruz; si se mira al cielo, uno lejano en esa dirección. */
  punto(st) { const c = st.cam, k = this.app.ctl.cur; V.set(k.x / innerWidth * 2 - 1, 1 - k.y / innerHeight * 2, 0.5).unproject(c).sub(c.position).normalize(); const t = V.y < -0.012 ? Math.min(95, (c.position.y - 0.9) / -V.y) : 95; return [c.position.x + V.x * t, c.position.z + V.z * t]; }
  update(dt) {
    const A = this.app, g = A.game, s = this.on, st = A.stage, K = A.ctl.keys; if (!s.alive || !g || g.over || !g.squads.includes(s) || !s.man && !A.red || A.state !== 'play') return this.sal(); if (st.per !== this.v) return this.sal(); A.ctl.follow = null; this.t += dt;
    const h = (a, b) => K.has(a) || K.has(b), av = (h('w', 'arrowup') ? 1 : 0) - (h('s', 'arrowdown') ? 1 : 0), gi = (h('d', 'arrowright') ? 1 : 0) - (h('a', 'arrowleft') ? 1 : 0), [x, z] = this.punto(st), a = Math.atan2(x - s.x, z - s.z), D = Math.hypot(x - s.x, z - s.z);
    // en cooperativo las manos viajan por la red: solo cuando cambian y como mucho diez veces por segundo
    const m = [av, gi, Math.round(a * 100) / 100, Math.round(D * 2) / 2, this.f ? 1 : 0]; if (!A.red) g.mandos(s, ...m); else if (this.t >= this.env && (!this.p || m.some((q, i) => q !== this.p[i]))) { this.env = this.t + 0.1; this.p = m; g.mandos(s, ...m); }
    // la cámara sigue al casco sin prisa; con la cruz en un borde se gira para mirar a los lados
    this.cy += dif(s.yaw, this.cy) * Math.min(1, dt * 2.6); const c = A.ctl.cur, bx = c.x / innerWidth, e = bx < 0.16 ? (0.16 - bx) / 0.16 : bx > 0.84 ? (0.84 - bx) / 0.16 : 0; if (e) this.off += e * 1.9 * dt; else if (Math.abs(s.v || 0) > 2) this.off -= dif(this.off, 0) * Math.min(1, dt * 0.7); this.off = dif(this.off, 0); this.mira(dt); this.pinta(s, st, D);
  }
  pinta(s, st, D) {
    const e = this.el, c = this.app.ctl.cur, q = $('.cruz', e), b = $('.boca', e), R = Math.max(7, Math.min(D, 90)); q.style.transform = `translate(${c.x}px,${c.y}px)`; V.set(s.x + Math.sin(s.tyaw || 0) * R, 0.9, s.z + Math.cos(s.tyaw || 0) * R).project(st.cam); const v = V.z < 1; b.hidden = !v; if (v) b.style.transform = `translate(${(V.x + 1) / 2 * innerWidth}px,${(1 - V.y) / 2 * innerHeight}px)`;
    const T = (k, t) => { const n = $(k, e); if (n.textContent !== t) n.textContent = t; }, B = (k, f, bajo) => { const n = $(k + ' i', e); n.style.transform = `scaleX(${cl(f, 0, 1).toFixed(2)})`; n.parentNode.classList.toggle('low', !!bajo); }; T('.vel b', String(Math.round(Math.abs(s.v || 0) * 3.6))); B('.hp', s.hp / s.maxHp, s.hp < s.maxHp * 0.35); if (s.d.cannon) B('.ca', 1 - Math.max(0, s.gcd ?? 0) / s.d.cannon.cd); $('.mu', e).hidden = s.mun === undefined; if (s.mun !== undefined) B('.mu', s.mun, s.mun < 0.2);
  }
}
