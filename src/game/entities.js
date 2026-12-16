import * as THREE from 'three';
import { UNIT_TYPES, ZOMBIE_TYPES } from '../core/config.js';
import { Audio } from '../core/audio.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SKIN = [0xe0b090, 0xc89070, 0x8a5a3a, 0xf0c8a0, 0x6a4028];
let UID = 1;

// ------------------------------------------------------------------
// Rejilla espacial para consultas de vecindad (zombies)
// ------------------------------------------------------------------
export class SpatialHash {
  constructor(size, cell = 4) {
    this.cell = cell;
    this.n = Math.ceil(size / cell) + 2;
    this.half = size / 2;
    this.head = new Int32Array(this.n * this.n);
    this.next = new Int32Array(2048);
    this.list = [];
  }
  key(x, z) {
    const cx = Math.max(0, Math.min(this.n - 1, Math.floor((x + this.half) / this.cell) + 1));
    const cz = Math.max(0, Math.min(this.n - 1, Math.floor((z + this.half) / this.cell) + 1));
    return cz * this.n + cx;
  }
  rebuild(list) {
    this.list = list;
    this.head.fill(-1);
    if (this.next.length < list.length) this.next = new Int32Array(list.length * 2);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      const k = this.key(e.x, e.z);
      this.next[i] = this.head[k];
      this.head[k] = i;
    }
  }
  query(x, z, r, cb) {
    const c = this.cell;
    const x0 = Math.floor((x - r + this.half) / c) + 1, x1 = Math.floor((x + r + this.half) / c) + 1;
    const z0 = Math.floor((z - r + this.half) / c) + 1, z1 = Math.floor((z + r + this.half) / c) + 1;
    for (let cz = Math.max(0, z0); cz <= Math.min(this.n - 1, z1); cz++) {
      for (let cx = Math.max(0, x0); cx <= Math.min(this.n - 1, x1); cx++) {
        let i = this.head[cz * this.n + cx];
        while (i !== -1) {
          const e = this.list[i];
          if (cb(e) === false) return;
          i = this.next[i];
        }
      }
    }
  }
}

// ------------------------------------------------------------------
// Movimiento con deslizamiento contra la rejilla
// ------------------------------------------------------------------
function moveSlide(nav, e, dx, dz, r) {
  const nx = e.x + dx, nz = e.z + dz;
  const free = (x, z) => !nav.blockedAt(x + r, z) && !nav.blockedAt(x - r, z) && !nav.blockedAt(x, z + r) && !nav.blockedAt(x, z - r);
  if (free(nx, nz)) { e.x = nx; e.z = nz; return 0; }
  if (free(nx, e.z)) { e.x = nx; return 1; }
  if (free(e.x, nz)) { e.z = nz; return 1; }
  return 2;
}

function blockingDestructible(G, x, z, dx, dz, r) {
  const l = Math.hypot(dx, dz) || 1;
  const px = x + (dx / l) * (r + 0.6), pz = z + (dz / l) * (r + 0.6);
  const i = G.nav.idxW(px, pz);
  if (i < 0 || G.nav.blocked[i] !== 2) return null;
  const d = G.world.destructibles[G.nav.owner[i]];
  return d && d.alive ? d : null;
}

// ------------------------------------------------------------------
// Vehículos (mallas)
// ------------------------------------------------------------------
function buildVehicle(type) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: type === 'rocket' ? 0x5a6248 : 0x8a7a5a, roughness: 0.6, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x20262c, roughness: 0.2, metalness: 0.6 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const parts = {};
  if (type === 'technical') {
    add(new THREE.BoxGeometry(1.9, 0.7, 4.6), body, 0, 0.85, 0);
    add(new THREE.BoxGeometry(1.8, 0.75, 1.6), body, 0, 1.55, 0.9);
    add(new THREE.BoxGeometry(1.7, 0.55, 0.1), glass, 0, 1.6, 1.72);
    add(new THREE.BoxGeometry(1.9, 0.25, 2.2), dark, 0, 1.3, -1.2);
    const tur = new THREE.Group();
    tur.position.set(0, 1.55, -1.1);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 6), dark);
    mount.position.y = 0.3;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 1.5), dark);
    gun.position.set(0, 0.8, 0.5);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.06), body);
    shield.position.set(0, 0.85, 0.15);
    tur.add(mount, gun, shield);
    g.add(tur);
    parts.turret = tur;
    parts.muzzleZ = 1.3;
  } else {
    add(new THREE.BoxGeometry(2.3, 0.6, 7), dark, 0, 0.75, 0);
    add(new THREE.BoxGeometry(2.3, 1.8, 2), body, 0, 1.75, 2.6);
    add(new THREE.BoxGeometry(2.1, 0.7, 0.1), glass, 0, 2.15, 3.62);
    add(new THREE.BoxGeometry(2.3, 0.4, 4.4), body, 0, 1.25, -1.1);
    const pod = new THREE.Group();
    pod.position.set(0, 1.7, -1.4);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.0, 3.2), body);
    box.position.z = 0;
    pod.add(box);
    const tubeG = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 8);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
      const t = new THREE.Mesh(tubeG, dark);
      t.rotation.x = Math.PI / 2;
      t.position.set(-0.65 + i * 0.43, -0.3 + k * 0.3, 1.61);
      pod.add(t);
    }
    g.add(pod);
    parts.pod = pod;
  }
  const wg = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12);
  const wz = type === 'technical' ? [1.5, -1.5] : [2.6, -0.6, -2.4];
  parts.wheels = [];
  for (const z of wz) for (const s of [1, -1]) {
    const w = new THREE.Mesh(wg, dark);
    w.rotation.z = Math.PI / 2;
    w.position.set(s * (type === 'technical' ? 1.0 : 1.2), 0.45, z);
    g.add(w);
    parts.wheels.push(w);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, parts, mats: [body] };
}

