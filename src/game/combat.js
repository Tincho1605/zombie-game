import * as THREE from 'three';
import { Audio } from '../core/audio.js';
import { Unit, Zombie } from './entities.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

const rocketGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6).rotateX(Math.PI / 2);
const rocketMat = new THREE.MeshStandardMaterial({ color: 0x3a3a32, emissive: 0x000000 });

export class Combat {
  constructor(G) {
    this.G = G;
    this.rockets = [];
    this.hazards = [];
    this.mines = [];
    this.decoys = [];
    this.pending = [];
    this._cands = [];
  }

  clear() {
    for (const r of this.rockets) this.G.scene.remove(r.mesh);
    for (const m of this.mines) this.G.scene.remove(m.mesh);
    for (const d of this.decoys) this.G.scene.remove(d.mesh);
    this.rockets.length = 0; this.hazards.length = 0; this.mines.length = 0; this.decoys.length = 0; this.pending.length = 0;
  }

  // ---------------- Armas ligeras ----------------
  muzzleOf(u, t) {
    if (u.turret) {
      const a = Math.atan2(t.x - u.x, t.z - u.z);
      return { x: u.x + Math.sin(a) * 1.4, y: 1.7, z: u.z + Math.cos(a) * 1.4 };
    }
    if (u.vehicle) {
      const a = Math.atan2(t.x - u.x, t.z - u.z);
      const bx = u.x - Math.sin(u.yaw) * 1.1, bz = u.z - Math.cos(u.yaw) * 1.1;
      return { x: bx + Math.sin(a) * 1.3, y: 2.35, z: bz + Math.cos(a) * 1.3 };
    }
    return { x: u.x + Math.sin(u.yaw) * 0.75, y: 1.38, z: u.z + Math.cos(u.yaw) * 0.75 };
  }

  fire(u, t, moving) {
    const G = this.G;
    const o = this.muzzleOf(u, t);
    const base = Math.atan2(t.x - o.x, t.z - o.z);
    const dist = Math.hypot(t.x - o.x, t.z - o.z);
    const def = u.def;
    const pellets = def.pellets || 1;
    let spread = u.turret ? 0.06 : (def.spread || 0.05);
    if (moving) spread *= 2.2;
    const range = u.range + 2;
    let dmg = u.dmg;
    let pierce = def.pierce || 0;
    let guaranteed = false;
    if (u.powerShot) { dmg *= 4; pierce = 4; spread = 0; guaranteed = true; u.powerShot = false; }
    for (let p = 0; p < pellets; p++) {
      const a = base + gauss() * spread * (pellets > 1 ? 1 : 1 + dist / 60);
      const dx = Math.sin(a), dz = Math.cos(a);
      const hit = this.ray(o.x, o.z, dx, dz, range, pierce + 1, guaranteed ? t : null);
      let endD = hit.end;
      for (const z of hit.zombies) {
        const crit = Math.random() < 0.1 ? 2 : 1;
        z.damage(dmg * crit, u);
        G.fx.blood(z.x, 1.3 * z.def.scale, z.z, z.type === 'toxic', crit > 1 ? 7 : 3);
        z.knock(dx * (pellets > 1 ? 1.2 : 0.6), dz * (pellets > 1 ? 1.2 : 0.6), 0);
        if (!z.alive) u.kills++;
      }
      if (hit.dest) this.damageDestructible(hit.dest, dmg * 0.5, u);
      if (hit.wall || hit.dest) G.fx.sparks(o.x + dx * endD, 1.2, o.z + dz * endD, 2);
      if (p < 3 || Math.random() < 0.3) {
        const col = u.type === 'sniper' ? 0xfff0d0 : u.vehicle || u.turret ? 0xffb060 : 0xffd890;
        G.fx.tracer(o.x, o.y, o.z, o.x + dx * endD, 1.1, o.z + dz * endD, col, u.type === 'sniper' ? 0.12 : 0.07);
      }
    }
    G.fx.muzzle(o.x, o.y, o.z, Math.sin(base), Math.cos(base), u.vehicle || u.type === 'shotgun');
    const snd = u.turret ? 'turret' : u.type === 'technical' ? 'mg' : u.type;
    Audio.play(snd === 'medic' ? 'rifle' : snd, o.x, o.z);
    // las armas de cadencia alta suben la amenaza por disparo en menor medida
    G.noise(u.x, u.z, u.noiseR * (u.turret ? 0.7 : 1), false, Math.min(1, u.rof / 0.6) * 0.6);
  }

