// La repetición de cómo cayó la base: los últimos segundos otra vez, algo más despacio, con el camino por el que entraron marcado en rojo.
import { Anim } from '../engine/crowd.js'; const DURA = 7.5, VEL = 0.85, lerp = (a, b, k) => a + (b - a) * k, giro = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export class Repite {
  constructor(app, g, fin) {
    this.app = app; this.g = g; this.fin = fin; this.P = new Map(); const L = this.L = g.cinta, z = L.at(-1).t; this.t = Math.max(L[0].t, z - DURA); this.z = z; this.i = 0; this.E = g.cintaE; this.e = 0; g.fx.tiros.graba = null; const D = this.D = g.porDonde(), st = app.stage; this.antes = [st.zoom, st.target.x, st.target.z];
    app.state = 'repite'; app.ctl.enabled = false; app.ctl.follow = null; app.hud.hush(); document.body.classList.add('repite'); app.overlay.repite = this; const f = D?.foco || [g.hq.x, g.hq.z], c = D?.C[Math.min(D.C.length - 1, 9)] || f; this.a = c; this.b = f; st.zoom = st.zoomGoal = 34; st.look(c[0], c[1], true); app.view(true);
    app.hud.banner('ENTRARON POR AQUÍ', '', 'bad', 5200); app.audio.music('calm'); this.t0 = performance.now(); this.key = () => { if (performance.now() - this.t0 > 700) this.acaba(); }; addEventListener('keydown', this.key); addEventListener('pointerdown', this.key);
  }
  /** Doble de un infectado o un soldado, con su propio cuerpo animado, para no tocar el de verdad. */
  doble(q, clip, tipo) { let p = this.P.get(q); if (!p) { p = Object.create(q); p.dead = false; p.st = 'ok'; p.fl = 0; p.an = new Anim(tipo, clip || 'idle'); p.an.hereda?.(q.an); p.kx = p.kz = 0; this.P.set(q, p); } if (clip && p.an.clip !== clip) p.an.play(clip); return p; }
  update(dt) {
    const { g, L } = this, st = this.app.stage; this.t += dt * VEL; while (this.i < L.length - 2 && L[this.i + 1].t < this.t) this.i++; while (this.e < this.E.length && this.E[this.e][0] <= this.t) { const [t, k, a] = this.E[this.e++]; if (this.t - t < 0.3) { if (k === 't') g.fx.tiros[a[0]](...a.slice(1)); else if (k === 'e') g.fx.medium(...a); } }
    const A = L[this.i], B = L[Math.min(L.length - 1, this.i + 1)], k = Math.min(1, Math.max(0, (this.t - A.t) / Math.max(0.01, B.t - A.t))), Z = [], S = [], sig = this.sig?.B === B ? this.sig.M : (this.sig = { B, M: new Map() }).M; if (!sig.size) { for (let i = 0; i < B.Z.length; i += 6) sig.set(B.Z[i], [B.Z, i]); for (let i = 0; i < B.S.length; i += B.S[i + 5] === null ? 6 : 7) sig.set(B.S[i], [B.S, i]); }
    for (let i = 0; i < A.Z.length; i += 6) { const q = A.Z[i], p = this.doble(q, A.Z[i + 5], q.d.ch), n = sig.get(q), c = n ? n[0] : A.Z, j = n ? n[1] : i; p.x = lerp(A.Z[i + 1], c[j + 1], k); p.y = lerp(A.Z[i + 2], c[j + 2], k); p.z = lerp(A.Z[i + 3], c[j + 3], k); p.yaw = giro(A.Z[i + 4], c[j + 4], k); p.an.step(dt * VEL); Z.push(p); }
    const E = new Map(), V = []; for (let i = 0; i < A.S.length;) { const q = A.S[i], n = sig.get(q), c = n ? n[0] : A.S, j = n ? n[1] : i, x = lerp(A.S[i + 1], c[j + 1], k), z = lerp(A.S[i + 2], c[j + 2], k), w = giro(A.S[i + 3], c[j + 3], k); if (A.S[i + 5] === null) { V.push([q, x, z, w]); i += 6; continue; } const s = A.S[i + 6], p = this.doble(q, A.S[i + 5], s.d.ch); p.x = x; p.z = z; p.yaw = w; p.y = A.S[i + 4]; p.an.step(dt * VEL); if (!E.has(s)) { const e = Object.create(s); e.members = []; E.set(s, e); S.push(e); } E.get(s).members.push(p); i += 7; }
    const guarda = [g.zeds, g.squads, g.corpses, g.gibs]; g.zeds = Z; g.squads = S; g.corpses = []; g.gibs = []; g.dt = dt; try { g.draw(dt); } finally { [g.zeds, g.squads, g.corpses, g.gibs] = guarda; }
    const v = Math.min(1, (this.t - (this.z - DURA)) / DURA), e = v * v * (3 - 2 * v); st.zoomGoal = lerp(34, 22, e); st.look(lerp(this.a[0], this.b[0], e), lerp(this.a[1], this.b[1], e)); if (this.t >= this.z - 0.05) this.acaba();
  }
  acaba() { if (this.ya) return; this.ya = true; removeEventListener('keydown', this.key); removeEventListener('pointerdown', this.key); const A = this.app; A.repe = null; A.overlay.repite = null; document.body.classList.remove('repite'); if (A.game !== this.g) return; A.state = 'play'; this.fin(this.D); }
  /** Se ha salido de la partida a mitad: no se sigue con nada. */
  corta() { this.ya = true; removeEventListener('keydown', this.key); removeEventListener('pointerdown', this.key); this.app.repe = this.app.overlay.repite = null; document.body.classList.remove('repite'); }
}