function buildTurret() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x4a4a42, roughness: 0.6, metalness: 0.4 });
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x8a7a5a }));
  plat.position.y = 0.6;
  const head = new THREE.Group();
  head.position.y = 1.6;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.9), m);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.4), m);
  barrel.position.z = 0.9;
  head.add(box, barrel);
  g.add(plat, head);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, head };
}

// ------------------------------------------------------------------
// Unidades del jugador
// ------------------------------------------------------------------
export class Unit {
  constructor(G, type, x, z, opts = {}) {
    this.G = G;
    this.id = UID++;
    this.type = type;
    this.def = UNIT_TYPES[type] || UNIT_TYPES.rifle;
    this.name = opts.name || this.def.name;
    this.rosterId = opts.rosterId || null;
    this.rescued = !!opts.rescued;
    this.turret = !!opts.turret;
    this.x = x; this.z = z; this.yaw = Math.PI;
    const M = G.mods;
    const tier = G.tierMult(type);
    this.vehicle = !!this.def.vehicle;
    this.maxHp = Math.round(this.def.hp * (this.vehicle ? 1 : M.hp) * (G.hungry && !this.vehicle ? 0.75 : 1));
    if (this.turret) this.maxHp = 400;
    this.hp = this.maxHp * (opts.hpFrac || 1);
    this.radius = this.def.radius;
    this.speed = this.def.speed * M.speed;
    this.range = this.def.range;
    this.dmg = (this.def.dmg || 0) * (type === 'rocket' ? 1 : M.dmg * tier);
    this.rof = (this.def.rof || 1) / M.rof;
    this.noiseR = this.def.noise * M.noise;
    this.magSize = this.def.mag || 0;
    this.maxAmmo = Math.round((this.def.ammo || 0) * M.ammo);
    this.ammo = opts.ammo !== undefined ? opts.ammo : this.maxAmmo;
    this.mag = Math.min(this.magSize, this.ammo);
    this.ammo -= this.mag;
    this.rockets = this.def.rockets ? this.def.rockets + M.rockets : 0;
    this.maxRockets = this.rockets;
    this.alive = true;
    this.selected = false;
    this.path = null;
    this.target = null;
    this.cd = rnd(0, 0.3);
    this.thinkT = rnd(0, 0.2);
    this.reloadT = 0;
    this.moving = false;
    this.abilityCd = 0;
    this.buffT = 0;
    this.powerShot = false;
    this.fireQueue = [];
    this.kills = 0;
    this.dmgFlash = 0;
    this.lastHurt = -99;

    if (this.turret) {
      const t = buildTurret();
      this.mesh = t.group; this.head = t.head;
      this.mesh.position.set(x, 0, z);
      G.scene.add(this.mesh);
      this.range = 30; this.dmg = 14 * M.dmg; this.rof = 0.16; this.noiseR = 40;
      this.ammo = 99999; this.mag = 99999; this.magSize = 99999;
    } else if (this.vehicle) {
      const v = buildVehicle(type);
      this.mesh = v.group; this.parts = v.parts;
      this.mesh.position.set(x, 0, z);
      G.scene.add(this.mesh);
    } else {
      const cols = this.def.colors;
      this.slot = G.crowd.alloc({
        armed: true, pack: true, scale: 1,
        colors: { shirt: pick(cols), pants: pick([0x2a2a2a, 0x3a3a30, 0x2a3040, 0x4a4030]), skin: pick(SKIN), pack: pick([0x4a4030, 0x3a4a2a, 0x5a3a2a]) },
      });
      if (this.slot) { this.slot.x = x; this.slot.z = z; }
    }
    // anillo de selección
    const rg = new THREE.RingGeometry(this.radius + 0.25, this.radius + 0.45, 32);
    rg.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x8aff6a, transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.position.set(x, 0.07, z);
    this.ring.visible = false;
    G.scene.add(this.ring);
    // linterna de noche
    if (G.world.biome.night && !this.turret) {
      this.light = new THREE.PointLight(0xdfe8ff, this.vehicle ? 40 : 18, this.vehicle ? 22 : 14, 1.5);
      this.light.position.set(x, 2.2, z);
      G.scene.add(this.light);
    }
  }

