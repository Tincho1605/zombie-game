// Guardado de la partida en curso: se serializa lo que define la partida, no cada zombi suelto.
import { TECHS } from './industry.js'; import { CARDS } from './data.js';
const KEY = 'horda-cero-partida', V = 2, r1 = (v) => Math.round(v * 10) / 10;
const pack = (a) => { let s = '', n = 0, c = a[0] > 0; for (const v of a) { if ((v > 0) === c) n++; else { s += n + ','; n = 1; c = v > 0; } } return (a[0] > 0 ? 1 : 0) + ';' + s + n; };
const unpack = (t, a) => { const [f, l] = t.split(';'); let c = +f, i = 0; for (const n of l.split(',')) { if (c) a.fill(255, i, i + +n); i += +n; c = !c; } };
export function snapshot(g) {
  return { V, at: Date.now(), diff: g.diffId, t: r1(g.t), wave: g.wave, next: r1(g.nextWave - g.t), supply: Math.floor(g.supply), xp: r1(g.xp), level: g.level, need: g.xpNeed, pending: g.pending, cards: g.cards, mod: g.mod, stats: g.stats, stock: r1(g.stock), delivered: g.delivered, hq: [Math.round(g.hq.hp), g.hq.maxHp, g.hq.level],
    sectors: g.sectors.filter((s) => s.own).map((s) => s.id), nests: g.nests.map((n) => (n.alive ? Math.round(n.hp) : 0)), camps: g.camps.map((c) => c.alive), lairs: g.lairs.filter((l) => l.done && l.nest).map((l) => l.nest.i), seen: pack(g.seen),
    squads: g.squads.filter((s) => !s.d.npc && !s.mine).map((s) => [s.type, r1(s.x), r1(s.z), s.rank, s.kills, s.veh ? r1(s.hp) : s.members.length, s.gear?.w || 0, s.gear?.v || 0, r1(s.reload)]), queue: g.queue.map((q) => q.type), walls: g.map.walls.filter((w) => w.firm && w.alive).map((w) => [w.x, w.z, w.ry ? 1 : 0, Math.round(w.hp)]),
    ind: { mats: g.mats, people: g.people, sci: g.sci, kits: g.kits, make: g.make, tech: g.tech, study: g.study, poll: r1(g.poll), samples: g.samples, pieces: g.pieces, total: g.total, maxMines: g.maxMines || 0, job: g.job, want: g.want, mines: g.deps.filter((d) => d.state !== 'free').map((d) => [d.i, d.state === 'on' ? Math.round(d.b.hp) : 0, Math.round(d.buf)]), hide: g.hide.filter((h) => h.found).map((h) => h.i), rally: g.rally?.id || null } };
}
export const save = (g) => { try { localStorage.setItem(KEY, JSON.stringify(snapshot(g))); return true; } catch { return false; } };
export const clear = () => { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } };
export const peek = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.V === V ? s : null; } catch { return null; } };
/** Aplica una partida guardada sobre una recién creada. */
export function restore(g, s) {
  Object.assign(g, { t: s.t, phase: 'war', wave: s.wave, nextWave: s.t + Math.max(25, s.next), supply: s.supply, xp: s.xp, level: s.level, xpNeed: s.need, pending: s.pending, stock: s.stock, delivered: s.delivered }); Object.assign(g.mod, s.mod); g.cards = Object.fromEntries(Object.entries(s.cards).filter(([k]) => CARDS.some((c) => c.id === k))); Object.assign(g.stats, s.stats); [g.hq.hp, g.hq.maxHp, g.hq.level] = s.hq;
  const near = (q, r) => { for (const z of g.zeds) if (Math.hypot(z.x - q.x, z.z - q.z) < r && !z.d.bandit) z.dead = true; }; for (const q of g.sectors) if (s.sectors.includes(q.id)) { q.own = true; q.p = 1; near(q, 34); } near(g.hq, 60);
  g.nests.forEach((n, i) => { n.hp = s.nests[i]; if (!n.hp) { n.hp = 1; n.woke = g.t; g.fallNest(n); near(n, 40); } }); g.camps.forEach((c, i) => { if (!s.camps[i]) { c.alive = false; c.p = 1; for (const q of g.zeds) if (q.band === c.band) { q.dead = true; if (q.obj) g.scene.remove(q.obj); } for (const b of g.map.buildings) if (b.type === 'shack' && Math.hypot(b.x - c.x, b.z - c.z) < 24) g.map.hurtBuilding(b, 1e6); } }); for (const l of g.lairs) if (l.nest && !l.nest.alive) l.done = true;
  unpack(s.seen, g.seen); g.fogPix.set(g.seen); g.fogMap.needsUpdate = true;
  for (const [x, z, v, hp] of s.walls) { g.map.wall(x, z, v ? Math.PI / 2 : 0, true); g.map.walls.at(-1).hp = hp; }
  for (const [type, x, z, rank, kills, hp, w, v, reload] of s.squads) { const u = g.squad(type, x, z); while (u.rank < rank) g.promote(u, true); u.kills = kills; u.gear = { w, v }; if (u.veh) u.hp = Math.min(u.maxHp, hp); else while (u.members.length > Math.max(1, hp)) u.members.pop(); if (reload > 0) { u.reload = reload; u.reloadMax = u.d.reload * g.mod.reload; if (u.missile) u.missile.visible = false; } if (type === 'turret') g.nav.rect(x, z, 2, 2, 2, false, 5000 + u.id); }
  for (const t of s.queue) g.refund(t);
  const I = s.ind; Object.assign(g.mats, I.mats); Object.assign(g.kits, I.kits); Object.assign(g.make, I.make); Object.assign(g.total, I.total); Object.assign(g, { people: I.people, sci: I.sci, study: I.study, poll: I.poll, samples: I.samples, maxMines: I.maxMines, job: I.job, want: I.want }); for (const t of TECHS) if (I.tech[t.id]) g.tech[t.id] = 1; I.pieces.forEach((p, i) => { g.pieces[i] = p; if (p > 1) g.raise(i, true); });
  for (const i of I.hide) g.hide[i].found = true; for (const d of g.deps) d.seen = g.explored(d.x, d.z); for (const [i, hp, buf] of I.mines) { const d = g.deps[i], c = g.crew(d); if (hp) { near(d, 30); c.x = d.x + 5.5; c.z = d.z + 5.5; const p = g.nav.free(c.x, c.z); c.x = p[0]; c.z = p[1]; for (const m of c.members) { m.x = c.x; m.z = c.z; } c.path = []; g.openMine(d); d.b.hp = hp; d.buf = buf; } else d.state = 'go'; }
  g.rally = g.sectors.find((q) => q.id === I.rally) || null; g.evo = 1 - Math.exp(-g.poll / 9500); g.zeds = g.zeds.filter((z) => !z.dead); g.uid += 5; g.computeFlow(); g.nav.work(300);
}
