import * as THREE from 'three';
import { BIOMES, ITEMS, UNIT_TYPES, WEAPON_TIERS, ZOMBIE_TYPES } from '../core/config.js';
import { Save } from '../core/save.js';
import { Audio } from '../core/audio.js';
import { generateWorld } from '../world/mapgen.js';
import { Crowd } from './crowd.js';
import { FX } from './fx.js';
import { Combat } from './combat.js';
import { Civilian, SpatialHash, Unit, Zombie } from './entities.js';

const rnd = (a, b) => a + Math.random() * (b - a);

function weighted(mix) {
  let tot = 0;
  for (const k in mix) tot += mix[k];
  let r = Math.random() * tot;
  for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
  return Object.keys(mix)[0];
}

export function computeMods(save) {
  const s = save.skills;
  return {
    dmg: 1 + 0.12 * s.punteria,
    hp: 1 + 0.12 * s.dureza + (save.buildings.enfermeria >= 2 ? 0.2 : 0),
    noise: 1 - 0.15 * s.sigilo,
    ammo: 1 + 0.2 * s.logistica,
    reload: 1 - 0.1 * s.logistica,
    loot: 1 + 0.2 * s.carronero,
    rockets: 2 * s.artilleria,
    blast: 1 + 0.12 * s.artilleria,
    heal: 1 + 0.3 * s.medicina,
    speed: 1 + 0.08 * s.liderazgo,
    rof: 1 + 0.08 * s.liderazgo,
  };
}

// Una misión es el "mundo de juego" activo. Las entidades lo usan como contexto (G).
export class Mission {
  constructor(app, zone, squad, loadout) {
    this.app = app;
    this.zone = zone;
    this.scene = app.r.scene;
    this.cam = app.cam;
    this.hud = app.hud;
    this.save = Save.data;
    this.mods = computeMods(this.save);
    this.hungry = !!this.save.hungry;
    this.siege = !!zone.siege;
    this.time = 0;
    this.paused = false;
    this.threat = 0;
    this.loud = null;
    this.kills = 0;
    this.killsByType = {};
    this.loot = {};
    this.state = 'play'; // play | extract | won | lost
    this.navDirty = false;
    this.flowT = 0;
    this.spawnT = 6;
    this.items = { ...loadout };
    this.squad = squad;
    this.messages = [];
    this.bossSpawned = false;
    this.extractT = 0;

    app.r.applyBiome(BIOMES[zone.biome]);
    this.world = generateWorld(zone, { buildings: this.save.buildings });
    this.nav = this.world.nav;
    this.scene.add(this.world.group);
    this.crowd = new Crowd(this.scene, 700);
    this.fx = new FX(this.scene);
    this.fx.onBigFlash = () => this.hud.whiteFlash();
    this.combat = new Combat(this);
    this.hash = new SpatialHash(zone.size, 4);
    this.units = [];
    this.zombies = [];
    this.civilians = [];

    // Supervivientes en formación en el punto de inicio
    const st = this.world.start;
    squad.forEach((r, i) => {
      const def = UNIT_TYPES[r.type];
      const row = Math.floor(i / 3), col = (i % 3) - 1;
      let x = st.x + col * (def.vehicle ? 5 : 2.6), z = st.z + row * 4;
      const f = this.nav.nearestFree(this.nav.cellX(x), this.nav.cellZ(z), 8);
      if (f) { x = this.nav.centerX(f[0]); z = this.nav.centerZ(f[1]); }
      const u = new Unit(this, r.type, x, z, { name: r.name, rosterId: r.id });
      u.yaw = Math.PI;
      this.units.push(u);
    });
    this.allocateAmmo();
    // torretas del refugio
    if (this.world.spots.turrets) for (const p of this.world.spots.turrets) this.units.push(new Unit(this, 'rifle', p.x, p.z, { turret: true, name: 'Torreta' }));
    // civiles atrapados
    if (this.world.spots.rescue) {
      const names = ['Rosa', 'Manuel', 'Aitana', 'Jorge', 'Celia'];
      this.world.spots.rescue.forEach((p, i) => this.civilians.push(new Civilian(this, p.x, p.z, names[i % names.length])));
    }
    // objetivos
    this.objectives = zone.objectives.map((o) => ({ ...o, progress: 0, done: false }));
    this.collectSpots = (this.world.spots.collect || []).map((p) => ({ ...p, t: 0, done: false }));
    this.defendT = 0;
    this.surviveT = 0;
    this.makeBeacons();

    // zombies iniciales
    const n = zone.startZombies + (zone.difficulty - 1) * 6;
    let placed = 0, tries = 0;
    while (placed < n && tries++ < n * 30) {
      const cx = rnd(-this.world.half + 8, this.world.half - 8), cz = rnd(-this.world.half + 8, this.world.half - 8);
      if (this.world.distStart(cx, cz) < 38) continue;
      const g = Math.min(n - placed, Math.floor(rnd(2, 7)));
      for (let k = 0; k < g; k++) {
        const x = cx + rnd(-4, 4), z = cz + rnd(-4, 4);
        if (this.nav.blockedAt(x, z)) continue;
        this.spawnZombie(weighted(zone.mix), x, z, Math.random() < 0.6 ? 'idle' : 'wander');
        placed++;
      }
    }
    // jefe en la base militar ya presente
    if (zone.id === 'military') {
      const p = this.world.spots.defend;
      this.spawnZombie('tank', p.x + 20, p.z - 25, 'idle');
    }

    this.cam.bounds = this.world.half - 4;
    this.cam.jumpTo(st.x, st.z - 12, 60);
    this.cam.yawGoal = this.cam.yaw = 0;
    this.cam.enabled = true;
    this.cam.orbit = false;
    this.nav.computeFlow(this.flowSources());
    Audio.startAmbient(this.world.biome.night);
  }