  get selectable() { return this.alive && !this.turret; }

  setPath(tx, tz) {
    if (this.turret) return;
    const p = this.G.nav.findPath(this.x, this.z, tx, tz, this.vehicle);
    this.path = p && p.length ? p : null;
    if (!this.pathTarget || Math.hypot(this.pathTarget.x - tx, this.pathTarget.z - tz) > 0.5) this.repaths = 0;
    this.pathTarget = { x: tx, z: tz };
    this.stuckT = 0; this.progX = this.x; this.progZ = this.z;
  }

  stop() { this.path = null; this.fireQueue.length = 0; }

  damage(v, src) {
    if (!this.alive) return;
    if (this.vehicle || this.turret) v *= 0.8;
    this.hp -= v;
    this.dmgFlash = 1;
    this.lastHurt = this.G.time;
    if (!this.vehicle && this.slot) this.slot.hit = 1;
    if (!this.vehicle && !this.turret) this.G.fx.blood(this.x, 1.2, this.z, false, 3);
    if (this.hp <= 0) this.die();
    else if (!this.turret && Math.random() < 0.3) Audio.play('hurt', this.x, this.z);
  }

  heal(v) {
    if (!this.alive || this.hp >= this.maxHp) return false;
    this.hp = Math.min(this.maxHp, this.hp + v);
    return true;
  }

