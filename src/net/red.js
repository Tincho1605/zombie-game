// Cooperativo de 2 a 8 personas. Todos los ordenadores simulan la misma partida, paso a paso y con la misma semilla; por la red solo viajan
// las órdenes de cada uno. El anfitrión las reúne en turnos y los demás ejecutan esos turnos en el mismo orden: así caben mil infectados en
// una conexión normal. De vez en cuando se comparan huellas y, si algo no cuadra, todos vuelven a cargar la copia del anfitrión.
import { paso } from '../game/azar.js'; import { copia } from '../game/savegame.js'; import { Canal, MOTIVOS } from './canal.js'; import { envuelve, ejecuta } from './orden.js'; import { huella } from './huella.js';
export const PASO = 1 / 30, POR = 2; const HUELLA = 60, hyp = Math.hypot, r3 = (v) => Math.round(v * 1000) / 1000, cl = (v, a, b) => Math.max(a, Math.min(b, v)), CALLA = new Set(['deny', 'order', 'stance', 'auto', 'cmd']);
export const COLOR_J = ['#ffb347', '#6ec6ff', '#a5e65a', '#ff8fb8', '#c9a2ff', '#ffe066', '#5fe0c8', '#ff7a5c'];
const quieto = () => ({ x: 0, z: 0, a: 0, d: 0, f: 0, ap: 0, co: 0, si: 0 });
export class Red {
  constructor(app, yo) {
    this.app = app; this.quien = yo; this.jug = new Map(); this.estado = 'sala'; this.op = { modo: 'horda', diff: app.save.diff || 'normal', via: 'heli', sitio: 'pueblo', ritmo: 'normal', seguir: false }; this.id = 0; this.ac = 0; this.alfa = 1; this.cola = new Map(); this.T = 0; this.sub = 0; this.pend = []; this.entra = []; this.huellas = new Map(); this.aqui = quieto(); this.of = { x: 0, z: 0 }; this.fallos = 0; this.listos = new Set(); this.resync = -99; this.cam = null;
    this.c = new Canal({ llega: () => {}, sale: (n) => this.sale(n), dato: (n, o) => this.dato(n, o), fin: (p) => this.fin(p) });
  }
  get n() { return this.c.n; }
  get host() { return this.c.anfitrion; }
  get lista() { return [...this.jug.values()].sort((a, b) => a.n - b.n); }
  de(n) { return this.jug.get(n); }
  async conecta(url, version, cod) { const c = await this.c.conecta(url, version, cod); if (this.host) this.jug.set(0, { ...this.quien, n: 0 }); else this.c.manda(0, { k: 'hola', ...this.quien }); this.app.pintaSala?.(); return c; }
  // ---------- sala ----------
  avisa() { if (this.host) this.c.manda(255, { k: 'sala', jug: this.lista, op: this.op }); this.app.pintaSala?.(); }
  cambia(o) { Object.assign(this.op, o); this.avisa(); }
  mia(F) { this.quien.ficha = F; if (this.host) { this.de(0).ficha = F; this.avisa(); } else this.c.manda(0, { k: 'ficha', F }); }
  charla(t) { t = String(t).trim().slice(0, 160); if (!t) return; if (this.host) this.dice(0, t); else this.c.manda(0, { k: 'chat', t }); }
  dice(n, t) { this.c.manda(255, { k: 'chat', n, t }); this.app.oyeChat?.(n, t); }
  nota(t) { this.c.manda(255, { k: 'chat', n: -1, t }); this.app.oyeChat?.(-1, t); }
  marca(x, z) { x = Math.round(x); z = Math.round(z); if (this.host) this.senala(0, x, z); else this.c.manda(0, { k: 'mira', x, z }); }
  senala(n, x, z) { this.c.manda(255, { k: 'mira', n, x, z }); this.app.oyeMarca?.(n, x, z); }
  dato(n, o) {
    if (!this.host) {
      if (o.k === 't') { if (o.id === this.id) { this.cola.set(o.T, o); this.ultimo = Math.max(this.ultimo || 0, o.T); } } else if (o.k === 'sala') { this.jug = new Map(o.jug.map((q) => [q.n, q])); this.op = o.op; if (this.estado === 'juego' && !o.sigue) { /* solo cambia la lista */ } this.app.pintaSala?.(); }
      else if (o.k === 'empieza') this.monta(o); else if (o.k === 'chat') this.app.oyeChat?.(o.n, o.t); else if (o.k === 'mira') this.app.oyeMarca?.(o.n, o.x, o.z); else if (o.k === 'vuelta') this.aSala(); return;
    }
    if (o.k === 'hola') return this.hola(n, o); const q = this.de(n); if (!q) return;
    if (o.k === 'o') { if ((q.or = (q.or || 0) + 1) < 60 && typeof o.o === 'string') this.pend.push([n, o.o, o.a]); } else if (o.k === 'i') { if (Array.isArray(o.i)) this.entra[n] = o.i.map(Number); if (Array.isArray(o.v)) { (this.vis ||= [])[n] = o.v.map(Number); } } else if (o.k === 'ficha') { q.ficha = o.F; this.avisa(); } else if (o.k === 'listo') { if (o.id === this.id) this.listos.add(n); } else if (o.k === 'chat') this.dice(n, String(o.t).slice(0, 160)); else if (o.k === 'mira') this.senala(n, +o.x || 0, +o.z || 0);
    else if (o.k === 'falta') this.repite(n, o); else if (o.k === 'va') { q.va = o.T; q.lag = Math.max(0, this.T - o.T); } else if (o.k === 'h' && o.id === this.id) { const h = this.huellas.get(o.T); if (h !== undefined && h !== o.h) { this.fallos++; this.descuadre(o.T, n); } }
  }
  hola(n, o) {
    const usado = new Set(this.lista.map((q) => q.color)); let c = o.color | 0; if (usado.has(c)) c = COLOR_J.findIndex((_, i) => !usado.has(i)); let pid = String(o.pid || '').slice(0, 24) || 'n' + n; if (this.lista.some((q) => q.pid === pid)) pid += '-' + n; this.jug.set(n, { n, nombre: String(o.nombre || 'Jugador').slice(0, 16), color: Math.max(0, c), pid, ficha: o.ficha }); this.c.dentro.add(n); this.avisa(); this.app.audio?.play('tick');
    if (this.estado !== 'sala') { this.nota(`${this.de(n).nombre} se une a la partida`); this.porEntrar = true; }
  }
  sale(n) { const q = this.de(n); this.c.dentro.delete(n); this.listos.delete(n); if (!q) return; this.jug.delete(n); if (this.estado !== 'sala') this.pend.push([-1, 'saleJug', [n]]); this.avisa(); if (this.estado !== 'sala') this.nota(`${q.nombre} se ha ido`); }
  fin(por) { this.cierra(); this.app.finRed?.(MOTIVOS[por] || MOTIVOS.corte); }
  cierra() { if (this.muerta) return; this.muerta = true; this.c.cierra(); this.reloj?.terminate(); if (this.app.red === this) this.app.red = null; }
  /** Vuelve con todos a la sala para empezar otra. */
  aSala() { this.deshace(); if (this.host) this.c.manda(255, { k: 'vuelta' }); this.estado = 'sala'; this.g = null; this.id++; this.app.vuelveSala?.(); }
  // ---------- comenzar ----------
  /** El anfitrión arranca la partida, nueva o desde una copia. */
  empieza(sv, nota) { const m = JSON.parse(JSON.stringify({ k: 'empieza', id: this.id + 1, seed: Math.random() * 2 ** 31 | 0, op: { ...this.op, perks: this.app.save.perks || {} }, jug: this.lista.map(({ n, nombre, color, pid, ficha }) => ({ n, nombre, color, pid, ficha })), sv: sv || null, nota: nota || '' })); this.listos.clear(); this.c.manda(255, m); this.porEntrar = false; this.monta(m); }
  monta(m) {
    this.deshace(); this.id = m.id; this.estado = 'carga'; this.libro = new Map(); this.cola.clear(); this.ultimo = 0; this.T = 0; this.sub = 0; this.ac = 0; this.pend = []; this.entra = []; this.vis = []; this.huellas.clear(); this.g = null; this.op = { ...m.op }; this.desde = performance.now(); this.app.cargaRed?.(m.nota); this.fondo();
    setTimeout(() => { if (this.muerta || this.id !== m.id) return; try { this.app.abreRed(this, m); } catch (e) { console.error(e); return this.fin('corte'); } if (this.host) { this.listos.add(0); this.estado = 'espera'; } else { this.estado = 'juego'; this.c.manda(0, { k: 'listo', id: m.id }); } }, 60);
  }
  /** Conecta una partida recién creada con la red: órdenes por turno y avisos ajenos en silencio. */
  ata(g) { this.g = g; g.yoN = this.n; const e = g.emit, s = g.sfx; g.emit = (k, ...a) => { if (this.ajeno && CALLA.has(k)) return; e.call(g, k, ...a); }; g.sfx = (n, x, z, o) => { if (this.ajeno && x === undefined) return; s.call(g, n, x, z, o); }; envuelve(g, (k, a) => this.pide(k, a)); }
  pide(k, a) { if (this.estado !== 'juego') return; if (this.host) this.pend.push([0, k, a]); else this.c.manda(0, { k: 'o', o: k, a }); }
  // ---------- turnos ----------
  /** Junta lo que ha llegado desde el turno anterior y lo reparte. */
  emite() {
    const t = { k: 't', id: this.id, T: this.T }; if (this.pend.length) t.c = this.pend.splice(0); const I = [], V = []; this.entra.forEach((i, n) => { if (i) I.push([n, ...i]); }); this.entra.length = 0; (this.vis || []).forEach((v, n) => { if (v) V.push([n, ...v]); }); this.vis = []; if (I.length) t.i = I; if (V.length) t.v = V; for (const q of this.jug.values()) q.or = 0;
    const s = JSON.stringify(t); this.c.manda(255, t); this.libro.set(this.T, s); this.libro.delete(this.T - 900); return JSON.parse(s);
  }
  aplica(t) {
    const g = this.g; for (const [n, x, z, a, d, b] of t.i || []) g.ins[n] = { x: cl(x || 0, -1, 1), z: cl(z || 0, -1, 1), a: a || 0, d: d || 0, f: b & 1, ap: b >> 1 & 1, co: b >> 2 & 1, si: b >> 3 & 1 }; for (const [n, x, z, r] of t.v || []) g.vistas[n] = { x, z, r: Math.min(90, r || 40) };
    for (const [n, k, a] of t.c || []) { g.quien = Math.max(0, n); this.ajeno = n !== this.n; try { if (n < 0) { if (k === 'saleJug') g.saleJug(a[0]); } else ejecuta(g, n, k, a); } catch (e) { console.error('orden', k, e); } this.ajeno = false; g.quien = 0; }
  }
  tic(t) {
    const g = this.g; this.recuerda(); paso(true, () => { if (t) this.aplica(t); if (g.vida) for (const j of g.jug) { if (!j.vivo) continue; const i = g.ins[j.n]; if (i) Object.assign(j.in, i); g.vistas[j.n] = { x: j.m.x, z: j.m.z, r: 36 }; } else g.ofrece(); g.step(PASO); });
  }
  avanza(dt) {
    if (this.estado === 'espera') { const faltan = this.lista.filter((q) => !this.listos.has(q.n)); if (!faltan.length || performance.now() - this.desde > 60000) { this.estado = 'juego'; this.app.listaRed?.(); } else return; }
    if (this.estado !== 'juego' || !this.g) return; this.deshace(); this.manda(dt); const ini = performance.now(); let hechos = 0;
    if (this.host) { const peor = this.lista.reduce((m, q) => (q.n && !q.lento && q.va !== undefined ? Math.max(m, this.T - q.va) : m), 0); this.freno = peor > 90 ? 0 : peor > 45 ? 0.6 : 1; if (this.freno === 0) { if ((this.parado = (this.parado || 0) + dt) > 20) { for (const q of this.lista) if (this.T - (q.va ?? this.T) > 90) q.lento = true; this.parado = 0; } } else this.parado = 0; this.ac = Math.min(this.ac + dt * this.freno, PASO * 5); }
    else { const c = this.cola.size, meta = 1.2 + (this.vaiven || 0); this.ac += dt * (c > 30 ? 8 : cl(1 + (c - meta) * 0.07, 0.9, 2.5)); }
    while (this.ac >= PASO && performance.now() - ini < (this.host ? 40 : 28)) {
      let t = null; if (this.sub === 0) { if (this.host) t = this.emite(); else { t = this.cola.get(this.T); if (!t) { this.ac = Math.min(this.ac, PASO); this.hueco = (this.hueco || 0) + dt; this.reclama(dt); if (hechos === 0 && this.hueco < 1) this.vaiven = Math.min(4, (this.vaiven || 0) + 0.15); break; } this.cola.delete(this.T); this.hueco = this.recT = 0; this.vaiven = Math.max(0, (this.vaiven || 0) - 0.0015); } }
      this.tic(t); hechos++; this.ac -= PASO; if (++this.sub === POR) { this.sub = 0; this.T++; this.cierraTurno(); if (this.id && this.estado !== 'juego') return; }
    }
    if (!this.host && this.ac > PASO * 30) this.ac = PASO * 30; this.alfa = cl(this.ac / PASO, 0, 1);
  }
  cierraTurno() {
    const T = this.T; if (T % HUELLA === 0) { const h = huella(this.g); if (this.host) { this.huellas.set(T, h); this.huellas.delete(T - HUELLA * 40); } else this.c.manda(0, { k: 'h', id: this.id, T, h }); } if (!this.host && T % 15 === 0) this.c.manda(0, { k: 'va', T });
    if (this.host && this.porEntrar && T % 15 === 0 && this.copiable()) { const g = this.g; this.empieza(g.phase === 'intro' ? null : this.saca(), 'Entra gente nueva'); }
  }
  /** Si se pierde un turno (por ejemplo, al cortarse la vía directa) se vuelve a pedir. */
  reclama(dt) { if (this.hueco < (this.ultimo > this.T ? 0.3 : 3) || (this.recT = (this.recT || 0) - dt) > 0) return; this.recT = 1; this.c.manda(0, { k: 'falta', id: this.id, T: this.T }); }
  repite(n, o) { if (this.estado !== 'juego') return; if (o.id !== this.id) { this.porEntrar = true; return; } for (let T = o.T | 0, k = 0; k < 90 && this.libro.has(T); T++, k++) this.c.manda(n, JSON.parse(this.libro.get(T))); }
  copiable() { const g = this.g; return g && (!g.over || g.vida) && /^(war|vida|intro)$/.test(g.phase); }
  descuadre(T, n) { console.warn('Partidas distintas en el turno', T, 'jugador', n); if (this.sinResync || performance.now() / 1000 - this.resync < 15 || !this.copiable() || this.g.phase === 'intro') return; this.resync = performance.now() / 1000; this.empieza(this.saca(), 'Igualando las partidas'); }
  saca() { this.deshace(); return copia(this.g); }
  /** Manda mis movimientos y dónde miro, solo cuando cambian. */
  manda(dt) {
    if ((this.mT = (this.mT || 0) - dt) > 0) return; this.mT = 0.06; const m = {}, g = this.g; if (g.vida) { if (g.yo?.vivo) { const I = this.aqui, i = [r3(I.x), r3(I.z), Math.round(I.a * 200) / 200, Math.round((I.d || 0) * 4) / 4, (I.f ? 1 : 0) | (I.ap ? 2 : 0) | (I.co ? 4 : 0) | (I.si ? 8 : 0)], s = i.join(); if (s !== this.iA) { this.iA = s; m.i = i; } } }
    else { const st = this.app.stage, v = [Math.round(st.target.x), Math.round(st.target.z), Math.ceil(st.reach)], o = this.cam; if (!o || o.id !== this.id || hyp(v[0] - o.v[0], v[1] - o.v[1]) > 3 || Math.abs(v[2] - o.v[2]) > 3) { this.cam = { id: this.id, v }; m.v = v; } }
    if (!m.i && !m.v) return; if (this.host) { if (m.i) this.entra[0] = m.i; if (m.v) this.vis[0] = m.v; } else this.c.manda(0, { k: 'i', ...m });
  }
  /** Con la ventana detrás el navegador deja de dibujar: un reloj aparte mantiene la partida en marcha para los demás. */
  fondo() { if (this.reloj || typeof Worker === 'undefined') return; try { this.reloj = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); let t = performance.now(); this.reloj.onmessage = () => { const a = performance.now(), d = Math.min(0.2, (a - t) / 1000); t = a; if (document.hidden && !this.app.manual) this.avanza(d); }; } catch { /* sin reloj aparte se juega igual */ } }
  // ---------- dibujo entre pasos ----------
  moviles(f) { const g = this.g; for (const z of g.zeds) f(z); for (const s of g.squads) { f(s, s.obj); for (const m of s.members) f(m); } for (const L of g.llegadas || []) if (L.obj) f(L, L.obj); for (const a of g.autos || []) if (a.obj) f(a, a.obj); }
  recuerda() { this.moviles((q, o) => { q._px = q.x; q._pz = q.z; q._py = q.y; q._pw = q.yaw; if (o) { const p = o.position; o._px = p.x; o._py = p.y; o._pz = p.z; o._pw = o.rotation.y; } }); }
  mezcla(dt) {
    if (!this.g || this.mez) return; this.mez = true; const k = this.alfa, g = this.g, mix = (q) => { q._cx = q.x; q._cz = q.z; q._cy = q.y; q._cw = q.yaw; const dx = q.x - q._px, dz = q.z - q._pz; if (!(dx * dx + dz * dz < 25)) return; q.x = q._px + dx * k; q.z = q._pz + dz * k; if (q.y !== undefined) q.y = q._py + (q.y - q._py) * k; q.yaw = gira(q._pw, q.yaw, k); };
    this.moviles((q, o) => { mix(q); if (o) { const p = o.position; o._cx = p.x; o._cy = p.y; o._cz = p.z; o._cw = o.rotation.y; const dx = p.x - o._px, dz = p.z - o._pz; if (dx * dx + dz * dz < 25) { p.set(o._px + dx * k, o._py + (p.y - o._py) * k, o._pz + dz * k); o.rotation.y = gira(o._pw, o._cw, k); } } }); if (g.yo) this.adelanta(g.yo, dt);
  }
  deshace() { if (!this.mez) return; this.mez = false; if (!this.g) return; const v = (q) => { if (q._cx === undefined) return; q.x = q._cx; q.z = q._cz; q.y = q._cy; q.yaw = q._cw; }; this.moviles((q, o) => { v(q); if (o && o._cx !== undefined) { o.position.set(o._cx, o._cy, o._cz); o.rotation.y = o._cw; } }); }
  /** Tu personaje responde al momento: se dibuja donde estará cuando la red confirme lo que ya has pulsado. */
  adelanta(j, dt = 0) {
    const O = this.of, I = this.aqui, m = j.m, g = this.g; if (this.host || !j.vivo || j.auto || j.duerme > 0) { O.x = O.z = 0; return; } const v = g.pasoDe(j, I), l = hyp(I.x, I.z) > 0.1, ax = l ? I.x * v : 0, az = l ? I.z * v : 0, sx = ((m._cx ?? m.x) - (m._px ?? m.x)) / PASO, sz = ((m._cz ?? m.z) - (m._pz ?? m.z)) / PASO; if (Math.abs(sx) + Math.abs(sz) > 30) { O.x = O.z = 0; return; }
    O.x += (ax - sx) * dt; O.z += (az - sz) * dt; const f = Math.exp(-dt * (l ? 0.8 : 5)); O.x *= f; O.z *= f; const d = hyp(O.x, O.z); if (d > 2.4) { O.x *= 2.4 / d; O.z *= 2.4 / d; } if (d < 0.004) return; const p = g.tantea(j, m, O.x, O.z); O.x = p[0] - m.x; O.z = p[1] - m.z; m.x = p[0]; m.z = p[1]; if (I.ap || I.f) m.yaw = I.a;
  }
}
const gira = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
