// Aviones: cómo cae lo que derriban, el piloto que salta en paracaídas y hay que ir a buscar, y la pasada de un caza a ras de suelo.
// Un derribo va por partes: el impacto en el aire, dos columnas de humo negro, otra explosión a media caída, el golpe que arrastra los restos y, un momento después, el combustible y la munición.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { mesh } from '../engine/assets.js'; import { quema } from '../engine/relief.js'; import { Anim } from '../engine/crowd.js'; import { HQ } from './map.js';
const TAU = Math.PI * 2, hyp = Math.hypot, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick = (a) => a[rnd() * a.length | 0], G = 11, R0 = () => Math.random();
/** Apoyos que un piloto rescatado vuelve a poner a punto. */
const AIRE = ['air', 'a10', 'ac130', 'reaper', 'caza'];
let somG = null, somM = null;
/** Mancha de sombra bajo lo que cae: se cierra y oscurece según se acerca al suelo. */
function sombra() {
  if (!somG) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); somG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); somM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); }
  const m = new THREE.Mesh(somG, somM.clone()); m.renderOrder = 4; m.material.opacity = 0; return m;
}
export const Piloto = {
  initPiloto() { this.falls = []; this.restos = []; this.cazas = []; this.enAire = []; this.pilotos = []; this.lonas = []; this.pilT = 250 + rnd() * 170; this.stats.pilotos = 0; },
  // ---------- lo que cae ----------
  crash(s) {
    const o = s.obj, vivo = rnd() < 0.55; for (const q of s.cargo) { q.alive = false; this.stats.lost++; this.emit('lost', q); } s.cargo = []; this.dropSquad(s); this.stats.lost++;
    this.derriba({ s, o, x: s.x, y: s.alt, z: s.z, vx: s.vx, vz: s.vz, vy: 1, yaw: s.yaw, w: rnd() < 0.5 ? -4.5 : 4.5, r: 7, vivo }); this.emit('toast', `¡${s.d.name} derribado!`, 'bad');
  },
  /** Algo que volaba deja de volar. avion: planea y se clava de morro; si no, gira sobre sí mismo. */
  derriba(f) { f.t = 0; f.y0 = Math.max(8, f.y); f.hu = 0; f.som = sombra(); this.scene.add(f.som); this.falls.push(f); this.sfx('boom', f.x, f.z, { far: true }); this.fx.small(f.x, f.y, f.z, 0.75); this.pedazos(f.x, f.y, f.z, f.vx, f.vz, 5); return f; },
  /** Trozos encendidos que se desprenden y dejan su propio hilo de humo. */
  pedazos(x, y, z, vx, vz, n) { if (!this.ve(x, z, 1.5)) return; const F = this.fx; for (let i = 0; i < n; i++) { const a = R0() * TAU, v = 3 + R0() * 7; F.chunk(x, y, z, 0.2 + R0() * 0.35, vx * 0.7 + Math.cos(a) * v, 2 + R0() * 6, vz * 0.7 + Math.sin(a) * v); F.ch[(F.ci - 1) % 340].sm = 0.9 + R0() * 0.9; } },
  /** Las dos columnas negras, una por cada costado, que se quedan colgadas en el aire detrás de lo que cae. */
  estela(f, dt, k = 1) {
    if ((f.hu -= dt) > 0) return; f.hu = 0.05; if (!this.ve(f.x, f.z, 1.7)) { f.ex = undefined; return; } const c = Math.cos(f.o.rotation.y), s = Math.sin(f.o.rotation.y), W = this.fx.wind, an = f.avion ? 1.25 : 0.95, at = f.avion ? 2 : 0.8, X0 = f.ex ?? f.x, Y0 = f.ey ?? f.y, Z0 = f.ez ?? f.z, n = Math.min(4, Math.ceil(hyp(f.x - X0, f.y - Y0, f.z - Z0) / 1.5) || 1); f.ex = f.x; f.ey = f.y; f.ez = f.z;
    for (const l of [-1, 1]) for (let i = 1; i <= n; i++) { const q = i / n, x = X0 + (f.x - X0) * q + c * l * an - s * at, z = Z0 + (f.z - Z0) * q - s * l * an - c * at, y = Y0 + (f.y - Y0) * q, g = 0.05 + R0() * 0.03; this.fx.puff(x, y + 0.4, z, { r: g * 1.1, g, b: g * 0.95, al: 0.88 * k, s0: 1.7 + R0() * 0.6, s1: 5.5 + R0() * 2.5, life: 2.9 + R0(), vx: W.x * 1.4 + f.vx * 0.06, vz: W.z * 1.4 + f.vz * 0.06, vy: 0.9, drag: 0.5, fin: 0.02, fout: 0.35 }); if (i === n) this.fx.flame(x, y + 0.4, z, { s0: 1.3, s1: 2.3, life: 0.2, vx: f.vx * 0.6, vz: f.vz * 0.6 }); }
  },
  stepFalls(dt) {
    this.falls = this.falls.filter((f) => {
      f.t += dt; f.vy -= G * (f.avion ? 0.82 : 1) * dt; if (f.avion) { const k = Math.exp(-dt * 0.85); f.vx *= k; f.vz *= k; } f.y += f.vy * dt; f.x += f.vx * dt; f.z += f.vz * dt; const o = f.o, k = cl(f.y / f.y0);
      if (f.avion) { f.gira = (f.gira || 0) + f.w * dt * (f.dos ? 1.7 : 1); o.rotation.set(Math.atan2(-f.vy, hyp(f.vx, f.vz)) * 0.9, f.yaw, f.gira, 'YXZ'); } else { o.rotation.y += f.w * dt * (f.dos ? 1.5 : 1); o.rotation.x += 0.35 * dt; o.rotation.z += 0.5 * dt * Math.sign(f.w); f.s.rotor.rotation.y += dt * 16; }
      o.position.set(f.x, Math.max(0, f.y), f.z); f.som.position.set(f.x, 0.09, f.z); f.som.scale.setScalar((f.avion ? 11 : 9) * (1 + k * 1.1)); f.som.material.opacity = 0.62 * (1 - k * 0.75); this.estela(f, dt);
      if (!f.dos && k < 0.5 && f.t > 0.35) { f.dos = true; this.fx.small(f.x, f.y, f.z, 0.55); this.pedazos(f.x, f.y, f.z, f.vx, f.vz, 4); this.sfx('pop', f.x, f.z, { far: true }); if (f.s?.tail) f.s.tail.visible = false; }
      if (f.y > 0) return true; this.scene.remove(f.som); f.som.material.dispose(); this.estrella(f); return false;
    });
    this.stepRestos(dt);
  },
  /** El golpe: revienta, los restos resbalan por el suelo y después arde el combustible y salta la munición. */
  estrella(f) {
    const s = f.s, o = f.o; if (s) for (const q of [s.rotor, s.disc, s.tail]) if (q) q.visible = false; quema(o); if (f.avion) o.rotation.set(0.1, f.yaw, cl(((f.gira + Math.PI) % TAU) - Math.PI, -0.4, 0.4), 'YXZ'); else o.rotation.set(0.06, o.rotation.y, 0.22);
    o.position.y = f.avion ? 0.55 : 0; this.explode(f.x, f.z, f.r, 260, { medium: 0.8 }); this.fx.dirt(f.x, f.z, 3); const v = Math.min(f.avion ? 20 : 9, hyp(f.vx, f.vz) * 0.45), l = hyp(f.vx, f.vz) || 1; this.restos.push({ o, s, x: f.x, z: f.z, vx: f.vx / l * v, vz: f.vz / l * v, t: 0, gi: (rnd() - 0.5) * 1.6, n: 4 + (rnd() * 4 | 0), vivo: f.vivo, avion: f.avion, hu: 0 });
    if (this.ve(f.x, f.z, 1.3)) this.stage.shake += 0.5;
  },
  stepRestos(dt) {
    this.restos = this.restos.filter((r) => {
      const T0 = r.t; r.t += dt; const en = (t) => T0 < t && r.t >= t, v = hyp(r.vx, r.vz); if (v > 0.6) { const X = r.x + r.vx * dt, Z = r.z + r.vz * dt; if (this.nav.isBlocked(X, Z)) { r.vx *= -0.15; r.vz *= -0.15; } else { r.x = X; r.z = Z; } const q = Math.exp(-dt * 2.6); r.vx *= q; r.vz *= q; r.o.rotation.y += r.gi * dt * Math.min(1, v / 5); r.o.position.x = r.x; r.o.position.z = r.z; if ((r.hu -= dt) <= 0) { r.hu = 0.06; this.fx.dirt(r.x, r.z, 0.9); this.fx.tiros.chispas(r.x, 0.4, r.z, 5); this.ground.scorch(r.x, r.z, 1.9, 0.5); } }
      if (en(0.55)) { this.explode(r.x, r.z, 5.5, 150, { medium: r.avion ? 1.25 : 1.05, fuel: true }); const c = Math.cos(r.o.rotation.y), s = Math.sin(r.o.rotation.y); for (const l of [-1, 1]) { this.fx.burn(r.x + c * l * 1.3, r.z - s * l * 1.3, 34, 1.7, 0.7); this.fx.emit.push({ x: r.x + c * l * 1.6, y: 1.6, z: r.z - s * l * 1.6, t: 42, cd: 0, rate: 0.16, kind: 'smoke', s: 2.1, c: 0.05 }); } }
      if (en(2.6) && r.vivo) this.sobrevive(r); for (let i = 0; i < r.n; i++) if (en(1.5 + i * 0.75 + (i * 7 % 3) * 0.2)) { this.fx.small(r.x + (R0() - 0.5) * 3, 1, r.z + (R0() - 0.5) * 3, 0.28); if (this.ve(r.x, r.z)) this.fx.streamers(r.x, r.z, 2, 0.55); this.sfx('pop', r.x, r.z, { v: 0.6 }); }
      if (r.t < 45) return true; this.scene.remove(r.o); return false;
    });
  },
  // ---------- el piloto ----------
  /** Quien iba en el helicóptero sale vivo de los restos, tocado y sin arma larga. */
  sobrevive(r) { const a = rnd() * TAU, p = this.nav.free(r.x + Math.cos(a) * 7, r.z + Math.sin(a) * 7); this.aTierra(p[0], p[1], a, true); },
  /** Salta la cúpula, sube el asiento con su cohete y arriba se abre el paracaídas. */
  eyecta(x, y, z, vx, vz) {
    const silla = mesh('silla'); this.scene.add(silla); this.sfx('eject', x, z, { far: true, v: 0.8 }); this.fx.small(x, y, z, 0.22); let L = null; const l = hyp(vx, vz) || 1, bx = x + vx / l * 16, bz = z + vz / l * 16;
    for (let i = 0; i < 9 && !L; i++) { const a = i * 2.4, q = this.nav.free(bx + Math.cos(a) * i * 3, bz + Math.sin(a) * i * 3); if (!isFinite(q[0]) || this.nav.isBlocked(q[0], q[1])) continue; L = { x: q[0], z: q[1] }; } L ||= { x: bx, z: bz };
    this.enAire.push({ x, y, z, vx: vx * 0.4, vz: vz * 0.4, vy: 21, t: 0, L, silla, pc: null, an: new Anim('s_op', 'idle'), yaw: Math.atan2(vx, vz), seed: rnd() }); this.emit('eyecta', L);
  },
  stepEnAire(dt) {
    this.enAire = this.enAire.filter((p) => {
      p.t += dt; p.an.step(dt); if (!p.pc) {
        p.vy -= 17 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.t < 0.7) { this.fx.flame(p.x, p.y - 0.4, p.z, { s0: 0.7, s1: 1.5, life: 0.16 }); this.fx.smokeTrail(p.x, p.y - 0.8, p.z, 0.45, 0.8); } p.silla.position.set(p.x, p.y, p.z); p.silla.rotation.set(-0.35, p.yaw, 0);
        if (p.vy < 1.5) { p.pc = mesh('paracaidas'); p.pc.scale.set(0.15, 0.7, 0.15); this.scene.add(p.pc); p.sv = [p.vx, 0, p.vz]; p.h0 = p.y; p.x0 = p.x; p.z0 = p.z; p.a = 0; this.sfx('garrison', p.x, p.z, { v: 0.5 }); } return true; }
      if (p.silla) { p.sv[1] -= 14 * dt; const s = p.silla.position; s.x += p.sv[0] * dt; s.z += p.sv[2] * dt; s.y += p.sv[1] * dt; p.silla.rotation.x += dt * 2.4; if (s.y < 0.1) { s.y = 0.1; this.fx.dust(s.x, s.z, 3, 0.8); this.lonas.push({ o: p.silla, t: 70 }); p.silla = null; } }
      p.a = Math.min(1, p.a + dt * 1.7); const ab = 1 - (1 - p.a) ** 3, v = 4.4 + (1 - ab) * 9; p.y = Math.max(0, p.y - v * dt); const k = 1 - cl(p.y / p.h0), e = k * k * (3 - 2 * k), bal = Math.sin(p.t * 1.5) * 0.12 * Math.min(1, p.y / 6); p.x = p.x0 + (p.L.x - p.x0) * e + bal * 4; p.z = p.z0 + (p.L.z - p.z0) * e; p.yaw += dt * 0.25;
      p.pc.scale.set(0.15 + 0.85 * ab, 0.7 + 0.3 * ab, 0.15 + 0.85 * ab); p.pc.position.set(p.x, p.y, p.z); p.pc.rotation.set(bal * 0.7, p.yaw, bal); if (p.y > 0) return true;
      this.scene.remove(p.pc); if (p.silla) { p.silla.position.y = 0; this.lonas.push({ o: p.silla, t: 70 }); } const o = mesh('lona'); o.position.set(p.L.x + 2.4, 0.02, p.L.z + 1.2); o.rotation.y = rnd() * TAU; this.scene.add(o); this.lonas.push({ o, t: 90 }); this.fx.dust(p.L.x, p.L.z, 5, 1.2); this.aTierra(p.L.x, p.L.z, p.yaw, false); return false;
    });
    this.lonas = this.lonas.filter((l) => { l.t -= dt; if (l.t < 4) l.o.position.y -= dt * 0.12; if (l.t > 0) return true; this.scene.remove(l.o); return false; });
  },
  /** Ya en el suelo: enciende el humo naranja, se agacha y espera. Lo han visto caer desde muy lejos. */
  aTierra(x, z, yaw, herido) {
    const s = this.squad('piloto', x, z, yaw), m = s.members[0]; this.stats.built--; s.oculto = true; if (herido) m.hp = m.maxHp * 0.55; const P = { s, t: 0, f: 'espera', hu: 0, cd: 1, caza: 14, ola: 0 }; this.pilotos.push(P); this.noise(x, z, 70);
    const n = Math.round((5 + Math.min(12, this.wave * 0.9)) * this.diff.horde); this.cercaPiloto(s, n); this.emit('piloto', s, herido);
  },
  /** Grupo que va a por él desde lejos: da tiempo a llegar si se sale ya. */
  cercaPiloto(s, n) { const a = rnd() * TAU; let X = s.x, Z = s.z; for (let i = 0; i < 8; i++) { const b = a + i * TAU / 8, x = s.x + Math.cos(b) * 62, z = s.z + Math.sin(b) * 62; if (this.nav.inside(x, z) && hyp(x - HQ.x, z - HQ.z) > 60 && !this.squads.some((o) => !o.d.npc && hyp(o.x - x, o.z - z) < 24)) { X = x; Z = z; break; } } if (X === s.x) return; this.spawnPack(X, Z, n, 7); this.near(X, Z, 20, (q) => { q.hunt = true; }); },
  stepPiloto(dt) {
    this.stepEnAire(dt); this.stepCazas(dt); this.pilotos = this.pilotos.filter((P) => this.unPiloto(P, dt));
    if (this.phase !== 'war' || this.over || this.mission || this.rap || this.tren || this.bat || this.wave < 2 || this.pilotos.length || this.enAire.length || this.cazas.length) return; if ((this.pilT -= dt) > 0) return; this.pilT = 420 + rnd() * 260; this.averia();
  },
  unPiloto(P, dt) {
    const s = P.s, m = s.members[0]; P.t += dt; if (!s.alive || !m) { this.emit('pilotoMuerto', s); return false; }
    if (P.f === 'espera') {
      if ((P.hu -= dt) <= 0) { P.hu = 0.14; if (this.ve(s.x, s.z, 1.4)) this.fx.puff(s.x + 1.6, 0.3, s.z + 0.8, { r: 1, g: 0.42, b: 0.12, al: 0.8, s0: 0.6, s1: 4.6, life: 4, vy: 2.3, vx: this.fx.wind.x * 1.2, vz: this.fx.wind.z * 1.2, drag: 0.15, fin: 0.05, fout: 0.5 }); }
      if ((P.cd -= dt) <= 0) { P.cd = 0.8 + rnd() * 0.5; let q = null, D = 15; this.near(s.x, s.z, 15, (o, d) => { if (!o.rising && d < D) { D = d; q = o; } }); s.oculto = !q; if (q) { m.yaw = Math.atan2(q.x - m.x, q.z - m.z); this.fx.tiro('op', { x: m.x + Math.sin(m.yaw) * 0.6, y: 1.4, z: m.z + Math.cos(m.yaw) * 0.6 }, { x: q.x, y: 1.3, z: q.z }, { quien: m, da: 'carne' }); this.sfx('op', m.x, m.z, { v: 0.7 }); if (rnd() < 0.7) this.hitZed(q, 55 * this.mod.dmg, s, 0, 0); this.noise(m.x, m.z, 30); } }
      if ((P.caza -= dt) <= 0) { P.caza = 26; this.noise(s.x, s.z, 60); if (P.t > 45) this.cercaPiloto(s, 4 + Math.min(10, ++P.ola * 2)); }
      const quien = this.squads.find((o) => o !== s && o.alive && !o.d.npc && !o.d.fixed && !(o.alt > 3) && hyp(o.x - s.x, o.z - s.z) < (o.veh ? 9 : 10) && (o.veh || this.up(o).length)); if (!quien) return true;
      P.f = 'va'; s.oculto = false; this.addXp(8); this.emit('pilotoCon', s, quien); if (quien.veh && quien.d.radius > 1.6) return this.salvado(P, quien), false; const b = this.hq.alive && !this.mission ? { x: HQ.x - 8, z: HQ.z + 13 } : null; if (!b) return this.salvado(P), false; P.b = b; this.sendTo(s, b.x, b.z); return true;
    }
    if (hyp(s.x - P.b.x, s.z - P.b.z) < 16) return this.salvado(P), false; if (!s.path.length && (P.re = (P.re || 0) - dt) <= 0) { P.re = 2; this.sendTo(s, P.b.x, P.b.z); }
    const v = this.squads.find((o) => o.alive && !o.d.npc && o.veh && !o.d.fixed && o.d.radius > 1.6 && !(o.alt > 1) && hyp(o.x - s.x, o.z - s.z) < 6); if (v) return this.salvado(P, v), false; return true;
  },
  salvado(P, v) { const s = P.s, i = this.squads.indexOf(s); s.alive = false; if (i >= 0) this.squads.splice(i, 1); this.stats.pilotos++; const n = 90 + Math.min(160, this.wave * 12); this.supply += n; this.addXp(14); for (const k of AIRE) if (this.powers[k] > 0) this.powers[k] = 0; this.emit('float', s.x, s.z, `+${n}`); this.emit('pilotoOk', s, v); },
  // ---------- cazas ----------
  /** Un caza que vuelve tocado cruza la zona echando humo y no llega. */
  averia() {
    for (let i = 0; i < 14; i++) {
      const a = rnd() * TAU, d = 75 + rnd() * 45, x = HQ.x + Math.cos(a) * d, z = HQ.z + Math.sin(a) * d, b = rnd() * TAU, dx = Math.cos(b), dz = Math.sin(b), ex = x + dx * 78, ez = z + dz * 78; if (!this.nav.inside(x, z) || !this.nav.inside(ex, ez) || this.nav.isBlocked(x, z) || hyp(ex - HQ.x, ez - HQ.z) < 80 || this.nests.some((n) => n.alive && hyp(n.x - x, n.z - z) < 48)) continue; if (this.squads.some((s) => !s.d.npc && hyp(s.x - ex, s.z - ez) < 16)) continue;
      const m = mesh('caza'); m.rotation.y = Math.atan2(dx, dz); this.scene.add(m); this.cazas.push({ k: 'averia', m, o: m, x: x - dx * 260, z: z - dz * 260, y: 34, dx, dz, cx: x, cz: z, hu: 0, vx: dx * 74, vz: dz * 74 }); return true;
    } return false;
  },
  /** Pasada pedida por radio: no tira nada. Tumba a los de debajo y el ruido se lleva detrás a los demás. */
  pasada(x, z) { const a = Math.atan2(z - HQ.z, x - HQ.x) + Math.PI / 2, dx = Math.cos(a), dz = Math.sin(a), m = mesh('caza'); m.rotation.y = Math.atan2(dx, dz); this.scene.add(m); this.cazas.push({ k: 'pasa', m, x: x - dx * 430, z: z - dz * 430, y: 13, dx, dz, cx: x, cz: z, v: 175, n: 0 }); this.mark(x, z, 8, 2.8, 'caza').dir = [dx, dz]; },
  stepCazas(dt) {
    this.cazas = this.cazas.filter((c) => {
      const v = c.v || 74; c.x += c.dx * v * dt; c.z += c.dz * v * dt; const al = (c.x - c.cx) * c.dx + (c.z - c.cz) * c.dz, yaw = Math.atan2(c.dx, c.dz);
      if (c.k === 'averia') { c.m.position.set(c.x, c.y + Math.sin(this.t * 3) * 0.5, c.z); c.m.rotation.set(0.03, yaw, Math.sin(this.t * 2.2) * 0.16, 'YXZ'); this.estela(Object.assign(c, { o: c.m, avion: true }), dt, 0.8); if (al > -190 && !c.av) { c.av = true; this.sfx('jet', c.cx, c.cz, { far: true, v: 0.7 }); this.emit('averia', c.cx, c.cz); } if (al < -14) return true; this.eyecta(c.x, c.y + 1, c.z, c.vx, c.vz); this.derriba({ o: c.m, x: c.x, y: c.y, z: c.z, vx: c.vx, vz: c.vz, vy: 0, yaw, w: rnd() < 0.5 ? -1.9 : 1.9, r: 7.5, avion: true }); return false; }
      const sube = Math.max(0, al - 55); c.y = 13 + sube * sube * 0.0011; c.m.position.set(c.x, c.y, c.z); c.m.rotation.set(-Math.min(0.75, sube * 0.0042), yaw, Math.min(2.4, Math.max(0, al - 80) * 0.012), 'YXZ'); if (al > -140 && al < 330 && this.ve(c.x, c.z, 1.6)) { this.fx.flame(c.x - c.dx * 8, c.y, c.z - c.dz * 8, { s0: 1.2, s1: 0.5, life: 0.09, vx: c.dx * v * 0.8, vz: c.dz * v * 0.8 }); }
      // la onda llega detrás del avión, no con él
      while (al - 26 > -66 + c.n * 6 && c.n < 23) { const X = c.cx + c.dx * (-66 + c.n * 6), Z = c.cz + c.dz * (-66 + c.n * 6), i = c.n++; if (this.ve(X, Z, 1.2)) { this.fx.dust(X, Z, 3, 1.5); if (i % 3 === 0) this.stage.shake += 0.07; } this.near(X, Z, 9, (q) => { const g = q.d; if (g.bandit) { q.sup = 3; q.cd = Math.max(q.cd || 0, 2.6); } else if (!q.tumbo || this.t - q.tumbo > 3) { q.tumbo = this.t; if (rnd() < 0.8) this.topple(q, 1.6); q.vx = c.dx * 3; q.vz = c.dz * 3; } }); }
      if (al > 8 && !c.tr) { c.tr = true; this.sfx('caza', c.cx, c.cz, { far: true, now: true }); if (this.ve(c.cx, c.cz, 1.3)) this.stage.shake += 0.45; this.atrae(c.cx, c.cz, c.cx + c.dx * 46, c.cz + c.dz * 46); } if (al < 430) return true; this.scene.remove(c.m); return false;
    });
  },
  /** Los que lo oyen miran hacia donde se ha ido y se van detrás un rato. */
  atrae(x, z, X, Z) { let n = 0; this.near(x, z, 58, (q) => { if (q.d.bandit || q.d.heavy || q.rising || q.agarre || q.tgt && hyp(q.tgt.x - q.x, q.tgt.z - q.z) < 4) return; q.cebo = { x: X + (rnd() - 0.5) * 16, z: Z + (rnd() - 0.5) * 16, t: 9 + rnd() * 4 }; n++; }); if (n) this.emit('float', X, Z, `${n} distraídos`, '#ffd48f'); },
  /** Un A-10 que pasa sobre bandidos con lanzagranadas puede no volver. */
  peligroA10(a) { if (a.mira) return; a.mira = true; let q = null; for (const b of this.zeds) if (!b.dead && b.d.rocket && hyp(b.x - a.cx, b.z - a.cz) < 46) q = b; if (!q || rnd() > 0.45) return; const X = a.cx + a.dx * 14, Z = a.cz + a.dz * 14; this.banditRocket(q, X, Z, null); const p = this.proj.at(-1); p.tx = X; p.tz = Z; p.y1 = 25; p.T = 0.9; p.avion = a; },
  tocaA10(a) { const i = this.air.indexOf(a); if (i < 0) return; this.air.splice(i, 1); const y = a.m.position.y, vx = a.dx * 60, vz = a.dz * 60; this.eyecta(a.x, y + 1, a.z, vx, vz); this.derriba({ o: a.m, x: a.x, y, z: a.z, vx, vz, vy: 0, yaw: Math.atan2(a.dx, a.dz), w: rnd() < 0.5 ? -2.2 : 2.2, r: 7.5, avion: true }); this.emit('toast', '¡A-10 derribado!', 'bad'); },
  dibujaAire(C, on) { for (const p of this.enAire) if (on(p)) C.s_op.push(p.x, p.y, p.z, p.yaw, p.an, 1.42, 1, 1, 1, 0); },
};
export { AIRE };
