// Logística: munición y combustible que se gastan, puntos de reabastecimiento, camión de reparto, líneas de suministro que se cortan,
// y las ventajas de colocarse bien: fuego cruzado, fuego rasante, altura y sectores de tiro asignados.
import { rnd } from './azar.js'; import { HQ } from './map.js';
const hyp = Math.hypot, TAU = Math.PI * 2, gap = (a, b) => { const d = Math.abs(a - b) % TAU; return d > Math.PI ? TAU - d : d; };
/** Cargadores que lleva encima cada soldado; el resto hay que traérselo. */
export const CARGA = { rifle: 6, mg: 6, medic: 5, sap: 5, gren: 6, sniper: 10, at: 5, op: 8 };
/** Metros que recorre cada vehículo con el depósito lleno: los más pesados beben más. */
export const ALCANCE = { technical: 2600, apc: 2000, bradley: 1600, tank: 1250, mlrs: 1700, paladin: 1400, tel: 1600, logi: 5200 };
const PASO = 0.25;

export const Logistica = {
  initLogistica() { this.logT = 0; this.linT = 2; this.linK = 0; this.stats.cruz = 0; },
  /** En las misiones sin base cada cual lleva lo que lleva y no se cuenta. */
  get cuenta() { return !this.mission || !!this.mission.def.base; },
  gasta(s) { if (!CARGA[s.type] || s.d.npc || !this.cuenta) return; s.mun = Math.max(0, (s.mun ?? 1) - 1 / (CARGA[s.type] * s.d.n)); if (s.mun <= 0 && !s.seca) { s.seca = true; this.falto(s, 'sin munición: racionan el fuego'); } },
  gastaV(s, k = 1) { if (s.d.fixed || s.d.npc || s.d.air || !this.cuenta) return; s.mun = Math.max(0, (s.mun ?? 1) - k / (s.d.rate * 170)); if (s.mun <= 0 && !s.seca) { s.seca = true; this.falto(s, 'sin munición'); } },
  falto(s, t) { if (this.t - (this.falT || -99) < 12) return; this.falT = this.t; this.emit('toast', `${s.d.name}: ${t}`, 'bad', s); this.sfx('warn', undefined, undefined, { v: 0.35 }); },
  rueda(s, m) { const A = ALCANCE[s.type]; if (!A || s.d.npc || !this.cuenta) return; s.gas = Math.max(0, (s.gas ?? 1) - m / A); if (s.gas <= 0 && !s.seco) { s.seco = true; this.falto(s, 'sin combustible: va a rastras'); } },
  /** Qué ofrece el lugar donde está la escuadra: munición y combustible por segundo. */
  fuente(s) {
    let m = 0, g = 0, por = ''; const at = (o, r) => hyp(o.x - s.x, o.z - s.z) < r, si = (a, b, n) => { if (a > m) { m = a; por = n; } g = Math.max(g, b); }; if (this.hq.alive && at(HQ, 36)) si(0.05, 0.05, 'la base');
    for (const o of this.hechas) if (o.b.alive !== false && !o.b.broken) { if (o.id === 'polvorin' && at(o, 52)) si(0.17, 0, 'el polvorín'); else if (o.id === 'cisterna' && at(o, 46)) si(0, 0.17, 'el depósito'); else if (o.id === 'taller' && at(o, 30)) si(0, 0.05, 'el taller'); }
    if (!this.cero && at(HQ, 52)) si(0.1, 0.1, 'la base'); for (const q of this.sectors) if (q.own && !q.corte && at(q, 24)) si(q.fwd ? 0.07 : 0.035, q.fwd ? 0.07 : 0.03, q.name); return { m, g, por };
  },
  stepLogistica(dt) {
    if (this.phase === 'intro') return; this.linT -= dt; if (this.linT <= 0) { this.linT = 1.6; this.linea(); } this.logT -= dt; if (this.logT > 0) return; this.logT += PASO; const flojo = this.short ? 0.2 : 1;
    for (const o of this.hechas) if (o.id === 'polvorin' || o.id === 'cisterna') { const mal = o.b.broken || o.b.alive === false; if (mal && !o.reventon) { o.reventon = true; const mu = o.id === 'polvorin'; this.explode(o.x, o.z, mu ? 17 : 14, mu ? 520 : 380, { medium: 1.8, fuel: !mu, ff: 0.6 }); if (mu) for (let i = 1; i < 7; i++) this.after(i * 0.45 + rnd() * 0.3, () => { const a = rnd() * TAU, r = 3 + rnd() * 9; this.explode(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r, 5, 120, { ff: 0.4 }); }); this.emit('toast', mu ? 'Ha volado el polvorín' : 'Arde el depósito de combustible', 'bad', o); if (!mu) this.stock = Math.max(0, this.stock - 25); } else if (!mal) o.reventon = false; }
    if (!this.cuenta) return; const camiones = this.squads.filter((s) => s.type === 'logi' && s.alive), conv = this.convoy?.cars.filter((s) => s.type === 'truck' && s.alive && !s.done) || [];
    for (const s of this.squads) {
      if (s.d.npc || s.d.fixed || s.d.air || !s.alive || s.aboard) continue; if (s.type === 'logi') { this.reparto(s); continue; } s.mun ??= 1; if (s.veh) s.gas ??= 1; if (s.mun >= 1 && (s.gas ?? 1) >= 1) { s.sum = ''; continue; }
      let { m, g, por } = this.fuente(s), T = null; for (const c of camiones) if (c.carga > 0 && hyp(c.x - s.x, c.z - s.z) < 17) T = c; if (!T && conv.some((c) => hyp(c.x - s.x, c.z - s.z) < 14)) { m = Math.max(m, 0.05); g = Math.max(g, 0.05); por ||= 'el convoy'; } if (T) { m = Math.max(m, 0.12); g = Math.max(g, 0.12); por = 'el camión'; }
      s.sum = m || g ? por : ''; if (!m && !g) continue; const k = (T ? 1 : flojo) * PASO * (s.foe ? 0.5 : 1), a = Math.min(1 - s.mun, m * k), b = s.veh ? Math.min(1 - s.gas, g * k) : 0; s.mun += a; if (s.veh) s.gas += b; const peso = a * (s.veh ? 1.6 : 1) + b * 1.8; if (T) T.carga = Math.max(0, T.carga - peso * 0.085); else if (!this.short) this.stock = Math.max(0, this.stock - peso * 0.7);
      if (s.mun > 0.15) s.seca = false; if (s.gas > 0.1) s.seco = false; if (s.mun >= 0.99 && s.pidio) { s.pidio = false; this.sfx('crate', s.x, s.z, { v: 0.5 }); this.emit('float', s.x, s.z, 'MUNICIONADA', 'good'); }
    }
    const tl = this.hechas.find((o) => o.id === 'taller' && !o.b.broken && o.b.alive !== false); if (tl) for (const s of this.squads) if (s.veh && !s.d.npc && s.hp < s.maxHp && hyp(s.x - tl.x, s.z - tl.z) < 28) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.04 * PASO);
  },
  /** El camión reparte solo: va a quien ande corto, descarga y vuelve a cargar. Una orden tuya manda más. */
  reparto(s) {
    s.carga ??= 1; const F = this.fuente(s); if (F.m && s.carga < 1) { const a = Math.min(1 - s.carga, (this.short ? 0.02 : 0.09) * PASO); s.carga += a; this.stock = Math.max(0, this.stock - a * 9); if (s.gas !== undefined) s.gas = Math.min(1, s.gas + 0.05); }
    if (s.state === 'move') { s.rep = null; s.manT = Math.max(s.manT || 0, this.t + 8); return; } if (this.t < (s.manT || 0) || this.t < (s.rpT || 0)) return; s.rpT = this.t + 1.5; const falta = (q) => (q.d.npc || q.d.fixed || q.d.air || q === s || q.type === 'logi' || !q.alive || q.z > 1354 ? 0 : Math.max(0.6 - (q.mun ?? 1), q.veh ? 0.5 - (q.gas ?? 1) : 0)); const C = s.rep; if (C && C.alive && falta(C) > -0.3 && Math.max(1 - (C.mun ?? 1), 1 - (C.gas ?? 1)) > 0.08 && s.carga > 0.04) { if (hyp(C.x - s.x, C.z - s.z) > 13) this.irA(s, C.x, C.z); else s.path = []; s.duty = `Abastece: ${C.d.name}`; return; }
    s.rep = null; if (s.carga > 0.3) { let b = null, w = 0; for (const q of this.squads) { const f = falta(q); if (f <= 0 || this.fuente(q).m > 0) continue; const D = hyp(q.x - s.x, q.z - s.z), v = f * 100 - D * 0.12; if (this.menace?.(q.x, q.z, 14) > 9) continue; if (v > w) { w = v; b = q; } } if (b) { s.rep = b; b.pidio = true; this.irA(s, b.x, b.z); s.duty = `Reparte a ${b.d.name}`; return; } }
    if (s.carga < 0.95 && !F.m) { this.irA(s, HQ.x + 6, HQ.z + 17); s.duty = 'Vuelve a cargar'; } else s.duty = s.carga < 0.95 ? 'Cargando' : 'Lista para repartir';
  },
  irA(s, x, z) { const e = s.path.at(-1); if (e && hyp(e.x - x, e.z - z) < 8) return; const p = this.nav.free(x, z, 12, true); this.move(s, p[0], p[1]); s.state = 'idle'; },
  /** Una línea de suministro cada vez: si hay un nido o un campamento encima del camino, el sector no recibe nada. */
  linea() {
    const L = this.sectors.filter((s) => s.own); if (!L.length) return; const q = L[this.linK++ % L.length], was = q.corte; if (!q.via || q.viaT < this.t) { q.via = this.nav.path(HQ.x + 6, HQ.z + 17, q.x, q.z, true).map((p) => [p.x, p.z]); q.viaT = this.t + 90; }
    let malo = null; const P = [[HQ.x, HQ.z], ...q.via, [q.x, q.z]], cerca = (o, r) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((o.x - a) * u + (o.z - b) * v) / (u * u + v * v || 1))); if (hyp(a + u * t - o.x, b + v * t - o.z) < r) return true; } return false; };
    for (const n of this.nests) if (n.alive && cerca(n, 26)) { malo = n; break; } if (!malo) for (const c of this.camps) if (c.alive && cerca(c, 30)) { malo = c; break; } q.corte = malo ? malo.name || 'un nido' : null; if (q.corte && !was) this.emit('toast', `Línea cortada: ${q.name} no recibe nada por culpa de ${q.corte}`, 'bad', malo); else if (!q.corte && was) this.emit('toast', `Línea abierta hasta ${q.name}`, 'good', q);
  },
  // ---------- posición ----------
  /** Ventaja del tirador: ángulo cruzado con otra escuadra, altura y sector asignado. Devuelve [daño, puntería]. */
  ventaja(s, m, q, a, dist) {
    let k = 1, h = 0; if (q.nest) return [1, 0]; const y = m ? m.y : s.garrison?.h || 0; if (y > 3) { h += 0.07; k *= 1.08; } if (s.arc && gap(a, s.arc.a) < s.arc.w) h += 0.08; const de = s.id; if (q.fxA !== undefined && q.fxS !== de && this.t - q.fxT < 1.4 && gap(q.fxA, a) > 1.05) { k *= 1.25; this.stats.cruz++; if (q.d.bandit) q.sup = Math.min(1, (q.sup || 0) + 0.08); if (this.t > (this.cruT || 0) && !q.off) { this.cruT = this.t + 14; this.emit('float', q.x, q.z, 'FUEGO CRUZADO', 'good'); } } if (q.fxS !== de || this.t - (q.fxT || 0) > 0.5) { q.fxA = a; q.fxS = de; q.fxT = this.t; } return [k, h];
  },
  /** Fuego rasante de ametralladora: la ráfaga sigue a la altura de un hombre y alcanza al que viene detrás. */
  rasa(s, q, a, dmg) { const S = Math.sin(a), C = Math.cos(a); let b = null, w = 9; this.near(q.x + S * 5, q.z + C * 5, 5, (o) => { if (o === q || o.dead) return; const u = (o.x - q.x) * S + (o.z - q.z) * C, v = Math.abs((o.x - q.x) * C - (o.z - q.z) * S); if (u > 0.4 && u < w && v < 0.8) { w = u; b = o; } }); if (b) this.hitZed(b, dmg * 0.5, s); },
  /** Dirección principal de tiro de las escuadras elegidas; apuntando encima de ellas se quita. */
  sector(L, x, z) { let n = 0, fuera = false; for (const s of L) { if (s.d.arty || s.d.npc || s.d.air || s.type === 'logi') continue; n++; if (hyp(s.x - x, s.z - z) < 4) { s.arc = null; fuera = true; } else s.arc = { a: Math.atan2(x - s.x, z - s.z), w: s.d.ch === 's_mg' ? 0.5 : 0.65 }; } if (!n) return this.emit('deny', 'Elige infantería o vehículos con armas'), false; this.sfx('order', undefined, undefined, { v: 0.5 }); this.emit('toast', fuera ? 'Sector libre: cubren todo alrededor' : 'Sector de tiro asignado', 'good'); return true; },
};
