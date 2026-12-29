// Fortificación de campaña: trincheras que abren el suelo, alambradas, sacos, gaviones, erizos, fosos, nidos y bengalas.
// Medidas y criterios de manuales públicos: trazado en zigzag para que ni una ráfaga de enfilada ni una explosión recorran la zanja, parapeto hacia el enemigo y alambre fuera del alcance de una granada.
import { rnd } from './azar.js'; import { mesh } from '../engine/assets.js'; import { CELL, N } from './nav.js'; import { HQ, BASE } from './map.js'; import { OBRAS } from './obras.js'; import { UNITS } from './data.js';
const TAU = Math.PI * 2, H = Math.PI / 2, hyp = Math.hypot, HONDO = 1.37, cel = (v) => Math.floor(v / CELL) * CELL + CELL / 2;
export const ZANJA = 1, ALAMBRE = 2, FOSO = 3, ERIZO = 4;
Object.assign(OBRAS, {
  zanja: { name: 'Trinchera', icon: 'dig', cost: 3, work: 3.2, campo: true, linea: true, paso: 2, max: 60, acto: 'Cava la trinchera', desc: 'Arrastra para trazarla. La tropa dentro queda cubierta casi por completo; lo que cae en ella tarda en salir. Los tramos largos se quiebran solos.', nota: '3 por tramo de 2 m' },
  nido: { name: 'Nido de ametralladora', corto: 'Nido MG', icon: 'nest', cost: 45, work: 24, campo: true, max: 1, rect: [4, 4], acto: 'Prepara el asentamiento', desc: 'Pozo con sacos y una M240 en trípode. La escuadra que lo ocupe la sirve además de sus armas. R lo orienta.', nota: 'Clic derecho sobre él para ocuparlo' },
  alambre: { name: 'Alambre de púas', corto: 'Alambrada', icon: 'move', cost: 6, work: 4, campo: true, linea: true, paso: 4, max: 24, acto: 'Tiende la alambrada', desc: 'Concertina triple con piquetes. Enreda y corta a quien la cruza; se va hundiendo con cada cuerpo. Los blindados la aplastan.', nota: '6 por tramo de 4 m. Mejor a 15 m o más de tu línea' },
  saco: { name: 'Sacos terreros', corto: 'Sacos', icon: 'shield', cost: 4, work: 4, campo: true, linea: true, paso: 2, max: 40, acto: 'Llena sacos', desc: 'Parapeto a la altura del pecho: da cobertura y deja disparar por encima.', nota: '4 por tramo de 2 m' },
  gavion: { name: 'Muro HESCO', corto: 'HESCO', icon: 'wall', cost: 14, work: 11, campo: true, linea: true, paso: 4, max: 20, acto: 'Rellena el gavión', desc: 'Celdas de malla llenas de tierra: paran balas, metralla y brutos. También tapan la vista.', nota: '14 por tramo de 4 m' },
  erizo: { name: 'Erizo contracarro', corto: 'Erizos', icon: 'close', cost: 8, work: 5, campo: true, linea: true, paso: 3, max: 24, acto: 'Suelda el erizo', desc: 'Tres vigas en cruz. Cierra el paso a camionetas y frena a los brutos; la infantería pasa entre ellos.', nota: '8 cada uno, cada 3 m' },
  foso: { name: 'Foso con estacas', corto: 'Foso', icon: 'skull', cost: 14, work: 12, campo: true, linea: true, paso: 2, max: 12, acto: 'Cava el foso', desc: 'Trampa cubierta con ramas. Se traga a siete infectados antes de llenarse; un zapador la vacía y la vuelve a tapar.', nota: '14 por foso de 2 m' },
  bengala: { name: 'Trampa de bengala', corto: 'Bengala', icon: 'sun', cost: 6, work: 2.5, campo: true, linea: true, paso: 6, max: 12, acto: 'Tiende el cable', desc: 'Un cable a ras de suelo. Avisa de por dónde vienen y de noche ilumina la zona 20 segundos.', nota: '6 cada una, de un solo uso' },
});
const VIDA = { alambre: 260, erizo: 520, foso: 7, bengala: 1 }, LADO = [[0, 1], [1, 0], [0, -1], [-1, 0]];

