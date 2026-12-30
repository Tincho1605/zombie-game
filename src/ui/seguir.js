// Cámara que acompaña al misil: lanzador, subida, caída e impacto. Cualquier orden del jugador la suelta.
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const TILT = 1 / 1.273; // cuánto se corre en pantalla un objeto por cada metro de altura
/** Cámara de la bomba nuclear: baja al objetivo en la cuenta atrás, se aleja con la onda hasta que cabe el hongo entero y vuelve. */
export class Bomba {
  constructor(stage, g, x, z) { this.st = stage; this.g = g; this.bomba = true; this.x = x; this.z = z; this.home = [stage.goal.x, stage.goal.z, stage.zoomGoal]; this.mode = 'wait'; this.t = 0; this.max = stage.maxZoom; this.cerco = stage.cerco; }
  get next() { return this.mode === 'back' ? { x: this.home[0], z: this.home[1], r: 40 } : { x: this.x - 34, z: this.z - 34, r: 190 }; }
  get moved() { return this.mode !== 'wait' && MOV.call(this); }
  suelta() { this.st.cerco = this.cerco; this.st.maxZoom = this.max; }
  update(dt) {
    const B = this.g.nuke, st = this.st; this.t += dt; if (this.moved) { this.suelta(); return false; } const soft = (k) => 1 - Math.exp(-dt * k);
    if (this.mode === 'wait') { if (!B) return false; if (B.est !== 'cuenta') { this.mode = 'hit'; this.t = 0; st.cerco = null; } else if (B.t > 3.4) { this.mode = 'fly'; st.cerco = null; st.maxZoom = Math.max(this.max, 100); } return true; }
    if (this.mode === 'fly') { this.set(this.x - 12, this.z - 12, 46, soft(3.2)); if (!B || B.est !== 'cuenta') { this.mode = 'hit'; this.t = 0; } return true; }
    if (this.mode === 'hit') { const k = ease(cl((this.t - 0.25) / 5.5)); this.set(this.x - mix(12, 58, k), this.z - mix(12, 58, k), mix(46, 90, k), soft(5)); return this.t < 15 || this.back(); }
    if (this.mode === 'back') { const k = ease(cl(this.t / 1.2)), a = this.from, b = this.home; this.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)); if (k < 1) return true; this.suelta(); } return false;
  }
  back() { Seguir.prototype.back.call(this); return true; }
  set(...a) { Seguir.prototype.set.apply(this, a); }
}
export class Seguir {
  /** s: lanzador · (x, z): objetivo · stay: al acabar se queda sobre el impacto en vez de volver. */
  constructor(stage, s, x, z, stay = false) { this.st = stage; this.s = s; this.x = x; this.z = z; this.stay = stay; this.home = [stage.goal.x, stage.goal.z, stage.zoomGoal]; this.mode = 'wait'; this.t = 0; }
  set(x, z, zoom, k = 1) { const st = this.st; st.goal.x = mix(st.goal.x, x, k); st.goal.z = mix(st.goal.z, z, k); st.clamp(); st.zoomGoal = cl(mix(st.zoomGoal, zoom, k), st.minZoom, st.maxZoom); this.put = [st.goal.x, st.goal.z, st.zoomGoal]; }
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
const MOV = Object.getOwnPropertyDescriptor(Seguir.prototype, 'moved').get;
