// Modo automático: un estado mayor que agrupa escuadras en fuerzas, les da objetivos y los ejecuta por fases como en un manual de infantería:
// punto de reunión, base de fuego, flanqueo, asalto y consolidación. Tus órdenes siempre pesan más que las suyas.
import { HQ } from './map.js'; import { UNITS, POWERS, HQ_LEVELS } from './data.js'; import { isDeep } from './nav.js';
const rnd = Math.random, hyp = Math.hypot, TAU = Math.PI * 2, dist = (a, b) => hyp(a.x - b.x, a.z - b.z), ok = (m) => m.st === 'ok';
export const DOCTRINE = {
  def: { name: 'Defensiva', text: 'Dos de cada tres fuerzas guardan la base. Solo salen a lo cercano.', home: 0.68, att: 0.45, reach: 170, icon: 'shield' },
  eq: { name: 'Equilibrada', text: 'La mitad guarda la base y el resto toma sectores y escolta convoyes.', home: 0.42, att: 1, reach: 330, icon: 'flag' },
  of: { name: 'Ofensiva', text: 'Casi todo sale a por campamentos, túneles y nidos.', home: 0.18, att: 1.7, reach: 760, icon: 'attack' },
};
const POWER = { op: 6, mg: 5, sniper: 3, rifle: 5, gren: 4.5, at: 3, flame: 4, medic: 1.2, sap: 2.6, technical: 6, apc: 9, bradley: 14, tank: 20 }, BASE_FIRE = /^(mg|sniper|gren|at|technical|apc|bradley|tank)$/;
const PHASE = { reunir: 'Reunión', aprox: 'Aproximación', fuego: 'Base de fuego', asalto: 'Asalto', consolida: 'Consolida', repliegue: 'Repliegue', defensa: 'Defensa', escolta: 'Escolta', ronda: 'Patrulla' };
export const Mando = {
  initMando() { this.cmd = { on: false, doc: 'eq', buy: true }; this.forces = []; this.mT = 0; this.fN = 1; },
  /** Pone o quita el modo automático a unas escuadras. */
  setAuto(L, v = !L.every((s) => s.auto)) { L = L.filter((s) => !s.d.npc && !s.d.fixed); if (!L.length) return; for (const s of L) { s.auto = v; s.manT = 0; if (!v) this.release(s); } this.sfx('order', undefined, undefined, { v: 0.5 }); this.emit('auto', v, L); },
  setCmd(on = !this.cmd.on) { this.cmd.on = on; if (!on) for (const s of this.squads) if (!s.auto) this.release(s); this.sfx(on ? 'capture' : 'order', undefined, undefined, { v: 0.5 }); this.emit('cmd', on); },
  release(s) { if (!s.force) return; s.force.sq = s.force.sq.filter((q) => q !== s); s.force = null; s.duty = ''; s.pace = 1; },
  /** Una orden tuya aparta a la escuadra del plan durante medio minuto. */
  override(L) { for (const s of L) if (s.auto || this.cmd.on) { s.manT = this.t + 30; this.release(s); } },
  eligible(s) { return s.alive && !s.d.npc && !s.d.fixed && !s.d.civil && !s.d.arty && !s.d.air && !s.aboard && (s.auto || this.cmd.on) && this.t > (s.manT || 0); },
  fit(s) { return s.veh ? s.hp / s.maxHp : s.members.reduce((n, m) => n + (ok(m) ? Math.min(1, m.hp / m.maxHp) : 0), 0) / Math.max(1, s.d.n); },
  might(F) { return F.sq.reduce((n, s) => n + (POWER[s.type] || 3) * this.fit(s) * (1 + s.rank * 0.15) * this.mod.dmg, 0); },
  /** Fuerza enemiga alrededor de un punto, en la misma unidad. */
  menace(x, z, r) { let n = 0; this.near(x, z, r, (q) => { n += q.d.veh ? 7 : q.d.bandit ? 1.15 : q.d.heavy ? 6 : 0.24; }); return n; },
  // ---------- órdenes silenciosas ----------
  go(s, x, z, r = 3.5) { const e = s.hole?.then || s.path.at(-1) || s; if (hyp(e.x - x, e.z - z) < r) return; s.goBuilding = null; s.attack = null; s.goHeli = null; if (isDeep(z) !== isDeep(s.z)) { if (!this.orderHole([s], x, z).length) return; } if (s.garrison) this.leave(s); s.hole = null; this.move(s, x, z); },
  /** Sitio con buena vista del objetivo a cierta distancia, cerca del rumbo pedido. */
  overlook(o, a, R) { let b = null, bs = 1e9; for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) for (const k of [1, 0.82]) { const x = o.x + Math.sin(a + da) * R * k, z = o.z + Math.cos(a + da) * R * k; if (this.nav.isBlocked(x, z)) continue; const w = Math.abs(da) * 6 + (this.nav.los(x, z, o.x, o.z) ? 0 : 14) + this.menace(x, z, 9) * 4; if (w < bs) { bs = w; b = { x, z }; } } if (b) return b; const p = this.nav.free(o.x + Math.sin(a) * R, o.z + Math.cos(a) * R, 10); return { x: p[0], z: p[1] }; },
  // ---------- estado mayor ----------
  stepMando(dt) {
    if ((this.mT -= dt) > 0) return; this.mT = 0.8; const any = this.cmd.on || this.squads.some((s) => s.auto); if (!any && !this.forces.length) return; if (this.over || this.phase === 'intro') return;
    for (const F of this.forces) F.sq = F.sq.filter((s) => { if (this.eligible(s) && s.force === F) return true; if (s.force === F) this.release(s); return false; }); this.forces = this.forces.filter((F) => F.sq.length);
    for (const s of this.squads) if (!s.force && this.eligible(s)) { const F = this.forces.filter((f) => f.sq.length < 5 && !/asalto|fuego/.test(f.ph) && isDeep(f.x3 || 0) === isDeep(s.z) && f.sq.some((q) => dist(q, s) < 60)).sort((a, b) => a.sq.length - b.sq.length)[0]; if (F) { F.sq.push(s); s.force = F; } else { const f = { id: this.fN++, sq: [s], ph: 'reunir', t: 0, task: null, home: false }; s.force = f; this.forces.push(f); } }
    const D = DOCTRINE[this.cmd.doc]; if (this.cmd.on) { let n = 0; const tot = this.forces.length; [...this.forces].sort((a, b) => dist(a.sq[0], HQ) - dist(b.sq[0], HQ)).forEach((F) => { F.home = n < Math.round(tot * D.home) || (tot === 1 && this.cmd.doc === 'def'); if (F.home) n++; }); } else for (const F of this.forces) F.home = false;
    for (const F of this.forces) this.runForce(F, 0.8, D); this.autoGuns(); if (this.cmd.on && this.cmd.buy) this.autoBuy();
  },
  runForce(F, dt, D) {
    F.t += dt; F.x = F.sq.reduce((n, s) => n + s.x, 0) / F.sq.length; F.z = F.sq.reduce((n, s) => n + s.z, 0) / F.sq.length; F.x3 = F.z; F.fit = F.sq.reduce((n, s) => n + this.fit(s), 0) / F.sq.length; F.pw = this.might(F); F.hot = F.sq.some((s) => s.foe);
    if (F.fit < 0.45 && F.ph !== 'repliegue' && !(F.task?.k === 'base')) { const h = this.sectors.find((s) => s.id === 'hospital' && s.own); F.safe = h && dist(h, F) < dist(HQ, F) ? { x: h.x, z: h.z + 6 } : { x: HQ.x - 8, z: HQ.z + 13 }; this.phase1(F, 'repliegue'); this.emit('fall', F); for (const s of F.sq) if (s.foe?.k === 'gun' && s.smoke > 0) this.smokeOut(s, this.up(s)[0], (s.x + s.foe.x) / 2, (s.z + s.foe.z) / 2); }
    if (F.ph === 'repliegue') { F.sq.forEach((s, i) => { this.go(s, F.safe.x + (i % 3 - 1) * 5, F.safe.z + (i / 3 | 0) * 5); s.duty = 'Se repliega a curarse'; }); if (F.fit > 0.82 || F.t > 75) { F.task = null; this.phase1(F, 'reunir'); } return; }
    F.eval = (F.eval || 0) - dt; if (!F.task || this.done(F) || F.eval <= 0) { F.eval = 5; const T = this.choose1(F, D); if (!F.task || this.done(F) || (T && T.w > (F.task.w || 0) + 32 && T.key !== F.task.key)) { F.task = T; F.a = undefined; this.phase1(F, T.k === 'base' ? 'defensa' : T.k === 'convoy' ? 'escolta' : T.k === 'ronda' ? 'ronda' : dist(F, T) > 58 ? 'reunir' : 'aprox'); } else F.task.w = T && T.key === F.task.key ? T.w : F.task.w; }
    this[{ defensa: 'doDefend', escolta: 'doEscort', ronda: 'doPatrol' }[F.ph] || 'doAttack'](F, F.task);
  },
  phase1(F, ph) { F.ph = ph; F.t = 0; F.at = null; },
  label(F) { return `${PHASE[F.ph]}${F.task?.name ? ' · ' + F.task.name : ''}`; },
  done(F) { const T = F.task, r = T.ref; return T.k === 'sector' ? r.own && !(r.zeds > 1) && F.ph !== 'reunir' && r.p >= 1 : T.k === 'camp' || T.k === 'nest' ? !r.alive : T.k === 'net' ? r.cleared : T.k === 'hide' ? r.found : T.k === 'convoy' ? !this.convoy || this.convoy.over : T.k === 'help' ? !r.alive || r.members.every(ok) || F.t > 45 : T.k === 'base' ? !this.alarm1() && F.t > 12 && !(F.home || this.nextWave - this.t < 22) : T.k === 'ronda' ? F.t > 40 : false; },
  /** ¿Hay enemigos encima de la base? Devuelve su centro y su fuerza. */
  alarm1() { if (this.alT === this.t) return this.alV; this.alT = this.t; let x = 0, z = 0, n = 0; this.near(HQ.x, HQ.z, 74, (q) => { if (!q.hunt && !q.d.bandit) return; const w = q.d.heavy ? 6 : q.d.bandit ? 2 : 1; x += q.x * w; z += q.z * w; n += w; }); return (this.alV = n > 5 ? { x: x / n, z: z / n, n } : null); },
  choose1(F, D) {
    const L = [], add = (k, key, name, p, w, need = 0, ref = null) => { const d = dist(F, p); if (d > D.reach && !(k === 'convoy' || k === 'base')) return; if (need && F.pw < need) return; if (this.forces.some((o) => o !== F && o.task?.key === key && k !== 'base')) w -= 60; L.push({ k, key, name, x: p.x, z: p.z, ref, need, w: w - d * 0.11 }); }, A = this.alarm1(), deep = isDeep(F.z), near = dist(F, HQ) < 190, inf = F.sq.filter((s) => !s.veh).length;
    if (deep) { const n = this.netAt(F.x, F.z); if (n && !n.cleared) return { k: 'net', key: n.id, name: n.name, x: F.x, z: F.z, ref: n, w: 90 }; }
    if (A) add('base', 'base', 'la base', HQ, F.home ? 170 : near ? 120 + A.n * 0.5 : 60); else if (F.home || (this.cmd.on && this.nextWave - this.t < 22 && near)) add('base', 'base', 'la base', HQ, F.home ? 62 : 80);
    const C = this.convoy; if (C && !C.over) { const c = C.cars.find((s) => s.alive && !s.done); if (c) add('convoy', 'convoy', 'el convoy', c, C.hit ? 125 : F.home ? 20 : 66, 0, C); } for (const s of this.squads) if (!F.sq.includes(s) && !s.veh && !s.d.npc && s.members.some((m) => m.st === 'down') && !s.members.some(ok)) add('help', 'h' + s.id, 'compañeros caídos', s, 105, 0, s);
    if (!F.home) {
      for (const s of this.sectors) if (this.explored(s.x, s.z) || dist(s, HQ) < 190) { const m = this.menace(s.x, s.z, 26); if (!s.own) add('sector', s.id, s.name, s, 62 * D.att ** 0.4 + s.income * 5, 1 + m * 0.55, s); else if (s.zeds > 2 || s.p < 0.95) add('sector', s.id, s.name, s, 84, m * 0.4, s); }
      for (const h of this.hide) if (!h.found && this.explored(h.x, h.z)) add('hide', 'v' + h.i, 'supervivientes', h, 58, 2 + this.menace(h.x, h.z, 22) * 0.5, h); for (const c of this.camps) if (c.alive && c.seen) add('camp', c.name, c.name, c, 52 * D.att, 5 + this.menace(c.x, c.z, 34) * 0.95, c);
      for (const n of this.nests) if (n.alive && this.explored(n.x, n.z)) add('nest', 'n' + n.x, 'el nido', n, 44 * D.att, (n.mother ? 17 : 10) + this.menace(n.x, n.z, 30) * 0.4, n); for (const n of this.nets) if (!n.cleared && inf === F.sq.length && inf > 1) { const e = n.ends.find((q) => q.seen && !q.dead); if (e) add('net', n.id, n.name, e, 47 * D.att, 11, n); }
    }
    const O = this.sectors.filter((s) => s.own), p = O.length && !F.home ? O[(F.id + (this.t / 40 | 0)) % O.length] : HQ; add('ronda', 'r' + (this.t / 40 | 0), p.name || 'la base', p, 8); L.sort((a, b) => b.w - a.w); return L[0] || { k: 'ronda', key: 'r', name: 'la base', x: HQ.x, z: HQ.z, w: 0 };
  },
  // ---------- ataque por fases ----------
  doAttack(F, T) {
    const V = this.nav, S = F.sq, fire = S.filter((s) => BASE_FIRE.test(s.type)), as = S.filter((s) => !BASE_FIRE.test(s.type)); if (!as.length && fire.length > 1) as.push(fire.pop()); if (!fire.length && as.length > 1) fire.push(as.shift()); if (F.a === undefined) { const n = this.netAt(F.x, F.z); F.a = n ? 0 : Math.atan2(F.x - T.x, F.z - T.z); }
    const duty = (s, t) => { s.duty = t; }, all = (r) => S.every((s) => hyp(s.x - F.at.x, s.z - F.at.z) < r); if (T.k === 'net') return this.doNet(F, T, S, as, fire); if (T.k === 'hide' || T.k === 'help') { S.forEach((s, i) => { this.go(s, T.x + (i % 2 ? 4 : -4) * (i > 0 ? 1 : 0), T.z + i * 2); duty(s, T.k === 'hide' ? 'Busca supervivientes' : 'Acude al rescate'); }); return; }
    if (F.ph === 'reunir') { if (!F.at) { const d = dist(F, T), k = Math.min(1, 50 / d), p = V.free(T.x + (F.x - T.x) * k, T.z + (F.z - T.z) * k, 12, true); F.at = { x: p[0], z: p[1] }; } S.forEach((s, i) => { this.go(s, F.at.x + (i % 3 - 1) * 6, F.at.z + (i / 3 | 0) * 6, 6); const ahead = dist(F, F.at) - dist(s, F.at); s.pace = ahead > 20 ? 0.2 : ahead > 11 ? 0.6 : 1; duty(s, 'Marcha al punto de reunión'); }); if (all(17) || F.t > 110) { F.a = Math.atan2(F.x - T.x, F.z - T.z); this.phase1(F, 'aprox'); } return; }
    for (const s of S) s.pace = 1; const R = T.k === 'nest' ? 21 : 19;
    if (F.ph === 'aprox') { if (!F.at) { const sd = F.id & 1 ? 1 : -1; F.at = this.overlook(T, F.a, R); F.fl = this.overlook(T, F.a + sd * 1.25, R + 6); this.emit('plan', F); } fire.forEach((s, i) => { const l = (i - (fire.length - 1) / 2) * 6; this.go(s, F.at.x + Math.cos(F.a) * l, F.at.z - Math.sin(F.a) * l); duty(s, 'Ocupa la base de fuego'); }); as.forEach((s, i) => { const l = s.type === 'medic' ? 9 : i * 4; this.go(s, F.fl.x + Math.sin(F.a) * l, F.fl.z + Math.cos(F.a) * l); duty(s, s.type === 'medic' ? 'Detrás del asalto' : 'Rodea por el flanco'); }); const in1 = fire.every((s) => !s.path.length || dist(s, F.at) < 9), in2 = as.every((s) => !s.path.length || dist(s, F.fl) < 8); if ((in1 && in2) || F.t > 34) this.phase1(F, 'fuego'); return; }
    if (F.ph === 'fuego') { for (const s of fire) duty(s, 'Fija al enemigo con fuego'); for (const s of as) duty(s, 'Espera la señal de asalto'); const m = this.menace(T.x, T.z, 20); F.m0 ??= m; if (this.cmd.on && m > 4 && this.powers.mortar <= 0 && !S.some((s) => dist(s, T) < 14)) this.power('mortar', T.x, T.z); if (F.t > (m > 1 ? 7 : 1.5) && (m < F.m0 * 0.7 || F.t > 13)) { F.m0 = undefined; this.say(as[0]?.members[0], '¡Asalto, asalto!'); this.phase1(F, 'asalto'); } return; }
    if (F.ph === 'asalto') { as.forEach((s, i) => { const b = s.type === 'medic' ? 9 : 0; if (T.k === 'nest' && !b) { if (s.attack !== T.ref) { s.path = V.path(s.x, s.z, T.x, T.z, s.veh); s.state = 'move'; s.attack = T.ref; } } else this.go(s, T.x + Math.sin(F.a + 1.2) * b + (i % 2 ? 3 : -3), T.z + Math.cos(F.a + 1.2) * b); duty(s, b ? 'Sigue al asalto' : 'Asalta el objetivo'); }); for (const s of fire) duty(s, 'Traslada el fuego'); if (as.some((s) => dist(s, T) < 9) && (T.k !== 'nest') && F.t > 4) this.phase1(F, 'consolida'); else if (F.t > 40) this.phase1(F, T.k === 'nest' ? 'aprox' : 'consolida'); return; }
    if (F.ph === 'consolida') { S.forEach((s, i) => { const a = i / S.length * TAU + F.a, r = Math.min(8, S.length * 2); this.go(s, T.x + Math.sin(a) * r, T.z + Math.cos(a) * r); duty(s, 'Asegura la posición'); }); if (F.t > 38) this.phase1(F, 'aprox'); }
  },
  /** Bajo tierra: se avanza sala por sala, con los asaltantes delante y el resto cubriendo. */
  doNet(F, T, S, as, fire) {
    const n = T.ref, inn = S.filter((s) => isDeep(s.z)); if (inn.length < S.length) { const e = n.ends.filter((q) => q.seen && !q.dead).sort((a, b) => dist(a, F.t < 1 ? F : S[0]) - dist(b, S[0]))[0]; if (!e) { F.task = null; return; } F.ph = 'aprox'; for (const s of S) if (!isDeep(s.z)) { this.go(s, e.ux, e.uz); s.duty = 'Baja al túnel'; } return; } F.ph = 'asalto'; F.done ||= new Set();
    const far = (q) => !F.done.has(q), R = n.rooms; if (F.room && S.some((s) => dist(s, F.room) < 7) && this.menace(F.room.x, F.room.z, 13) < 0.3) { F.done.add(F.room); F.room = null; } if (!F.room) { const L = R.filter(far).sort((a, b) => dist(a, F) - dist(b, F)); if (!L.length) F.done.clear(); F.room = L[0] || R[0]; } const Q = F.room; as.forEach((s, i) => { this.go(s, Q.x + (i % 2 ? 2 : -2), Q.z); s.duty = 'Despeja sala por sala'; }); const lead = as[0] || S[0]; fire.forEach((s) => { if (dist(s, lead) > 11) this.go(s, lead.x, lead.z, 6); s.duty = 'Cubre el pasillo'; });
  },
  // ---------- defensa, escolta y patrulla ----------
  doDefend(F) {
    const A = this.alarm1(), D = this.forces.filter((f) => f.ph === 'defensa'), k = D.indexOf(F); let a = A ? Math.atan2(A.x - HQ.x, A.z - HQ.z) : (F.ang ??= k / Math.max(1, D.length) * TAU + 0.6); if (A) { F.ang = a; if (D.length > 1) a += (k - (D.length - 1) / 2) * 0.55; }
    F.sq.forEach((s, i) => { const l = (i - (F.sq.length - 1) / 2) * 0.32, back = s.type === 'medic' || s.type === 'sniper' || s.type === 'gren' ? 13 : 0, R = (A ? 25 : 21) - back, p = this.nav.free(HQ.x + Math.sin(a + l) * R, HQ.z + Math.cos(a + l) * R, 6, s.veh); if (!s.garrison) this.go(s, p[0], p[1], 7); s.duty = A ? (back ? 'Apoya desde atrás' : 'Contiene el asalto') : 'Guarda su sector'; }); if (this.cmd.on && A && A.n > 16 && this.powers.mortar <= 0 && hyp(A.x - HQ.x, A.z - HQ.z) > 24 && !this.squads.some((s) => hyp(s.x - A.x, s.z - A.z) < 12)) this.power('mortar', A.x, A.z);
  },
  doEscort(F, T) { const C = T.ref, c = C.cars?.find((s) => s.alive && !s.done); if (!c) { F.task = null; return; } T.x = c.x; T.z = c.z; const p = c.path[0], a = p ? Math.atan2(p.x - c.x, p.z - c.z) : c.yaw; F.sq.forEach((s, i) => { const f = i % 2 ? -12 : 15, l = i % 2 ? -7 : 7; this.go(s, c.x + Math.sin(a) * f + Math.cos(a) * l, c.z + Math.cos(a) * f - Math.sin(a) * l, 11); s.duty = i % 2 ? 'Cubre la retaguardia' : 'Abre la marcha'; }); },
  doPatrol(F, T) { if (!F.at || F.t > 18) { const a = rnd() * TAU, p = this.nav.free(T.x + Math.sin(a) * 17, T.z + Math.cos(a) * 17, 8, true), t = F.t; F.at = { x: p[0], z: p[1] }; F.t = Math.max(0.1, t > 18 ? 0.1 : t); } F.sq.forEach((s, i) => { this.go(s, F.at.x + (i % 2 ? 5 : -5), F.at.z + (i >> 1) * 5, 5); s.duty = 'Patrulla'; }); },
  // ---------- artillería y reclutas ----------
  autoGuns() {
    this.agT = (this.agT || 0) + 1; if (this.agT % 3) return; const G = this.squads.filter((s) => s.alive && s.d.arty && (s.auto || this.cmd.on) && this.t > (s.manT || 0) && s.reload <= 0 && s.state !== 'deploy'); if (!G.length) return; const H = this.zeds.filter((q) => !q.dead && (q.hunt || q.d.bandit) && !isDeep(q.z)); if (!H.length) return;
    for (const s of G) { const need = s.d.arty === 'missile' ? 42 : s.d.arty === 'gun' ? 6 : 13, r = s.d.blast * this.mod.blast + 4; let b = null, bn = need; for (let i = 0; i < 26; i++) { const q = H[rnd() * H.length | 0], d = dist(q, s); if (d < s.d.min || d > s.d.range || !this.explored(q.x, q.z)) continue; const n = this.count(q.x, q.z, r); if (n > bn && !this.squads.some((o) => !(o.alt > 2) && dist(o, q) < r + 5) && dist(q, HQ) > r + 13) { bn = n; b = q; } } if (b && this.fire(s, b.x + (b.dx || 0) * 3, b.z + (b.dz || 0) * 3)) return; }
  },
  autoBuy() {
    this.abT = (this.abT || 0) - 0.8; if (this.abT > 0 || this.queue.length > 1) return; this.abT = 2.4; const l = HQ_LEVELS[this.hq.level]; if (l && this.supply > l.cost + 160) return this.upgradeHQ(); const want = { rifle: 3, mg: 2.4, medic: 1.3, sap: 0.9, op: 1.4, sniper: 0.8, gren: 0.9, at: 0.7, flame: 0.5, technical: 1, apc: 1, bradley: 0.9, tank: 0.8, mlrs: 0.6 }, n = (t) => this.squads.filter((s) => s.type === t).length + this.queue.filter((q) => q.type === t).length;
    let b = null, bs = 1e9; for (const t in want) { const d = UNITS[t]; if (!d || !this.unlocked(d) || this.pop + d.pop > this.popCap) continue; const w = (n(t) + 0.5) / want[t]; if (w < bs) { bs = w; b = t; } } if (b && this.supply >= this.cost(b) + 40) this.recruit(b);
  },
};
export { POWERS };
