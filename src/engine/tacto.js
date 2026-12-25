// Lo que se oye de los cuerpos: cada pisada en el fotograma en que el pie toca el suelo, según el terreno, el paso y el peso; las caídas, la ropa y los cargadores.
// Los instantes los da contacto.js; aquí se decide qué toma suena, cuánto y desde dónde. Con la cámara lejos no se oye a nadie andar.
import { OYE } from './mueve.js'; import { biomeAt } from '../game/biomes.js';
/** Cuántas tomas hay de cada una y su volumen. */
const TOMA = { tierra: [5, 0.8], arena: [6, 0.7], nieve: [6, 1], hierba: [6, 0.75], barro: [5, 0.9], calle: [6, 0.8], arrastra: [4, 0.8], pesado: [3, 1.5] };
const SUELO = { desierto: 'arena', nieve: 'nieve', selva: 'hierba', valle: 'hierba', ciudad: 'calle', bajo: 'tierra' };
const R = Math.random;
export class Tacto {
  constructor(a) { this.a = a; this.cupo = 6; this.n = 0; OYE.f = (que, c, x, z, pie, v, s) => this.toca(que, c, x, z, pie, v, s); }
  /** Una vez por fotograma: desde dónde se escucha y de quién es la partida. fx: para el polvo de lo que cae. */
  cuadro(g, st, dt) { this.g = g; this.st = st; this.cupo = Math.min(7, this.cupo + dt * 26); const S = this.a.s; OYE.r = !S || !g || this.a.muted ? 0 : S.per ? 26 : S.zoom < 64 ? 14 + S.zoom * 0.95 : 0; if (S) { OYE.x = S.target.x; OYE.z = S.target.z; } }
  /** Qué se pisa: el piso de una casa, el asfalto, una pista de tierra, barro si llueve… */
  suelo(x, z) { const g = this.g, S = this.a.s; if (S.bajo) return 'tierra'; if (g?.yo?.dentro && Math.hypot(x - S.target.x, z - S.target.z) < 14) return 'calle'; const b = biomeAt(x, z), via = g?.nav?.onRoad?.(x, z); if (via) return b === 'ciudad' ? 'calle' : b === 'nieve' ? 'nieve' : this.moja() ? 'barro' : 'tierra'; if (b === 'selva' && this.moja()) return 'barro'; return SUELO[b] || 'tierra'; }
  moja() { return (this.a.s.air?.rain || 0) > 0.45 || this.g?.vida?.llueve > 0; }
  toca(que, c, x, z, pie, v, s) {
    const A = this.a, S = A.s; if (!A.c || A.c.state !== 'running' || !A.b.p_tierra) return; const d = Math.hypot(x - S.target.x, z - S.target.z), k = c.k, zo = k.zombie, bes = k.bicho || k.height > 2.4, cerca = S.per ? 1 : Math.max(0, Math.min(1, (46 - S.zoom) / 26)) ** 1.2, K = Math.max(0, 1 - d / OYE.r) ** 1.5 * (S.per ? (d < 0.9 ? 0.75 : 1.2) : 1); if (K < 0.02) return; const lado = A.lado(x, z), lp = S.per ? Math.max(1500, 16000 * Math.exp(-d / 12)) : 0; this.n++; this.ultimo = que;
    if (que === 'paso') {
      if (this.cupo < 1 && !bes) return; const t = this.suelo(x, z), T = TOMA[t], cor = Math.min(1.6, 0.35 + v * 0.26), sig = /^(sneak|low|roam)/.test(c.g) ? 0.45 : 1, g = K * cor * sig * (bes ? 0.5 : zo ? 0.3 : 0.4) * T[1];
      if (bes) { const w = K * Math.max(cerca, 0.3); A.breve('p_pesado', TOMA.pesado[0], w * 0.9 * TOMA.pesado[1], lado, 0.72 + R() * 0.12, 900); if (this.st && w > 0.25 && !S.per) this.st.shake += 0.014 * w; }
      const h = g * cerca; if (h < 0.012) return; this.cupo--; A.breve('p_' + t, T[0], h, lado, (bes ? 0.7 : zo ? 0.88 : 0.96) + (pie ? 0.05 : 0) + R() * 0.08, lp);
      if (zo && !bes && c.g !== 'run' && R() < 0.4) A.breve('p_arrastra', TOMA.arrastra[0], h * 0.9, lado, 0.85 + R() * 0.25, lp || 5200, 0.05);
    } else if (que === 'cae') {
      const w = K * Math.max(bes ? 0.6 : 0.12, cerca); A.breve('cae', 4, w * (bes ? 1.1 : 0.62), lado, bes ? 0.62 : 0.9 + R() * 0.2, bes ? 1800 : lp); if (bes) A.breve('p_pesado', 3, w * 1.6, lado, 0.6); const t = this.suelo(x, z); A.breve('p_' + t, TOMA[t][0], w * 0.4, lado, 0.7 + R() * 0.1); if (!zo) A.breve('tela', 4, w * 0.5, lado, 1, 0, 0.09);
      const fx = this.g?.fx; if (fx && !this.g.vida?.dentro && t !== 'calle') fx.dust(x, z, bes ? 6 : 1, bes ? 1.6 : 0.55); if (bes && this.st) this.st.shake += 0.3 * w;
    } else if (que === 'postura') this.ropa(x, z, 0.8 + v * 0.35);
    else if (que === 'arrastra') { if (this.cupo < 1) return; this.cupo--; A.breve('p_arrastra', 4, K * cerca * 0.45, lado, 0.75 + R() * 0.2, lp || 6000); }
    else if (que === 'golpe') { const w = K * Math.max(0.15, cerca); A.breve(R() < 0.6 ? 'imp_muro' : 'imp_tierra', 3, w * 0.42, lado, 0.9 + R() * 0.2, lp); const yaw = c.yaw; this.g?.fx?.puff(x + Math.sin(yaw) * 1.5, 0.25, z + Math.cos(yaw) * 1.5, { r: 0.55, g: 0.5, b: 0.42, al: 0.35, s0: 0.2, s1: 1, life: 0.6, vy: 0.9, drag: 2 }); }
    else { const n = { car_sale: 2, car_entra: 2, cerrojo: 3 }[que]; if (n) A.breve(que, n, K * cerca * 0.42, lado, 0.96 + R() * 0.08, lp); }
  }
  /** Roce de ropa y equipo al agacharse, levantarse o tirarse al suelo. */
  ropa(x, z, v = 1) { const A = this.a, S = A.s; if (!OYE.r || !S || S.zoom > 40) return; const d = Math.hypot(x - S.target.x, z - S.target.z), K = Math.max(0, 1 - d / OYE.r) ** 1.5 * Math.min(1, (46 - S.zoom) / 26); if (K > 0.05) A.breve('tela', 4, K * 0.35 * v, A.lado(x, z), 0.94 + R() * 0.12); }
}