  // Reparte la munición del almacén entre las unidades desplegadas.
  allocateAmmo() {
    let pool = this.save.res.municion;
    this.ammoTaken = 0;
    for (const u of this.units) {
      if (u.turret || u.type === 'rocket') continue;
      const want = u.maxAmmo;
      // la munición básica (un cargador y medio) es gratuita
      const free = Math.round(u.magSize * 1.5);
      // 1 unidad de munición del almacén = 3 balas
      const take = Math.min(Math.max(0, want - free), pool * 3);
      pool -= Math.ceil(take / 3);
      this.ammoTaken += take;
      const total = free + take;
      u.mag = Math.min(u.magSize, total);
      u.ammo = total - u.mag;
    }
    this.save.res.municion = pool;
  }

  tierMult(type) {
    const t = this.save.weaponTier[type] || 0;
    return WEAPON_TIERS[t].mult;
  }

  makeBeacons() {
    this.beacons = [];
    const mk = (x, z, color) => {
      const g = new THREE.Group();
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 30, 12, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      );
      col.position.y = 15;
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.position.y = 0.09;
      g.add(col, ring);
      g.position.set(x, 0, z);
      this.scene.add(g);
      const b = { g, x, z, ring };
      this.beacons.push(b);
      return b;
    };
    for (const s of this.collectSpots) {
      s.beacon = mk(s.x, s.z, 0x40c8ff);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 1), new THREE.MeshStandardMaterial({ color: this.zone.id === 'hospital' ? 0xe8e8e0 : 0x4a6a8a, roughness: 0.7 }));
      crate.position.y = 0.5;
      crate.castShadow = true;
      s.beacon.g.add(crate);
      s.crate = crate;
    }
    for (const c of this.civilians) c.beacon = mk(c.x, c.z, 0xffd040);
    if (this.world.spots.defend) this.defendBeacon = mk(this.world.spots.defend.x, this.world.spots.defend.z, 0xff6040);
    if (this.world.spots.destroy) this.destroyBeacon = mk(this.world.spots.destroy.x, this.world.spots.destroy.z, 0xff4040);
  }

  removeBeacon(b) { if (b) { this.scene.remove(b.g); b.removed = true; } }

  flowSources() {
    const s = [];
    for (const u of this.units) if (u.alive) s.push({ x: u.x, z: u.z });
    if (this.siege && this.world.spots.core && this.world.spots.core.alive) {
      const c = this.world.spots.core;
      for (const [dx, dz] of [[-3, 0], [3, 0], [0, -2.5], [0, 2.5]]) s.push({ x: c.x + dx, z: c.z + dz });
    }
    return s;
  }

  spawnZombie(type, x, z, state = 'idle', opts = {}) {
    if (this.zombies.length >= 320) return null;
    const zb = new Zombie(this, type, x, z, { state, ...opts });
    if (!zb.alive) return null;
    this.zombies.push(zb);
    return zb;
  }

  // Sonido: los zombies que lo oyen acuden. También sube la amenaza (hordas).
  noise(x, z, r, lure = false, weight = 1) {
    for (const zb of this.zombies) {
      if (!zb.alive) continue;
      const dx = zb.x - x, dz = zb.z - z;
      const R = r * zb.def.hearing;
      if (dx * dx + dz * dz < R * R) {
        if (lure && zb.state === 'chase' && zb.target && Math.hypot(zb.target.x - zb.x, zb.target.z - zb.z) > 10) { zb.state = 'idle'; zb.target = null; }
        zb.hear(x, z);
      }
    }
    if (!lure) {
      this.threat = Math.min(100, this.threat + r / 140 * this.zone.threatBase * weight);
      if (!this.loud || r >= this.loud.r * 0.7 || this.time - this.loud.t > 3) this.loud = { x, z, r, t: this.time };
    }
  }

  squadCenter() {
    let x = 0, z = 0, n = 0;
    for (const u of this.units) if (u.alive && !u.turret) { x += u.x; z += u.z; n++; }
    return n ? { x: x / n, z: z / n } : { x: 0, z: 0 };
  }

  aliveSquad() { return this.units.filter((u) => u.alive && !u.turret); }

  // ---------------- Órdenes ----------------
  orderMove(units, x, z) {
    const list = units.filter((u) => u.selectable);
    if (!list.length) return;
    // formación en rejilla alrededor del punto
    const n = list.length;
    const cols = Math.ceil(Math.sqrt(n));
    const c = this.squadCenter();
    const a = Math.atan2(x - c.x, z - c.z);
    const rx = Math.cos(a), rz = -Math.sin(a);
    list.forEach((u, i) => {
      const col = (i % cols) - (cols - 1) / 2, row = Math.floor(i / cols);
      const sp = 2.6;
      const tx = x + rx * col * sp - Math.sin(a) * row * sp, tz = z + rz * col * sp - Math.cos(a) * row * sp;
      u.forced = null;
      u.fireQueue.length = 0;
      u.setPath(tx, tz);
    });
    this.fx.ring(x, z, 1.2, 0xff9a30, 0.7, 0.6);
    Audio.play('order');
  }

  orderAttack(units, target) {
    for (const u of units) {
      if (!u.selectable || u.def.artillery) continue;
      u.forced = target;
      const d = Math.hypot(target.x - u.x, target.z - u.z);
      if (d > u.range * 0.9) u.setPath(target.x, target.z);
    }
    this.fx.ring(target.x, target.z, 1.5, 0xff3030, 0.6, 0.3);
    Audio.play('order');
  }

  useItem(key, x, z) {
    if (!this.items[key]) { this.hud.message('No te quedan ' + ITEMS[key].name.toLowerCase(), 'warn'); return false; }
    const def = ITEMS[key];
    const range = def.range || 14;
    let near = Infinity;
    for (const u of this.aliveSquad()) near = Math.min(near, Math.hypot(u.x - x, u.z - z));
    if (near > range) { this.hud.message(`Demasiado lejos (máx. ${range} m de una unidad)`, 'warn'); return false; }
    if (this.nav.blockedAt(x, z) && key !== 'medkit') { this.hud.message('Posición bloqueada', 'warn'); return false; }
    if (this.combat.useItem(key, x, z)) {
      this.items[key]--;
      this.itemsUsed = (this.itemsUsed || 0) + 1;
      return true;
    }
    return false;
  }

  // ---------------- Eventos ----------------
  onZombieDeath(zb, src) {
    this.kills++;
    this.killsByType[zb.type] = (this.killsByType[zb.type] || 0) + 1;
    if (zb.boss) this.hud.message('¡El mutante ha caído!', 'good');
  }

  onUnitDeath(u) {
    if (u.turret) { this.hud.message('Una torreta ha sido destruida', 'danger'); return; }
    this.hud.message(`${u.name} ha caído`, 'danger');
    Audio.play('fail');
    if (this.aliveSquad().length === 0) this.finish(false, 'Toda la escuadra ha caído.');
  }

  onCivilianDeath(c) {
    this.hud.message(`${c.name} no ha sobrevivido`, 'danger');
    this.removeBeacon(c.beacon);
  }

  onDestructibleDestroyed(d) {
    if (d.type === 'core') this.finish(false, 'El generador del refugio ha sido destruido.');
    if (d.type === 'tanker') this.hud.message('¡Cisterna destruida!', 'warn');
  }

  // ---------------- Bucle ----------------
  update(dt) {
    if (this.paused || this.state === 'won' || this.state === 'lost') {
      if (this.state === 'won' || this.state === 'lost') { this.crowd.update(dt); this.fx.update(dt); }
      return;
    }
    this.time += dt;
    this.threat = Math.max(0, this.threat - dt * 0.8);

    this.hash.rebuild(this.zombies);
    // campo de flujo compartido por la horda
    this.flowT -= dt;
    if (this.flowT <= 0 || this.navDirty) {
      this.flowT = 0.45;
      this.navDirty = false;
      this.nav.computeFlow(this.flowSources());
    }
    for (const u of this.units) u.update(dt);
    for (const c of this.civilians) if (c.alive && !c.rescued) c.update(dt);
    for (const zb of this.zombies) zb.update(dt);
    // limpieza de cadáveres
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zb = this.zombies[i];
      if (!zb.alive && zb.deadT > 14) { zb.dispose(); this.zombies.splice(i, 1); }
    }
    this.combat.update(dt);
    this.updateObjectives(dt);
    this.updateLoot(dt);
    this.updateSpawner(dt);
    this.crowd.update(dt);
    this.fx.update(dt);
    this.groundT = (this.groundT || 0) - dt;
    if (this.groundT <= 0) { this.groundT = 0.2; this.world.flushGround(); }
    for (const b of this.beacons) if (!b.removed) { b.ring.rotation.y += dt; b.ring.material.opacity = 0.45 + Math.sin(this.time * 4) * 0.25; }
  }

  updateLoot(dt) {
    for (const l of this.world.loot) {
      if (l.taken) continue;
      let near = null;
      for (const u of this.units) if (u.alive && !u.turret && Math.hypot(u.x - l.x, u.z - l.z) < 2.6) { near = u; break; }
      if (near) {
        l.progress += dt / 1.2;
        if (l.progress >= 1) {
          l.taken = true;
          l.pool.hide(l.index);
          const parts = [];
          for (const k in l.res) {
            const v = Math.round(l.res[k] * this.mods.loot);
            this.loot[k] = (this.loot[k] || 0) + v;
            parts.push(`+${v} ${k}`);
          }
          // las cajas de munición reabastecen al instante
          if (l.res.municion) {
            for (const u of this.aliveSquad()) {
              if (Math.hypot(u.x - l.x, u.z - l.z) < 12) {
                u.ammo = Math.min(u.maxAmmo, u.ammo + Math.round(u.maxAmmo * 0.4));
                if (u.def.artillery) u.rockets = Math.min(u.maxRockets, u.rockets + 3);
              }
            }
          }
          this.hud.float(near, parts.join(' '), '#9fe0ff');
          Audio.play('pickup');
        }
      } else l.progress = Math.max(0, l.progress - dt);
    }
  }

  updateObjectives(dt) {
    const W = this.world;
    for (const o of this.objectives) {
      if (o.done) continue;
      if (o.type === 'collect') {
        for (const s of this.collectSpots) {
          if (s.done) continue;
          const near = this.aliveSquad().some((u) => Math.hypot(u.x - s.x, u.z - s.z) < 3.2);
          if (near) {
            s.t += dt / 3;
            if (s.t >= 1) {
              s.done = true;
              this.removeBeacon(s.beacon);
              o.progress++;
              const res = o.item === 'medicinas' ? { medicinas: 3 } : { comida: 3, agua: 3, chatarra: 10 };
              for (const k in res) this.loot[k] = (this.loot[k] || 0) + res[k];
              this.hud.message(`Alijo recuperado (${o.progress}/${o.count})`, 'good');
              Audio.play('objective');
              this.noise(s.x, s.z, 25);
            }
          } else s.t = Math.max(0, s.t - dt * 0.3);
        }
        if (o.progress >= o.count) this.completeObjective(o);
      } else if (o.type === 'rescue') {
        for (const c of this.civilians) {
          if (!c.alive || c.rescued) continue;
          const u = this.aliveSquad().find((u) => Math.hypot(u.x - c.x, u.z - c.z) < 3.5);
          if (u) {
            c.rescued = true;
            this.removeBeacon(c.beacon);
            this.crowd.release(c.slot);
            const nu = new Unit(this, 'rifle', c.x, c.z, { name: c.name, rescued: true, hpFrac: 0.7 });
            nu.ammo = Math.round(nu.maxAmmo * 0.3);
            this.units.push(nu);
            o.progress++;
            this.hud.message(`${c.name} se une a la escuadra (${o.progress}/${o.count})`, 'good');
            Audio.play('objective');
            this.hud.refreshUnits();
          }
        }
        const lost = this.civilians.filter((c) => !c.alive).length;
        if (o.progress >= o.count - lost && o.progress > 0) this.completeObjective(o);
        if (o.progress === 0 && lost >= o.count) this.finish(false, 'Nadie ha sobrevivido para ser rescatado.');
      } else if (o.type === 'destroy') {
        const parts = W.spots.destroy.parts;
        const dead = parts.filter((p) => !p.alive).length;
        o.progress = dead / parts.length;
        if (o.progress >= 0.6) {
          for (const p of parts) if (p.alive) this.combat.destroy(p);
          this.removeBeacon(this.destroyBeacon);
          this.completeObjective(o);
        }
      } else if (o.type === 'defend') {
        const p = W.spots.defend;
        const near = this.aliveSquad().some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 12);
        if (near) {
          if (this.defendT === 0) { this.hud.message('Enlace activado. ¡Resiste!', 'warn'); Audio.play('alarm', p.x, p.z); }
          this.defendT += dt;
          this.threat = Math.max(this.threat, 45);
          if (this.time % 4 < dt) this.noise(p.x, p.z, 50);
        }
        o.progress = Math.min(1, this.defendT / o.time);
        if (!this.bossSpawned && o.progress > 0.45 && this.zone.boss) {
          this.bossSpawned = true;
          const sp = this.farSpawn();
          const b = this.spawnZombie(this.zone.boss, sp.x, sp.z, 'investigate', { boss: true });
          if (b) { b.inv = { x: p.x, z: p.z }; b.state = 'investigate'; this.boss = b; }
          this.hud.message('⚠ Un MUTANTE se acerca', 'danger', 5);
        }
        if (o.progress >= 1) { this.removeBeacon(this.defendBeacon); this.completeObjective(o); }
      } else if (o.type === 'survive') {
        this.surviveT += dt;
        o.progress = Math.min(1, this.surviveT / o.time);
        if (o.progress >= 1) { this.completeObjective(o); }
      }
    }
    // extracción
    if (this.state === 'extract') {
      const e = W.extract;
      const squad = this.aliveSquad();
      const inside = squad.filter((u) => Math.hypot(u.x - e.x, u.z - e.z) < e.r + (u.vehicle ? 5 : 0)).length;
      this.extractInside = inside;
      if (inside === squad.length && squad.length > 0) {
        this.extractT += dt;
        if (this.extractT >= 5) this.finish(true, 'Escuadra evacuada.');
      } else this.extractT = Math.max(0, this.extractT - dt);
    }
  }

  completeObjective(o) {
    o.done = true;
    Audio.play('objective');
    if (this.objectives.every((x) => x.done)) {
      if (this.siege) { this.finish(true, '¡El refugio ha resistido la horda!'); return; }
      this.state = 'extract';
      const e = this.world.extract;
      this.extractBeacon = null;
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(e.r - 0.4, e.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x50ff70, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.position.y = 0.1;
      g.add(ring);
      g.position.set(e.x, 0, e.z);
      this.scene.add(g);
      this.beacons.push({ g, ring, x: e.x, z: e.z });
      this.fx.emitters.push({ type: 'smoke', x: e.x + 2, z: e.z, t: 0, life: 9999, r: 1 });
      this.hud.message('¡Objetivos completados! Lleva a todos a la zona de evacuación.', 'good', 6);
    } else this.hud.message('Objetivo completado: ' + o.label, 'good');
  }

  farSpawn() {
    const c = this.squadCenter();
    const pts = this.world.spawnPoints.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) > 45);
    const list = pts.length ? pts : this.world.spawnPoints;
    return list[Math.floor(Math.random() * list.length)] || { x: 0, z: -this.world.half + 4 };
  }

  updateSpawner(dt) {
    const Z = this.zone;
    const alive = this.zombies.reduce((n, z) => n + (z.alive ? 1 : 0), 0);
    this.aliveZombies = alive;
    const cap = 110 + Z.difficulty * 25 + (this.siege ? 60 : 0);
    this.spawnT -= dt;
    if (this.spawnT > 0 || alive >= cap) return;
    let interval, group;
    if (this.siege) {
      const k = this.surviveT / (Z.objectives[0].time || 150);
      interval = 7 - k * 3;
      group = Math.round(6 + k * 10 + this.save.buildings.defensas * 1.5);
      if (!this.bossSpawned && k > 0.6) {
        this.bossSpawned = true;
        const p = this.farSpawn();
        this.spawnZombie('tank', p.x, p.z, 'siege');
        this.hud.message('⚠ Un TANQUE se dirige al refugio', 'danger', 5);
      }
    } else {
      const t = this.threat / 100;
      interval = Math.max(4, (15 - t * 10) / Z.threatBase);
      group = Math.round(2 + t * 5 + Z.difficulty * 0.5 + this.time / 180);
      // límite de infectados activos (rendimiento y legibilidad)
      if (this.aliveZombies > 150) group = Math.min(group, 2);
      if (this.state === 'extract') group += 2;
    }
    this.spawnT = interval * rnd(0.8, 1.2);
    const p = this.farSpawn();
    const goal = this.loud && this.time - this.loud.t < 20 ? this.loud : this.squadCenter();
    for (let i = 0; i < group; i++) {
      const x = p.x + rnd(-3, 3), z = p.z + rnd(-3, 3);
      if (this.nav.blockedAt(x, z)) continue;
      const zb = this.spawnZombie(weighted(Z.mix), x, z, this.siege ? 'siege' : 'investigate');
      if (zb && !this.siege) zb.inv = { x: goal.x + rnd(-8, 8), z: goal.z + rnd(-8, 8) };
    }
    if (group >= 6 && !this.siege && Math.random() < 0.5) this.hud.message('Se acerca una horda...', 'warn');
  }

  // ---------------- Final ----------------
  finish(success, reason) {
    if (this.state === 'won' || this.state === 'lost') return;
    this.state = success ? 'won' : 'lost';
    const S = Save.data;
    const Z = this.zone;
    const result = { success, reason, zone: Z, kills: this.kills, killsByType: this.killsByType, gained: {}, lost: [], rescued: [], xp: 0, levelUps: 0 };
    // munición sobrante vuelve al almacén
    let ammoBack = 0;
    for (const u of this.units) if (u.alive && !u.turret && u.type !== 'rocket') ammoBack += Math.max(0, u.ammo + u.mag - Math.round(u.magSize * 1.5));
    S.res.municion += Math.floor((success ? ammoBack : ammoBack * 0.5) / 3);
    if (success) {
      const gained = { ...Z.reward };
      for (const k in this.loot) gained[k] = (gained[k] || 0) + this.loot[k];
      Save.add(gained);
      result.gained = gained;
      S.completed[Z.id] = (S.completed[Z.id] || 0) + 1;
      // rescatados se unen al refugio
      for (const u of this.units) if (u.rescued && u.alive) { Save.addSurvivor('rifle', u.name); result.rescued.push(u.name); }
    } else {
      // se conserva parte del botín si alguien sobrevivió (retirada)
      if (this.aliveSquad().length) {
        const half = {};
        for (const k in this.loot) half[k] = Math.round(this.loot[k] * 0.5);
        Save.add(half);
        result.gained = half;
      }
    }
    // bajas
    for (const u of this.units) {
      if (u.turret || !u.rosterId) continue;
      const r = S.roster.find((x) => x.id === u.rosterId);
      if (!r) continue;
      r.missions++;
      r.kills += u.kills;
      if (!u.alive) {
        if (u.vehicle) { S.roster.splice(S.roster.indexOf(r), 1); result.lost.push(`${r.name} (destruido)`); }
        else { r.injured = true; result.lost.push(`${r.name} (herido grave)`); }
      }
    }
    // objetos sobrantes vuelven al inventario
    for (const k in this.items) S.items[k] = this.items[k] + (S.items[k] || 0);
    // experiencia
    let xp = 0;
    for (const t in this.killsByType) xp += this.killsByType[t] * ZOMBIE_TYPES[t].xp;
    xp = Math.round(xp * 0.5 + (success ? 40 * Z.difficulty : 10));
    result.xp = xp;
    result.levelUps = Save.addXp(xp);
    S.stats.kills += this.kills;
    S.stats.missions++;
    // pasa un día
    const daily = this.app.advanceDay();
    result.daily = daily;
    Save.persist();
    this.result = result;
    if (success) Audio.play('objective'); else Audio.play('fail');
    setTimeout(() => this.app.showResults(result), success ? 1800 : 2500);
  }

  dispose() {
    for (const u of this.units) u.dispose();
    for (const z of this.zombies) z.dispose();
    for (const c of this.civilians) if (!c.rescued) c.dispose();
    this.combat.clear();
    this.fx.clear();
    this.scene.remove(this.fx.add.points, this.fx.norm.points, this.fx.tlines);
    for (const l of this.fx.flashes) this.scene.remove(l);
    for (const b of this.beacons) this.scene.remove(b.g);
    this.crowd.dispose(this.scene);
    this.scene.remove(this.world.group);
    this.world.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    this.world.groundTex.dispose();
    Audio.stopAmbient();
  }
}
