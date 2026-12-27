// Radio: avisos sueltos (LINES) y conversaciones enteras entre unidades (charlas.js). Una sola voz a la vez; lo importante interrumpe o espera su turno.
// Todo esto es sonido: no toca la simulación, así que en cooperativo cada equipo oye su propia radio.
import { CHARLAS, OK, GRITOS, VOZ, idVoz, lee } from './charlas.js'; import { biomeAt } from '../game/biomes.js'; import { HORDAS } from '../game/rapida.js'; import { AVISOS } from './avisos.js'; import { EN } from './onda.js';
export const VOICE_FILES = Object.entries(AVISOS).flatMap(([w, l]) => Object.entries(l).flatMap(([k, L]) => L.map((_, i) => `v_${w}_${k}${i}`)));
// segundos mínimos entre dos frases del mismo tipo: las órdenes contestan a menudo, pero no a cada clic
const REST = { sel: 5, go: 4, gar: 5, attack: 8, fire: 6, swarm: 28, down: 22, big: 16, brute: 40, scream: 40, ready: 14, wave: 20, cap: 6, satk: 35, slost: 20, hqhit: 45, hqlow: 60, loaded: 20, air: 5, mortar: 12, convoy: 10, ambush: 20, deliver: 20, short: 60, raid: 20, start: 10, hit: 14, truck: 8, arrive: 20, thanks: 20, loot: 25, seen: 16, burn: 30, alarm: 25, hurt: 14 };
const PRI = { sel: 1, go: 1, gar: 1, ready: 1, big: 2, down: 2, swarm: 2, attack: 2, fire: 2, brute: 3, scream: 3, loaded: 2, mortar: 2, air: 3, cap: 3, satk: 3, slost: 3, wave: 4, nest: 4, hqhit: 4, hqlow: 5, intro: 4, nestlast: 6, tide: 6, win: 7, lose: 7, convoy: 4, ambush: 5, deliver: 3, clost: 4, short: 4, raid: 4, found: 3, camp: 4, campall: 5, start: 3, hit: 3, truck: 4, arrive: 3, thanks: 2, loot: 2, seen: 2, burn: 2, alarm: 2, hurt: 1 };
/** Segundos que han de pasar antes de volver a hablar de lo mismo. */
const PAUSA = { nuevo: 55, blindado: 60, obra: 45, zanja: 60, rescate: 40, rango: 150, edificio: 45, sector: 20, sectorp: 30, oleada: 25, limpio: 40, aprende: 90, tierra: 40, bruto: 60, baja: 50, herido: 60, misil: 45, aire: 30, municion: 100, bomba: 40, dron: 30, derrumbe: 60, tormenta: 90, minamal: 45, agobio: 40, bajan: 30, combate: 0, bandidos: 40 };
/** Cuánto ha de callar la radio (segundos) antes de otra frase, según lo que importe: [lo corriente, un suceso, algo grave]. Lo urgente (5 o más) no espera nunca. Y cada cuánto, como mucho, alguien rompe el silencio por su cuenta: [en calma, en plena pelea]. */
export const RATO = { poca: { n: 'Solo lo importante', calla: [90, 45, 12], solo: null }, normal: { n: 'De vez en cuando', calla: [38, 20, 6], solo: [[95, 170], [60, 110]] }, mucha: { n: 'Sin parar', calla: [3, 1, 0], solo: [[20, 44], [11, 20]] } };
/** Conversaciones que solo tienen sentido en un momento concreto del mismo suceso: [principio, fin). */
const TROZO = { cae: ['derrumbe', 0, 1], caido: ['derrumbe', 1], bomba: ['bomba', 0, 1], limpiaBomba: ['bomba', 1], fuego: ['misil', 0, 1], impacto: ['misil', 1], herido: ['herido', 0, 1], curado: ['herido', 1], cavada: ['zanja', 0, 1], alambrada: ['zanja', 1, 2], parapeto: ['zanja', 2] };
/** Con qué aparato habla cada uno y qué se oye de fondo mientras tiene el botón pulsado (canal.js). */
const APARATO = { m: 'mando', V: 'mando', I: 'mando', h: 'piloto', c: 'cabina', d: 'banda' }, FONDO = { m: 'mando', I: 'mando', h: 'piloto', c: 'cabina', d: 'viento', u: 'viento', R: 'viento', D: 'viento' };
/** Lo sucia que llega la voz de cada uno en las mejores condiciones. */
const RUIDO = { m: 0.06, V: 0.08, I: 0.14, t: 0.24, s: 0.18, h: 0.30, u: 0.26, c: 0.26, d: 0.48 };
const NARRA = [[/Salas/, 'V', 0.25], [/Ibarra/, 'I', 0.15], [/Rivas/, 'R', 0.3], [/Dávila/, 'D', 0.45], [/Cuervo/, 'D', 0.55], [/Prisionero/, 't', 0.3], [/observatorio/, 'c', 0.9]];
/** Voz que lee a un personaje de la historia, y con qué ruido llega. */
export const quienNarra = (w) => NARRA.find(([r]) => r.test(w)) || null;
const R0 = () => Math.random(), uno = (L) => L[R0() * L.length | 0], entre = (a, b) => a + R0() * (b - a);
const GRITA = new Map(Object.entries(GRITOS).flatMap(([q, L]) => L.map((t) => [t, q]))); // quién sabe gritar cada frase
export class Radio {
  constructor(audio) { this.audio = audio; this.modo = 'normal'; this.fin = -99; this.last = {}; this.prev = {}; this.sub = () => {}; this.calla = 0; try { this.oidas = JSON.parse(localStorage.getItem('hc-radio')) || []; } catch { this.oidas = []; } }
  /** Enciende el aparato para una partida. En Supervivencia basta con esto: no hay tropa que hable. */
  abre(g) { this.last = {}; this.g = g; this.quieto = 0; }
  bind(g) {
    this.abre(g); this.t = 0; this.espera = entre(30, 50); this.pelea = 0; this.dura = 0; this.antes = -1; const A = this.audio, on = (k, f) => g.listen(k, f), S = (key, who = 'm', s) => this.say(key, who, s), C = (...a) => this.charla(...a), seen = (s) => g.stage.onScreen(s.x, s.z);
    /** Conversación o, si no hay ninguna que venga a cuento, el aviso suelto de siempre. */
    const O = (p, sit, pri, f) => { if (R0() > p || !C(sit, pri)) f(); }, D = (s, sit, pri, o) => this.after(s, () => C(sit, pri, o));
    on('wave', () => { S('wave'); D(entre(5, 9), 'oleada', 2); }); on('capture', () => O(0.55, 'sector', 3, () => S('cap'))); on('sectorAttack', () => S('satk')); on('sectorLost', () => O(0.5, 'sectorp', 3, () => S('slost'))); on('nest', (n, left) => (left ? O(0.6, 'nido', 4, () => S('nest')) : S('nestlast'))); on('tide', () => { this.after(4.5, () => S('tide')); D(16, 'aurora', 4); }); on('end', (win) => (g.rap ? A.dice(win ? 'q_victoria' : 'q_derrota', 7) : S(win ? 'win' : 'lose')));
    on('hq', (k) => { S(k); D(4, 'agobio', 3); }); on('loaded', () => S('loaded')); on('power', (id) => { if (id === 'mortar') return S('mortar'); if (id === 'reaper' || !C('aire', 3)) S('air'); }); on('fire', (s) => { if (!g.rap && R0() < 0.35 && C('fuego', 3)) return; S('fire', this.who(s), s); }); on('impact', () => D(entre(3, 4), 'impacto', 2));
    on('order', (kind, x, z, list) => S({ garrison: 'gar', attack: 'attack' }[kind] || 'go', this.who(list[0]), list[0])); on('combo', (n) => { if (n >= 20) S('big', this.any()); }); on('scream', (q) => { if (seen(q)) S('scream', this.any()); });
    on('lost', (s) => { const era = this.en?.s === s; if (era) this.corte(); if (s.d.fixed || s.d.npc) return; if (s.d.air) return this.after(era ? 1.6 : 0.1, () => C('derribo', 5)); this.after(era ? 1.8 : 0.5, () => S('down', this.who(s) === 'a' ? 'b' : 'a')); if (!s.veh) D(entre(4, 6), 'baja', 2); }); on('down', (s) => { if (seen(s) && R0() < 0.3) C('herido', 2); }); on('saved', (s) => { if (seen(s) && R0() < 0.5) C('curado', 2); });
    on('ready', (s) => { if (s.visita) return; if (s.d.air) return O(0.7, 'aire', 2, () => S('ready', 'a')); if (R0() < 0.5 && C(s.veh ? 'blindado' : 'nuevo', 2)) return; S('ready', this.who(s), s); });
    on('convoy', () => { S('convoy'); this.after(4, () => S('start', 'c')); }); on('convoyHit', (Q, s) => { S('ambush'); this.after(3, () => { if (g.convoy === Q) S('hit', 'c'); }); this.after(6.5, () => { if (s.alive && seen(s)) S('loot', 'd'); }); });
    on('truckLost', () => { if (this.en?.q === 'c' && this.en.s?.alive === false) this.corte(); if (g.convoy?.cars.some((s) => s.alive && !s.done)) S('truck', 'c'); }); on('delivery', (Q) => { if (Q.inn === 1) S('arrive', 'c'); });
    on('convoyEnd', (Q) => { if (!Q.inn) return S('clost'); S('deliver'); if (Q.hit) this.after(3.5, () => S('thanks', 'c')); }); on('shortage', (v) => { if (v) S('short'); });
    on('raid', () => O(0.5, 'bandidos', 4, () => S('raid'))); on('campFound', () => O(0.6, 'campamento', 3, () => S('found'))); on('camp', (c, left) => S(left ? 'camp' : 'campall')); on('banditDown', (q) => { if (seen(q) && R0() < 0.3) S('hurt', 'd'); });
    // todo lo que antes solo se leía en un aviso ahora también se comenta
    on('llegada', () => { if (g.phase !== 'intro') C('bajan', 2, { sin: 'h' }); }); on('unload', () => C('bajan', 2)); on('aprende', () => D(11, 'aprende', 3)); on('burrow', () => D(1.5, 'tierra', 3)); on('breach', () => C('agobio', 3)); on('cleared', () => { if (R0() < 0.6) C('edificio', 2); }); on('collapse', (b) => { if (seen(b)) D(2.5, 'caido', 2); }); on('cruje', (b, cerca) => { if (cerca) C('cae', 4); });
    on('hole', () => C('tunel', 3)); on('ied', () => C('bomba', 3)); on('float', (x, z, k) => { if (k === 'Desactivado') D(1, 'limpiaBomba', 2); }); on('fpv', () => C('dron', 4)); on('toast', (k) => { if (/sin munición/.test(k)) C('municion', 2); });
    on('mineUp', () => C('mina', 3)); on('mineAttack', () => C('minamal', 4)); on('tech', () => C('lab', 3)); on('piece', () => C('cohete', 3)); on('people', () => C('rescate', 3)); on('rescue', () => C('rescate', 3)); on('rank', () => { if (R0() < 0.3) C('rango', 1.5); }); on('hecha', (o) => { const k = o.def ? 'obra' : { zanja: 'cavada', alambre: 'alambrada', saco: 'parapeto', gavion: 'parapeto', nido: 'parapeto' }[o.id]; if (k) C(k, 2); });
    on('storm', () => D(3, 'tormenta', 2)); on('dusk', () => D(4, 'noche', 3)); on('dawn', () => D(3, 'dia', 3)); on('oleada', (n, k, L) => D(1.2, n >= HORDAS ? 'penultima' : 'oleada', 3)); on('ronda', () => D(1.5, 'limpio', 3));
    on('say', (m, k) => this.grita(m, k)); if (g.cero && g.phase === 'intro') this.after(3, () => C('bajan', 4, { con: g.llegadas?.some((q) => q.via !== 'heli') ? null : 'h' }));
  }
  after(s, f) { const g = this.g; g.after(s, () => { if (this.g === g && !g.over) f(); }); }
  who(s) { return s && s.voice ? s.voice : (s ? (s.voice = Math.random() < 0.5 ? 'a' : 'b') : this.any()); }
  any() { return Math.random() < 0.5 ? 'a' : 'b'; }
  /** Desde dónde se habla: la escuadra, el vehículo o el sitio de quien tiene la palabra. Nada si está fuera del mapa o en la base. */
  quien(q) {
    const g = this.g; if (!g || g.vida) return null; const T = g.stage.target, cerca = (L) => { let b = null, d = 1e9; for (const s of L || []) { const D = Math.hypot(s.x - T.x, s.z - T.z); if (D < d) { d = D; b = s; } } return b; }, S = (f) => cerca(g.squads.filter((s) => !s.d.npc && !s.d.fixed && f(s)));
    if (q === 'a' || q === 'b') { const s = S((w) => w.voice === q && w.members?.length && !w.veh) || S((w) => !w.voice && w.members?.length && !w.veh) || S((w) => w.voice === q && !w.d.air && !w.d.arty); if (s) s.voice ||= q; return s; } if (q === 'c') return cerca(g.convoy?.cars.filter((s) => s.alive && !s.done)); if (q === 'd') return cerca(g.bandits.filter((z) => !z.dead)); if (q === 'p') return cerca(g.sites?.filter((s) => s.dep && !s.broken).map((s) => s.dep));
    return q === 'h' ? S((s) => s.d.air) : q === 'u' ? S((s) => s.type === 'sniper') : q === 't' ? S((s) => s.type === 'sap') : q === 's' ? S((s) => s.type === 'medic') : null;
  }
  /** Lo sucia que llega la voz (0 a 1): empeora con la distancia a la base, la tormenta, la aurora y los túneles; con la Antena de radio en nuestras manos llega mucho mejor. */
  senal(q, s) {
    const g = this.g, casa = q === 'm' || q === 'V'; if (!g) return 0.2; const ant = g.sectors?.some((w) => w.id === 'radio' && w.own), lejos = s && !g.rap && !g.vida && !(g.mission && !g.mission.def.base) ? Math.min(1, Math.hypot(s.x - g.hq.x, s.z - g.hq.z) / 1500) : 0, bajo = (s ? s.z : g.stage.target.z) > 1354;
    return Math.min(0.9, (RUIDO[q] ?? 0.16) + lejos * (ant ? 0.2 : 0.5) + (casa ? 0.12 : 0.36) * (g.storm || 0) + (g.phase === 'tide' ? 0.12 : 0) + (bajo ? 0.32 : 0));
  }
  /**
   * Abre el micrófono de `q` con una frase: aparato, fondo, señal y sitio según dónde esté y qué lleve entre manos. Devuelve false si no le dejan.
   * o: { b, t: texto, s: quién habla, m: qué soldado, rad, ap, nombre, sinto, de, fin, corta, mudo: sin subtítulo }
   */
  emite(q, n, pri, o = {}) {
    const A = this.audio, s = o.s?.alive === false ? null : o.s || this.quien(q), k = o.rad ?? this.senal(q, s), veh = s?.veh && !s.d?.air, pie = s && !s.veh && s.members?.length, fuera = () => { if (this.en !== en) return; this.en = null; this.fin = performance.now() / 1000; EN.s = null; EN.v = 0; A.micro(null); if (en.m) { en.m.an.voz = 0; en.m.an.habla = 0; } this.sub(null, null, null, this.pierde ? 'rota' : 0); }, en = { q, s, m: o.m || (pie ? s.members.find((w) => w.st !== 'down') || s.members[0] : null) };
    return A.voice(n, pri, { b: o.b, de: o.de, rad: k, ap: o.ap || APARATO[q] || (veh ? 'cabina' : 'tropa'), fondo: o.rad !== undefined && o.ap ? 'viento' : FONDO[q] || (s?.d?.air ? 'piloto' : veh ? 'cabina' : 'viento'), tunel: !!s && s.z > 1354, sinto: o.sinto, lado: s && q !== 'm' ? A.lado(s.x, s.z, 0.35) : 0, x: pie ? s.x : undefined, z: pie ? s.z : undefined,
      empieza: (me) => { this.en = en; en.k = k; EN.s = s; EN.q = q; EN.t = 0; A.micro(s); if (o.t && !o.mudo) this.sub(o.nombre || VOZ[q], o.t, q, { ini: me.ini, dur: me.dur, k }); }, fin: () => { fuera(); o.fin?.(); }, corta: () => { fuera(); o.corta?.(); } });
  }
  /** Han acabado con quien hablaba: su voz se pierde entre ruido y la frase se queda a medias. */
  corte() { const A = this.audio; this.pierde = true; const ch = A.charla; A.charla = null; A.calla(true); ch?.corta?.(); this.pierde = false; this.calla = performance.now() / 1000; }
  /** Cada fotograma: la boca de quien habla sigue su voz de verdad y el recuadro la dibuja. */
  cuadro(dt) { const e = this.en, A = this.audio; if (!e) return; EN.t += dt; EN.v = A.rad?.nivel() || 0; if (e.m && !e.m.dead) { e.m.an.habla = performance.now() / 1000 + 0.15; e.m.an.voz = 1; } }
  // ---------- conversaciones ----------
  /** ¿Existe ahora mismo quien tendría que hablar? */
  esta(q) { const g = this.g; if (g.vida || q === 'm') return true; if (q === 'V') return !g.mission && !g.rap && (!g.cero || g.tiene('lab')); if (q === 'p') return g.sites?.some((s) => s.dep && !s.broken); return true; }
  /** Elige conversación: que esté grabada, que quien habla exista y que no se haya oído hace poco. */
  elige(sit, o = {}) {
    const [k, a = 0, b] = TROZO[sit] || [sit], A = this.audio, L = []; (CHARLAS[k] || []).forEach((s, i) => { if (i < a || i >= (b ?? 1e9)) return; const T = lee(s); if (o.con && T[0][0] !== o.con) return; if (T.some(([q, t]) => q === o.sin || !(o.libre || this.esta(q)) || !(t ? A.hay(idVoz(q, t)) : OK[q].some((x) => A.hay(idVoz(q, x)))))) return; L.push([k + i, T]); });
    if (!L.length) return null; const n = this.oidas, R = L.map(([id, T]) => [n.lastIndexOf(id), id, T]).sort((p, q) => p[0] - q[0]), F = R.filter((q) => q[0] < 0), e = F.length ? uno(F) : R[R0() * Math.ceil(R.length / 3) | 0]; return { id: e[1], T: e[2] };
  }
  get rato() { return RATO[this.modo] || RATO.normal; }
  /** ¿Ya toca hablar de algo de esta importancia? Entre transmisiones hay silencio, que es lo que hace que se escuchen. */
  toca(pri) { return pri >= 5 || performance.now() / 1000 - this.fin >= this.rato.calla[pri < 2 ? 0 : pri < 4 ? 1 : 2]; }
  /** Lanza una conversación sobre ese asunto. pri: con qué derecho interrumpe. o.rad: ruido fijo; o.con y o.sin: quién la abre y quién no puede salir. */
  charla(sit, pri = 2, o = {}) {
    const A = this.audio, g = this.g, k = TROZO[sit]?.[0] || sit, now = performance.now() / 1000; if (!g || (g.over && !g.vida) || !A.libre(pri) || !(o.ya || this.toca(pri)) || now - (this.last['#' + sit] ?? -99) < (PAUSA[k] ?? 20) || (pri < 3 && now - this.calla < 3)) return false; const E = this.elige(sit, o); if (!E) return false;
    const T = E.T.map(([q, t]) => [q, t || uno(OK[q].filter((x) => A.hay(idVoz(q, x))))]), ch = { pri, id: E.id, T, corta: () => { ch.fin = true; clearTimeout(ch.tm); this.calla = performance.now() / 1000; } }; if (!A.reserva(ch)) return false;
    this.last['#' + sit] = now; this.quieto = 0; this.oidas = this.oidas.filter((q) => q !== E.id); this.oidas.push(E.id); if (this.oidas.length > 190) this.oidas.shift(); try { localStorage.setItem('hc-radio', JSON.stringify(this.oidas)); } catch { /* da igual */ }
    const acaba = () => { if (ch.fin) return; ch.corta(); A.suelta(ch); }, di = (i, B) => {
      if (ch.fin) return; if (i >= T.length || this.g !== g || !B[i]) return acaba(); const [q, t] = T[i], far = o.lejos && q !== 'm'; if (!this.emite(q, idVoz(q, t), pri, { b: B[i], t, rad: far ? o.rad : undefined, ap: far ? 'lejos' : undefined, sinto: o.lejos && !i, nombre: far && !i ? 'Señal desconocida' : undefined, de: ch, corta: ch.corta, fin: () => { if (!ch.fin) ch.tm = setTimeout(() => di(i + 1, B), 240 + R0() * 380); } })) return acaba();
    };
    Promise.all(T.map(([q, t]) => A.frase(idVoz(q, t)))).then((B) => di(0, B)); return true;
  }
  /** Lo que la tropa grita sobre el terreno, de vez en cuando y solo si se ve. */
  grita(m, k) {
    const now = performance.now() / 1000, A = this.audio; if (!m || !this.g || this.g.over || now - (this.last.grito ?? -99) < 16 || now - this.fin < 6 || R0() < 0.35 || !A.libre(1) || !this.g.stage.onScreen(m.x, m.z, 0.9)) return; const s = this.g.squads.find((w) => w.members.includes(m)), q = [s?.voice || this.any(), GRITA.get(k)].find((v) => v && A.hay(idVoz(v, k))); if (!q) return;
    this.last.grito = now; A.frase(idVoz(q, k)).then((b) => { if (b) this.emite(q, idVoz(q, k), 1, { b, t: k, s, m, mudo: true }); });
  }
  /** Voz para un mensaje de la historia. Devuelve cuánto dura, o nada si no está grabado. */
  async narra(w, t) { const N = quienNarra(w), A = this.audio, id = N && idVoz(N[1], t); if (!id) return 0; await A.paquete(); const b = A.hay(id) && await A.frase(id); return b && this.emite(N[1], id, 8, { b, rad: N[2], mudo: true }) ? b.duration + 0.25 : 0; }
  /** Otras emisoras que se cuelan: supervivientes lejanos entre mucha estática. */
  mundo() { return this.charla('mundo', 1.5, { rad: entre(0.65, 0.95), libre: true, lejos: true }); }
  /** Cuando nadie dice nada: qué comentar según lo que está pasando y dónde mira quien juega. */
  ambiente() {
    const g = this.g, n = this.pelea, hq = g.hq; if (g.phase === 'intro') return false; if (g.phase === 'tide') return this.charla(R0() < 0.4 ? 'aurora' : 'combate', 2); if (n > 0.45) return (hq.hp < hq.maxHp * 0.45 && this.charla('agobio', 2)) || this.charla('combate', 1.5); if (n > 0.12) return R0() < 0.6 && this.charla('combate', 1.5);
    const L = [['calma', g.mission || g.rap ? 1 : 3.2]], b = biomeAt(g.stage.target.x, g.stage.target.z), add = (k, p) => L.push([k, p]); if (CHARLAS[b] && g.squads.some((s) => !s.d.npc && Math.abs(s.x - g.stage.target.x) < 60 && Math.abs(s.z - g.stage.target.z) < 60)) add(b, 2.2); if (g.nk > 0.6) add('vela', 4); if (g.convoy) add('convoy', 5); if (!g.rap && !g.mission) { add('mundo', 1.3); if (this.esta('p')) add('mina', 0.9); if (this.esta('V')) add('lab', 0.5); if (g.camps?.some((c) => c.alive)) add('bandidos', 0.6); if (g.cero && g.hechas?.length < 4) add('base', 2.5); if (g.obras?.length) add('obra', 0.4); }
    for (let i = 0; i < 4; i++) { let r = R0() * L.reduce((s, q) => s + q[1], 0); const k = L.find((q) => (r -= q[1]) < 0)?.[0] || 'calma'; if (k === 'mundo' ? this.mundo() : this.charla(k, 1.5)) return true; } return false;
  }
  /** Avisos que dependen de lo que se ve: tropas rodeadas o un bruto en pantalla. */
  update(dt) {
    const g = this.g; if (!g || g.over) return; const A = this.audio; if (A.cur || A.charla) this.quieto = 0; else this.quieto += dt; if ((this.t -= dt) > 0) return; this.t = 0.8;
    for (const s of g.squads) if (!s.garrison && !s.d.fixed && g.stage.onScreen(s.x, s.z)) { let n = 0; for (const q of g.zeds) if (Math.abs(q.x - s.x) < 9 && Math.abs(q.z - s.z) < 9) n++; if (n >= 14 || (n > 5 && !s.veh && !s.d.npc && g.strength(s) < 0.35)) { this.say('swarm', this.who(s), s); break; } }
    // los bandidos solo se oyen si están a la vista
    for (const q of g.bandits) if (!q.dead && q.tgt && !q.tgt.o && g.stage.onScreen(q.x, q.z, 0.9)) { this.say(q.band.kind === 'guard' ? 'alarm' : q.tgt.hq ? 'burn' : 'seen', 'd', q); break; }
    if (g.phase !== 'intro') for (const q of g.zeds) if (q.d.heavy && !q.d.bandit && q.hunt && g.stage.onScreen(q.x, q.z, 0.9)) { if (R0() > 0.5 || !this.charla('bruto', 3)) this.say('brute', this.any()); break; }
    // ánimo del momento: antes de la horda, en plena pelea, recién acabada o en calma
    const p0 = this.pelea; this.pelea += ((g.danger || 0) - p0) * 0.25; if (this.pelea > 0.4) this.dura = (this.dura || 0) + 0.8; else if (this.pelea < 0.08 && this.dura) { if (this.dura > 9 && !g.rap) this.charla('limpio', 2); this.dura = 0; }
    const falta = g.nextWave - g.t; if (!g.rap && g.phase === 'war' && this.antes !== g.wave && falta > 5 && falta < 17) { this.antes = g.wave; if (R0() < 0.8 && this.charla('antes', 2)) return; }
    if (this.quieto > this.espera) { this.quieto = 0; const S = this.rato.solo; if (!S) { this.espera = 60; return; } this.espera = entre(...S[this.pelea > 0.12 ? 1 : 0]); this.ambiente(); }
  }
  /** Supervivencia: con un transistor encima, a ratos se cuela alguien. */
  escucha(dt, lleva) { if (!lleva) { this.quieto = 0; return; } const A = this.audio; if (A.cur || A.charla) this.quieto = 0; else this.quieto += dt; if (this.quieto > (this.espera2 ||= entre(45, 80))) { this.quieto = 0; this.espera2 = entre(80, 170); this.mundo(); } }
  /** Las respuestas a tus órdenes son cortas: una de vez en cuando basta para saber que te oyen. */
  contesta(now) { return now - this.fin >= Math.min(12, this.rato.calla[0]); }
  say(key, who, s) {
    const L = AVISOS[who]?.[key], n = L?.length; if (!n) return false; const now = performance.now() / 1000; if (now - (this.last[key] ?? -99) < (REST[key] || 0) || !(PRI[key] < 2 ? this.contesta(now) : this.toca(PRI[key]))) return false;
    const id = who + key; let i = Math.floor(Math.random() * n); if (n > 1 && i === this.prev[id]) i = (i + 1) % n;
    if (!this.emite(who, `v_${who}_${key}${i}`, PRI[key], { t: L[i], s, mudo: PRI[key] < 2 })) return false; this.last[key] = now; this.prev[id] = i; return true;
  }
}