  // Rayo contra zombies y obstáculos. Devuelve zombies alcanzados en orden.
  ray(x, z, dx, dz, range, maxHits, forced) {
    const G = this.G;
    const nav = G.nav;
    // obstáculos
    let end = range, wall = false, dest = null;
    for (let s = 0.8; s < range; s += 0.45) {
      const i = nav.idxW(x + dx * s, z + dz * s);
      if (i < 0) { end = s; break; }
      const b = nav.blocked[i];
      if (b === 1 && nav.opaque[i]) { end = s; wall = true; break; }
      if (b === 2) {
        const d = G.world.destructibles[nav.owner[i]];
        if (d && d.alive && (d.type === 'barrel' || d.type === 'car' || d.type === 'tanker' || nav.opaque[i])) { end = s; dest = d; break; }
      }
    }
    const cands = this._cands;
    cands.length = 0;
    const mx = x + dx * end / 2, mz = z + dz * end / 2;
    G.hash.query(mx, mz, end / 2 + 2, (zb) => {
      if (!zb.alive) return;
      const px = zb.x - x, pz = zb.z - z;
      const along = px * dx + pz * dz;
      if (along < 0.3 || along > end) return;
      const perp = Math.abs(px * dz - pz * dx);
      const r = zb.radius * 1.15 + 0.1;
      if (perp < r || zb === forced) cands.push([along, zb]);
    });
    cands.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [along, zb] of cands) {
      out.push(zb);
      if (out.length >= maxHits) { end = along; dest = null; wall = false; break; }
    }
    if (forced && !out.includes(forced) && forced.alive) out.unshift(forced);
    return { zombies: out, end, wall, dest };
  }

  // ---------------- Artillería ----------------
  rocket(x, y, z, tx, tz, src) {
    const G = this.G;
    const dist = Math.hypot(tx - x, tz - z);
    const mesh = new THREE.Mesh(rocketGeo, rocketMat);
    mesh.position.set(x, y, z);
    G.scene.add(mesh);
    this.rockets.push({ mesh, x0: x, y0: y, z0: z, x1: tx, z1: tz, t: 0, dur: 1.4 + dist / 42, h: 8 + dist * 0.32, src });
    G.fx.launch(x, y, z);
    G.cam.addShake(0.15);
    Audio.play('rocket', x, z);
    G.noise(x, z, src ? src.noiseR : 90);
  }

  // ---------------- Explosiones ----------------
  explosion(x, z, r, dmg, opts = {}) {
    const G = this.G;
    const big = !!opts.big;
    G.fx.explosion(x, z, r, big);
    G.world.crater(x, z, Math.min(6, r * (big ? 0.5 : 0.38)));
    G.world.scorch(x, z, r * 0.8);
    Audio.play(big ? 'bigexplosion' : 'explosion', x, z);
    const cd = Math.hypot(G.cam.target.x - x, G.cam.target.z - z);
    G.cam.addShake((big ? 2.5 : 0.9) * Math.max(0.15, 1 - cd / 80));
    G.noise(x, z, big ? 160 : 80);
    G.hash.query(x, z, r + 1, (zb) => {
      if (!zb.alive) return;
      const d = Math.hypot(zb.x - x, zb.z - z);
      if (d > r + zb.radius) return;
      const f = 1 - Math.max(0, d - zb.radius) / r;
      zb.damage(dmg * (0.35 + 0.65 * f), opts.src);
      const k = (8 + r) * f / (d || 1);
      zb.knock((zb.x - x) * k, (zb.z - z) * k, 0.4 + f);
      if (!zb.alive && opts.src && opts.src.kills !== undefined) opts.src.kills++;
    });
    if (!opts.noFriendly) {
      for (const u of G.units) {
        if (!u.alive) continue;
        const d = Math.hypot(u.x - x, u.z - z);
        if (d < r) u.damage(dmg * 0.45 * (1 - d / r), null);
      }
      for (const c of G.civilians) if (c.alive && !c.rescued && Math.hypot(c.x - x, c.z - z) < r) c.damage(dmg * 0.5);
    }
    for (const d of G.world.destructibles) {
      if (!d.alive) continue;
      const dd = Math.hypot(d.x - x, d.z - z) - (d.r || 1);
      if (dd < r) {
        const f = 1 - Math.max(0, dd) / r;
        const amount = dmg * 1.4 * f;
        if (d.explodes) this.pending.push({ t: rnd(0.08, 0.3), fn: () => this.damageDestructible(d, amount, opts.src) });
        else this.damageDestructible(d, amount, opts.src);
      }
    }
  }

  damageDestructible(d, dmg, src) {
    if (!d.alive) return;
    if (d.type === 'core' && src instanceof Unit) return; // no dañar tu propio generador
    d.hp -= dmg;
    if (d.type === 'core') this.G.hud.coreHit();
    if (d.hp <= 0) this.destroy(d, src);
  }

  destroy(d, src) {
    const G = this.G;
    d.alive = false;
    if (d.pool) d.pool.hide(d.index);
    if (d.explodes) {
      if (d.cells) for (const i of d.cells) if (G.nav.blocked[i] === 2) { G.nav.blocked[i] = d.type === 'barrel' ? 0 : 1; G.nav.owner[i] = -1; }
      this.explosion(d.x, d.z, d.explodes.r, d.explodes.dmg, { big: d.explodes.big, src });
      if (d.object) {
        d.object.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.18); if (o.material.metalness !== undefined) o.material.metalness = 0.1; } });
        G.fx.burning(d, d.explodes.big ? 30 : 15);
      }
    } else {
      if (d.cells) G.nav.clearCells(d.cells);
      if (d.object && d.type !== 'core') G.scene.remove(d.object);
      if (d.object && d.type === 'core') d.object.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.2); } });
      G.fx.dust(d.x, d.z, 2, 14);
      G.fx.sparks(d.x, 1, d.z, 4);
      G.world.paintPatch(d.x, d.z, 2.5, 'rgba(60,50,40,0.6)', 0.6);
      G.world.groundDirty = true;
      Audio.play('bash', d.x, d.z);
    }
    G.navDirty = true;
    G.onDestructibleDestroyed(d);
  }

  gasCloud(x, z, r, life, dps) {
    this.hazards.push({ type: 'gas', x, z, r, life, t: 0, dps });
    this.G.fx.gas(x, z, r, life);
    Audio.play('gas', x, z);
  }

  fireArea(x, z, r, life, dps) {
    this.hazards.push({ type: 'fire', x, z, r, life, t: 0, dps });
    this.G.fx.fire(x, z, r, life);
    this.G.world.scorch(x, z, r);
    Audio.play('fire', x, z);
  }

  // ---------------- Objetos del taller ----------------
  useItem(key, x, z) {
    const G = this.G;
    const M = G.mods;
    switch (key) {
      case 'medkit': {
        let n = 0;
        for (const u of G.units) if (u.alive && !u.turret && Math.hypot(u.x - x, u.z - z) < 6) { u.heal(60 * M.heal); G.fx.heal(u.x, u.z); G.fx.heal(u.x, u.z); n++; }
        G.fx.ring(x, z, 6, 0x60ff80, 0.9, 0.1);
        Audio.play('pickup');
        return n > 0;
      }
      case 'molotov':
        G.fx.sparks(x, 0.5, z, 10);
        this.fireArea(x, z, 5, 8, 30);
        G.noise(x, z, 18);
        return true;
      case 'decoy': {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: 0xc8a020, emissive: 0xff3010, emissiveIntensity: 0.8 }));
        mesh.position.set(x, 0.2, z);
        G.scene.add(mesh);
        this.decoys.push({ x, z, t: 0, life: 12, mesh, beep: 0 });
        return true;
      }
      case 'mine': {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.15, 10), new THREE.MeshStandardMaterial({ color: 0x3a3a2a, emissive: 0x200000 }));
        mesh.position.set(x, 0.08, z);
        G.scene.add(mesh);
        this.mines.push({ x, z, t: 0, mesh });
        return true;
      }
      case 'barricade': {
        // línea perpendicular a la dirección escuadra -> punto
        let cx = 0, cz = 0, n = 0;
        for (const u of G.units) if (u.alive && !u.turret) { cx += u.x; cz += u.z; n++; }
        cx /= n || 1; cz /= n || 1;
        const a = Math.atan2(z - cz, x - cx);
        const px = -Math.sin(a), pz = Math.cos(a);
        const segs = G.world.wall(x - px * 3, z - pz * 3, x + px * 3, z + pz * 3, { color: 0x6a5038, h: 1.6, t: 0.6, hp: 260, pool: 'dynbarricade_' + Math.random(), type: 'barricade' });
        const p = segs[0]?.pool;
        if (p) p.build(G.world.group);
        G.fx.dust(x, z, 3, 10);
        G.navDirty = true;
        return segs.length > 0;
      }
    }
    return false;
  }

  update(dt) {
    const G = this.G;
    // explosiones encadenadas
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      p.t -= dt;
      if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); }
    }
    // cohetes
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt / r.dur;
      const k = Math.min(1, r.t);
      const x = r.x0 + (r.x1 - r.x0) * k, z = r.z0 + (r.z1 - r.z0) * k;
      const y = r.y0 * (1 - k) + Math.sin(k * Math.PI) * r.h;
      const prev = r.mesh.position.clone();
      r.mesh.position.set(x, y, z);
      r.mesh.lookAt(prev.multiplyScalar(-1).add(r.mesh.position).add(r.mesh.position));
      G.fx.rocketTrail(x, y, z);
      if (k >= 1) {
        G.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
        this.explosion(r.x1, r.z1, (r.src ? r.src.def.blast : 7) * G.mods.blast, r.src ? r.src.def.dmg : 160, { src: r.src });
      }
    }
    // peligros (gas, fuego)
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t += dt;
      if (h.t > h.life) { this.hazards.splice(i, 1); continue; }
      for (const u of G.units) {
        if (!u.alive) continue;
        if (Math.hypot(u.x - h.x, u.z - h.z) < h.r) {
          u.damage(h.dps * dt * (h.type === 'fire' ? 0.4 : 1) * (u.vehicle ? 0.3 : 1), null);
          if (u.slot) u.slot.hit = Math.max(u.slot.hit, 0.3);
        }
      }
      if (h.type === 'fire') {
        G.hash.query(h.x, h.z, h.r, (zb) => {
          if (zb.alive && Math.hypot(zb.x - h.x, zb.z - h.z) < h.r) zb.damage(h.dps * dt, null);
        });
      }
    }
    // minas
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.t += dt;
      if (m.t < 1) continue;
      let trig = false;
      G.hash.query(m.x, m.z, 2, (zb) => { if (zb.alive && Math.hypot(zb.x - m.x, zb.z - m.z) < 1.6) { trig = true; return false; } });
      if (trig) {
        G.scene.remove(m.mesh);
        this.mines.splice(i, 1);
        this.explosion(m.x, m.z, 6, 190, {});
      }
    }
    // señuelos
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.t += dt;
      d.beep -= dt;
      d.mesh.material.emissiveIntensity = 0.3 + (Math.sin(d.t * 12) > 0 ? 1.5 : 0);
      if (d.beep <= 0) {
        d.beep = 1;
        G.noise(d.x, d.z, 65, true);
        Audio.play('alarm', d.x, d.z);
        G.fx.ring(d.x, d.z, 3, 0xffc030, 0.8, 3);
        // los que persiguen a alguien lejano se distraen
        G.hash.query(d.x, d.z, 40, (zb) => { if (zb.alive && zb.state === 'chase' && zb.target && Math.hypot(zb.target.x - zb.x, zb.target.z - zb.z) > 8) { zb.state = 'investigate'; zb.target = null; zb.inv = { x: d.x, z: d.z }; } });
      }
      if (d.t >= d.life) {
        G.scene.remove(d.mesh);
        this.decoys.splice(i, 1);
        this.explosion(d.x, d.z, 6, 140, {});
      }
    }
  }
}

export { Zombie };
