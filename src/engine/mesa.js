// Mesa de mezclas: el oído no puede con todo a la vez. Cada sonido entra por un grupo que tiene un cupo por segundo, lo fuerte tapa a lo flojo,
// las bombas seguidas van perdiendo fuerza y una pelea larga se asienta sola, como hace el oído de verdad. Lo que se quita no se echa de menos: el resto se entiende mejor.
const GRUPO = { boom: 'bomba', boom_huge: 'bomba', gren: 'bomba', collapse: 'bomba', slam: 'bomba', burst: 'bomba', growl: 'bicho', z_die: 'bicho', bite: 'bicho', squelch: 'bicho', crush: 'bicho', scream: 'bicho', thud: 'bicho', brute_die: 'bicho', imp_tierra: 'menudo', imp_metal: 'menudo', imp_muro: 'menudo', rebote: 'menudo', casq: 'menudo', zumba: 'menudo', crumble: 'menudo', servo: 'menudo', pop: 'menudo', gas: 'menudo' };
/** [cuántos por segundo, cuántos de golpe]. */
const CUPO = { bomba: [1, 2], bicho: [2, 3], menudo: [2.5, 3], paso: [7, 5] };
/** Qué parte de lo más fuerte tiene que alcanzar un sonido para que se le oiga por encima. */
const TAPA = { paso: 0.3 };
export class Mesa {
  /** c: contexto; de y a: entre qué dos puntos se pone el nivel de la pelea. */
  constructor(c, de, a) { this.c = c; this.q = Object.fromEntries(Object.entries(CUPO).map(([k, [, n]]) => [k, n])); this.t = c.currentTime; this.alto = 0; this.ta = 0; this.carga = 0; this.racha = 0; this.tb = -9; this.arm = {}; this.g = c.createGain(); this.v = c.createGain(); de.connect(this.g).connect(this.v).connect(a); }
  /** ¿Suena? Devuelve con cuánta fuerza (0: no). `g` es el volumen con que llegaría. */
  pasa(n, g, grupo = GRUPO[n]) {
    if (!(g > 0)) return 0; // un volumen imposible no puede estropear la mezcla entera
    const t = this.c.currentTime, d = t - this.t; if (d > 0) { this.t = t; for (const k in CUPO) this.q[k] = Math.min(CUPO[k][1], this.q[k] + d * CUPO[k][0]); }
    // lo que quedaría tapado por algo más fuerte ni se reproduce
    const tapa = this.alto * Math.exp(-(t - this.ta) / 0.4); if (grupo && g < tapa * (TAPA[grupo] || 0.14)) return 0;
    if (CUPO[grupo]) { if (this.q[grupo] < 1 && !(g > tapa * 0.9 && this.q[grupo] > -1)) return 0; this.q[grupo]--; }
    if (grupo === 'bomba') { this.racha = Math.max(0, this.racha - (t - this.tb) / 2.2); g *= 1 / (1 + 0.45 * this.racha); this.racha = Math.min(4, this.racha + 1); this.tb = t; }
    if (g > tapa) { this.alto = g; this.ta = t; } this.carga += Math.min(1, g) ** 1.5; return g;
  }
  /**
   * Disparos. Con pocos tiradores suena cada tiro. Cuando son muchos, manda el arma que más se oye, a ráfagas con su pausa, como se dispara de verdad;
   * otra le contesta por detrás y del resto solo llega algún tiro suelto. Se entiende quién dispara y descansa el oído.
   */
  dispara(n, g) {
    const t = this.c.currentTime, A = this.arm, e = A[n] ||= { g: 0, n: 0, t, u: -9, calla: 0, pide: 0 }; let q = Math.exp(-(t - e.t) / 0.7); e.pide = e.pide * q + 1; e.g = Math.max(g, e.g * q); e.t = t; let todos = 0, delante = 0; const peso = (w) => w.g * Math.min(1, w.pide / 3), yo = peso(e);
    for (const k in A) { const w = A[k], d = Math.exp(-(t - w.t) / 0.7); todos += w.pide * d; if (w !== e && peso(w) * d > yo) delante++; } if (todos > 8) { const suelto = e.pide < 2.2; if (delante > 1 && !suelto ? t - e.u < 1.3 : t < e.calla || t - e.u < (suelto ? 0.5 : delante ? 0.2 : 0.12)) return 0; if (!suelto && ++e.n >= (delante ? 3 : 8)) { e.n = 0; e.calla = t + (delante ? 1.1 : 0.6) + Math.random() * 0.8; } if (delante) g *= 0.72; }
    if (!(g = this.pasa(n, g, 'tiro'))) return 0; e.u = t; return g;
  }
  /** Cada medio segundo: una pelea que no para baja hasta 5 dB en unos quince segundos; al callar, se recupera en cinco. */
  paso(dt) { const n = Math.min(1, this.carga / (dt * 2.6)); this.carga = 0; this.lleva = (this.lleva || 0) + (n - (this.lleva || 0)) * (1 - Math.exp(-dt / (n > (this.lleva || 0) ? 7 : 5))); this.g.gain.setTargetAtTime(1 - 0.44 * this.lleva, this.c.currentTime, 0.5); }
  /** Mientras alguien habla, la pelea se aparta. */
  cede(k) { this.v.gain.setTargetAtTime(k, this.c.currentTime, k < 1 ? 0.1 : 0.5); }
}