  die() {
    this.alive = false;
    this.selected = false;
    this.ring.visible = false;
    this.G.onUnitDeath(this);
    if (this.slot) { this.slot.dead = true; this.slot.speed = 0; }
    if (this.light) { this.G.scene.remove(this.light); this.light = null; }
    if (this.mesh) {
      this.G.combat.explosion(this.x, this.z, this.vehicle ? 5 : 3, this.vehicle ? 60 : 30, { noFriendly: true, source: 'wreck' });
      this.mesh.traverse((o) => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.25); } });
      this.G.fx.burning(this, 12);
    }
  }

  dispose() {
    const G = this.G;
    G.scene.remove(this.ring);
    this.ring.geometry.dispose();
    if (this.mesh) G.scene.remove(this.mesh);
    if (this.light) G.scene.remove(this.light);
    if (this.slot) G.crowd.release(this.slot);
  }

  totalAmmo() { return this.ammo + this.mag; }

  useAbility() {
    if (this.abilityCd > 0 || !this.alive) return false;
    const G = this.G;
    switch (this.type) {
      case 'rifle':
        this.buffT = 6; this.abilityCd = 22;
        G.hud.float(this, 'SUPRESIÓN', '#ffd050');
        return true;
      case 'shotgun': {
        let n = 0;
        G.hash.query(this.x, this.z, 6, (z) => {
          if (!z.alive) return;
          const dx = z.x - this.x, dz = z.z - this.z, d = Math.hypot(dx, dz) || 1;
          if (d > 6) return;
          z.knock(dx / d * 7, dz / d * 7, 1.6);
          z.damage(25 * G.mods.dmg, this);
          n++;
        });
        G.fx.dust(this.x, this.z, 3, 12);
        G.cam.addShake(0.4);
        Audio.play('shotgun', this.x, this.z);
        G.noise(this.x, this.z, this.noiseR);
        this.abilityCd = 12;
        G.hud.float(this, 'EMPUJÓN', '#ffd050');
        return true;
      }
      case 'sniper':
        this.powerShot = true; this.abilityCd = 15;
        G.hud.float(this, 'TIRO LETAL', '#ffd050');
        return true;
      case 'medic': {
        const amt = 55 * G.mods.heal;
        for (const u of G.units) if (u.alive && Math.hypot(u.x - this.x, u.z - this.z) < 10) { u.heal(amt); G.fx.heal(u.x, u.z); G.fx.heal(u.x, u.z); }
        G.fx.ring(this.x, this.z, 10, 0x60ff80, 0.9, 0.1);
        this.abilityCd = 25;
        G.hud.float(this, 'INYECCIÓN', '#70ff90');
        return true;
      }
      case 'technical':
        G.noise(this.x, this.z, 110, true);
        Audio.play('alarm', this.x, this.z);
        G.fx.ring(this.x, this.z, 20, 0xffd040, 1.2, 1.5);
        this.abilityCd = 15;
        G.hud.float(this, 'BOCINA', '#ffd050');
        return true;
      default:
        return false;
    }
  }

  // Cola de cohetes de artillería
  fireMission(tx, tz, sheaf, count) {
    if (this.rockets <= 0) { this.G.hud.message('Sin cohetes', 'warn'); return false; }
    const d = Math.hypot(tx - this.x, tz - this.z);
    if (d > this.range) { this.G.hud.message('Fuera de alcance', 'warn'); return false; }
    if (d < this.def.minRange) { this.G.hud.message('Demasiado cerca', 'warn'); return false; }
    this.path = null;
    const n = Math.min(count, this.rockets);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * sheaf;
      this.fireQueue.push({ x: tx + Math.cos(a) * r, z: tz + Math.sin(a) * r });
    }
    this.cd = 0.6; // despliegue
    return true;
  }

  findTarget() {
    const G = this.G;
    let best = null, bestScore = Infinity;
    const cands = [];
    G.hash.query(this.x, this.z, this.range, (z) => {
      if (!z.alive) return;
      const d = Math.hypot(z.x - this.x, z.z - this.z);
      if (d > this.range) return;
      let score = d;
      if (this.type === 'sniper') score -= (z.def.xp > 3 ? 25 : 0);
      if (z.state === 'chase' && z.target === this) score -= 4;
      cands.push([score, z]);
    });
    cands.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < Math.min(6, cands.length); k++) {
      const z = cands[k][1];
      if (G.nav.los(this.x, this.z, z.x, z.z)) { best = z; bestScore = cands[k][0]; break; }
    }
    return best;
  }

  update(dt) {
    if (!this.alive) return;
    const G = this.G;
    this.abilityCd = Math.max(0, this.abilityCd - dt);
    this.buffT = Math.max(0, this.buffT - dt);
    this.dmgFlash = Math.max(0, this.dmgFlash - dt * 3);
    this.cd -= dt;

    // --- movimiento ---
    let moving = false;
    if (this.path && this.path.length) {
      const wp = this.path[0];
      const dx = wp.x - this.x, dz = wp.z - this.z;
      const d = Math.hypot(dx, dz);
      const step = this.speed * dt * (this.dmgFlash > 0.5 ? 0.85 : 1);
      if (d < Math.max(0.3, step)) {
        this.path.shift();
        if (!this.path.length) this.path = null;
      } else {
        const res = moveSlide(G.nav, this, (dx / d) * step, (dz / d) * step, this.radius * 0.7);
        moving = true;
        const desired = Math.atan2(dx, dz);
        if (!this.target || this.vehicle) this.yaw = turnTo(this.yaw, desired, dt * (this.vehicle ? 3 : 10));
        // Atasco por progreso real: si en 1.5 s apenas avanza, recalcula; tras 4 intentos se detiene.
        this.stuckT = (this.stuckT || 0) + dt;
        if (this.stuckT > 1.5) {
          const prog = Math.hypot(this.x - (this.progX ?? this.x + 9), this.z - (this.progZ ?? this.z));
          this.progX = this.x; this.progZ = this.z; this.stuckT = 0;
          if (prog < step / dt * 0.35 && this.pathTarget) {
            this.repaths = (this.repaths || 0) + 1;
            if (this.repaths > 4) { this.path = null; this.repaths = 0; } else this.setPath(this.pathTarget.x, this.pathTarget.z);
          }
        }
      }
    }
    this.moving = moving;

    // separación entre aliados
    for (const o of G.units) {
      if (o === this || !o.alive) continue;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), m = this.radius + o.radius;
      if (d < m && d > 0.001) {
        const push = (m - d) * (this.vehicle && !o.vehicle ? 0.1 : 0.5);
        moveSlide(G.nav, this, (dx / d) * push, (dz / d) * push, this.radius * 0.6);
      }
    }

    // atropellos
    if (this.type === 'technical' && moving) {
      G.hash.query(this.x, this.z, 3, (z) => {
        if (!z.alive) return;
        const d = Math.hypot(z.x - this.x, z.z - this.z);
        if (d < this.radius + z.radius && (z.ramT || 0) < G.time) {
          z.ramT = G.time + 0.6;
          z.damage(this.def.ram * (z.def.scale > 1.5 ? 0.3 : 1), this);
          const k = 5 / (d || 1);
          z.knock((z.x - this.x) * k, (z.z - this.z) * k, 0.6);
          G.fx.blood(z.x, 1, z.z, z.type === 'toxic', 6);
        }
      });
    }

    // --- curación pasiva del médico ---
    if (this.def.heal) {
      const amt = this.def.heal * G.mods.heal * dt;
      for (const u of G.units) {
        if (u.alive && !u.turret && Math.hypot(u.x - this.x, u.z - this.z) < this.def.healRadius && u.heal(amt)) {
          if (Math.random() < dt * 4) G.fx.heal(u.x, u.z);
        }
      }
    }

    // --- artillería ---
    if (this.def.artillery) {
      if (this.parts && this.parts.pod) {
        const want = this.fireQueue.length ? -0.55 : 0;
        this.parts.pod.rotation.x += (want - this.parts.pod.rotation.x) * Math.min(1, dt * 3);
      }
      if (this.fireQueue.length && this.cd <= 0 && !moving) {
        const t = this.fireQueue[0];
        const desired = Math.atan2(t.x - this.x, t.z - this.z) + Math.PI; // dispara por la parte trasera
        this.yaw = turnTo(this.yaw, desired, dt * 2.5);
        if (Math.abs(angDiff(this.yaw, desired)) < 0.12) {
          this.fireQueue.shift();
          this.rockets--;
          const back = { x: this.x - Math.sin(this.yaw) * 1.5, z: this.z - Math.cos(this.yaw) * 1.5 };
          G.combat.rocket(back.x, 3, back.z, t.x, t.z, this);
          this.cd = this.rof;
          if (this.rockets <= 0) this.fireQueue.length = 0;
        }
      }
      this.syncVisual(dt, moving);
      return;
    }

    // --- recarga ---
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const take = Math.min(this.magSize - this.mag, this.ammo);
        this.mag += take; this.ammo -= take;
      }
    } else if (this.mag <= 0 && this.ammo > 0) {
      this.reloadT = this.def.reload * G.mods.reload;
      Audio.play('reload', this.x, this.z);
    }

    // --- objetivo ---
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 0.2;
      if (this.forced && this.forced.alive && Math.hypot(this.forced.x - this.x, this.forced.z - this.z) <= this.range) this.target = this.forced;
      else {
        if (this.forced && !this.forced.alive) this.forced = null;
        const t = this.target;
        if (!t || !t.alive || Math.hypot(t.x - this.x, t.z - this.z) > this.range + 1 || !G.nav.los(this.x, this.z, t.x, t.z)) {
          this.target = this.findTarget();
        }
      }
    }

    // --- disparo ---
    const t = this.target;
    let aiming = false;
    if (t && t.alive) {
      aiming = true;
      const desired = Math.atan2(t.x - this.x, t.z - this.z);
      if (this.vehicle) {
        const local = desired - this.yaw;
        if (this.parts.turret) this.parts.turret.rotation.y = turnTo(this.parts.turret.rotation.y, local, dt * 8);
      } else if (this.turret) {
        this.head.rotation.y = turnTo(this.head.rotation.y, desired, dt * 6);
      } else this.yaw = turnTo(this.yaw, desired, dt * 12);
      const canShoot = this.mag > 0 && this.reloadT <= 0;
      if (canShoot && this.cd <= 0) {
        let rofMult = this.buffT > 0 ? 0.5 : 1;
        if (moving && !this.vehicle) rofMult *= 1.8;
        this.cd = this.rof * rofMult * rnd(0.9, 1.1);
        this.mag--;
        G.combat.fire(this, t, moving && !this.vehicle);
      }
    }
    if (this.slot) this.slot.aim = aiming ? 1 : 0;
    this.syncVisual(dt, moving);
  }

  syncVisual(dt, moving) {
    if (this.slot) {
      this.slot.x = this.x; this.slot.z = this.z; this.slot.yaw = this.yaw;
      this.slot.speed = moving ? this.speed : 0;
    }
    if (this.mesh && !this.turret) {
      this.mesh.position.set(this.x, 0, this.z);
      this.mesh.rotation.y = this.yaw;
      if (moving && this.parts) for (const w of this.parts.wheels) w.rotation.x += dt * this.speed * 2;
    }
    this.ring.position.set(this.x, 0.07, this.z);
    this.ring.visible = this.selected;
    if (this.light) this.light.position.set(this.x + Math.sin(this.yaw) * 2, 2.2, this.z + Math.cos(this.yaw) * 2);
  }
}

