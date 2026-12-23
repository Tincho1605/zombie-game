// Entrada: ratón y teclado. Selección, órdenes, puntería y cámara.
import { POWERS, UNITS } from '../game/data.js'; import { HQ } from '../game/map.js';
export class Control {
  constructor(el, stage, overlay) {
    this.el = el; this.stage = stage; this.ov = overlay; this.sel = []; this.mode = null; this.box = null; this.keys = new Set(); this.cur = { x: innerWidth / 2, y: innerHeight / 2, on: false }; this.p = new Map(); this.artyMove = false; this.on = {}; this.enabled = false; this.groups = {};
    el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => { this.p.delete(e.pointerId); this.box = null; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.enabled) return; this.follow = null; const g = stage.ground(e.clientX, e.clientY), z0 = stage.zoomGoal; stage.zoomGoal *= Math.exp(Math.sign(e.deltaY) * 0.13); stage.zoomGoal = Math.max(stage.minZoom, Math.min(stage.maxZoom, stage.zoomGoal)); const k = 1 - stage.zoomGoal / z0; stage.goal.x += (g.x - stage.goal.x) * k; stage.goal.z += (g.z - stage.goal.z) * k; }, { passive: false });
    addEventListener('keydown', (e) => { if (!this.enabled || e.repeat) return; const k = e.key.toLowerCase(); this.keys.add(k); if (e.ctrlKey || e.metaKey) { if (/^[1-9]$/.test(k)) { e.preventDefault(); this.groups[k] = [...this.sel]; } return; } this.key(k, e); }); addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
  }
  /** Suelta la cámara del misil; con back vuelve a donde estaba el jugador. */
  release(back) { const f = this.follow; if (!f || f.mode === 'back') return; if (back && !f.stay && f.mode !== 'wait') f.back(); else this.follow = null; }
  bind(g) { this.follow = null; this.g = g; this.sel = []; this.mode = null; }
  fire(k, ...a) { this.on[k]?.(...a); }
  key(k, e) {
    if (this.follow && this.follow.mode !== 'wait') { if (k === 'escape') return this.release(true); this.release(!/^([wasdhvrm ]|arrow.*)$/.test(k)); }
    if (k === 'escape') { if (this.on.esc?.()) return; if (this.mode) this.setMode(null); else if (this.sel.length) this.select([]); else this.fire('pause'); } else if (k === 'p') this.fire('pause'); else if (k === 'e') this.all(); else if (k === 'z') this.setMode('mortar'); else if (k === 'x') this.setMode('air'); else if (k === 'c') this.setMode('turret'); else if (k === 'tab') { e.preventDefault(); this.fire('tab'); } else if (k === 'g') this.g.lift(this.sel); else if (k === 'b') this.setMode('wall'); else if (k === 'n') this.fire('factory'); else if (k === 'r') this.g.setRally(this.stage.target.x, this.stage.target.z); else if (k === 'h') this.stage.look(HQ.x - 6, HQ.z - 6); else if (k === ' ') { e.preventDefault(); this.stage.look(this.g.lastAlert.x, this.g.lastAlert.z); } else if (k === 'f') this.artyMove = !this.artyMove; else if (k === 'v') this.convoy(); else if (k === 'm') this.fire('map'); else if (/^[1-9]$/.test(k)) { if (e.shiftKey || this.groups[k]) this.select((this.groups[k] || []).filter((s) => s.alive && !s.aboard)); else this.fire('recruit', +k - 1); }
  }
  /** V: pide un convoy o, si ya viene uno, lleva la cámara hasta él. */
  convoy() { const C = this.g.convoy, l = C && C.cars.filter((s) => s.alive && !s.done); if (l?.length) { const s = l.find((q) => q.hurt > 0) || l[0]; this.stage.look(s.x, s.z); } else this.g.callConvoy(); }
  setMode(m) { if (m && UNITS[m]?.fixed && !this.g.unlocked(UNITS[m])) return this.g.emit('deny', `Captura antes: ${this.g.sectors.find((s) => s.id === UNITS[m].req).name}`); if (m && POWERS[m]) { const p = POWERS[m]; if (!this.g.has(p.req)) return this.g.emit('deny', `Captura antes: ${this.g.sectors.find((s) => s.id === p.req).name}`); if (this.g.powers[m] > 0) return this.g.emit('deny', 'Todavía recargando'); } this.mode = this.mode === m ? null : m; this.fire('mode', this.mode); }
  select(l) { for (const s of this.sel) s.sel = false; this.sel = l; for (const s of l) s.sel = true; this.artyMove = false; this.fire('select', l); if (l.length) this.g.sfx('select', undefined, undefined, { v: 0.35 }); }
  all() { this.select(this.g.squads.filter((s) => !s.d.arty && !s.d.fixed && !s.d.npc)); }
  get arty() { return this.sel.length && this.sel.every((s) => s.d.arty) ? this.sel : null; }
  /** Trazado de muralla: desde donde se pulsó hasta el cursor. */
  plan(g) { if (!this.cur.on || !this.enabled) return []; const p = [...this.p.values()].find((q) => q.b === 0), b = this.stage.ground(this.cur.x, this.cur.y), a = p ? this.stage.ground(p.sx, p.sy) : b; return g.wallPlan(a, b); }
  depAt(x, y) { const w = this.stage.ground(x, y); return this.g?.deps?.find((d) => d.state === 'free' && d.seen && Math.hypot(d.x - w.x, d.z - w.z) < 7) || null; }
  /** Qué se está apuntando ahora mismo (para dibujar la retícula). */
  aim(g) {
    if (!this.enabled) return null; const w = this.stage.ground(this.cur.x, this.cur.y); const show = this.cur.on;
    if (UNITS[this.mode]?.fixed) { const u = UNITS[this.mode], mine = this.mode === 'claymore', ok = mine ? g.canMinefield(w.x, w.z) : g.canPlace(w.x, w.z); return show ? { x: w.x, z: w.z, r: mine ? 3.1 : u.radius + 0.4, ok, label: ok ? `COLOCAR ${u.name.toUpperCase()} · ${g.cost(this.mode)}` : 'NO SE PUEDE AQUÍ' } : null; }
    if (this.mode && POWERS[this.mode]) { const p = POWERS[this.mode], r = p.radius * g.mod.blast; return show ? { x: w.x, z: w.z, r, ok: true, count: g.count(w.x, w.z, r), label: p.name.toUpperCase() } : null; }
    const A = this.arty; if (!A || this.artyMove) return null; const u = A.find((s) => s.reload <= 0 && s.state !== 'deploy') || A[0]; const st = g.aim(u, w.x, w.z), r = (u.d.blast * g.mod.blast) + u.d.spread * (u.d.shots > 1 ? 0.8 : 0), n = u.d.arty === 'gun' ? u.d.shots + (g.mod.rockets ? 2 : 0) : u.d.shots > 1 ? u.d.shots + g.mod.rockets : 1;
    return { unit: u, ...(show ? { x: w.x, z: w.z } : {}), r, ok: st === 'ok', count: g.count(w.x, w.z, r), label: st === 'ok' ? (u.d.shots > 1 ? `DISPERSIÓN ${u.d.spread} m · ${n} ${u.d.arty === 'gun' ? 'PROYECTILES' : 'COHETES'}` : `RADIO ${Math.round(r)} m · 1 MISIL`) : { close: 'DEMASIADO CERCA', far: 'FUERA DE ALCANCE', reload: `RECARGANDO ${Math.ceil(u.reload)} s`, busy: 'DISPARANDO' }[st] };
  }
  pickUnit(x, y) { for (const p of [...this.ov.plates].reverse()) if (!p.s.d.npc && x > p.x0 - 4 && x < p.x1 + 4 && y > p.y0 - 5 && y < p.y1 + 5) return p.s; const w = this.stage.ground(x, y); let b = null, bd = 3; const px = this.stage.h / (2 * this.stage.zoom); for (const s of this.g.squads) if (s.d.air) { const [X, Y] = this.stage.screen(s.x, s.alt + 2, s.z), d = Math.hypot(X - x, Y - y) / px; if (d < 3.6 && d - 1 < bd) { bd = d - 1; b = s; } } for (const s of this.g.squads) { if (s.garrison || s.d.npc || s.d.air) continue; const d = Math.hypot(s.x - w.x, s.z - w.z) - (s.veh ? s.d.radius * 0.6 : 0.6); if (d < bd) { bd = d; b = s; } } return b; }
  down(e) { this.cur = { x: e.clientX, y: e.clientY, on: true }; if (!this.enabled) return; if (this.follow && !/wait|back/.test(this.follow.mode)) { this.release(e.button === 0); if (e.button === 0) return; } this.p.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, t: performance.now(), drag: false }); }
  move(e) {
    this.cur = { x: e.clientX, y: e.clientY, on: e.target === this.el || this.p.has(e.pointerId) }; const p = this.p.get(e.pointerId); if (!p || !this.enabled) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.drag && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) p.drag = true;
    if (p.drag) { if (p.b === 0 && !this.mode) this.box = { x0: Math.min(p.sx, e.clientX), y0: Math.min(p.sy, e.clientY), x1: Math.max(p.sx, e.clientX), y1: Math.max(p.sy, e.clientY) }; else if (p.b === 1 || p.b === 2) this.pan(dx, dy); } p.x = e.clientX; p.y = e.clientY;
  }
  pan(dx, dy) { const k = 2 * this.stage.zoom / this.stage.h, a = -dx * k, b = -dy * k / Math.sin(42 * Math.PI / 180), s = Math.SQRT1_2; this.stage.goal.x += (a + b) * s; this.stage.goal.z += (-a + b) * s; this.stage.target.x += (a + b) * s; this.stage.target.z += (-a + b) * s; }
  up(e) {
    const p = this.p.get(e.pointerId); this.p.delete(e.pointerId); if (!p || !this.enabled) return; const g = this.g;
    if (this.box) { const b = this.box; this.box = null; const l = this.ov.plates.filter((q) => { if (q.s.d.npc) return false; const [x, y] = this.stage.screen(q.s.x, q.s.garrison ? q.s.garrison.h : (q.s.alt || 0) + 0.5, q.s.z); return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1; }).map((q) => q.s); const mv = l.filter((s) => !s.d.arty && !s.d.fixed); this.select(mv.length ? mv : l); return; }
    if (this.mode === 'wall' && p.b === 0) { if (g.buildWall(this.stage.ground(p.sx, p.sy), this.stage.ground(e.clientX, e.clientY)) && !e.shiftKey) this.setMode(null); return; }
    if (p.drag && !(p.b === 0 && this.mode)) return; const w = this.stage.ground(e.clientX, e.clientY);
    if (p.b === 2) { if (this.mode) return this.setMode(null); if (this.sel.length) this.command(w.x, w.z, e.clientX, e.clientY); return; } if (p.b === 1) return;
    if (UNITS[this.mode]?.fixed) { if (g.place(w.x, w.z, this.mode) && !e.shiftKey) this.setMode(null); return; } if (this.mode && POWERS[this.mode]) { if (g.power(this.mode, w.x, w.z)) this.setMode(null); return; }
    const u = this.pickUnit(e.clientX, e.clientY), now = performance.now();
    if (u) { if (this.last === u && now - this.lastT < 380) this.select(this.ov.plates.map((q) => q.s).filter((s) => s.type === u.type)); else if (e.shiftKey) this.select(this.sel.includes(u) ? this.sel.filter((s) => s !== u) : [...this.sel, u]); else this.select([u]); this.last = u; this.lastT = now; return; }
    const A = this.arty; if (A && !this.artyMove) { const r = A.map((s) => [s, g.aim(s, w.x, w.z)]), ok = r.filter((q) => q[1] === 'ok'); if (ok.length) { ok.forEach(([s]) => g.fire(s, w.x, w.z)); this.ov.ping(w.x, w.z, 'attack'); } else g.emit('deny', { close: 'Demasiado cerca', far: 'Fuera de alcance', reload: 'Recargando', busy: 'Ya está disparando' }[r[0][1]]); return; }
    const D = this.depAt(e.clientX, e.clientY); if (D) { if (g.sendMiners(D)) this.ov.ping(D.x, D.z, 'move'); return; }
    if (!e.shiftKey) this.select([]);
  }
  command(x, z, X, Y) { if (X !== undefined && this.sel.some((s) => !s.veh)) { const u = this.pickUnit(X, Y); if (u?.d.cap && u.alive) { x = u.x; z = u.z; } } const k = this.g.order(this.sel, x, z); if (k) this.ov.ping(x, z, k); }
  update(dt) { if (!this.enabled) return; this.hoverDep = this.cur.on && !this.mode ? this.depAt(this.cur.x, this.cur.y) : null; const K = this.keys, v = this.stage.zoom * 1.5 * dt; let a = 0, b = 0; if (K.has('a') || K.has('arrowleft')) a -= 1; if (K.has('d') || K.has('arrowright')) a += 1; if (K.has('w') || K.has('arrowup')) b -= 1; if (K.has('s') || K.has('arrowdown')) b += 1; if (!this.follow && this.cur.edge !== false && document.hasFocus() && this.cur.on && !this.p.size) { const m = 5; if (this.cur.x < m) a -= 1; if (this.cur.x > innerWidth - m) a += 1; if (this.cur.y < m) b -= 1; if (this.cur.y > innerHeight - m) b += 1; } if (a || b) { const s = Math.SQRT1_2 * v; this.stage.goal.x += (a + b * 1.35) * s; this.stage.goal.z += (-a + b * 1.35) * s; } this.sel = this.sel.filter((s) => s.alive && !s.aboard); }
}
