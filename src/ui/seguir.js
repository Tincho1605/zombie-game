// Cámara que acompaña al misil: lanzador, subida, caída e impacto. Cualquier orden del jugador la suelta.
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const TILT = 1 / 1.273; // cuánto se corre en pantalla un objeto por cada metro de altura
export class Seguir {
  /** s: lanzador · (x, z): objetivo · stay: al acabar se queda sobre el impacto en vez de volver. */
  constructor(stage, s, x, z, stay = false) { this.st = stage; this.s = s; this.x = x; this.z = z; this.stay = stay; this.home = [stage.goal.x, stage.goal.z, stage.zoomGoal]; this.mode = 'wait'; this.t = 0; }
  set(x, z, zoom, k = 1) { const st = this.st, B = st.bounds; st.goal.x = cl(mix(st.goal.x, x, k), -B, B); st.goal.z = cl(mix(st.goal.z, z, k), -B, B); st.zoomGoal = cl(mix(st.zoomGoal, zoom, k), st.minZoom, st.maxZoom); this.put = [st.goal.x, st.goal.z, st.zoomGoal]; }
  /** Otro mandó mover la cámara (minimapa, teclas, rueda): se le deja a él. */
  get moved() { const p = this.put, st = this.st; return p && (Math.abs(p[0] - st.goal.x) > 0.01 || Math.abs(p[1] - st.goal.z) > 0.01 || Math.abs(p[2] - st.zoomGoal) > 0.01); }
  /** Zona que se verá después: el objetivo hasta que cae y, a la vuelta, la vista de partida. */
  get next() { return this.mode === 'back' ? { x: this.home[0], z: this.home[1], r: 40 } : { x: this.x - 22, z: this.z - 22, r: 136, only: /fly|hit/.test(this.mode) }; }
  eject(p) { this.p = p; this.mode = 'fly'; this.t = 0; }
  /** Devuelve false al terminar. */
  update(dt) {
    if (this.moved) return false; this.t += dt; const s = this.s, soft = (k) => 1 - Math.exp(-dt * k);
    if (this.mode === 'wait') { if (!s.alive || s.state !== 'deploy') return false; if (s.raise > (this.stay ? 0.06 : 0.5)) { this.mode = 'pad'; this.t = 0; } return true; }
    if (this.mode === 'pad') { if (!s.alive) return this.back(); this.set(s.x - 4 - 3 * s.raise, s.z - 4 - 3 * s.raise, 18, soft(5)); return true; }
    if (this.mode === 'fly') {
      const p = this.p; if (p.done) { this.mode = 'hit'; this.t = 0; return true; } const F = p.T - 0.95, u = cl((p.t - 0.95) / F), k = ease(cl((u - 0.46) / 0.34)), h = p.y * TILT, lit = p.t > 0.95;
      const fx = mix(p.x - h, this.x - 13, k), fz = mix(p.z - h, this.z - 13, k), z = mix(lit ? mix(24, 46, ease(cl(u / 0.34))) : 21, 47, k); this.set(fx, fz, z, u < 0.05 ? soft(7) : u > 0.45 ? 1 : soft(16)); return true;
    }
    if (this.mode === 'hit') { this.set(this.x - 13 - 12 * ease(cl(this.t / 5)), this.z - 13 - 12 * ease(cl(this.t / 5)), 47 + 11 * ease(cl(this.t / 5)), soft(4)); if (this.t < (this.stay ? 5.4 : 6.2)) return true; return this.stay ? false : this.back(); }
    if (this.mode === 'back') { const k = ease(cl(this.t / 0.9)), a = this.from, b = this.home; this.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)); return k < 1; }
    return false;
  }
  back() { this.mode = 'back'; this.t = 0; this.from = [this.st.goal.x, this.st.goal.z, this.st.zoomGoal]; this.put = null; return true; }
}
