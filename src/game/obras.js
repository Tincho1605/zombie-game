// Obras: todo lo que levanta el propio personal. Un edificio no aparece hecho: alguien va hasta el solar, trabaja, y sube por capas.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { mesh } from '../engine/assets.js'; import { HQ, BASE, FOOT } from './map.js'; import { Anim } from '../engine/crowd.js';
const TAU = Math.PI * 2, hyp = Math.hypot, H = Math.PI / 2, HQ0 = { ...HQ }, BASE0 = JSON.parse(JSON.stringify(BASE));
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };
/** Edificios de la base. work: segundos de trabajo de una persona; uno: solo hace falta uno; s: sitio recomendado respecto al mando. */
export const OBRAS = {
  puesto: { name: 'Puesto de mando', corto: 'Mando', icon: 'hq', type: 'bunker', cost: 0, work: 70, uno: true, hp: 4200, s: [0, 0], desc: 'El corazón de la base: búnker con ametralladora. Todo lo demás se organiza a su alrededor.' },
  refugio: { name: 'Refugio', icon: 'people', type: 'shelter', cost: 40, work: 55, uno: true, s: [18, 34], desc: 'Aloja a los civiles. De aquí salen las cuadrillas de mineros y aquí llegan los supervivientes.' },
  cuartel: { name: 'Barracones', icon: 'rifle', type: 'barracks', cost: 70, work: 70, uno: true, hp: 3200, s: [-26, 8], desc: 'Permite reclutar infantería y suma 3 de mando.' },
  lab: { name: 'Laboratorio de armas', corto: 'Laboratorio', icon: 'flask', type: 'lab', cost: 80, work: 80, uno: true, s: [-4, 34], desc: 'Fabrica equipo para la tropa e investiga. Lo pone en marcha tu técnico.' },
  fundicion: { name: 'Fundición', icon: 'flame', type: 'smelter', cost: 90, work: 80, uno: true, s: [-26, 33], desc: 'Convierte la mena en acero y circuitos. Los volquetes descargan a su lado.' },
  taller: { name: 'Taller', icon: 'gear', type: 'taller', cost: 130, work: 90, uno: true, hp: 2600, s: [-30, -14], desc: 'Permite fabricar vehículos y repara los que pasen cerca.' },
  polvorin: { name: 'Polvorín', icon: 'crate', type: 'polvorin', cost: 80, work: 60, hp: 2400, s: [32, -10], extra: true, desc: 'Reserva de munición bajo tierra: municiona más deprisa y más lejos. Si revienta, revienta todo lo de alrededor.' },
  cisterna: { name: 'Depósito de combustible', corto: 'Depósito', icon: 'supply', type: 'cisterna', cost: 80, work: 50, hp: 1500, s: [34, 6], extra: true, desc: 'Vejigas de combustible tras una berma: los vehículos repostan antes y la base aguanta más entre convoyes.' },
  medico: { name: 'Puesto médico', corto: 'Médico', icon: 'medic', type: 'miltent', cost: 60, work: 40, hp: 1600, s: [16, 16], extra: true, desc: 'Cura y repone bajas de quien esté a menos de 26 m, también lejos de la base.' },
  torre: { name: 'Torre de vigilancia', corto: 'Torre', icon: 'nvg', type: 'torre', cost: 55, work: 34, s: [-18, -22], extra: true, campamento: true, desc: 'Una escuadra arriba ve y dispara más lejos. Clic derecho sobre ella para ocuparla.' },
  helipuerto: { name: 'Helipuerto', icon: 'blackhawk', type: 'helipad', cost: 150, work: 70, uno: true, plano: [12, 12], s: [38, 24], desc: 'Permite traer helicópteros y pedir vuelos de personal.' },
  plataforma: { name: 'Plataforma Aurora', corto: 'Aurora', icon: 'missile', type: 'pad', cost: 220, work: 150, uno: true, lejos: 92, s: [-4, 72], desc: 'La rampa donde se monta el cohete. Sin ella no hay lanzamiento.' },
  personal: { name: 'Vuelo de personal', corto: 'Personal', icon: 'people', cost: 90, accion: 'pideVuelo', desc: 'Un helicóptero trae dos mineros y un técnico más. Cada vuelo tarda 75 s en volver a estar disponible.', nota: 'Necesita helipuerto' },
};
const PREVIAS = ['puesto', 'refugio', 'lab', 'fundicion', 'cuartel', 'taller', 'helipuerto', 'plataforma'], VIEJO = { puesto: 'hq', lab: 'lab', fundicion: 'smelter', refugio: 'shelter', plataforma: 'pad' }, SITIO = { lab: 'lab', fundicion: 'smelter', refugio: 'shelter', plataforma: 'pad' };
/** Devuelve la base a su sitio de siempre antes de crear un mundo nuevo. */
export const baseInicial = () => { Object.assign(HQ, HQ0); for (const k in BASE0) Object.assign(BASE[k], BASE0[k]); };
const vn = (v, s) => { let h = Math.imul(v + 7 | 0, 374761393) ^ Math.imul(s * 97 | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const Obras = {
  initObras() { this.obras = []; this.hechas = []; this.cero = false; },
  /** Quita la base montada: el valle queda como estaba antes de llegar nadie. */
  desmonta() {
    const m = this.map; this.cero = true; for (const b of [m.hq, m.lab, m.smelter, m.shelter, m.pad]) { b.off = b.oculta = b.broken = b.propia = true; b.alive = false; b.mesh.visible = false; this.nav.clear(b.id); } for (const [k, i] of m.deco) m.pool[k].hide(i); if (m.cabana) { m.cabana.alive = false; m.pool.hut.hide(m.cabana.i); this.nav.clear(m.cabana.id); }
    for (const p of this.padM) p.visible = false; this.hqGun.visible = false; this.sites = []; this.people = this.sci = 0; Object.assign(this.mats, { hierro: 0, cobre: 0, carbon: 0, acero: 4, circuitos: 1 });
    const t = this.tienda = m.building('puesto', HQ.x, HQ.z); Object.assign(t, { propia: true, oculta: true, level: 0, cd: 0 }); t.mesh.visible = false; this.nav.clear(t.id); this.hq = t; for (const k of ['lab', 'smelter', 'shelter']) Object.assign(BASE[k], { x: HQ.x, z: HQ.z + 2 }); Object.assign(BASE.dock, { x: HQ.x - 9, z: HQ.z + 8 });
    this.folk.forEach((q) => { if (q.k === 'free' && q.i < 3) { q.ch = 'c_miner'; q.an = new Anim('c_miner', 'idle'); } q.x = HQ.x; q.z = HQ.z + 6; }); for (const z of this.zeds) if (hyp(z.x - HQ.x, z.z - HQ.z) < 72) { z.dead = true; if (z.obj) this.scene.remove(z.obj); } this.zeds = this.zeds.filter((z) => !z.dead);
  },
  /** Monta la tienda de mando provisional. */
  acampa(x, z) { const t = this.tienda; Object.assign(HQ, { x, z }); t.x = x; t.z = z; t.mesh.position.set(x, 0, z); t.mesh.updateMatrix(); t.oculta = false; t.mesh.visible = true; this.nav.rect(x, z, t.w, t.d, 1, true, t.id); this.despeja(t); for (const k of ['lab', 'smelter', 'shelter']) Object.assign(BASE[k], { x, z: z + 2 }); Object.assign(BASE.dock, { x: x - 9, z: z + 8 }); this.fx.dust(x, z, 12, 2.4); this.sfx('build', x, z); },
  /** ¿Está en pie y en servicio? */
  tiene(id) { return (!this.cero && PREVIAS.includes(id)) || this.hechas.some((o) => o.id === id && !(o.b && (o.b.broken || !o.b.alive))); },
  /** Qué falta para poder contar con algo: el nombre del edificio o del sector, o null. */
  falta(d) { if (!d) return null; const o = this.cero && !d.fixed && !d.npc && d.cost ? (d.air ? 'helipuerto' : d.veh ? 'taller' : 'cuartel') : null; if (o && !this.tiene(o)) return OBRAS[o].name; return this.has(d.req) || (!!d.or && this.has(d.or)) ? null : this.sectors.find((s) => s.id === d.req).name; },
  medidas(id, ry = 0) { const d = OBRAS[id], [w, h] = d.plano || FOOT[d.type], t = Math.abs(Math.round(ry / H)) % 2; return t ? [h, w] : [w, h]; },
  /** ¿Se puede levantar aquí? Devuelve el motivo si no. */
  cabe(id, x, z, ry = 0) {
    const d = OBRAS[id], [w, h] = this.medidas(id, ry), N = this.nav; if (d.uno && (this.tiene(id) || this.obras.some((o) => o.id === id) || this.hechas.some((o) => o.id === id))) return 'Ya la tienes'; if (id !== 'puesto' && !this.tiene('puesto')) return 'Levanta antes el puesto de mando';
    if (id === 'puesto' ? hyp(x - HQ0.x, z - HQ0.z) > 34 : !(hyp(x - HQ.x, z - HQ.z) < (d.lejos || 46) || this.sites.some((s) => !s.dep && hyp(s.x - x, s.z - z) < 24) || (d.extra && this.sectors.some((s) => s.own && hyp(x - s.x, z - s.z) < 28)))) return id === 'puesto' ? 'Demasiado lejos del punto de llegada' : 'Demasiado lejos de la base';
    if (!this.explored(x, z)) return 'Terreno sin explorar'; if (Math.abs(x - 122) < w / 2 + 3 && Math.abs(z - 95) < h / 2 + 7) return 'Deja libre la entrada de los convoyes'; const T = this.tienda; for (let a = x - w / 2 + 1; a < x + w / 2; a += 1.9) for (let b = z - h / 2 + 1; b < z + h / 2; b += 1.9) if ((N.isBlocked(a, b) || N.campo[N.i(a, b)]) && !(id === 'puesto' && T && Math.abs(a - T.x) < T.w / 2 + 1.5 && Math.abs(b - T.z) < T.d / 2 + 1.5)) return 'No hay sitio';
    for (const o of [...this.obras, ...this.hechas]) if (!o.campo && Math.abs(o.x - x) < (o.w + w) / 2 + 1.6 && Math.abs(o.z - z) < (o.d2 + h) / 2 + 1.6) return 'Demasiado cerca de otro edificio'; return this.count(x, z, Math.max(w, h) / 2 + 9) ? 'Limpia antes la zona' : null;
  },
  mandoEn: () => HQ,
  /** Primer hueco bueno cerca del sitio recomendado; lo usan la guía y el mando automático. */
  sitio(id) { const d = OBRAS[id], [sx, sz] = d.s, HQ = id === 'puesto' ? HQ0 : this.mandoEn(); for (let r = 0; r < 30; r += 3) for (let i = 0, n = r ? Math.ceil(r * 1.2) : 1; i < n; i++) { const a = i / n * TAU + 0.4, x = Math.round(HQ.x + sx + Math.cos(a) * r), z = Math.round(HQ.z + sz + Math.sin(a) * r); if (!this.cabe(id, x, z)) return [x, z, 0]; } return null; },
  /** Marca un solar: descarga el material y espera a que llegue quien lo trabaje. */
  planta(id, x, z, ry = 0, gratis) {
    const d = OBRAS[id]; if (!gratis) { const no = this.cabe(id, x, z, ry); if (no) return this.emit('deny', no), null; if (this.supply < d.cost) return this.emit('deny', 'Faltan suministros'), null; this.supply -= d.cost; }
    const m = this.map, [w, d2] = this.medidas(id, ry), old = VIEJO[id] && m[VIEJO[id]]; let b = null;
    if (d.plano) { b = { x, z, w, d: d2, h: 0, hp: 1, maxHp: 1, alive: true, mesh: mesh(d.type) }; b.mesh.position.set(x, 0.02, z); b.mesh.castShadow = false; this.scene.add(b.mesh); }
    else if (old?.off) { b = old; Object.assign(b, { x, z, ry, w, d: d2, off: false, oculta: false }); b.mesh.position.set(x, 0, z); b.mesh.rotation.y = ry; b.mesh.updateMatrix(); this.nav.rect(x, z, w, d2, 1, true, b.id); this.ground.blob(x, z, Math.max(w, d2) * 0.75, 'rgb(0,60,0)'); }
    else b = m.building(d.type, x, z, ry); if (d.hp) b.maxHp = d.hp; Object.assign(b, { propia: true, ind: !d.plano && id !== 'puesto' && id !== 'torre', alive: false, broken: true, obra: true, nombre: d.name });
    const o = { id, def: d, x, z, ry, w, d2, b, p: 0, mano: 0, n: 0, cost: d.cost, work: d.work, extra: [], t: this.t }; b.obraRef = o; this.obras.push(o); if (!d.plano) { this.despeja(b); this.cimenta(o); } if (!gratis) { this.andamia(o); this.sfx('build', x, z); this.fx.dust(x, z, 10, 2); this.emit('obra', o); } return o;
  },
  /** Quien esté dentro del solar se aparta. */
  despeja(b) { for (const s of this.squads) { if (s.alt > 1) continue; if (this.rectDist(b, s.x, s.z) < 0.4) { const p = this.nav.free(s.x, s.z, 14, s.veh); s.x = p[0]; s.z = p[1]; s.base = null; } for (const m of s.members) if (this.rectDist(b, m.x, m.z) < 0.3) { const p = this.nav.free(m.x, m.z, 14); m.x = p[0]; m.z = p[1]; m.post = null; } } for (const q of this.zeds) if (this.rectDist(b, q.x, q.z) < 0.2) { const p = this.nav.free(q.x, q.z, 14); q.x = p[0]; q.z = p[1]; } },
  /** Prepara el orden en que sube cada celda: por hiladas, con las esquinas y los paños algo desiguales. */
  cimenta(o) { const R = this.ruina(o.b), M = R.M, L = M.nx * M.nz; o.R = R; o.ord = [...M.occ].map((v) => [(v / L | 0) + vn(v, R.seed) * 1.5 + vn((v % L) >> 2, R.seed + 9) * 1.6, v]).sort((a, c) => a[0] - c[0]).map((q) => q[1]); o.k = 0; R.viva.fill(0); R.cae.fill(0); R.tiz.fill(0); R.cola = []; R.n = 0; R.sucio = true; },
  andamia(o) {
    const P = this.map.pool, add = (k, x, z, r, s = 1) => o.extra.push([k, P[k].add(x, z, r, s)]), { x, z, w, d2 } = o; add('acopio', x + w / 2 + 2.4, z + d2 / 2 - 1, rnd() * 0.4); if (w * d2 > 90) add('acopio', x - w / 2 - 2.6, z - d2 / 4, H + rnd() * 0.4); if (o.def.plano) return;
    const f = (n, a, b, r) => { for (let i = 0; i < n; i++) add('andamio', x + a(i / Math.max(1, n - 1) - 0.5), z + b(i / Math.max(1, n - 1) - 0.5), r, 1.12); }, n = Math.max(1, Math.round(w / 5)), k = Math.max(1, Math.round(d2 / 5)); f(n, (v) => v * (w - 3), () => d2 / 2 + 0.9, 0); f(k, () => w / 2 + 0.9, (v) => v * (d2 - 4), H); f(n - 1 || 1, (v) => v * (w - 4), () => -d2 / 2 - 0.9, 0);
  },
  recoge(o) { for (const [k, i] of o.extra) this.map.pool[k].hide(i); o.extra = []; },
  sube(o) {
    if (o.def.plano) { o.b.mesh.scale.setScalar(0.25 + 0.67 * o.p); return; } const N = o.ord.length, k = Math.min(N, Math.floor(N * o.p)), R = o.R; if (k - o.k < N / 70 && o.p < 1) return; for (; o.k < k; o.k++) if (!R.viva[o.ord[o.k]]) { R.viva[o.ord[o.k]] = 1; R.n++; } R.sucio = true;
  },
  acaba(o, quiet) {
    const { id, b, def: d } = o, m = this.map; o.p = 1; this.obras = this.obras.filter((q) => q !== o); this.hechas.push(o); this.recoge(o); if (!d.plano) { o.k = Math.min(o.k, o.ord.length); this.sube(o); for (const v of o.R.M.occ) o.R.viva[v] = 1; o.R.n = o.R.M.N; o.R.sucio = true; } else b.mesh.scale.setScalar(0.92);
    b.obra = false; b.broken = false; b.alive = true; b.hp = b.maxHp; if (b.ind) this.sites.push(b); o.ord = null; if (SITIO[id]) Object.assign(BASE[SITIO[id]], { x: o.x, z: o.z });
    if (id === 'puesto') { const t = this.tienda; this.hq = b; b.level = 0; b.cd = 0; b.alive = true; Object.assign(HQ, { x: o.x, z: o.z }); this.hqGun.position.set(HQ.x - 5.5, 1.6, HQ.z + 6); this.hqGun.visible = true; if (t) { t.alive = false; t.oculta = true; t.mesh.visible = false; this.nav.clear(t.id); if (t.R) this.nav.clear(t.id); this.fx.dust(t.x, t.z, 8, 1.8); this.nav.rect(b.x, b.z, b.w, b.d, 1, true, b.id); } if (!this.tiene('refugio')) for (const k of ['lab', 'smelter', 'shelter']) if (!this.hechas.some((q) => SITIO[q.id] === k)) Object.assign(BASE[k], { x: HQ.x, z: HQ.z + HQDELTA }); this.muelle(); }
    if (id === 'fundicion') this.muelle(o); if (id === 'helipuerto') { Object.assign(BASE.heli1, { x: o.x, z: o.z }); b.mesh.visible = false; const p = this.nav.free(o.x + 1, o.z + 17, 14, true); Object.assign(BASE.heli2, { x: p[0], z: p[1] }); this.padM.forEach((q, i) => { const s = i ? BASE.heli2 : BASE.heli1; q.position.set(s.x, 0.02, s.z); q.visible = true; }); }
    if (id === 'plataforma') for (const r of this.rocketM) r?.position.set(o.x, 0, o.z); m.view.r = 0; this.nav.stale && this.computeFlow(); if (quiet) return; this.fx.dust(o.x, o.z, 14, 3); this.sfx('ready'); this.addXp(6); this.emit('hecha', o);
  },
  muelle(o) { const f = o || this.hechas.find((q) => q.id === 'fundicion'), p = f ? this.nav.free(f.x + 2, f.z - f.d2 / 2 - 6, 12, true) : this.nav.free(HQ.x - 14, HQ.z + 6, 12, true); Object.assign(BASE.dock, { x: p[0], z: p[1] }); },
  /** Abandona una obra a medias y recupera parte del material. */
  cancela(o) { this.obras = this.obras.filter((q) => q !== o); o.fuera = true; this.recoge(o); this.supply += Math.round(o.cost * (1 - o.p) * 0.8); if (o.campo) return this.quitaCampo(o); const b = o.b; if (o.def.plano) this.scene.remove(b.mesh); else { this.nav.clear(b.id); b.off = b.oculta = true; b.mesh.visible = false; if (!VIEJO[o.id]) { b.alive = false; } } this.sfx('tick'); },
  obraEn(x, z) { return this.obras.find((o) => Math.abs(x - o.x) < o.w / 2 + 1 && Math.abs(z - o.z) < o.d2 / 2 + 1); },
  // ---------- quien trabaja ----------
  /** Punto de trabajo alrededor de una obra. */
  tajo(o, i) { const n = Math.max(6, Math.round((o.w + o.d2) / 2)), k = (i * 5 % n + 0.5) / n, w = o.w / 2 + 1.5, d = o.d2 / 2 + 1.5, P = 4 * (w + d); let t = k * P; const L = [[-w, d, 1, 0, 2 * w], [w, d, 0, -1, 2 * d], [w, -d, -1, 0, 2 * w], [-w, -d, 0, 1, 2 * d]]; for (const [x, z, a, b, l] of L) { if (t <= l) { const p = this.nav.free(o.x + x + a * t, o.z + z + b * t, 4), kc = this.nav.campo[this.nav.i(p[0], p[1])]; if (kc > 1) return this.tajo2(o); return { x: p[0], z: p[1] }; } t -= l; } return { x: o.x, z: o.z + d }; },
  tajo2(o) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = o.x + Math.cos(a) * 2.6, z = o.z + Math.sin(a) * 2.6; if (!this.nav.isBlocked(x, z) && this.nav.campo[this.nav.i(x, z)] < 2) return { x, z }; } return { x: o.x, z: o.z }; },
  /** La tropa sin enemigo a la vista echa una mano en las obras cercanas. */
  stepPeon(s, L, dt) {
    s.pj = (s.pj || 0) - dt; if (s.pj > 0) return; s.pj = 0.7; if (s.foe || s.garrison || s.path.length || s.state === 'move' || s.d.arty) return; const O = s.tarea && !s.tarea.fuera && s.tarea.p < 1 ? s.tarea : this.obras.filter((o) => hyp(o.x - s.x, o.z - s.z) < 30 + Math.max(o.w, o.d2) / 2).sort((a, b) => (a.gente || 0) / a.work - (b.gente || 0) / b.work || hyp(a.x - s.x, a.z - s.z) - hyp(b.x - s.x, b.z - s.z))[0]; if (!O) { s.tarea = null; return; }
    let k = this.squads.reduce((n, q) => n + q.members.filter((m) => m.job?.ref === O).length, 0); const max = O.campo ? 5 : 8; for (const m of L) { if (k >= max) break; if (m.job || m.aid || m.thr) continue; const p = this.tajo(O, k + 3); m.job = { ref: O, k: 'obra', x: p.x, z: p.z, t: 0 }; k++; }
  },
  /** Mineros, técnicos y civiles: van a la obra, y si no hay ninguna vuelven a lo suyo. */
  stepFolk(dt) {
    const lab = !this.map.lab.off && !this.map.lab.broken, casa = this.map.shelter.off || this.map.shelter.broken || this.map.shelter.obra ? null : BASE.shelter; const libres = this.obras.filter((o) => !this.count(o.x, o.z, 13)); let k = 0;
    for (const q of this.folk) {
      const sci = q.k === 'sci', on = q.on = sci ? q.i < this.sci : q.i < this.idle; q.home ||= { x: q.x - (sci ? BASE0.lab : BASE0.shelter).x, z: q.z - (sci ? BASE0.lab : BASE0.shelter).z, yaw: q.yaw, a: q.an.clip }; if (!on) { q.tr = null; continue; } if (!this.cero && !this.obras.length && !q.tr && !q.fue) { q.an.step(dt); continue; }
      const O = libres.length && !(sci && lab && !this.cero) && k < 9 ? libres[k++ % Math.min(libres.length, 2)] : null; let g; if (O) { if (q.tr !== O || q.tk !== O.k) { q.tk = O.k; q.tr = O; q.p = this.tajo(O, q.i + (sci ? 4 : 0)); } g = q.p; q.fue = true; } else { q.tr = null; const c = sci ? (lab ? BASE.lab : HQ) : casa || HQ, a = (q.i + (sci ? 0.5 : 0)) * 1.3, dz = this.hq.d / 2 + 2.4; g = (sci ? lab : casa) ? { x: c.x + q.home.x, z: c.z + q.home.z } : { x: HQ.x + Math.cos(a) * 6.5, z: HQ.z + dz + Math.sin(a) * 1.6 }; }
      const D = hyp(g.x - q.x, g.z - q.z); if (D > 0.9) { q.stuck ||= 0; const h = this.walkTo(q, g.x, g.z, O ? 4.6 : 3, dt); if (h !== null) q.yaw = turn(q.yaw, h, dt * 9); if ((q.atasco = (q.atasco || 0) + dt) > 26) { q.x = g.x; q.z = g.z; q.atasco = 0; } q.an.play(O && D > 4 ? 'run' : 'walk'); }
      else { q.atasco = 0; if (O) { O.mano += dt; O.n++; q.yaw = turn(q.yaw, Math.atan2(O.x - q.x, O.z - q.z), dt * 6); q.an.play(q.ch === 'c_miner' ? 'mine' : 'work'); } else { q.yaw = turn(q.yaw, q.home.yaw, dt * 3); q.an.play(q.ch === 'c_miner' ? 'idle' : q.home.a); if (!this.cero) q.fue = false; } } q.an.step(dt);
    }
  },
  stepObras(dt) {
    this.stepFolk(dt); if (!this.obras.length) return; for (const o of [...this.obras]) {
      o.gente = o.n; const v = Math.min(12, o.mano / Math.max(dt, 1e-4)); o.mano = 0; o.n = 0; if (v > 0) { o.p = Math.min(1, o.p + v * dt / o.work); if (o.campo) this.subeCampo(o); else this.sube(o); if (this.ve(o.x, o.z, 1.1)) { if (rnd() < dt * v * 0.7) this.fx.dust(o.x + (rnd() - 0.5) * o.w, o.z + (rnd() - 0.5) * o.d2, 1, 0.9); if (!o.campo && rnd() < dt * v * 0.5) this.fx.muzzle(o.x + (rnd() - 0.5) * o.w, 0.8 + o.p * 3, o.z + (rnd() - 0.5) * o.d2, 0.35); } if ((o.ruido = (o.ruido || 0) - dt) <= 0) { o.ruido = 1.1 + rnd(); this.sfx(o.campo ? 'arm' : 'thud', o.x, o.z, { v: 0.35 }); } }
      if (o.p >= 1) o.campo ? this.acabaCampo(o) : this.acaba(o);
    }
  },
  guardaObras() { const r = (v) => Math.round(v * 100) / 100; return { cero: this.cero ? { hq: [HQ.x, HQ.z] } : null, hechas: this.hechas.filter((o) => !o.campo).map((o) => [o.id, o.x, o.z, r(o.ry), Math.round(o.b.hp)]), obras: this.obras.filter((o) => !o.campo).map((o) => [o.id, o.x, o.z, r(o.ry), r(o.p)]) }; },
  cargaObras(S) {
    if (!S) return; if (S.cero) { this.desmonta(); this.acampa(...S.cero.hq); } for (const [id, x, z, ry, hp] of S.hechas) { const o = this.planta(id, x, z, ry, true); this.acaba(o, true); if (!o.def.plano) o.b.hp = Math.max(1, hp); } for (const [id, x, z, ry, p] of S.obras) { const o = this.planta(id, x, z, ry, true); this.andamia(o); o.p = p; this.sube(o); }
  },
};
const HQDELTA = 2;
/** El mando automático levanta la base en el orden en que se necesita. */
Obras.autoObras = function () { if (!this.cero || this.obras.length > 1) return false; const L = ['puesto', 'refugio', 'cuartel', 'lab', 'fundicion', 'torre', 'polvorin', 'taller', 'cisterna', 'medico', 'helipuerto', 'plataforma'], id = L.find((k) => !this.tiene(k) && !this.obras.some((o) => o.id === k) && !this.hechas.some((o) => o.id === k)); if (!id) return false; const early = L.indexOf(id) < 4; if (this.supply < OBRAS[id].cost + (early ? 0 : 130) || this.tiene('cuartel') && !early && this.pop < 4) return early; const p = this.sitio(id); return p ? !!this.planta(id, ...p) : false; };