// ------------------------------------------------------------------
// Civil atrapado (objetivo de rescate)
// ------------------------------------------------------------------
export class Civilian {
  constructor(G, x, z, name) {
    this.G = G; this.x = x; this.z = z; this.name = name; this.alive = true; this.rescued = false;
    this.slot = G.crowd.alloc({ armed: false, pack: false, colors: { shirt: pick([0x8a6a3a, 0x3a5a8a, 0x8a3a3a]), pants: 0x2a2a3a, skin: pick(SKIN) } });
    this.slot.x = x; this.slot.z = z; this.slot.yaw = rnd(0, 6);
    this.hp = 60;
    this.radius = 0.4;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    if (this.slot) { this.slot.speed = 0.6 + Math.sin(this.t * 3) * 0.6; this.slot.yaw += dt * 0.3; }
  }
  damage(v) {
    this.hp -= v;
    if (this.hp <= 0 && this.alive) {
      this.alive = false;
      this.slot.dead = true;
      this.G.onCivilianDeath(this);
    }
  }
  dispose() { this.G.crowd.release(this.slot); }
}

// ------------------------------------------------------------------
// Zombies
// ------------------------------------------------------------------
export class Zombie {
  constructor(G, type, x, z, opts = {}) {
    this.G = G;
    this.type = type;
    this.def = ZOMBIE_TYPES[type];
    const diff = 1 + (G.zone.difficulty - 1) * 0.12;
    this.maxHp = this.def.hp * diff * (opts.boss ? 1.6 : 1);
    this.hp = this.maxHp;
    this.x = x; this.z = z; this.yaw = rnd(0, 6.28);
    this.radius = this.def.radius;
    this.speed = this.def.speed * rnd(0.85, 1.15);
    this.alive = true;
    this.state = opts.state || 'idle';
    this.target = null;
    this.inv = null;
    this.thinkT = rnd(0, 0.4);
    this.atkCd = 0;
    this.home = { x, z };
    this.wanderT = rnd(0, 4);
    this.wdir = { x: 0, z: 0 };
    this.kx = 0; this.kz = 0; this.stun = 0;
    this.gasT = rnd(2, 6);
    this.leapCd = rnd(2, 5);
    this.screamCd = rnd(3, 8);
    this.leap = null;
    this.boss = !!opts.boss;
    this.bash = null;
    this.deadT = 0;
    this.slot = G.crowd.alloc({
      zombie: true, scale: this.def.scale * rnd(0.94, 1.06) * (this.boss ? 1.15 : 1),
      armLen: type === 'mutant' ? 1.5 : type === 'tank' ? 1.2 : 1,
      bulk: type === 'tank' ? 1.35 : type === 'toxic' ? 1.2 : 1,
      colors: { skin: pick(this.def.skin), shirt: pick(this.def.cloth), pants: pick([0x2a2a26, 0x3a3226, 0x26303a]), arm: pick(this.def.skin) },
    });
    if (this.slot) { this.slot.x = x; this.slot.z = z; this.slot.yaw = this.yaw; }
    if (!this.slot) this.alive = false;
  }

