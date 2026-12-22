// Capa 2D sobre el mundo: placas de unidad, retículas, alcances, sectores y avisos.
import { path } from './icons.js'; import { POWERS, UNITS } from '../game/data.js'; import { MATS } from '../game/industry.js';
const SQ = Math.sin(42 * Math.PI / 180), TAU = Math.PI * 2, OR = '#ff9a2e', GR = '#8fd14a', RE = '#ff4b32', INK = 'rgba(18,17,14,.86)', BL2 = 'rgba(143,211,255,.7)';
export class Overlay {
  constructor(cv, stage) { this.cv = cv; this.c = cv.getContext('2d'); this.stage = stage; this.floats = []; this.pings = []; this.plates = []; this.arrows = []; this.resize(); }
  resize() { const d = this.d = Math.min(2, devicePixelRatio || 1); this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; }
  get k() { return this.stage.h / (2 * this.stage.zoom); }
  ring(x, z, r, col, w = 2, dash, a0 = 0, a1 = TAU, fill) { const c = this.c, [X, Y] = this.stage.screen(x, 0, z); c.beginPath(); c.ellipse(X, Y, r * this.k, r * this.k * SQ, 0, a0, a1); if (fill) { c.fillStyle = fill; c.fill(); } if (dash) c.setLineDash(dash); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.setLineDash([]); return [X, Y]; }
  text(t, x, y, size = 13, col = '#fff', align = 'center', weight = 600) { const c = this.c; c.font = `${weight} ${size}px "Barlow Condensed",sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,8,6,.75)'; c.lineWidth = 3; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  tag(t, x, y, col = '#fff', size = 13) { const c = this.c; c.font = `600 ${size}px "Barlow Condensed",sans-serif`; const w = c.measureText(t).width + 14; c.fillStyle = INK; c.fillRect(x - w / 2, y - size * 0.8, w, size * 1.6); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y + 1); }
  icon(n, x, y, s, col) { const c = this.c; c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 24, s / 24); c.fillStyle = col; c.fill(path(n), 'evenodd'); c.restore(); }
  float(x, z, t, col = '#ffd27a') { if (this.floats.length < 40) this.floats.push({ x, z, t: 0, s: t, col }); }
  arrow(x, z, t, label = '', col) { const o = this.arrows.find((a) => Math.hypot(a.x - x, a.z - z) < 14); if (o) { o.t = Math.max(o.t, t); o.label ||= label; return; } if (this.arrows.length > 4) this.arrows.shift(); this.arrows.push({ x, z, t, label, col }); }
  ping(x, z, kind) { this.pings.push({ x, z, t: 0, kind }); }
  draw(g, ctl, dt, hint) {
    const c = this.c, st = this.stage; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, st.w, st.h); if (!g) return; const T = performance.now() / 1000;
    // sectores
    for (const s of g.sectors) {
      if (!st.onScreen(s.x, s.z, 1.35) || !g.explored(s.x, s.z)) continue; const col = s.own ? GR : s.contested ? OR : 'rgba(255,255,255,.55)', [X, Y] = this.ring(s.x, s.z, s.r, s.own ? 'rgba(143,209,74,.6)' : 'rgba(255,255,255,.42)', 2, [10, 8]);
      if (s.p > 0 && s.p < 1) this.ring(s.x, s.z, s.r, s.own ? RE : GR, 5, null, -Math.PI / 2, -Math.PI / 2 + TAU * s.p);
      const y = Y - s.r * this.k * SQ - 16; this.tag(s.name.toUpperCase(), X, y, col, 14); if (!s.own) this.text(s.contested ? `${s.zeds} enemigos dentro` : s.gives, X, y + 19, 12, 'rgba(255,255,255,.9)');
    }
    for (const n of g.nests) if (n.alive && st.onScreen(n.x, n.z, 1.3) && g.explored(n.x, n.z)) { const [X, Y] = st.screen(n.x, 9, n.z); this.bar(X, Y, 110, 7, n.hp / n.maxHp, RE); this.text(n.name.toUpperCase(), X, Y - 14, 15, '#ffb3a4'); }
    for (const q of g.camps) if (q.alive && q.seen && st.onScreen(q.x, q.z, 1.35)) { if (q.p > 0) this.ring(q.x, q.z, q.r, GR, 5, null, -Math.PI / 2, -Math.PI / 2 + TAU * q.p); const [X, Y] = st.screen(q.x, 0, q.z - 24); this.tag(q.name.toUpperCase(), X, Y, '#ffb0e8', 14); this.text(q.ours ? (q.foes ? `${q.foes} bandidos dentro` : 'Incendiando el campamento') : 'Campamento de bandidos', X, Y + 19, 12, 'rgba(255,255,255,.9)'); }
    // yacimientos, minas, supervivientes e industria
    for (const d of g.deps) if ((d.seen || d.state !== 'free') && st.onScreen(d.x, d.z, 1.2) && g.explored(d.x, d.z)) { const [X, Y] = st.screen(d.x, d.state === 'on' ? 9.5 : 4, d.z), M = MATS[d.ore]; if (d.state === 'on') { this.bar(X, Y, 64, 5, d.b.hp / d.b.maxHp, d.b.hp < d.b.maxHp * 0.4 ? RE : GR); this.text(`${M.name.toUpperCase()} · ${d.crew ? Math.floor(d.buf) : 'SIN MINEROS'}`, X, Y - 12, 14, M.col); } else { this.tag(M.name.toUpperCase(), X, Y, M.col, 14); if (d.state === 'free') { if (ctl.hoverDep === d) this.text(g.canMine(d) || `Clic: enviar mineros (${g.mineCost(d)} suministros)`, X, Y + 20, 14, '#fff'); } else { this.text(d.state === 'go' ? 'Mineros de camino' : 'Montando el taladro', X, Y + 20, 13); if (d.p > 0) this.ring(d.x, d.z, 6, GR, 5, null, -Math.PI / 2, -Math.PI / 2 + TAU * d.p); } } }
    for (const q of g.hide) if (!q.found && st.onScreen(q.x, q.z, 1.1) && g.explored(q.x, q.z)) { const [X, Y] = st.screen(q.x, 5, q.z); this.tag(`${q.n} SUPERVIVIENTES`, X, Y, '#8fd3ff', 14); this.text('Acerca una escuadra y limpia la zona', X, Y + 19, 12, 'rgba(255,255,255,.9)'); }
    for (const b of g.sites) if (!b.dep && st.onScreen(b.x, b.z, 1.1)) { const [X, Y] = st.screen(b.x, b.type === 'smelter' ? 11 : 8, b.z), n = { lab: 'LABORATORIO', smelter: 'FUNDICIÓN', shelter: 'REFUGIO', pad: 'AURORA' }[b.type]; if (b.hp < b.maxHp || b.type === 'pad') this.bar(X, Y, b.type === 'pad' ? 130 : 70, b.type === 'pad' ? 9 : 5, b.hp / b.maxHp, b.broken ? RE : GR); this.text(b.broken ? `${n} DAÑADO` : n, X, Y - 12, 13, b.broken ? '#ff9d8c' : 'rgba(255,255,255,.75)'); }
    for (const w of g.map.walls) if (w.firm && w.alive && w.hp < w.maxHp * 0.98 && st.onScreen(w.x, w.z)) { const [X, Y] = st.screen(w.x, 3, w.z); this.bar(X, Y, 40, 4, w.hp / w.maxHp, w.hp < w.maxHp * 0.4 ? RE : GR); }
    if (ctl.mode === 'wall') for (const q of ctl.plan(g)) { const c4 = [[-2, -0.5], [2, -0.5], [2, 0.5], [-2, 0.5]].map(([u, v]) => (q.ry ? st.screen(q.x + v, 0, q.z + u) : st.screen(q.x + u, 0, q.z + v))); c.beginPath(); c4.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = q.ok ? 'rgba(143,209,74,.45)' : 'rgba(255,75,50,.4)'; c.fill(); c.strokeStyle = q.ok ? GR : RE; c.lineWidth = 1.5; c.stroke(); }
    // ruta del convoy
    if (g.convoy && !g.convoy.over) { c.beginPath(); g.convoy.pts.forEach(([x, z], i) => { const p = st.screen(x, 0, z); if (i) c.lineTo(...p); else c.moveTo(...p); }); c.strokeStyle = 'rgba(143,211,255,.5)'; c.lineWidth = 2.5; c.setLineDash([12, 12]); c.lineDashOffset = -T * 20; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
    // marcas de artillería
    for (const m of g.marks) { const p = 1 + Math.sin(T * 8) * 0.03; if (m.dir) { const c0 = st.screen(m.x - m.dir[0] * 36, 0, m.z - m.dir[1] * 36), c1 = st.screen(m.x + m.dir[0] * 36, 0, m.z + m.dir[1] * 36); c.strokeStyle = 'rgba(255,80,50,.16)'; c.lineWidth = 22 * this.k * 0.8; c.beginPath(); c.moveTo(...c0); c.lineTo(...c1); c.stroke(); } else { this.ring(m.x, m.z, m.r * p, 'rgba(255,75,50,.95)', 2.5, [12, 7], 0, TAU, 'rgba(255,60,30,.10)'); const [X, Y] = this.ring(m.x, m.z, 1, RE, 2); if (m.kind === 'missile') this.text('IMPACTO', X, Y - 26, 14, '#ffb3a4'); } }
    // selección, rutas y alcances
    const sel = ctl.sel;
    for (const s of sel) {
      if (s.garrison) this.ring(s.garrison.x, s.garrison.z, Math.max(s.garrison.w, s.garrison.d) * 0.62, OR, 2); else this.ring(s.x, s.z, s.veh ? s.d.radius + 1.2 : 3, OR, 2.5);
      if (s.path.length) { c.beginPath(); c.moveTo(...st.screen(s.x, 0, s.z)); for (const p of s.path) c.lineTo(...st.screen(p.x, 0, p.z)); c.strokeStyle = 'rgba(255,154,46,.75)'; c.lineWidth = 2; c.setLineDash([7, 7]); c.lineDashOffset = -T * 24; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; const e = s.path.at(-1); this.ring(e.x, e.z, 1.3, OR, 2.5); }
      if (sel.length < 4 && !s.d.arty) this.ring(s.x, s.z, g.range(s), 'rgba(120,200,255,.5)', 1.5, [4, 8]);
    }
    const a = ctl.aim(g);
    if (a) {
      if (a.unit) { const u = a.unit; this.ring(u.x, u.z, u.d.min, 'rgba(255,75,50,.75)', 2, [9, 7]); if (u.d.range < 300) this.ring(u.x, u.z, u.d.range, 'rgba(120,200,255,.75)', 2, [9, 7]); }
      if (a.x !== undefined) { const col = a.ok ? OR : RE, r = a.r; if (a.unit) { c.beginPath(); c.moveTo(...st.screen(a.unit.x, 3, a.unit.z)); c.lineTo(...st.screen(a.x, 0, a.z)); c.strokeStyle = a.ok ? 'rgba(255,154,46,.6)' : 'rgba(255,75,50,.6)'; c.lineWidth = 1.5; c.setLineDash([10, 8]); c.stroke(); c.setLineDash([]); } const [X, Y] = this.ring(a.x, a.z, r, col, 2.5, null, 0, TAU, a.ok ? 'rgba(255,154,46,.14)' : 'rgba(255,60,30,.12)'); this.ring(a.x, a.z, r * 0.55, col, 1, [4, 6]); c.strokeStyle = col; c.lineWidth = 2; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(X + p * 7, Y + q * 7); c.lineTo(X + p * 16, Y + q * 16); c.stroke(); } this.tag(a.label, X, Y + r * this.k * SQ + 18, a.ok ? '#fff' : '#ff9d8c', 15); if (a.ok && a.count) this.text(`${a.count} enemigos`, X, Y - r * this.k * SQ - 14, 15, '#ffd27a'); }
    }
    this.pings = this.pings.filter((p) => { p.t += dt; const k = p.t / 0.6, col = p.kind === 'attack' ? RE : OR; this.ring(p.x, p.z, 3.2 - 2 * k, col, 3 * (1 - k) + 1); return k < 1; });
    // placas
    this.plates.length = 0; const L = g.squads.map((s) => { const y = s.garrison ? s.garrison.h + 3 : s.veh ? 5 : 3.4; const [X, Y] = st.screen(s.x, y, s.z); return { s, X, Y }; }).filter((p) => p.X > -60 && p.X < st.w + 60 && p.Y > -30 && p.Y < st.h + 30).sort((p, q) => p.Y - q.Y);
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (Math.abs(L[i].X - L[j].X) < 62 && Math.abs(L[i].Y - L[j].Y) < 25) L[i].Y = L[j].Y + 25;
    for (const p of L) this.plate(g, p, T); this.gates(g);
    // cuartel
    if (st.onScreen(g.hq.x, g.hq.z, 1.2)) { const [X, Y] = st.screen(g.hq.x, 8, g.hq.z); this.bar(X, Y, 120, 8, g.hq.hp / g.hq.maxHp, g.hq.hp < g.hq.maxHp * 0.4 ? RE : GR); this.text(`BASE · NIVEL ${g.hq.level + 1}`, X, Y - 14, 14); }
    for (const q of g.crates) if (st.onScreen(q.x, q.z) && g.explored(q.x, q.z)) { const [X, Y] = st.screen(q.x, 2.6 + Math.sin(T * 3 + q.x) * 0.2, q.z); this.icon('supply', X, Y, 16, '#ffd27a'); }
    for (const q of g.zeds) if ((q.d.heavy || q.d.scream) && q.hp < q.max && !q.dead && st.onScreen(q.x, q.z)) { const [X, Y] = st.screen(q.x, q.d.heavy ? 5.4 : 3.4, q.z); this.bar(X, Y, q.d.heavy ? 46 : 30, 5, q.hp / q.max, RE); }
    this.floats = this.floats.filter((f) => { f.t += dt; const [X, Y] = st.screen(f.x, 2 + f.t * 3, f.z); c.globalAlpha = Math.max(0, 1 - f.t / 1.4); this.text(f.s, X, Y, 19, f.col, 'center', 700); c.globalAlpha = 1; return f.t < 1.4; });
    // flechas de borde
    this.arrows = this.arrows.filter((q) => { q.t -= dt; this.edge(q.x, q.z, q.col || RE, q.label, T); return q.t > 0; }); if (hint) { if (st.onScreen(hint.x, hint.z, 0.85)) { const [X, Y] = st.screen(hint.x, 0, hint.z), b = Math.abs(Math.sin(T * 4)) * 14; c.fillStyle = OR; c.beginPath(); c.moveTo(X, Y - 14 - b); c.lineTo(X - 15, Y - 40 - b); c.lineTo(X + 15, Y - 40 - b); c.fill(); this.ring(hint.x, hint.z, 3 + (T % 1) * 3, `rgba(255,154,46,${1 - T % 1})`, 3); } else this.edge(hint.x, hint.z, OR, '', T); }
    if (ctl.box) { const b = ctl.box; c.fillStyle = 'rgba(255,154,46,.12)'; c.strokeStyle = OR; c.lineWidth = 1.5; c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
  }
  gates() {}
  bar(x, y, w, h, k, col) { const c = this.c; c.fillStyle = INK; c.fillRect(x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x - w / 2, y - h / 2, w, h); c.fillStyle = col; c.fillRect(x - w / 2, y - h / 2, w * Math.max(0, Math.min(1, k)), h); }
  plate(g, p, T) {
    const c = this.c, { s, X } = p, Y = p.Y - 12, d = s.d, W = d.arty ? 74 : 60, H = 23, x = X - W / 2, y = Y - H / 2, hp = g.strength(s), low = hp < 0.35, npc = d.npc; p.x0 = x; p.y0 = y; p.x1 = x + W; p.y1 = y + H; this.plates.push(p);
    c.fillStyle = s.sel ? 'rgba(58,38,12,.95)' : INK; c.beginPath(); c.roundRect(x, y, W, H, 4); c.fill(); c.lineWidth = s.sel ? 2 : 1; c.strokeStyle = s.sel ? OR : s.hurt > 0 && T % 0.4 < 0.2 ? RE : npc ? BL2 : 'rgba(255,255,255,.22)'; c.stroke(); this.icon(d.icon, x + 13, Y, 17, s.sel ? '#ffd9a6' : npc ? '#8fd3ff' : '#e8e2d4');
    const bw = W - 30; c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + 25, y + H - 7, bw, 3.5); c.fillStyle = low ? RE : GR; c.fillRect(x + 25, y + H - 7, bw * Math.max(0, hp), 3.5); c.font = '700 13px "Barlow Condensed",sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#fff';
    let t = s.veh ? '' : String(s.members.length); if (d.arty) t = s.state === 'deploy' ? 'FUEGO' : s.reload > 0 ? `${Math.ceil(s.reload)} s` : 'LISTO'; if (d.arty) c.fillStyle = t === 'LISTO' ? '#ffd27a' : '#cfc8b8'; if (t) c.fillText(t, x + 25, y + 9); if (d.arty && s.reload > 0) { c.fillStyle = OR; c.fillRect(x + 25, y + H - 3, bw * (1 - s.reload / s.reloadMax), 1.5); }
    for (let i = 0; i < s.rank; i++) { c.fillStyle = '#ffc94d'; c.beginPath(); const u = x + W - 7 - i * 6, v = y + 6; c.moveTo(u - 3, v + 3); c.lineTo(u, v); c.lineTo(u + 3, v + 3); c.lineTo(u + 3, v + 5); c.lineTo(u, v + 2); c.lineTo(u - 3, v + 5); c.fill(); }
    if (s.gear?.w || s.gear?.v) { let u = x + 2; for (const [on, col] of [[s.gear.w === 1, '#8ff0ff'], [s.gear.w === 2, '#ff7df0'], [s.gear.v, '#ffd27a']]) if (on) { c.fillStyle = col; c.fillRect(u, y - 3, 11, 3); u += 13; } } if (s.cold > 0.05) { c.fillStyle = 'rgba(150,205,255,.9)'; c.fillRect(x, y + H, W * s.cold, 3); if (s.cold > 0.5) this.icon('snow', x - 10, Y, 15, s.cold >= 1 && T % 0.6 < 0.3 ? RE : '#bfe0ff'); }
    if (!s.veh && !d.pop) return; c.strokeStyle = 'rgba(20,18,14,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X, y + H); c.lineTo(X, p.Y + 6); c.stroke();
  }
  edge(x, z, col, label, T) { const st = this.stage, c = this.c, [X, Y] = st.screen(x, 0, z), m = 92; if (X > m && X < st.w - m && Y > m && Y < st.h - m) { this.ring(x, z, 4 + (T % 1) * 8, col, 3); return; } const a = Math.atan2(Y - st.h / 2, X - st.w / 2), k = Math.min((st.w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (st.h / 2 - m - 30) / Math.abs(Math.sin(a) || 1e-6)), px = st.w / 2 + Math.cos(a) * k, py = st.h / 2 + Math.sin(a) * k; c.save(); c.translate(px, py); c.rotate(a); c.globalAlpha = 0.6 + 0.4 * Math.sin(T * 9); c.fillStyle = col; c.beginPath(); c.moveTo(20, 0); c.lineTo(-10, -15); c.lineTo(-3, 0); c.lineTo(-10, 15); c.fill(); c.restore(); if (label) this.text(label, px - Math.cos(a) * 34, py - Math.sin(a) * 30, 15, '#fff'); }
}
