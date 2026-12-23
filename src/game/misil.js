// Misil balístico: expulsión en frío, encendido en el aire, vuelo con estela, reentrada e impacto con segunda detonación.
import * as THREE from 'three'; import { mesh } from '../engine/assets.js'; import { plume } from '../engine/fx.js'; import { biomeAt } from './biomes.js';
const rnd = Math.random, TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const COLD = 0.95, V0 = 36, G = 26, SPLIT = [[0, 15], [-13, -8], [13, -6]];
/** Segundos de vuelo desde el encendido hasta el impacto. */
const glide = (D) => 4.9 + D / 85;
export const flightTime = (D) => COLD + glide(D);
const bez = (a, b, c, d, w) => { const q = 1 - w; return a * q * q * q + 3 * b * q * q * w + 3 * c * q * w * w + d * w * w * w; };
export const Misil = {
  /** El gas empuja el misil fuera del contenedor; el motor sigue apagado. */
  eject(s, x, z) {
    const k = s.tube = (s.tube ?? 1) ^ 1, a = s.arm, X = k ? 0.71 : -0.71; a.updateWorldMatrix(true, false); const b = a.localToWorld(new THREE.Vector3(X, 0.86, -0.8)), top = a.localToWorld(new THREE.Vector3(X, 0.86, 9.5)), m = mesh('tel_missile'); m.scale.setScalar(1.1); m.position.copy(b); this.scene.add(m);
    const shell = [0, 1].map((i) => { const h = mesh('tel_shell'); h.position.y = 6.45; h.rotation.y = i * Math.PI + 0.6; m.add(h); return h; }), sab = mesh('tel_sabot'); sab.position.y = -0.62; m.add(sab);
    const D = Math.hypot(x - b.x, z - b.z), p = { kind: 'missile', m, x: b.x, y: b.y, z: b.z, sx: b.x, sy: b.y, sz: b.z, tx: x, tz: z, t: 0, D, T: flightTime(D), H: Math.min(165, 108 + D * 0.14), by: s, mark: s.marker, shell, sab, last: new THREE.Vector3(1e6, 0, 0), dir: new THREE.Vector3(0, 1, 0) }; this.proj.push(p);
    s.lids[k].visible = false; this.toss(s.lids[k], 9 + rnd() * 3, 1.5); this.sfx('eject', s.x, s.z, { far: true }); if (this.stage.onScreen(s.x, s.z)) this.stage.shake += 0.35;
    for (let i = 0; i < 22; i++) { const q = rnd() * TAU, v = 2 + rnd() * 7; this.fx.puff(top.x, top.y - 0.4, top.z, { r: 0.97, g: 0.97, b: 0.98, al: 0.62, s0: 2.8 + rnd() * 1.6, s1: 8 + rnd() * 5, life: 1.9 + rnd() * 1.6, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: 2 + rnd() * 13, drag: 2.3, fout: 0.15 }); }
    for (let i = 0; i < 16; i++) { const q = rnd() * TAU, v = 7 + rnd() * 12; this.fx.puff(b.x + Math.cos(q), 0.7, b.z + Math.sin(q), { r: 0.95, g: 0.95, b: 0.96, al: 0.5, s0: 3, s1: 9 + rnd() * 5, life: 2 + rnd() * 1.8, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: 0.6, drag: 2, fout: 0.12 }); }
    this.noise(s.x, s.z, 40); return p;
  },
  /** Pieza que sale despedida, rueda y se queda un rato en el suelo. */
  toss(src, vy, side, dir) { src.updateWorldMatrix(true, false); const o = src.clone(); src.matrixWorld.decompose(o.position, o.quaternion, o.scale); this.scene.add(o); const a = dir ?? rnd() * TAU; (this.parts ||= []).push({ o, vx: Math.cos(a) * side * 3, vz: Math.sin(a) * side * 3, vy, w: V.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(11).clone(), t: 0 }); },
  stepParts(dt) {
    if (this.parts?.length) this.parts = this.parts.filter((q) => { const o = q.o; q.t += dt; if (!q.rest) { q.vy -= 17 * dt; o.position.x += q.vx * dt; o.position.y += q.vy * dt; o.position.z += q.vz * dt; o.rotation.x += q.w.x * dt; o.rotation.y += q.w.y * dt; o.rotation.z += q.w.z * dt; if (q.t < 1.6 && rnd() < dt * 22) this.fx.smokeTrail(o.position.x, o.position.y, o.position.z, 0.45, 0.8); if (o.position.y < 0.25 && q.vy < 0) { o.position.y = 0.25; if (q.vy < -5) { q.vy *= -0.3; q.vx *= 0.45; q.vz *= 0.45; q.w.multiplyScalar(0.4); this.fx.dust(o.position.x, o.position.z, 3, 0.8); this.sfx('thud', o.position.x, o.position.z); } else q.rest = q.t; } } else if (q.t - q.rest > 24) o.position.y -= dt * 0.4; if (!q.rest || q.t - q.rest < 27) return true; this.scene.remove(o); return false; });
  },
  /** Devuelve false cuando ha caído. */
  stepBallistic(p, dt) {
    const m = p.m, fx = this.fx, t = p.t, wasCold = !p.lit;
    if (t < COLD) { p.y = p.sy + V0 * t - 0.5 * G * t * t; m.position.set(p.x, p.y, p.z); m.rotation.set(0.02 * Math.sin(t * 9), 0, 0.03 * Math.sin(t * 7)); if (t < 0.6) for (let i = 0; i < 2; i++) fx.puff(p.x + rnd() - 0.5, p.y - 0.5 - rnd() * 3, p.z + rnd() - 0.5, { r: 0.97, g: 0.97, b: 0.98, al: 0.45, s0: 2.4, s1: 6.5, life: 1.6 + rnd(), vy: 3, drag: 1.5, fout: 0.15 }); if (t > 0.52 && p.shell) { const a = rnd() * TAU; p.shell.forEach((h, i) => { this.toss(h, 9 + rnd() * 4, 1.9 + rnd(), a + i * Math.PI); m.remove(h); }); p.shell = null; this.sfx('arm', p.x, p.z, { v: 0.8 }); } return true; }
    if (wasCold) this.ignite(p);
    const F = p.T - COLD, u = cl((t - COLD) / F), c = 0.055 * F, w = cl(c * u + (1 - c) * u ** 1.9), y0 = p.sy + V0 * COLD - 0.5 * G * COLD * COLD, dx = p.tx - p.sx, dz = p.tz - p.sz, e = cl(1 - 42 / p.D, 0.35, 0.95);
    const ox = p.x, oy = p.y, oz = p.z; p.w = w; p.x = p.sx + bez(0, dx * 0.03, dx * e, dx, w); p.z = p.sz + bez(0, dz * 0.03, dz * e, dz, w); p.y = bez(y0, y0 + p.H, p.H * 1.3, 0, w); V.set(p.x - ox, p.y - oy, p.z - oz); const sp = V.length() / Math.max(dt, 1e-3); if (V.lengthSq() > 1e-5) p.dir.copy(V.normalize());
    m.position.set(p.x, p.y, p.z); m.quaternion.setFromUnitVectors(UP, p.dir);
    // el motor empuja en la subida, se apaga arriba y al caer el aire pone la punta al rojo blanco
    const burn = cl((0.52 - w) * 9), re = cl((w - 0.74) * 6); p.pl.visible = burn > 0.02 || re > 0.02; p.pl.scale.set(1.25 + re * 0.7, (6.5 + rnd() * 1.6 + Math.min(9, sp * 0.09)) * burn + (24 + rnd() * 5) * re, 1.25 + re * 0.7); p.pl.position.y = re > 0.02 ? 9.2 : -0.1; if (burn > 0.1 && t - COLD < 2.2) this.stage.flash(p.x, p.y - 4, p.z, 650, 0.1, 0xffc98a, 70);
    if (p.last.distanceToSquared(m.position) > 2.6) { p.last.copy(m.position); const k = -p.dir.y; p.rib?.put(p.x - p.dir.x * 1.5, p.y - p.dir.y * 1.5, p.z - p.dir.z * 1.5, burn > 0.02 ? 1.15 : 0.42 + re * 0.55); if (t - COLD < 1.6) for (let i = 0; i < 2; i++) fx.puff(p.x + (rnd() - 0.5) * 1.6, p.y - 2 - rnd() * 4, p.z + (rnd() - 0.5) * 1.6, { r: 0.96, g: 0.94, b: 0.92, al: 0.55, s0: 3, s1: 9 + rnd() * 3, life: 2.6 + rnd() * 1.6, vy: -4 * Math.max(0, -k), drag: 1.2, fout: 0.2 }); }
    if (t - COLD < 1.5 && (p.gd = (p.gd || 0) - dt) <= 0) { p.gd = 0.03; const q = rnd() * TAU, v = (17 + rnd() * 9) * (1 - (t - COLD) / 2.2); fx.puff(p.sx + Math.cos(q) * 2, 0.8, p.sz + Math.sin(q) * 2, { r: 0.93, g: 0.91, b: 0.89, al: 0.6, s0: 3.6, s1: 11 + rnd() * 5, life: 2.8 + rnd() * 2, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: 0.7, drag: 1.5, fout: 0.15 }); }
    if (this.mod.mirv && w > 0.72) { if (!p.kids) { p.kids = SPLIT.slice(1).map((o) => { const k = mesh('tel_missile'), f = plume(); k.scale.setScalar(0.8); f.position.y = 9.2; f.scale.set(1.6, 22, 1.6); k.add(f); this.scene.add(k); return { k, o }; }); fx.small(p.x, p.y, p.z, 0.8); } const q = (w - 0.72) / 0.28; for (const { k, o } of p.kids) { k.position.set(p.x + o[0] * q, p.y, p.z + o[1] * q); k.quaternion.copy(m.quaternion); } m.position.x += SPLIT[0][0] * q; m.position.z += SPLIT[0][1] * q; }
    if (!p.fell && t > p.T - 1.25) { p.fell = true; this.audio?.still?.(1.35); this.sfx('incoming', p.tx, p.tz, { far: true, now: true }); this.emit('incoming', p); }
    if (u < 1) return true;
    this.scene.remove(m); p.kids?.forEach((k) => this.scene.remove(k.k)); if (p.rib) p.rib.busy = false; p.done = true; const s = p.by.d, b = s.blast * this.mod.blast, L = this.mod.mirv ? SPLIT : [[0, 0]]; let n = 0;
    L.forEach((o, i) => { const f = () => (n = this.explode(p.tx + o[0], p.tz + o[1], b * (L.length > 1 ? 0.82 : 1), s.dmg, { huge: L.length > 1 ? 0.82 : 1.2, by: p.by, arty: true, ff: 0.5 })); i ? this.after(i * 0.28, f) : f(); }); this.aftermath(p); this.emit('impact', p.tx, p.tz, n); return false;
  },
  /** El motor prende a veinte metros del suelo: fogonazo, chorros laterales y anillo de polvo. */
  ignite(p) {
    p.lit = true; const { x, y, z } = p, fx = this.fx; p.pl = plume(); p.m.add(p.pl); p.rib = fx.trail(true); p.rib?.put(x, y - 1, z, 1.1, true); if (p.sab) { this.toss(p.sab, -3, 0.8); p.m.remove(p.sab); p.sab = null; } this.sfx('launch', p.sx, p.sz, { far: true }); this.sfx('ignite', p.sx, p.sz, { far: true });
    if (this.stage.onScreen(p.sx, p.sz, 1.4)) this.stage.shake = Math.max(this.stage.shake, 0.75); this.stage.flash(x, y - 2, z, 2100, 0.7, 0xffc98a, 85);
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU; fx.flame(x, y - 1.2, z, { s0: 3, s1: 5.5, life: 0.22 + rnd() * 0.18, vx: Math.cos(a) * 26, vz: Math.sin(a) * 26, vy: -7 - rnd() * 8, rot: rnd() * TAU, heat: 1.7, drag: 3 }); }
    for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, v = 20 + rnd() * 9; fx.puff(p.sx + Math.cos(a) * 3, 0.9, p.sz + Math.sin(a) * 3, { r: 0.92, g: 0.90, b: 0.88, al: 0.62, s0: 3.4, s1: 11 + rnd() * 5, life: 2.6 + rnd() * 1.8, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.7, drag: 1.6, fout: 0.15 }); } fx.dust(p.sx, p.sz, 14, 5); this.stage.shock(p.sx, p.sz, 34, 0.3);
  },
  /** Lo que había debajo sigue estallando: rescoldos y una segunda detonación. */
  aftermath(p) {
    const at = (r) => { const a = rnd() * TAU, d = r * (0.5 + rnd() * 0.5); return [p.tx + Math.cos(a) * d, p.tz + Math.sin(a) * d]; };
    for (let i = 0; i < 4; i++) this.after(0.9 + i * 0.6 + rnd() * 0.5, () => { const [x, z] = at(19); this.fx.medium(x, z, 0.9 + rnd() * 0.7, true); this.sfx('boom', x, z, { v: 0.45 }); });
    this.after(3.3 + rnd() * 0.6, () => { const [x, z] = at(9); this.explode(x, z, 9 * this.mod.blast, 320, { medium: 1.5, fuel: true, by: p.by, arty: true, ff: 0 }); if (this.stage.onScreen(x, z, 1.2)) { this.stage.blind(x, z, 0.15); this.stage.shake = Math.max(this.stage.shake, 0.9); } this.stage.shock(x, z, 42, 0.6); this.fx.streamers(x, z, 9, 1.2); this.sfx('quake', x, z, { v: 0.6, far: true }); });
  },
};