  knock(vx, vz, stun = 0) {
    const resist = this.type === 'tank' ? 0.25 : this.type === 'mutant' ? 0.4 : 1;
    this.kx += vx * resist; this.kz += vz * resist;
    this.stun = Math.max(this.stun, stun * resist);
  }

  damage(v, src) {
    if (!this.alive) return;
    v *= 1 - (this.def.armor || 0);
    this.hp -= v;
    if (this.slot) this.slot.hit = 1;
    // al recibir daño, reaccionan hacia el atacante
    if (src && src.alive && src instanceof Unit && this.state !== 'chase') {
      this.state = 'chase'; this.target = src;
    }
    if (this.hp <= 0) this.die(src);
  }

  die(src) {
    this.alive = false;
    const G = this.G;
    if (this.slot) { this.slot.dead = true; this.slot.speed = 0; }
    G.world.blood(this.x, this.z, 0.9 * this.def.scale, this.type === 'toxic');
    G.fx.blood(this.x, 1, this.z, this.type === 'toxic', 10);
    if (this.type === 'toxic') {
      G.combat.gasCloud(this.x, this.z, this.def.gas.radius * 1.3, this.def.gas.life * 1.2, this.def.gas.dps);
    }
    G.onZombieDeath(this, src);
  }

  findUnit() {
    const G = this.G;
    let sight = this.def.sight * (G.world.biome.night ? 0.7 : 1);
    let best = null, bd = Infinity;
    for (const u of G.units) {
      if (!u.alive) continue;
      const d = Math.hypot(u.x - this.x, u.z - this.z);
      const s = u.light ? sight * 1.3 : sight;
      if (d < bd && (d < 3.5 || (d < s && G.nav.los(this.x, this.z, u.x, u.z)))) { best = u; bd = d; }
    }
    // los civiles atrapados están escondidos: los zombies no los detectan
    return best;
  }

  hear(x, z) {
    if (!this.alive || this.state === 'chase') return;
    this.state = 'investigate';
    this.inv = { x: x + rnd(-4, 4), z: z + rnd(-4, 4) };
    this.thinkT = rnd(0, 0.5);
  }

  update(dt) {
    const G = this.G;
    if (!this.alive) {
      this.deadT += dt;
      return;
    }
    this.atkCd -= dt;
    // retroceso
    if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) {
      moveSlide(G.nav, this, this.kx * dt, this.kz * dt, this.radius * 0.6);
      const f = Math.pow(0.02, dt);
      this.kx *= f; this.kz *= f;
    }
    if (this.stun > 0) { this.stun -= dt; this.sync(0); return; }

