// Desembarco: la gente y el material llegan en helicóptero, en camión o en aerodeslizador, y se despliegan en seguridad antes de levantar nada.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { mesh } from '../engine/assets.js'; import { HQ } from './map.js'; import { UNITS, ALLIES } from './data.js';
const TAU = Math.PI * 2, hyp = Math.hypot;
/** Cada vía de entrada tiene sus ventajas. t: segundos hasta la primera horda. */
export const VIAS = {
  heli: { name: 'Helicóptero', icon: 'blackhawk', text: 'Llega antes y ve más terreno. Carga ligera.', sup: 250, t: 200, ver: 125, mats: { acero: 6 }, cajas: 3, aviso: 'Black Hawk entrando por el este. Diez segundos para la zona.' },
  camion: { name: 'Camión', icon: 'truck', text: 'Más suministros y acero. Entra por la pista.', sup: 340, t: 180, ver: 80, mats: { acero: 16, circuitos: 2 }, cajas: 6, aviso: 'Camión en la pista. Vamos cargados hasta arriba.' },
  lcac: { name: 'Aerodeslizador', icon: 'move', text: 'Trae una camioneta artillada y material pesado.', sup: 290, t: 170, ver: 80, mats: { acero: 14, hierro: 10 }, cajas: 5, veh: 'technical', aviso: 'Aerodeslizador a la vista: cruza la arena como si fuera agua.' },
};
const GRUPO = [{ k: 'tropa', type: 'rifle', n: 3 }, { k: 'peon' }, { k: 'sci' }];