export const Campo = {
  initCampo() { this.zan = new Map(); this.unidades = []; this.uEn = new Map(); this.libre = {}; this.nidos = []; this.luces = []; this.cT = 0; },
  pieza(k, x, z, ry, s = 1) { const P = this.map.pool[k], L = this.libre[k], i = L?.length ? L.pop() : -1; if (i >= 0) { P.set(i, x, 0, z, ry, s); return [k, i]; } return [k, P.add(x, z, ry, s)]; },
  quita([k, i]) { this.map.pool[k].hide(i); (this.libre[k] ||= []).push(i); },
  /** Aplasta en vertical una pieza a medio hacer. */
  hunde([k, i], f) { const P = this.map.pool[k]; P.all[i * 16 + 5] = Math.max(0.04, f); P.dirty = true; },
  hondo(x, z) { const k = this.nav.campo[this.nav.i(x, z)]; return k === ZANJA || k === FOSO ? -HONDO : 0; },
  // ---------- trazado ----------
  zona(x, z) { return hyp(x - HQ.x, z - HQ.z) < 72 || this.sectors.some((s) => s.own && hyp(s.x - x, s.z - z) < 42) || this.sites.some((s) => hyp(s.x - x, s.z - z) < 34) || this.squads.some((s) => !s.veh && !s.d.npc && hyp(s.x - x, s.z - z) < 34); },
  vale(x, z, id) { const V = this.nav, i = V.i(x, z); if (this.squads.some((s) => s.veh && !(s.alt > 1) && s.speed < 0.5 && Math.abs(s.x - x) < 2.6 && Math.abs(s.z - z) < 2.6) || (/zanja|nido|foso/.test(id) && this.talud(x, z))) return false; return !V.block[i] && !V.campo[i] && V.inside(x, z) && !V.road[i] && this.explored(x, z) && this.zona(x, z) && !this.pisado(i) && !this.pista(x, z); },
  /** Terraplenes que ya traía la base: no se excava encima. */
  talud(x, z) { const P = this.map.pool.trench; let si = false; P.cerca(x, z, 6, (i, a, b) => { const v = Math.abs(P.all[i * 16]) < 0.5; if (Math.abs(x - a) < (v ? 3 : 3.8) && Math.abs(z - b) < (v ? 3.8 : 3)) si = true; }); return si; },
  /** Helipuertos y plataforma: ahí no se cava ni se tiende nada. */
  pista(x, z) { return (this.tiene('helipuerto') && [BASE.heli1, BASE.heli2].some((p) => hyp(p.x - x, p.z - z) < 10)) || (this.tiene('plataforma') && hyp(BASE.pad.x - x, BASE.pad.z - z) < 11); },
  /** ¿Hay ya una obra pendiente en esa celda? */
  pisado(i) { return this.obras.some((o) => o.campo && o.L.some((u, k) => k >= o.k && this.nav.i(u.x, u.z) === i)); },
  /** Reparte los tramos entre el punto donde se pulsó y el cursor. */
  traza(id, a, b, giro = 0) {
    const d = OBRAS[id], out = [], V = this.nav; if (id === 'zanja') {
      let x0 = V.cx(a.x), z0 = V.cx(a.z), x1 = V.cx(b.x), z1 = V.cx(b.z); const hor = Math.abs(x1 - x0) >= Math.abs(z1 - z0), n = hor ? Math.abs(x1 - x0) : Math.abs(z1 - z0), m = hor ? z1 - z0 : x1 - x0, su = Math.sign(hor ? x1 - x0 : z1 - z0) || 1; let prev = 0; const put = (u, v) => { const c = hor ? x0 + u * su : x0 + v, r = hor ? z0 + v : z0 + u * su, x = V.wx(c), z = V.wx(r); if (out.length < d.max && !out.some((q) => q.x === x && q.z === z)) out.push({ x, z, ry: 0, ok: this.vale(x, z, id) }); };
      for (let u = 0; u <= n; u++) { const zig = n > 6 && u > 2 && u < n - 1 ? (Math.floor((u - 3) / 5) % 2 ? 0 : 2) : 0, v = Math.round(m * u / Math.max(1, n)) + zig; for (let k = prev; k !== v; k += Math.sign(v - prev)) put(u, k); put(u, v); prev = v; } return out;
    }
    if (id === 'nido') { const x = Math.round(b.x / 2) * 2, z = Math.round(b.z / 2) * 2, ok = [-1, 1].every((p) => [-1, 1].every((q) => this.vale(x + p, z + q, id))); return [{ x, z, ry: giro * H, ok }]; }
    const L = hyp(b.x - a.x, b.z - a.z), n = Math.min(d.max, Math.max(1, Math.round(L / d.paso))), an = L < 1 ? giro * H : Math.atan2(-(b.z - a.z), b.x - a.x), c = Math.cos(an), s = -Math.sin(an); for (let k = 0; k < n; k++) { const t = L < 1 ? 0 : (k + 0.5) * d.paso, x0 = a.x + c * t, z0 = a.z + s * t, x = id === 'foso' ? cel(x0) : x0, z = id === 'foso' ? cel(z0) : z0; if (id === 'foso' && out.some((q) => q.x === x && q.z === z)) continue; const w = d.paso / 2 - 0.9, ok = d.paso < 4 ? this.vale(x, z, id) : [-w, 0, w].every((q) => this.vale(x + c * q, z + s * q, id)); out.push({ x, z, ry: id === 'foso' ? 0 : an, ok }); } return out;
  },
  fortifica(id, a, b, giro = 0) {
    const d = OBRAS[id], L = this.traza(id, a, b, giro).filter((q) => q.ok); if (!L.length) return this.emit('deny', this.zona(b.x, b.z) ? 'Aquí no: hay algo en medio o es carretera' : 'Acerca antes a tu gente'), null; const n = Math.min(L.length, Math.floor(this.supply / d.cost)); if (!n) return this.emit('deny', 'Faltan suministros', d.cost), null; this.supply -= n * d.cost; const o = this.encarga(id, L.slice(0, n)); this.sfx('build', o.x, o.z); this.emit('obra', o); return o;
  },
  encarga(id, L, p = 0) { const d = OBRAS[id], n = L.length, o = { id, def: d, campo: true, L, k: 0, p: 0, n: 0, mano: 0, cost: n * d.cost, work: n * d.work, w: d.rect?.[0] || 2, d2: d.rect?.[1] || 2, x: L[0].x, z: L[0].z, extra: [], b: {}, t: this.t }; this.obras.push(o); if (p) { o.p = p; this.subeCampo(o); } return o; },
  /** Avanza tramo a tramo; quien trabaja va siguiendo el tajo. */
  subeCampo(o) {
    const n = o.L.length, f = o.p * n + 1e-6; let mv = false; while (o.k < n && f >= o.k + 1) { this.monta(o.id, o.L[o.k]); o.k++; mv = true; } const u = o.L[o.k]; if (!u) return; o.x = u.x; o.z = u.z; if (!u.ab) { u.ab = true; this.abre(o.id, u); } this.medio(o.id, u, f - o.k);
    if (mv) for (const s of this.squads) for (const m of s.members) if (m.job?.ref === o) { const p = this.tajo(o, m.i + 3); m.job.x = p.x; m.job.z = p.z; m.job.t = 0; }
  },
  acabaCampo(o) { this.obras = this.obras.filter((q) => q !== o); while (o.k < o.L.length) this.monta(o.id, o.L[o.k++]); this.addXp(2); this.emit('hecha', o); },
  quitaCampo(o) { const u = o.L[o.k]; if (u?.ab) { if (o.id === 'zanja') this.tapaZanja(this.zan.get(this.nav.i(u.x, u.z))); else if (u.P) { this.quita(u.P); u.P = null; this.boquete(u, o.id === 'nido' ? 4 : 2, 0); } if (u.me) { this.scene.remove(u.me); this.boquete(u, 4, 0); } } },
  // ---------- montaje ----------
  boquete(u, w, v) { for (let a = -w / 2 + 1; a < w / 2; a += 2) for (let b = -w / 2 + 1; b < w / 2; b += 2) this.ground.hoyo(this.nav.i(u.x + a, u.z + b), v); },
  /** Quita matas y ramas de donde se va a cavar. */
  siega(x, z, r = 1.7) { for (const k of ['bush', 'fern', 'broad', 'tuft', 'rocks']) { const P = this.map.pool[k], L = []; P?.cerca?.(x, z, r, (i) => L.push(i)); for (const i of L) P.hide(i); } },
  abre(id, u) {
    this.siega(u.x, u.z, id === 'nido' ? 3.4 : 1.9); this.fx.dust(u.x, u.z, 3, 0.9); if (id === 'zanja') { const i = this.nav.i(u.x, u.z), c = { i, x: u.x, z: u.z, f: 0.05, L: [], por: null, pt: -9 }; this.zan.set(i, c); this.ground.hoyo(i, 255); this.vecinas(c); }
    else if (id === 'foso') { this.boquete(u, 2, 255); u.P = this.pieza('foso', u.x, u.z, 0); } else if (id === 'nido') { this.boquete(u, 4, 255); const m = u.me = mesh('nido'); m.position.set(u.x, 0, u.z); m.rotation.y = u.ry; this.scene.add(m); }
  },
  medio(id, u, f) { if (id === 'zanja') { const c = this.zan.get(this.nav.i(u.x, u.z)); if (c && f - c.f > 0.12) { c.f = f; for (const p of c.L) this.hunde(p, f); } } else if (u.P) this.hunde(u.P, 0.05 + f * 0.95); else if (u.me) u.me.scale.y = 0.05 + f * 0.95; if (rnd() < 0.03) this.fx.dust(u.x, u.z, 1, 0.7); },
  monta(id, u, quiet) {
    if (!u.ab && /zanja|foso|nido/.test(id)) { u.ab = true; this.abre(id, u); } const V = this.nav, i = V.i(u.x, u.z), c = Math.cos(u.ry), s = -Math.sin(u.ry); this.campoN = (this.campoN || 0) + 1;
    if (id === 'zanja') { const q = this.zan.get(i); q.f = 1; V.campo[i] = ZANJA; this.vecinas(q); return q; }
    if (id === 'saco' || id === 'gavion') return this.map.muro(id, u.x, u.z, u.ry); if (id === 'nido') { u.me.scale.y = 1; return this.nido(u); }
    const U = { id, x: u.x, z: u.z, ry: u.ry, hp: VIDA[id], maxHp: VIDA[id], alive: true, C: [], P: null }; this.unidades.push(U); const marca = (x, z, k) => { const j = V.i(x, z); if (V.block[j] || V.campo[j]) return; V.campo[j] = k; U.C.push(j); this.uEn.set(j, U); };
    if (id === 'alambre') { for (let t = -1.8; t <= 1.8; t += 0.9) for (const w of [-0.4, 0.4]) marca(u.x + c * t + s * w, u.z + s * t - c * w, ALAMBRE); U.P = this.pieza('alambre', u.x, u.z, u.ry); }
    else if (id === 'erizo') { marca(u.x, u.z, ERIZO); U.P = this.pieza('erizo', u.x, u.z, rnd() * TAU, 0.95 + rnd() * 0.15); } else if (id === 'foso') { marca(u.x, u.z, FOSO); this.hunde(u.P, 1); U.P = u.P; U.tapa = this.pieza('foso_tapa', u.x, u.z, (rnd() * 4 | 0) * H); }
    else U.P = this.pieza('bengala', u.x, u.z, u.ry); if (!quiet && id !== 'bengala') this.fx.dust(u.x, u.z, 2, 0.8); return U;
  },
  // ---------- trincheras ----------
  vecinas(c) { const [x, z] = [c.i % N, c.i / N | 0]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = this.zan.get((z + b) * N + x + a); if (q) this.reteja(q); } },
  /** Elige suelo, paredes, esquinas y codos según las celdas vecinas. */
  reteja(c) {
    for (const p of c.L) this.quita(p); const ay = (a, b) => this.zan.has(c.i + b * N + a), L = c.L = [], put = (k, ry) => { const p = this.pieza(k, c.x, c.z, ry); if (c.f < 1) this.hunde(p, c.f); L.push(p); }, F = LADO.map(([a, b]) => !ay(a, b)), fx = c.x - HQ.x, fz = c.z - HQ.z; put('zanja_piso', !F[1] || !F[3] ? 0 : H);
    for (let k = 0; k < 4; k++) { const j = (k + 3) % 4, [a, b] = LADO[k], [p, q] = LADO[j]; if (F[k]) put(a * fx + b * fz > 0 ? 'zanja_sacos' : 'zanja_pared', k * H); if (F[k] && F[j]) { put('zanja_esquina', k * H); put('zanja_poste', k * H); } else if (!F[k] && !F[j] && !ay(a + p, b + q)) put('zanja_codo', k * H); }
  },
  tapaZanja(c) { if (!c) return; for (const p of c.L) this.quita(p); this.zan.delete(c.i); this.nav.campo[c.i] = 0; this.ground.hoyo(c.i, 0); this.vecinas(c); },
  /** Coloca a la escuadra dentro de la trinchera más próxima a su puesto, un hombre por tramo. */
  atrinchera(s, L, F) {
    if (!this.zan.size || s.d.fixed || s.type === 'flame' && F) return false; const b = s.base || s, C = []; for (const c of this.zan.values()) if (c.f >= 1) { const D = hyp(c.x - b.x, c.z - b.z); if (D < 9 && (this.t - c.pt > 1.3 || L.includes(c.por))) C.push([c, D]); } if (!C.length || (F && F.d < 3.5 && !L.some((m) => m.post?.zan))) return false; C.sort((p, q) => p[1] - q[1]);
    const T = C.slice(0, Math.max(L.length, 2) * 2).map((q) => q[0]), used = new Set(), sin = []; for (const m of L) { const c = m.zc && T.includes(m.zc) && !used.has(m.zc) ? m.zc : null; if (c) used.add(c); else sin.push(m); m.zc = c; }
    for (const m of sin) { let q = null, w = 1e9; for (const c of T) { if (used.has(c)) continue; let v = hyp(c.x - m.x, c.z - m.z); for (const o of used) if (hyp(o.x - c.x, o.z - c.z) < 2.5) v += 5; if (v < w) { w = v; q = c; } } m.zc = q || T[m.i % T.length]; used.add(m.zc); }
    for (const m of L) { const c = m.zc, dup = L.some((o) => o !== m && o.zc === c && o.i < m.i), a = F ? Math.atan2(F.x - c.x, F.z - c.z) : s.arc ? s.arc.a : Math.atan2(c.x - HQ.x, c.z - HQ.z); c.por = m; c.pt = this.t; m.post = { x: c.x + (dup ? 0.55 : 0), z: c.z + (dup ? 0.55 : 0), cov: 0.92, zan: 1, ex: c.x + Math.sin(a) * 40, ez: c.z + Math.cos(a) * 40 }; m.cov = hyp(m.x - c.x, m.z - c.z) < 1.4 ? 0.92 : 0; m.sec = a; } s.form = 'zanja'; this.tactic(s, 'zanja', F ? 'Defiende la trinchera' : 'Ocupa la trinchera'); return true;
  },
  // ---------- nido de ametralladora ----------
  nido(u) {
    const m = this.map, id = m.buildings.length, b = { id, type: 'nido', x: u.x, z: u.z, ry: u.ry, w: 4, d: 4, h: -0.95, hp: 760, maxHp: 760, slots: 1, squads: [], ruin: null, mesh: u.me, alive: true, building: true, campo: true, propia: true, nombre: 'Nido', cd: 0, yaw: u.ry }; m.buildings.push(b); this.nav.rect(u.x, u.z, 4, 4, 1, false, id); u.me.matrixAutoUpdate = false; u.me.updateMatrix(); this.nidos.push(b); this.despeja(b); return b;
  },
  /** Reparto de la escuadra dentro del pozo: sirviente en la máquina y el resto cubriendo los costados. */
  aposta(s, b) { const S = Math.sin(b.ry), C = Math.cos(b.ry); s.members.forEach((m, i) => { const [f, l] = [[0.2, 0], [0.9, 1.25], [0.9, -1.25], [-1.1, 0.8], [-1.1, -0.8]][i % 5]; m.x = b.x + S * f + C * l; m.z = b.z + C * f - S * l; m.y = b.h; m.yaw = b.ry; }); },
  caeNido(b) { b.alive = false; b.hp = 0; for (const s of [...b.squads]) { this.leave(s); for (const m of [...s.members]) if (rnd() < 0.4) this.hurtSquad(s, m, 60); } b.squads = []; this.nav.clear(b.id); b.oculta = true; b.mesh.visible = false; this.boquete(b, 4, 0); this.ground.crater(b.x, b.z, 3.4); this.fx.debris(b.x, b.z, 14, 0.9); this.fx.dust(b.x, b.z, 10, 2); this.sfx('crumble', b.x, b.z); this.nidos = this.nidos.filter((q) => q !== b); },
  /** El mando automático se protege por donde más aprietan: trinchera, alambre delante, nido a un costado, foso y erizos. */
  autoCampo() {
    const R = this.rumbos ||= Array.from({ length: 8 }, () => ({ w: 0, k: 0 })), sec = (o) => ((Math.round(Math.atan2(o.x - HQ.x, o.z - HQ.z) / (TAU / 8)) % 8) + 8) % 8, A = this.alarm1(); if (A) R[sec(A)].w += A.n * 0.1; if (this.t < (this.acT || 0) || this.obras.some((o) => o.campo) || !this.tiene('puesto') || (this.cero && !this.tiene('cuartel')) || this.pop < 3) return false; this.acT = this.t + 9;
    const g0 = [...this.nests].filter((n) => n.alive).sort((a, b) => hyp(a.x - HQ.x, a.z - HQ.z) - hyp(b.x - HQ.x, b.z - HQ.z))[0], base = g0 ? sec(g0) : 0, i = R.map((r, k) => [r.w + (k === base ? 1 : 0) - r.k * 6 - (r.k > 4 ? 1e6 : 0), k]).sort((a, b) => b[0] - a[0])[0][1], r = R[i]; if (r.k > 4 || (r.k > 1 && r.w < r.k * 2)) return false;
    const [id, D, l, off] = [['zanja', 27, 16, 0], ['alambre', 41, 20, 0], ['nido', 27, 0, 13], ['foso', 35, 10, 0], ['erizo', 47, 15, 0]][r.k], a = i * TAU / 8, S = Math.sin(a), C = Math.cos(a), gi = Math.round(a / H) & 3; let p, n = 0, mejor = null; for (const e of [0, 4, -3, 8, 12]) for (const t of off ? [off, -off] : [0, 9, -9]) { const q = (u) => ({ x: HQ.x + S * (D + e) + C * (t + u), z: HQ.z + C * (D + e) - S * (t + u) }), L = this.traza(id, q(-l / 2), q(l / 2), gi), v = L.filter((o) => o.ok).length; if (v / L.length > n + 0.12) { n = v / L.length; p = q; mejor = v; } }
    if (n < 0.6) { r.k++; return false; } if (this.supply < mejor * OBRAS[id].cost + 130) return false; r.k++; return !!this.fortifica(id, p(-l / 2), p(l / 2), gi);
  },
  /** Un vehículo enemigo choca con zanjas, fosos y erizos; el alambre lo revienta. */
  corta(q, x, z) { if (!this.campoN) return false; const V = this.nav, i = V.i(x, z), k = V.campo[i]; if (!k) return false; if (k === ALAMBRE) { const u = this.uEn.get(i); if (u) this.tumbaU(u); return false; } return V.campo[V.i(q.x, q.z)] !== k; },
  // ---------- efecto sobre quien pasa ----------
  /** Zombi sobre un obstáculo: devuelve cuánto lo frena. */
  enCampo(q, k, dt) {
    const d = q.d, i = this.nav.i(q.x, q.z); if (k === ZANJA) { if (!q.zan) { q.zan = 1; if (!d.heavy && q.type === 'runner' && !q.off && rnd() < 0.5) this.topple(q); } return d.heavy ? 0.75 : 0.5; } const u = this.uEn.get(i); if (!u) return 1;
    if (k === ALAMBRE) { if (d.heavy || d.veh) { u.hp -= 260 * dt; if (u.hp <= 0) this.tumbaU(u); return 0.55; } q.hp -= 6 * dt; u.hp -= 4.5 * dt; if (!q.off && rnd() < dt * 1.4) { this.fx.bloodHit(q.x, 0.9, q.z, 0.5); this.ground.blood(q.x, q.z, 0.4, 0.6); if (rnd() < 0.3) this.sfx('growl', q.x, q.z, { v: 0.4 }); } if (u.hp <= 0) this.tumbaU(u); if (q.hp <= 0) { q.porCampo = 'alambre'; this.killZed(q); } const o = this.memo.obstaculo || 0; return o >= 3 && q.type === 'runner' ? 0.7 : 0.17 + o * 0.04; }
    if (k === FOSO) { if (d.heavy) return 0.8; this.traga(u, q); return 0; } if (k === ERIZO) { if (d.heavy) { u.hp -= 110 * dt; if (u.hp <= 0) this.tumbaU(u); return 0.25; } return 0.75; } return 1;
  },
  traga(u, q) { if (u.tapa) { this.quita(u.tapa); u.tapa = null; this.fx.debris(u.x, u.z, 4, 0.3); this.fx.dust(u.x, u.z, 4, 0.9); this.sfx('crumble', u.x, u.z, { v: 0.4 }); } u.hp--; q.x = u.x + (rnd() - 0.5) * 0.9; q.z = u.z + (rnd() - 0.5) * 0.9; q.y = -0.6; q.vx = q.vz = 0; q.porCampo = 'foso'; this.killZed(q); if (u.hp <= 0) { for (const j of u.C) { this.nav.campo[j] = 0; this.uEn.delete(j); } u.lleno = true; this.emit('toast', 'Un foso se ha llenado: manda zapadores a vaciarlo', '', u); } },
  tumbaU(u) { if (!u.alive) return; u.alive = false; for (const j of u.C) { this.nav.campo[j] = 0; this.uEn.delete(j); } if (u.tapa) this.quita(u.tapa); if (u.P) this.quita(u.P); if (u.id === 'foso') { this.boquete(u, 2, 0); this.ground.crater(u.x, u.z, 1.8); } if (u.id === 'alambre') { this.pieza('alambre_roto', u.x, u.z, u.ry); this.sfx('arm', u.x, u.z); } else if (u.id === 'erizo') this.fx.debris(u.x, u.z, 6, 0.6); this.unidades.splice(this.unidades.indexOf(u), 1); },
  /** Una explosión corta el alambre, vuelca erizos y, si es grande, hunde la trinchera. */
  golpeaCampo(x, z, r, dmg) {
    for (const u of [...this.unidades]) { const D = hyp(u.x - x, u.z - z); if (D < r + 1) { if (u.id === 'foso') { if (r > 6 && D < r * 0.4) this.tumbaU(u); continue; } u.hp -= dmg * 1.2 * (1 - D / (r + 1.5)); if (u.hp <= 0) this.tumbaU(u); } } if (r > 9) for (const c of [...this.zan.values()]) if (hyp(c.x - x, c.z - z) < r * 0.24) { this.tapaZanja(c); this.fx.debris(c.x, c.z, 4, 0.5); }
  },
  stepCampo(dt) {
    for (const f of this.luces) { f.t -= dt; if (rnd() < dt * 14) this.fx.puff(f.x + (rnd() - 0.5), 9 + f.t * 0.25, f.z + (rnd() - 0.5), { r: 1.3, g: 1.05, b: 0.7, al: 0.6, s0: 0.5, s1: 1.6, life: 0.5, vy: 0.5 }); } if (this.luces.length) this.luces = this.luces.filter((f) => f.t > 0);
    for (const b of this.nidos) { const s = b.squads[0]; if (!s?.alive) continue; b.cd -= dt; if (b.cd > 0) continue; const q = s.targets.find((o) => { if (o.dead || o.nest && !o.alive) return false; let a = Math.abs(Math.atan2(o.x - b.x, o.z - b.z) - b.ry) % TAU; if (a > Math.PI) a = TAU - a; return a < 1.15; }); if (!q) { b.cd = 0.25; continue; } const M = UNITS.mg, T = b.tir ||= Object.create(s); if (Object.getPrototypeOf(T) !== s) { b.tir = null; continue; } T.d = { ...M, dmg: M.dmg * 1.15 }; T.type = 'mg'; const k0 = s.kills, a = Math.atan2(q.x - b.x, q.z - b.z); T.kills = k0; this.shoot(T, null, q, b.x + Math.sin(a) * 1.6, 0.75, b.z + Math.cos(a) * 1.6, 0.14); s.kills = Math.max(s.kills, T.kills); this.sfx('mg', b.x, b.z); b.n = (b.n || 0) + 1; b.cd = (s.mun <= 0 ? 3 : 1) * (b.n % 9 ? 0.105 : 0.5); if (b.n % 90 === 0) this.gasta(s); }
    this.cT -= dt; if (this.cT > 0) return; this.cT = 0.2; const V = this.nav; for (const s of this.squads) if (s.veh && s.alive && !s.d.fixed && !(s.alt > 1) && V.campo[V.i(s.x, s.z)] === ALAMBRE) { const u = this.uEn.get(V.i(s.x, s.z)); if (u) this.tumbaU(u); }
    for (const u of [...this.unidades]) { if (u.id === 'bengala') { let hit = false; if (this.count(u.x, u.z, 2.6)) hit = true; if (hit) { this.luces.push({ x: u.x, z: u.z, t: 20 }); this.lastAlert = { x: u.x, z: u.z }; this.sfx('flare', u.x, u.z, { far: true }); this.emit('toast', 'Ha saltado una bengala: vienen por ahí', 'bad', u); this.tumbaU(u); } } else if (u.id === 'foso' && !u.tapa && u.hp >= u.maxHp) { u.tapa = this.pieza('foso_tapa', u.x, u.z, 0); if (u.lleno) { u.lleno = false; for (const j of u.C) { V.campo[j] = FOSO; this.uEn.set(j, u); } } } }
  },
  guardaCampo() { const r = (v) => Math.round(v * 10) / 10, q = (u) => [r(u.x), r(u.z), Math.round(u.ry * 100) / 100]; return { v: 1, z: [...this.zan.values()].filter((c) => c.f >= 1).map((c) => c.i), u: this.unidades.map((u) => [u.id, ...q(u), Math.round(u.hp)]), w: this.map.walls.filter((w) => w.campo && w.alive).map((w) => [w.campo, ...q(w), Math.round(w.hp)]), n: this.nidos.map((b) => [...q(b), Math.round(b.hp)]), o: this.obras.filter((o) => o.campo).map((o) => [o.id, o.L.slice(o.k).map(q)]) }; },
  cargaCampo(S) { if (!S) return; const V = this.nav, u = (x, z, ry) => ({ x, z, ry }); if (S.v) { const H = new Set(S.z); for (const c of [...this.zan.values()]) if (!H.has(c.i)) this.tapaZanja(c); } for (const i of S.z) if (!this.zan.has(i)) this.monta('zanja', u(V.wx(i % N), V.wx(i / N | 0), 0), true); for (const [id, x, z, ry, hp] of S.u) this.monta(id, u(x, z, ry), true).hp = hp; for (const [id, x, z, ry, hp] of S.w) { const w = this.map.muro(id, x, z, ry); if (w) w.hp = hp; } for (const [x, z, ry, hp] of S.n) this.monta('nido', u(x, z, ry), true).hp = hp; for (const [id, L] of S.o) if (L.length) this.encarga(id, L.map((q) => u(...q))); },
};