    // salto del mutante
    if (this.leap) {
      const L = this.leap;
      L.t += dt / L.dur;
      const k = Math.min(1, L.t);
      this.x = L.x0 + (L.x1 - L.x0) * k; this.z = L.z0 + (L.z1 - L.z0) * k;
      if (this.slot) this.slot.y = Math.sin(k * Math.PI) * 5;
      if (k >= 1) {
        this.leap = null;
        if (this.slot) this.slot.y = 0;
        if (G.nav.blockedAt(this.x, this.z)) {
          const f = G.nav.nearestFree(G.nav.cellX(this.x), G.nav.cellZ(this.z), 6);
          if (f) { this.x = G.nav.centerX(f[0]); this.z = G.nav.centerZ(f[1]); }
        }
        G.fx.dust(this.x, this.z, 2.5, 14);
        G.world.crater(this.x, this.z, 1.2);
        G.cam.addShake(0.6);
        for (const u of G.units) if (u.alive && Math.hypot(u.x - this.x, u.z - this.z) < 3.5) u.damage(this.def.dmg * 0.8, this);
      }
      this.sync(0);
      return;
    }

    // --- pensar ---
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = this.state === 'chase' ? rnd(0.25, 0.4) : rnd(0.4, 0.7);
      if (this.state === 'chase') {
        const t = this.target;
        if (!t || !t.alive || (t.rescued && !(t instanceof Unit))) { this.state = 'investigate'; this.inv = t ? { x: t.x, z: t.z } : null; this.target = null; }
        else {
          const d = Math.hypot(t.x - this.x, t.z - this.z);
          if (d > this.def.sight * 3) { this.state = 'investigate'; this.inv = { x: t.x, z: t.z }; this.target = null; }
          // cambiar a un objetivo más cercano si aparece
          else if (Math.random() < 0.3) { const n = this.findUnit(); if (n && n !== t) this.target = n; }
        }
      } else {
        const u = this.findUnit();
        if (u) {
          this.state = 'chase'; this.target = u;
          if (Math.random() < 0.4) Audio.play('groan', this.x, this.z);
        } else if (G.siege && this.state !== 'investigate') {
          this.state = 'siege';
        }
      }
      // habilidades especiales
      if (this.type === 'mutant' && this.state === 'chase' && this.screamCd <= 0) {
        this.screamCd = this.def.scream.cd;
        Audio.play('scream', this.x, this.z);
        G.fx.ring(this.x, this.z, 8, 0xff3030, 1.0, 5);
        G.hud.message('¡Un mutante ha gritado! La horda se agita.', 'danger');
        const tg = this.target;
        for (const z of G.zombies) {
          if (z !== this && z.alive && Math.hypot(z.x - this.x, z.z - this.z) < this.def.scream.radius) {
            if (tg) { z.state = 'chase'; z.target = tg; } else z.hear(this.x, this.z);
          }
        }
        G.threat = Math.min(100, G.threat + 6);
      }
    }
    if (this.type === 'mutant') { this.screamCd -= dt; this.leapCd -= dt; }
    if (this.type === 'toxic') {
      this.gasT -= dt;
      if (this.gasT <= 0 && this.state === 'chase') {
        this.gasT = this.def.gas.every * rnd(0.8, 1.2);
        G.combat.gasCloud(this.x, this.z, this.def.gas.radius, this.def.gas.life, this.def.gas.dps);
      }
    }

    // --- actuar ---
    let mx = 0, mz = 0, sp = 0;
    const flowDir = this._fd || (this._fd = { x: 0, z: 0 });
    if (this.state === 'chase' && this.target) {
      const t = this.target;
      const dx = t.x - this.x, dz = t.z - this.z, d = Math.hypot(dx, dz);
      const reach = this.def.reach + (t.radius || 0.4) + this.radius * 0.5;
      this.yaw = turnTo(this.yaw, Math.atan2(dx, dz), dt * 8);
      if (d < reach) {
        if (this.atkCd <= 0) {
          this.atkCd = this.def.atkRate;
          if (this.slot) this.slot.attack = 1;
          t.damage(this.def.dmg, this);
          Audio.play('bash', this.x, this.z);
          if (this.def.knock && t.vehicle !== true && t.x !== undefined) {
            const k = this.def.knock;
            if (t instanceof Unit && !t.turret) moveSlide(G.nav, t, dx / d * k * 0.3, dz / d * k * 0.3, t.radius * 0.6);
          }
        }
      } else {
        // salto del mutante
        if (this.type === 'mutant' && this.leapCd <= 0 && d > this.def.leap.min && d < this.def.leap.max) {
          this.leapCd = this.def.leap.cd;
          this.leap = { x0: this.x, z0: this.z, x1: t.x - dx / d * 1.5, z1: t.z - dz / d * 1.5, t: 0, dur: 0.7 };
          Audio.play('leap', this.x, this.z);
          this.sync(0);
          return;
        }
        sp = this.speed * (this.state === 'chase' ? 1 : 0.6);
        if (d < 12 && G.nav.walkLine(this.x, this.z, t.x, t.z, this.radius * 0.8)) { mx = dx / d; mz = dz / d; }
        else if (G.nav.flowDir(this.x, this.z, flowDir)) { mx = flowDir.x; mz = flowDir.z; }
        else { mx = dx / d; mz = dz / d; }
      }
    } else if (this.state === 'siege') {
      // asedio: avanzar hacia el núcleo siguiendo el campo de flujo
      const core = G.world.spots.core;
      if (core && core.alive) {
        const dx = core.x - this.x, dz = core.z - this.z, d = Math.hypot(dx, dz);
        if (d < this.def.reach + 2.6 + this.radius) {
          if (this.atkCd <= 0) {
            this.atkCd = this.def.atkRate;
            if (this.slot) this.slot.attack = 1;
            G.combat.damageDestructible(core, this.def.dmg, this);
            Audio.play('bash', this.x, this.z);
          }
          this.yaw = turnTo(this.yaw, Math.atan2(dx, dz), dt * 6);
        } else if (G.nav.flowDir(this.x, this.z, flowDir)) {
          mx = flowDir.x; mz = flowDir.z; sp = this.speed;
        } else { mx = dx / d; mz = dz / d; sp = this.speed; }
      }
    } else if (this.state === 'investigate' && this.inv) {
      const dx = this.inv.x - this.x, dz = this.inv.z - this.z, d = Math.hypot(dx, dz);
      if (d < 2) { this.state = 'idle'; this.inv = null; this.home = { x: this.x, z: this.z }; }
      else { mx = dx / d; mz = dz / d; sp = this.speed * 0.85; }
    } else {
      // deambular
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = rnd(2, 6);
        if (Math.random() < 0.55) { this.wdir.x = 0; this.wdir.z = 0; }
        else {
          const a = Math.random() * 6.28;
          let wx = Math.cos(a), wz = Math.sin(a);
          const hx = this.home.x - this.x, hz = this.home.z - this.z;
          if (Math.hypot(hx, hz) > 8) { const l = Math.hypot(hx, hz); wx = hx / l; wz = hz / l; }
          this.wdir.x = wx; this.wdir.z = wz;
        }
        if (Math.random() < 0.08) Audio.play('groan', this.x, this.z);
      }
      mx = this.wdir.x; mz = this.wdir.z; sp = Math.min(this.speed, 0.7);
    }

    if (sp > 0) {
      const stepx = mx * sp * dt, stepz = mz * sp * dt;
      const res = moveSlide(G.nav, this, stepx, stepz, this.radius * 0.6);
      if (res !== 0) {
        // ¿bloqueado por algo destruible? golpearlo
        const d = blockingDestructible(G, this.x, this.z, mx, mz, this.radius);
        if (d && (this.state === 'chase' || this.state === 'siege')) {
          if (this.atkCd <= 0) {
            this.atkCd = this.def.atkRate;
            if (this.slot) this.slot.attack = 1;
            G.combat.damageDestructible(d, this.def.dmg * (this.type === 'tank' ? 3 : 1), this);
            Audio.play('bash', this.x, this.z);
            G.noise(this.x, this.z, 12);
          }
        } else if (res === 2) {
          // esquivar
          const side = Math.random() < 0.5 ? 1 : -1;
          moveSlide(G.nav, this, -mz * side * sp * dt, mx * side * sp * dt, this.radius * 0.6);
          if (this.state === 'idle') this.wanderT = 0;
        }
      }
      if (this.state !== 'chase') this.yaw = turnTo(this.yaw, Math.atan2(mx, mz), dt * 4);
    }

    // separación
    let n = 0;
    G.hash.query(this.x, this.z, 2, (o) => {
      if (o === this || !o.alive || n > 6) return;
      const dx = this.x - o.x, dz = this.z - o.z, dd = dx * dx + dz * dz;
      const m = this.radius + o.radius;
      if (dd < m * m && dd > 1e-4) {
        const d = Math.sqrt(dd);
        const push = (m - d) * 0.5 * (o.radius > this.radius ? 1.4 : 0.7);
        moveSlide(G.nav, this, (dx / d) * push, (dz / d) * push, this.radius * 0.5);
        n++;
      }
    });
    // empujados por los supervivientes
    for (const u of G.units) {
      if (!u.alive) continue;
      const dx = this.x - u.x, dz = this.z - u.z, dd = dx * dx + dz * dz, m = this.radius + u.radius;
      if (dd < m * m && dd > 1e-4) {
        const d = Math.sqrt(dd);
        moveSlide(G.nav, this, (dx / d) * (m - d), (dz / d) * (m - d), this.radius * 0.5);
      }
    }
    this.sync(sp);
  }

  sync(sp) {
    if (!this.slot) return;
    this.slot.x = this.x; this.slot.z = this.z; this.slot.yaw = this.yaw;
    this.slot.speed = sp;
  }

  dispose() { if (this.slot) this.G.crowd.release(this.slot); this.slot = null; }
}

export function angDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function turnTo(a, b, k) {
  const d = angDiff(a, b);
  return a + d * Math.min(1, k);
}
