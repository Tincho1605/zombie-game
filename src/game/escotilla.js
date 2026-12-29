// El comandante del blindado: con el campo tranquilo asoma medio cuerpo, barre el horizonte y saca los prismáticos; en cuanto hay jaleo se mete y cierra. Solo se ve: no cambia la partida.
import { Anim } from '../engine/crowd.js'; import { mesh } from '../engine/assets.js';
// dónde está la escotilla en cada torreta y a qué altura
const BOCA = { tank: [0.52, 0.86, -0.38], bradley: [0.38, 0.84, -0.38], apc: [0.42, 0.92, -0.35] }, T = 1.25, CINTURA = 0.94, SOLO_TORSO = 0x3F00 | 1 << 17, SIN_ARMA = 1 << 14, lerp = (a, b, k) => a + (b - a) * k, cl = (v) => Math.max(0, Math.min(1, v));
export const Escotilla = {
  dibujaEscotilla(C, on) {
    if (!this.stage.per && this.stage.zoom > 46) return; const dt = Math.min(0.1, this.dt || 0);
    for (const s of this.squads) {
      const B = BOCA[s.type]; if (!B || !s.turret || s.d.npc || s.tren) continue; let c = s.jefe; if (!on(s)) { if (c) { c.up = 0; c.v = 0; } continue; }
      if (!c) { const tapa = mesh('escotilla'), g = mesh('prismaticos'); tapa.position.set(B[0], B[1] + 0.005, B[2] - 0.36); g.scale.setScalar(1.15); tapa.visible = g.visible = false; s.turret.add(tapa, g); c = s.jefe = { tapa, g, up: 0, v: 0, calma: 2 + s.id % 5, mira: 0, an: new Anim('s_op', 'idle'), giro: 0, meta: 0, gt: 0, pt: 4 + s.id % 6, pr: 0, p: [0, 0, 0] }; }
      c.mira -= dt; if (c.mira <= 0) { c.mira = 0.4; c.cerca = false; if (!s.hurt) this.near(s.x, s.z, 30, () => { c.cerca = true; }); }
      const jaleo = c.cerca || s.hurt > 0 || s.targets?.length || s.man?.t || this.over; c.calma = jaleo ? 5 : c.calma - dt; c.v = cl(c.v + (c.calma <= 0 ? dt / 1.5 : -dt / 0.42)); c.up = c.v * c.v * (3 - 2 * c.v); const fuera = c.up > 0.02; c.tapa.visible = fuera; c.tapa.scale.y = 0.08 + 0.92 * cl(c.v * 2.4); if (!fuera) { c.g.visible = false; continue; }
      // barre despacio con la mirada; de vez en cuando se para y mira con los prismáticos
      c.gt -= dt; c.pt -= dt; if (c.pt <= 0) { c.lente = !c.lente && c.v >= 1; c.pt = c.lente ? 4 + Math.random() * 5 : 6 + Math.random() * 9; } if (c.gt <= 0) { c.gt = c.lente ? 2.2 + Math.random() * 2 : 2 + Math.random() * 4; c.meta = c.lente ? c.giro + (Math.random() - 0.5) * 0.7 : (Math.random() - 0.5) * 2.4; } c.giro += Math.max(-dt * 0.9, Math.min(dt * 0.9, c.meta - c.giro)); c.pr = lerp(c.pr, c.lente && c.v > 0.9 ? 1 : 0, 1 - Math.exp(-dt * 7));
      c.an.play(c.pr > 0.3 ? 'fire' : 'idle'); c.an.step(c.pr > 0.3 ? 0 : dt);
      const k = this.escalaV || 1.1, y0 = B[1] * k - CINTURA * T - (1 - c.up) * 1.5, t = s.turret, w = s.yaw + t.rotation.y, S = Math.sin(w), K = Math.cos(w), o = s.obj, bx = t.position.x * k, bz = t.position.z * k, X = B[0] * k, Z = B[2] * k, Sy = Math.sin(s.yaw), Cy = Math.cos(s.yaw);
      const x = o.position.x + Cy * bx + Sy * bz + K * X + S * Z, z = o.position.z - Sy * bx + Cy * bz - S * X + K * Z, y = o.position.y + t.position.y * k + y0, yaw = w + c.giro; C.s_op.push(x, y, z, yaw, c.an, T, 1, 1, 1, 0, SOLO_TORSO | (c.pr > 0.3 ? SIN_ARMA : 0));
      const v = c.g.visible = c.pr > 0.3; if (v) { const f = 0.2; c.g.position.set(B[0] + Math.sin(c.giro) * f, (y0 + 1.735 * T) / k, B[2] + Math.cos(c.giro) * f); c.g.rotation.y = c.giro; }
    }
  },
};
