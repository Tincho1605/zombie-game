// Voces: el Mando (m) y el conductor del convoy (c) por radio, dos soldados (a, b) y los bandidos (d). Una sola voz a la vez; lo importante interrumpe o espera su turno.
export const LINES = {
  m: { intro: 1, wave: 3, cap: 2, satk: 2, slost: 1, nest: 1, nestlast: 1, tide: 1, hqhit: 1, hqlow: 1, win: 1, lose: 1, loaded: 1, air: 1, mortar: 1, convoy: 2, ambush: 2, deliver: 1, clost: 1, short: 1, raid: 2, found: 1, camp: 1, campall: 1 },
  c: { start: 2, hit: 2, truck: 2, arrive: 1, thanks: 1 },
  d: { loot: 2, seen: 2, burn: 1, alarm: 1, hurt: 1 },
  a: { sel: 4, go: 4, gar: 2, attack: 1, fire: 2, swarm: 3, down: 2, big: 3, brute: 1, scream: 1, ready: 1 },
};
LINES.b = LINES.a;
export const VOICE_FILES = Object.entries(LINES).flatMap(([w, l]) => Object.entries(l).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => `v_${w}_${k}${i}`)));
// segundos mínimos entre dos frases del mismo tipo: las órdenes contestan a menudo, pero no a cada clic
const REST = { sel: 5, go: 4, gar: 5, attack: 8, fire: 6, swarm: 28, down: 22, big: 16, brute: 40, scream: 40, ready: 14, wave: 20, cap: 6, satk: 35, slost: 20, hqhit: 45, hqlow: 60, loaded: 20, air: 5, mortar: 12, convoy: 10, ambush: 20, deliver: 20, short: 60, raid: 20, start: 10, hit: 14, truck: 8, arrive: 20, thanks: 20, loot: 25, seen: 16, burn: 30, alarm: 25, hurt: 14 };
const PRI = { sel: 1, go: 1, gar: 1, ready: 1, big: 2, down: 2, swarm: 2, attack: 2, fire: 2, brute: 3, scream: 3, loaded: 2, mortar: 2, air: 3, cap: 3, satk: 3, slost: 3, wave: 4, nest: 4, hqhit: 4, hqlow: 5, intro: 4, nestlast: 6, tide: 6, win: 7, lose: 7, convoy: 4, ambush: 5, deliver: 3, clost: 4, short: 4, raid: 4, found: 3, camp: 4, campall: 5, start: 3, hit: 3, truck: 4, arrive: 3, thanks: 2, loot: 2, seen: 2, burn: 2, alarm: 2, hurt: 1 };
export class Radio {
  constructor(audio) { this.audio = audio; this.last = {}; this.prev = {}; }
  bind(g) {
    this.last = {}; const on = (k, f) => g.listen(k, f), S = (key, who = 'm') => this.say(key, who); this.g = g;
    on('wave', () => S('wave')); on('capture', () => S('cap')); on('sectorAttack', () => S('satk')); on('sectorLost', () => S('slost')); on('nest', (n, left) => S(left ? 'nest' : 'nestlast')); on('tide', () => this.after(4.5, () => S('tide'))); on('end', (win) => S(win ? 'win' : 'lose'));
    on('hq', (k) => S(k)); on('loaded', () => S('loaded')); on('power', (id) => S(id === 'mortar' ? id : 'air')); on('fire', (s) => S('fire', this.who(s)));
    on('order', (kind, x, z, list) => S({ garrison: 'gar', attack: 'attack' }[kind] || 'go', this.who(list[0]))); on('lost', (s) => { if (!s.d.fixed) S('down', this.who(s)); }); on('combo', (n) => { if (n >= 20) S('big', this.any()); }); on('scream', (q) => { if (g.stage.onScreen(q.x, q.z)) S('scream', this.any()); }); on('ready', (s) => S('ready', this.who(s)));
    const seen = (s) => g.stage.onScreen(s.x, s.z);
    on('convoy', () => { S('convoy'); this.after(4, () => S('start', 'c')); }); on('convoyHit', (C, s) => { S('ambush'); this.after(3, () => { if (g.convoy === C) S('hit', 'c'); }); this.after(6.5, () => { if (s.alive && seen(s)) S('loot', 'd'); }); });
    on('truckLost', () => { if (g.convoy?.cars.some((s) => s.alive && !s.done)) S('truck', 'c'); }); on('delivery', (C) => { if (C.inn === 1) S('arrive', 'c'); });
    on('convoyEnd', (C) => { if (!C.inn) return S('clost'); S('deliver'); if (C.hit) this.after(3.5, () => S('thanks', 'c')); }); on('shortage', (v) => { if (v) S('short'); });
    on('raid', () => S('raid')); on('campFound', () => S('found')); on('camp', (c, left) => S(left ? 'camp' : 'campall')); on('banditDown', (q) => { if (seen(q) && Math.random() < 0.3) S('hurt', 'd'); });
    this.t = 0;
  }
  after(s, f) { const g = this.g; g.after(s, () => { if (this.g === g && !g.over) f(); }); }
  who(s) { return s && s.voice ? s.voice : (s ? (s.voice = Math.random() < 0.5 ? 'a' : 'b') : this.any()); }
  any() { return Math.random() < 0.5 ? 'a' : 'b'; }
  /** Avisos que dependen de lo que se ve: tropas rodeadas o un bruto en pantalla. */
  update(dt) {
    const g = this.g; if (!g || g.over || (this.t -= dt) > 0) return; this.t = 0.8;
    for (const s of g.squads) if (!s.garrison && !s.d.fixed && g.stage.onScreen(s.x, s.z)) { let n = 0; for (const q of g.zeds) if (Math.abs(q.x - s.x) < 9 && Math.abs(q.z - s.z) < 9) n++; if (n >= 14) { this.say('swarm', this.who(s)); break; } }
    // los bandidos solo se oyen si están a la vista
    for (const q of g.bandits) if (!q.dead && q.tgt && !q.tgt.o && g.stage.onScreen(q.x, q.z, 0.9)) { this.say(q.band.kind === 'guard' ? 'alarm' : q.tgt.hq ? 'burn' : 'seen', 'd'); break; }
    if (g.phase !== 'intro') for (const q of g.zeds) if (q.d.heavy && !q.d.bandit && q.hunt && g.stage.onScreen(q.x, q.z, 0.9)) { this.say('brute', this.any()); break; }
  }
  say(key, who) {
    const n = LINES[who]?.[key]; if (!n) return false; const now = performance.now() / 1000; if (now - (this.last[key] ?? -99) < (REST[key] || 0)) return false;
    const id = who + key; let i = Math.floor(Math.random() * n); if (n > 1 && i === this.prev[id]) i = (i + 1) % n;
    if (!this.audio.voice(`v_${who}_${key}${i}`, PRI[key])) return false; this.last[key] = now; this.prev[id] = i; return true;
  }
}