export const Desembarco = {
  initDesembarco() { this.llegadas = []; this.vueloCd = 0; },
  /** Primer desembarco de la partida. */
  desembarca(via) {
    const V = VIAS[via] || VIAS.heli, p = this.nav.free(HQ.x - 9, HQ.z + 13, 14, true), Z = this.llano = { x: p[0], z: p[1] }; this.via = via; this.supply = V.sup + (this.perks.sup || 0) * 60; for (const k in V.mats) this.mats[k] += V.mats[k]; this.reveal(Z.x, Z.z, V.ver); this.fogPix.set(this.seen); this.fogMap.needsUpdate = true;
    const C = [...GRUPO.map((c) => ({ ...c }))]; if (this.perks.mg) C.push({ k: 'tropa', type: 'mg', n: 2 }); for (const q of this.eq) if (q?.n) C.push({ k: 'tropa', type: 'rifle', n: 3, due: q.n }); for (const q of this.eq) if (q) this.conocidos[q.pid] = 1; if (V.veh) C.push({ k: 'veh', type: V.veh }); for (let i = 0; i < V.cajas; i++) C.push({ k: 'caja' }); return this.llega(via, Z, C, true);
  },
  /** Vuelo con tres especialistas más: mineros, técnicos o constructores. */
  pideVuelo() {
    if (!this.tiene('helipuerto')) return this.emit('deny', 'Construye antes un helipuerto'), false; if (this.vueloCd > 0) return this.emit('deny', `El próximo vuelo sale en ${Math.ceil(this.vueloCd)} s`), false; if (this.supply < 90) return this.emit('deny', 'Faltan suministros'), false; this.supply -= 90; this.vueloCd = 75;
    const h = this.hechas.find((o) => o.id === 'helipuerto'), p = this.nav.free(h ? h.x - 12 : HQ.x + 24, h ? h.z + 3 : HQ.z + 14, 14, true); this.llega('heli', { x: p[0], z: p[1] }, [{ k: 'peon' }, { k: 'peon' }, { k: this.sci < 4 ? 'sci' : 'peon' }]); this.emit('toast', 'Vuelo de personal en camino', 'good'); return true;
  },
  /** Rumbo de entrada más despejado para algo que va a ras de suelo. */
  rumbo(Z, D = 150) { let b = 0, bs = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; let w = 0; for (let r = 6; r < D; r += 3) for (const l of [-6, -2, 2, 6]) { const x = Z.x + Math.sin(a) * r + Math.cos(a) * l, z = Z.z + Math.cos(a) * r - Math.sin(a) * l; if (this.nav.isBlocked(x, z)) w += r < 60 ? 3 : 1; } w += Math.abs(Math.sin((a - 1.5) / 2)) * 5; if (w < bs) { bs = w; b = a; } } return b; },
  llega(via, Z, carga, inicial) {
    const L = { via, Z, carga, inicial, f: 'va', t: 0, n: carga.length }; if (via === 'lcac') {
      const a = L.a = this.rumbo(Z), o = L.obj = new THREE.Group(); o.add(mesh('lcac')); L.fans = [-1, 1].map((s) => { const f = mesh('lcac_fan'); f.position.set(s * 2.45, 4, -7.4); o.add(f); return f; }); o.scale.setScalar(1.2); this.scene.add(o); L.d = 165; L.v = 24; L.yaw = a + Math.PI; L.x = Z.x + Math.sin(a) * L.d; L.z = Z.z + Math.cos(a) * L.d; this.poneLcac(L, 0);
    } else if (via === 'camion') {
      const w = this.map.way.filter((p) => { const D = hyp(p[0] - Z.x, p[1] - Z.z); return D > 105 && D < 175 && this.nav.inside(p[0], p[1]); }), roce = (p) => this.deps.some((d) => { const ax = Z.x - p[0], az = Z.z - p[1], k = Math.max(0, Math.min(1, ((d.x - p[0]) * ax + (d.z - p[1]) * az) / (ax * ax + az * az))); return hyp(p[0] + ax * k - d.x, p[1] + az * k - d.z) < 16; }) ? 40 : 0, q = w.sort((p, r) => (roce(p) - roce(r)) || (this.count(p[0], p[1], 30) - this.count(r[0], r[1], 30)) || (r[0] - p[0]))[0] || [Z.x + 120, Z.z], s = L.s = this.squad('truck', q[0], q[1], Math.atan2(Z.x - q[0], Z.z - q[1])); L.desde = { x: s.x, z: s.z }; s.visita = true; s.d = { ...ALLIES.truck, speed: 15 }; this.stats.built--; this.sendTo(s, Z.x, Z.z);
    } else { const a = L.a = this.rumbo(Z, 40), s = L.s = this.squad('blackhawk', Z.x + Math.sin(a) * 150, Z.z + Math.cos(a) * 150, a + Math.PI); L.desde = { x: s.x, z: s.z }; s.x = L.desde.x; s.z = L.desde.z; s.visita = true; s.d = { ...UNITS.blackhawk, npc: true, pop: 0, cap: 0, speed: 24 }; s.pad = { x: 9e3, z: 9e3 }; s.alt = 15; s.rev = 1; s.land = true; s.path = [{ x: Z.x, z: Z.z }]; s.state = 'move'; this.stats.built--; }
    this.llegadas.push(L); return L;
  },
  poneLcac(L, dt) {
    const o = L.obj, m = this.fr * 0.13; o.position.set(L.x, 0.12 + Math.sin(this.t * 5) * 0.05 * (L.f === 'baja' ? 0.2 : 1), L.z); o.rotation.y = L.yaw; o.rotation.x = Math.sin(this.t * 1.9) * 0.012; for (const f of L.fans) f.rotation.z += dt * 30 * (L.f === 'baja' ? 0.35 : 1); if (!dt) return;
    const k = Math.min(1, Math.abs(L.v) / 16), n = Math.sin(L.yaw), c = Math.cos(L.yaw); if ((L.ru = (L.ru || 0) - dt) <= 0) { L.ru = 0.42; this.sfx('rotor', L.x, L.z, { v: 0.5 + 0.4 * k, far: true }); } if (k < 0.05) return;
    if ((L.hu = (L.hu || 0) - Math.abs(L.v) * dt) <= 0) { L.hu = 2.4; this.marca('hierba', L.x, L.z, L.yaw, 9, 13, 0.55, 0, true); this.marca('hierba', L.x, L.z, L.yaw, 9, 12, 0.35, 0); } for (let i = 0; i < 2; i++) if (rnd() < dt * 26 * k) { const s = rnd() < 0.5 ? -1 : 1, b = (rnd() - 0.6) * 18, w = 5.6; this.fx.puff(L.x + c * s * w + n * b, 0.6, L.z - n * s * w + c * b, { r: 0.9, g: 0.74, b: 0.52, al: 0.5, s0: 1.8, s1: 6.5, life: 1.9, vx: c * s * 9 + (rnd() - 0.5) * 3, vz: -n * s * 9 + (rnd() - 0.5) * 3, vy: 0.9, drag: 1.4 }); }
    this.near(L.x, L.z, 7, (q) => { if (k > 0.3) this.killZed(q); });
  },
  puerta(L) { const s = L.s; if (L.via === 'lcac') return [L.x + Math.sin(L.yaw) * 13, L.z + Math.cos(L.yaw) * 13, L.yaw]; const a = s.yaw + (L.via === 'heli' ? (L.lado = -(L.lado || 1)) * Math.PI / 2 : Math.PI), r = L.via === 'heli' ? 2.6 : 5.4; return [s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, a]; },
  /** Baja una persona, un vehículo o una caja. */
  baja(L, c) {
    const [x, z, a] = this.puerta(L), Z = L.Z; this.sfx(c.k === 'caja' ? 'crate' : 'garrison', x, z, { v: 0.6 }); if (c.k === 'tropa') {
      if (!c.s) { const p = this.nav.free(Z.x + Math.sin(a) * 13, Z.z + Math.cos(a) * 13, 10), s = c.s = this.squad(c.type, x, z, a); if (this.red) this.dueno(s, this.eq[c.due] ? c.due : 0); while (s.members.length) s.members.pop(); s.x = p[0]; s.z = p[1]; s.base = { x: p[0], z: p[1] }; if (this.mod.startRank) { /* ya asciende al crearse */ } c.i = 0; }
      const s = c.s; this.addMember(s, c.i++); const m = s.members.at(-1); m.x = x; m.z = z; m.yaw = a; m.post = null; if (c.i < c.n) return false; return true;
    }
    if (c.k === 'veh') { const s = this.squad(c.type, x, z, a); this.move(s, x + Math.sin(a) * 9, z + Math.cos(a) * 9); return true; }
    if (c.k === 'caja') { L.c = (L.c || 0) + 1; const p = this.nav.free(Z.x + Math.sin(a) * (L.via === 'lcac' ? 6 : 8) + (L.c % 3) * 3.4 - 3.4, Z.z + Math.cos(a) * 8 + (L.c / 3 | 0) * 2.8, 6), P = this.map.pool; (this.bultos ||= []).push(['crate', P.crate.add(p[0], p[1], rnd() * 0.8)]); this.fx.dust(p[0], p[1], 3, 0.9); return true; }
    const sci = c.k === 'sci', i = sci ? this.sci : this.idle; this.people++; if (sci) this.sci++; const q = this.folk.find((o) => (o.k === 'sci') === sci && o.i === i); if (q) { q.x = x; q.z = z; q.yaw = a; q.on = true; q.atasco = 0; } return true;
  },
  stepLlegadas(dt) {
    this.vueloCd = Math.max(0, this.vueloCd - dt); if (!this.llegadas.length) return;
    this.llegadas = this.llegadas.filter((L) => {
      const s = L.s; L.t += dt; if (L.via === 'lcac') {
        if (L.f === 'va') { L.v = Math.max(1.2, Math.min(24, L.d * 0.55)); L.d -= L.v * dt; if (L.d < 0.4) { L.f = 'baja'; L.t = 0; L.v = 0; this.sfx('slam', L.x, L.z, { v: 0.4 }); this.fx.dust(L.x, L.z, 18, 5); } } else if (L.f === 'vuelve') { L.v = Math.min(24, L.v + dt * 5); L.d += L.v * dt; if (L.d > 175) { this.scene.remove(L.obj); return false; } }
        L.x = L.Z.x + Math.sin(L.a) * (L.d + 11); L.z = L.Z.z + Math.cos(L.a) * (L.d + 11); this.poneLcac(L, dt);
      } else {
        if (!s.alive) { this.emit('toast', 'Hemos perdido el transporte', 'bad'); for (const c of L.carga) if (c.k !== 'veh') while (!this.baja(L, c)); this.emit('llegada', L); return false; }
        const D = hyp(s.x - L.Z.x, s.z - L.Z.z); s.hp = Math.max(s.hp, s.maxHp * 0.3); if (L.f === 'va') { if (L.via === 'heli' ? s.alt < 0.25 && D < 14 : D < 7 || (!s.path.length && (this.sendTo(s, L.Z.x, L.Z.z), D < 16))) { L.f = 'baja'; L.t = 0; if (s.path) s.path = []; } else if (L.t > 60) { L.f = 'baja'; L.t = 0; } } else if (L.f === 'vuelve') { if (hyp(s.x - L.desde.x, s.z - L.desde.z) < 14 || L.t > 45 || (L.via === 'heli' && D > 145)) { s.alive = false; this.squads.splice(this.squads.indexOf(s), 1); this.scene.remove(s.obj); return false; } if (L.via === 'camion' && !s.path.length) this.sendTo(s, L.desde.x, L.desde.z); }
      }
      if (L.f === 'baja' && L.t > 0.7) { const c = L.carga[0]; if (c) { if (this.baja(L, c)) L.carga.shift(); L.t = 0.7 - (c.k === 'caja' ? 0.3 : 0.55); } else if (L.t > 1.6) { L.f = 'vuelve'; L.t = 0; if (s) { if (L.via === 'heli') { s.land = false; s.path = [{ ...L.desde }]; s.state = 'move'; } else this.sendTo(s, L.desde.x, L.desde.z); } if (L.inicial) { const v = L.s || L, c = [[12, 4], [-13, 4], [0, 14], [-12, -8]].map(([a, b]) => this.nav.free(L.Z.x + a, L.Z.z + b, 10, true)).sort((p, q) => hyp(q[0] - v.x, q[1] - v.z) - hyp(p[0] - v.x, p[1] - v.z)); this.acampa(...(c.find((p) => hyp(p[0] - v.x, p[1] - v.z) > 11 && hyp(p[0] - 104, p[1] - 100) > 12) || c[0])); } this.emit('llegada', L); } } return true;
    });
  },
};
