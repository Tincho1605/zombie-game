// Marcas de la tropa: lo justo para encontrarla y saber si algo va mal. De cerca, su dibujo y su vida, medio transparentes; a media distancia, un punto; de lejos, un número por grupo.
// Nunca chocan: las que se tocarían se juntan en una sola. Todo lo demás se cuenta al pasar el ratón por encima.
import { COLOR_J } from '../net/red.js';
const TAU = Math.PI * 2, OR = '#ffb24f', GR = '#b4e67a', RE = '#ff6a50', AM = '#ffd27a', AZ = '#a5d8ff', HU = '#f6efdf', FO = 'rgba(12,11,9,.5)';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sube = (a, b, v) => { const k = cl((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Lo que le falta a una escuadra: su dibujo y qué hacer, con pocas palabras. Nada si está bien. */
export function apuro(g, s) {
  const d = s.d; if (d.npc || d.fixed || !s.alive) return null;
  if (!s.veh && s.members.some((m) => m.st === 'down')) return { i: 'medic', t: 'Hay heridos', c: RE, k: 'heridos' };
  if (!s.veh && s.members.some((m) => m.fiebre)) return { i: 'medic', t: 'Mordido: necesita un médico', c: '#c8e05a', k: 'heridos' };
  if (s.cold > 0.5) return { i: 'snow', t: 'Se congelan', c: AZ, k: 'frio' };
  if (s.gas < 0.15) return { i: 'supply', t: s.sum ? 'Repostando' : 'Sin combustible', c: s.sum ? AM : RE, k: 'gas', ya: !!s.sum };
  if (!d.arty && (d.ammo ? s.ammo < d.ammo * 0.2 : s.mun < 0.2)) return { i: 'crate', t: s.sum || s.rtb ? 'Recogiendo munición' : 'Casi sin munición', c: s.sum || s.rtb ? AM : RE, k: 'balas', ya: !!(s.sum || s.rtb) };
  if (g.strength(s) < 0.3) return { i: 'shield', t: s.veh ? 'A punto de romperse' : 'Quedan pocos', c: RE, k: 'vida' }; return null;
}
export const Marcas = {
  marcas(g, ctl, dt, T) {
    const c = this.c, st = this.stage, z = st.zoom, V = this.mk ||= new Map(), E = g.rap ? 1.35 : 1, cerca = sube(38, 26, z), P = [], G = [], vez = this.vezM = (this.vezM || 0) + 1, k = 1 - Math.exp(-dt * 12); this.plates.length = 0;
    for (const s of g.squads) { if ((g.rap && s.d.arty) || s.tren) continue; const y = s.garrison ? s.garrison.h + 1.5 : s.d.air ? s.alt + 4.5 : s.veh ? 4 : 2.5, [X, Y] = st.screen(s.x, y, s.z); if (X > -30 && X < st.w + 30 && Y > -20 && Y < st.h + 20) P.push({ s, X, Y: Y - 10 * E }); }
    P.sort((a, b) => a.s.id - b.s.id); const R = (cerca > 0.5 ? 27 : 23) * E;
    for (const p of P) { const npc = !!p.s.d.npc, v = V.get(p.s.id); let b = null; for (const q of G) { const h = v?.g === q.id ? 1.4 : 1; if (q.npc === npc && Math.abs(q.X - p.X) < R * h && Math.abs(q.Y - p.Y) < R * 0.85 * h) { b = q; break; } } if (!b) G.push(b = { id: p.s.id, npc, L: [], X: p.X, Y: p.Y }); b.L.push(p); b.X += (p.X - b.X) / b.L.length; b.Y += (p.Y - b.Y) / b.L.length; }
    // al juntarse o separarse resbalan hasta su sitio en vez de saltar
    for (const q of G) { const f = q.L[0], v = V.get(f.s.id) || { dx: 0, dy: 0, a: 0 }; v.dx += (q.X - f.X - v.dx) * k; v.dy += (q.Y - f.Y - v.dy) * k; q.x = f.X + v.dx; q.y = f.Y + v.dy; q.a = v.a = Math.min(1, v.a + dt * 4); for (const p of q.L) V.set(p.s.id, { dx: q.x - p.X, dy: q.y - p.Y, a: v.a, g: q.id, u: vez }); q.S = q.L.map((p) => p.s); q.sel = q.S.some((s) => s.sel); }
    if (vez % 90 === 0) for (const [i, v] of V) if (v.u < vez - 60) V.delete(i);
    const M = ctl.cur; let enc = null, D = 17 * E; if (M.on && !ctl.box && !ctl.mode) for (const q of G) { const d = Math.hypot(q.x - M.x, q.y - M.y); if (d < D) { D = d; enc = q; } } this.encima = enc?.S || null; G.sort((a, b) => a.sel - b.sel || a.y - b.y);
    for (const q of G) {
      const { x, y, S, npc } = q, s = S[0], n = S.length, d = s.d, vivo = q.sel || q === enc, base = q.a * (vivo ? 1 : npc ? 0.42 : 0.62), col = q.sel ? OR : npc ? AZ : g.red ? COLOR_J[g.eq[s.due || 0]?.color || 0] : HU, hp = S.reduce((a, w) => a + cl(g.strength(w)), 0) / n, mal = hp < 0.35, w = 14 * E, ap = npc ? null : S.map((e) => apuro(g, e)).find(Boolean), arty = n === 1 && d.arty;
      if (!npc) this.plates.push({ s, L: S, x0: x - w, x1: x + w, y0: y - w, y1: y + w * 0.9 }); c.globalAlpha = base;
      if (n > 1) { const r = 9 * E; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = FO; c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.18)'; c.stroke(); c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, hp)); c.strokeStyle = mal ? RE : col; c.stroke(); c.font = `700 ${12.5 * E}px "Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(n, x, y + 0.5); }
      else {
        const f = vivo ? Math.max(cerca, 0.85) : cerca, ic = 15 * E;
        if (f > 0.02) { c.globalAlpha = base * f; this.icon(d.icon, x + 0.8, y - 2, ic, 'rgba(0,0,0,.55)'); this.icon(d.icon, x, y - 3, ic, arty && s.reload <= 0 && s.state !== 'deploy' && !q.sel ? AM : col); if (!npc && (vivo || hp < 0.97)) { const W = 21 * E, h = 2.4 * E, Y = y + 7 * E; c.fillStyle = 'rgba(8,7,5,.55)'; c.fillRect(x - W / 2 - 0.8, Y - 0.8, W + 1.6, h + 1.6); c.fillStyle = mal ? RE : GR; c.fillRect(x - W / 2, Y, W * Math.max(0, hp), h); } }
        if (f < 0.98) { c.globalAlpha = base * (1 - f); c.beginPath(); c.arc(x, y + 2, 3.1 * E, 0, TAU); c.fillStyle = 'rgba(8,7,5,.6)'; c.fill(); c.beginPath(); c.arc(x, y + 2, 2.2 * E, 0, TAU); c.fillStyle = mal ? RE : arty && s.reload <= 0 ? AM : col; c.fill(); }
        if (arty && s.reload > 0 && !npc) { c.globalAlpha = base; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y - 1, 11.5 * E, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - s.reload / (s.reloadMax || d.reload || 1))); c.strokeStyle = AM; c.stroke(); }
        if (vivo && d.cap) for (let i = 0; i < d.cap; i++) { c.globalAlpha = base; c.fillStyle = i < s.cargo.length ? AM : 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(x + (i - (d.cap - 1) / 2) * 6, y + 14 * E, 1.8, 0, TAU); c.fill(); }
      }
      if (S.some((e) => e.hurt > 0)) { c.globalAlpha = base * (0.35 + 0.45 * Math.abs(Math.sin(T * 7))); c.beginPath(); c.arc(x, y - 1, 13 * E, 0, TAU); c.lineWidth = 1.6; c.strokeStyle = RE; c.stroke(); }
      if (ap) { c.globalAlpha = q.a * (ap.ya ? 0.75 : 0.55 + 0.45 * Math.sin(T * 5) ** 2); const u = x + 13 * E, v = y - 9 * E; c.beginPath(); c.arc(u, v, 7 * E, 0, TAU); c.fillStyle = 'rgba(16,13,10,.72)'; c.fill(); this.icon(ap.i, u, v, 10 * E, ap.c); }
      c.globalAlpha = 1;
    }
    if (enc) { const S = enc.S, s = S[0], n = S.length, vivos = S.reduce((a, w) => a + (w.veh ? 0 : w.members.filter((m) => m.st !== 'down').length), 0), ap = enc.npc ? null : S.map((e) => apuro(g, e)).find(Boolean), a = n > 1 ? `${n} escuadras` : s.d.name, b = ap ? ap.t : n > 1 ? `${vivos} soldados` : s.d.arty ? (s.state === 'deploy' ? 'Disparando' : s.reload > 0 ? `Recarga: ${Math.ceil(s.reload)} s` : 'Listo para disparar') : s.veh ? `${Math.round(cl(g.strength(s)) * 100)} % de blindaje` : `${vivos} de ${s.d.n}`; this.nota(a, b, enc.x, enc.y - 22 * E, ap ? ap.c : '#d8cfbc', E); }
    return G;
  },
  /** Nombre y una línea debajo, sin caja: solo sombra suave. */
  nota(a, b, x, y, col = '#d8cfbc', E = 1) { const c = this.c; c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 5; c.shadowOffsetY = 1; c.font = `700 ${15 * E}px "Barlow Condensed",sans-serif`; c.fillStyle = '#fff'; for (let i = 0; i < 2; i++) c.fillText(a, x, y - (b ? 12 * E : 0)); if (b) { c.font = `600 ${13 * E}px "Barlow Condensed",sans-serif`; c.fillStyle = col; for (let i = 0; i < 2; i++) c.fillText(b, x, y + 1); } c.restore(); },
};
