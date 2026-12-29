// Los infectados agarran, muerden y convierten. Un soldado agarrado forcejea; si nadie se lo quita de encima, le muerden. Quien muere a manos de ellos se vuelve a levantar
// con el uniforme puesto, salvo que un compañero se quede junto al cuerpo sin enemigos encima, haya un sanitario cerca o el cuerpo haya ardido o reventado.
import { rnd } from './azar.js'; import { HQ } from './map.js';
const hyp = Math.hypot, TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Segundos que aguanta en pie quien lleva un mordisco sin que lo vea un sanitario ni vuelva a la base. */
export const FIEBRE = 80;
/** Semilla de un infectado que era de los nuestros: por encima de 2 siempre lleva uniforme (ver «ropaDe» en crowd.js). */
const uniforme = () => 2 + rnd() * 0.999;
export const Caidos = {
  initCaidos() { this.podridos = []; this.poT = 0; this.stats.levantados = 0; this.stats.asegurados = 0; },
  /** Lo peligrosos que son mordiscos y caídos según la horda: al principio, casi nada. */
  viru() { return cl(this.virusFijo ?? 0.25 + (this.wave || 0) * 0.11, 0.25, 1); },
  // ---------- agarre ----------
  /** ¿Lo agarra en lugar de darle un zarpazo? */
  agarra(q, s, m) {
    if (q.d.heavy || q.crawl || q.agarre || s.d.civil || s.d.npc || s.garrison || s.cqb || m.st !== 'ok' || m.presa || m.inside || m.job || m.cam || m.y < -0.5 || rnd() > 0.12 + this.viru() * 0.2) return false;
    m.presa = q; m.presaT = m.presa0 = 2.1 + m.pe.temple * 0.9; m.aid && (m.aid.help = null); m.aid = null; m.thr = null; m.load = 0; m.vx = m.vz = 0; q.agarre = m; q.an.play('bite', true); this.sfx('bite', q.x, q.z, { v: 0.5 }); if (rnd() < 0.5) this.say(m, '¡Quitádmelo de encima!'); return true;
  },
  libra(m) { const q = m.presa; if (q) { q.agarre = null; q.cd = 1.2; } m.presa = null; },
  /** Forcejeo: los dos quedan enganchados. Devuelve false cuando ya se ha resuelto. */
  forcejea(s, m, dt) {
    const q = m.presa; if (!q || q.dead || q.busy > 0 || q.agarre !== m || hyp(q.x - m.x, q.z - m.z) > 3.2) { this.libra(m); return false; }
    const a = Math.atan2(q.x - m.x, q.z - m.z), v = Math.sin(this.t * 9 + m.pe.fase); m.yaw = a + v * 0.16; q.yaw = a + Math.PI; const k = 1.15 - hyp(q.x - m.x, q.z - m.z), X = q.x + Math.sin(a) * k * Math.min(1, dt * 8), Z = q.z + Math.cos(a) * k * Math.min(1, dt * 8); if (!this.nav.isBlocked(X, Z)) { q.x = X; q.z = Z; }
    m.act = 'Forcejea'; m.still = 0; m.tgt = q; if (m.an.clip !== 'throw' || m.an.done) m.an.play('throw', true); m.an.step(dt * 1.5); if ((m.presaT -= dt) > 0) return true;
    // desenlace: cuenta su sangre fría, lo entero que esté y tener a un compañero al lado
    const ayuda = s.members.some((o) => o !== m && o.st === 'ok' && !o.presa && hyp(o.x - m.x, o.z - m.z) < 5.5), otros = this.count(m.x, m.z, 3) - 1; this.libra(m);
    if (rnd() < 0.24 + m.pe.temple * 0.26 + (ayuda ? 0.3 : 0) + (m.hp / m.maxHp) * 0.2 - otros * 0.12) { q.kx = Math.sin(a) * 5; q.kz = Math.cos(a) * 5; this.topple(q, 1.1); this.hitZed(q, 30, s, 0, 0); this.sfx('thud', m.x, m.z, { v: 0.5 }); return true; }
    this.mordisco(s, m); this.hurtSquad(s, m, q.d.dmg * 1.8); this.cobra(q, { s, m }, q.d.dmg * 1.8); return m.st === 'ok';
  },
  /** Mordisco: empieza la fiebre. */
  mordisco(s, m) { m.zt = this.t; if (m.fiebre || m.st === 'dead') return; m.fiebre = FIEBRE; this.sfx('bite', m.x, m.z); this.emit('mordido', s, m); },
  /** Cada pocos instantes: fiebre de los mordidos y cuerpos que se van a levantar. */
  stepCaidos(dt) {
    if ((this.poT -= dt) > 0) return; const k = 0.3 - this.poT; this.poT = 0.3; let S = null; const sanos = () => (S ||= this.squads.filter((s) => s.alive && s.type === 'medic' && !s.garrison && s.members.some((m) => m.st === 'ok')));
    for (const s of [...this.squads]) if (!s.veh) for (const m of [...s.members]) if (m.fiebre && !m.dead) {
      const base = this.hq.alive && hyp(s.x - HQ.x, s.z - HQ.z) < 34, doc = sanos().some((o) => hyp(o.x - m.x, o.z - m.z) < 16); if (doc || base) { m.cura = (m.cura || 0) + k * (doc ? 1 : 0.5); if (m.cura > 5) { m.fiebre = m.cura = 0; this.emit('curado', s, m); } continue; }
      m.cura = 0; m.fiebre -= k * (0.5 + this.viru() * 0.5); if (m.fiebre <= 0) { m.fiebre = 0.01; m.zt = this.t; this.lose(s, m); }
    }
    if (!this.podridos.length) return;
    this.podridos = this.podridos.filter((c) => {
      const q = c.q; if (q.t > 140 || q.char || (q.mask & 0x8)) return false; const X = c.x, Z = c.z;
      if (this.count(X, Z, 11) === 0) { let j = false; for (const s of this.squads) { if (s.veh || s.d.npc || hyp(s.x - X, s.z - Z) > 26) continue; if (s.type === 'medic' && hyp(s.x - X, s.z - Z) < 14) { j = true; break; } if (!s.d.civil && s.members.some((m) => m.st === 'ok' && hyp(m.x - X, m.z - Z) < 7.5)) { j = true; break; } } if (j && (c.seg = (c.seg || 0) + k) > 2.2) { this.stats.asegurados++; this.emit('asegurado', c); return false; } if (!j) c.seg = 0; }
      if ((c.t -= k) > 0) return true; this.resucita(c); return false;
    });
  },
  /** Un cuerpo revienta o arde: ese ya no se levanta. */
  quemaCaidos(x, z, r) { if (this.podridos?.length) this.podridos = this.podridos.filter((c) => hyp(c.x - x, c.z - z) > r); },
  /** Apunta un cuerpo que se levantará. era: 'tropa', 'civil' o 'bandido'. */
  pudre(q, era, nombre) { if (!q.an || q.d?.veh) return; if (rnd() > 0.35 + this.viru() * 0.65) return; const f = q.an.cur?.fin, S = Math.sin(q.yaw) * q.s, C = Math.cos(q.yaw) * q.s, x = q.x + (f ? f[0] * C + f[1] * S : 0), z = q.z + (f ? f[1] * C - f[0] * S : 0); this.podridos.push({ q, era, nombre, x, z, t: 9 + rnd() * 8 - this.viru() * 3 }); },
  resucita(c) {
    const q = c.q, i = this.corpses.indexOf(q); if (i < 0) return; const mujer = c.era === 'civil' && q.d.ch === 'c_civ2', o = this.zed(this.wave > 9 && rnd() < 0.3 ? 'runner' : mujer ? 'woman' : 'man', c.x, c.z); if (!o) return; this.corpses.splice(i, 1);
    if (c.era !== 'civil' && o.type === 'man') o.seed = uniforme(); o.hp = o.max *= 1.35; o.vuelto = c.era; o.yaw = q.yaw; const f = o.an; f.play('fall', true); f.t = f.cur.dur * 0.98; f.step(0); const g = f.cur.fin; if (g) { const S = Math.sin(o.yaw) * o.s, C = Math.cos(o.yaw) * o.s, X = c.x - g[0] * C - g[1] * S, Z = c.z - g[1] * C + g[0] * S; if (!this.nav.isBlocked(X, Z)) { o.x = X; o.z = Z; } }
    o.down = 1; o.busy = 0.5; this.stats.levantados++; if (c.era === 'tropa') this.asusta(c.x, c.z, 0.3, 20); this.grune(o, 1); this.emit('levantado', c, o);
  },
};
