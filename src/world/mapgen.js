import * as THREE from 'three';
import { BIOMES } from '../core/config.js';
import { facadeTexture, roofTexture, speckle, tileGroundTexture } from '../engine/textures.js';
import { NavGrid } from './nav.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();

// Conjunto instanciado con posibilidad de ocultar instancias (destrucción).
class Pool {
  constructor(geo, mat, opts = {}) {
    this.geo = geo; this.mat = mat; this.items = [];
    this.cast = opts.cast !== false; this.receive = opts.receive !== false;
  }
  add(x, y, z, sx, sy, sz, ry = 0, color = null, rx = 0, rz = 0) {
    this.items.push({ x, y, z, sx, sy, sz, ry, rx, rz, color });
    return this.items.length - 1;
  }
  build(parent) {
    if (!this.items.length) return null;
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.items.length);
    m.castShadow = this.cast; m.receiveShadow = this.receive;
    this.items.forEach((it, i) => {
      _e.set(it.rx, it.ry, it.rz);
      _q.setFromEuler(_e);
      m.setMatrixAt(i, _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(it.sx, it.sy, it.sz)));
      if (it.color !== null) m.setColorAt(i, new THREE.Color(it.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.mesh = m;
    parent.add(m);
    return m;
  }
  hide(i) {
    if (!this.mesh) return;
    this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  tint(i, color) {
    if (!this.mesh || !this.mesh.instanceColor) return;
    this.mesh.setColorAt(i, new THREE.Color(color));
    this.mesh.instanceColor.needsUpdate = true;
  }
}

function boxGeoUV(w, h, d, tileW = 8, tileH = 6) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [a, b] = dims[f];
    const su = f === 2 || f === 3 ? a / 8 : a / tileW;
    const sv = f === 2 || f === 3 ? b / 8 : b / tileH;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
  }
  return g;
}

const matCache = {};
function mat(key, make) {
  if (!matCache[key]) matCache[key] = make();
  return matCache[key];
}
function std(color, rough = 0.9, extra = {}) {
  return mat('c' + color + rough + JSON.stringify(extra), () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }));
}

export class World {
  constructor(zone) {
    this.zone = zone;
    this.biome = BIOMES[zone.biome];
    this.size = zone.size;
    this.half = zone.size / 2;
    this.group = new THREE.Group();
    this.nav = new NavGrid(zone.size);
    this.destructibles = [];
    this.loot = [];
    this.spots = {};
    this.rects = []; // para minimapa: {x,z,w,d,rot,kind}
    this.lights = [];
    this.fires = []; // emisores ambientales (hogueras)
    this.pools = {};
    this.used = []; // zonas ocupadas {x,z,r}
    this.start = { x: 0, z: this.half - 14 };
    this.extract = null;
    this.spawnPoints = [];
    this.zombieSpawns = [];
    this.roads = [];
  }

  pool(key, geo, material, opts) {
    if (!this.pools[key]) this.pools[key] = new Pool(geo, material, opts);
    return this.pools[key];
  }

  occupy(x, z, r) { this.used.push({ x, z, r }); }
  isFree(x, z, r) {
    if (Math.abs(x) > this.half - r - 2 || Math.abs(z) > this.half - r - 2) return false;
    for (const u of this.used) {
      const dx = u.x - x, dz = u.z - z;
      if (dx * dx + dz * dz < (u.r + r) * (u.r + r)) return false;
    }
    return true;
  }
  isFreeNav(x, z, r = 1) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (this.nav.blockedAt(x + dx, z + dz)) return false;
    return true;
  }

  // ---------------- Suelo ----------------
  makeGround() {
    const S = this.size;
    const px = 2048;
    this.gscale = px / S;
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    this.gctx = g;
    g.fillStyle = this.biome.ground;
    g.fillRect(0, 0, px, px);
    speckle(g, px, px, this.biome, 5000);
    // huellas de neumáticos (como en la referencia)
    g.strokeStyle = 'rgba(0,0,0,0.07)';
    g.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      let x = rnd(0, px), y = rnd(0, px);
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rnd(-200, 200); y += rnd(-200, 200); g.quadraticCurveTo(x + rnd(-80, 80), y + rnd(-80, 80), x, y); }
      g.stroke();
    }
    this.groundTex = new THREE.CanvasTexture(c);
    this.groundTex.colorSpace = THREE.SRGBColorSpace;
    this.groundTex.anisotropy = 8;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(S, S),
      new THREE.MeshStandardMaterial({ map: this.groundTex, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);
    this.groundMesh = ground;
    // suelo exterior infinito
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(S * 8, S * 8),
      new THREE.MeshStandardMaterial({ map: tileGroundTexture(this.biome), roughness: 1, color: 0xdddddd }),
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.05;
    outer.receiveShadow = true;
    this.group.add(outer);
    this.groundDirty = false;
  }

  gx(x) { return (x + this.half) * this.gscale; }

  paintRoad(x0, z0, x1, z1, w, lines = true) {
    const g = this.gctx;
    g.save();
    g.lineCap = 'butt';
    g.strokeStyle = this.biome.road;
    g.lineWidth = w * this.gscale;
    g.beginPath(); g.moveTo(this.gx(x0), this.gx(z0)); g.lineTo(this.gx(x1), this.gx(z1)); g.stroke();
    // grietas / manchas
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let i = 0; i < len / 3; i++) {
      const t = Math.random();
      const x = x0 + (x1 - x0) * t + rnd(-w / 2, w / 2), z = z0 + (z1 - z0) * t + rnd(-w / 2, w / 2);
      g.fillStyle = `rgba(0,0,0,${rnd(0.05, 0.18)})`;
      g.beginPath(); g.ellipse(this.gx(x), this.gx(z), rnd(4, 20), rnd(3, 10), rnd(0, 3), 0, 7); g.fill();
    }
    if (lines) {
      g.strokeStyle = 'rgba(220,190,60,0.85)';
      g.lineWidth = 0.25 * this.gscale;
      g.setLineDash([2.5 * this.gscale, 3 * this.gscale]);
      g.beginPath(); g.moveTo(this.gx(x0), this.gx(z0)); g.lineTo(this.gx(x1), this.gx(z1)); g.stroke();
      g.setLineDash([]);
      // bordes
      const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
      const nx = -dz / l * (w / 2 - 0.4), nz = dx / l * (w / 2 - 0.4);
      g.strokeStyle = 'rgba(230,230,220,0.35)';
      for (const sgn of [-1, 1]) {
        g.beginPath(); g.moveTo(this.gx(x0 + nx * sgn), this.gx(z0 + nz * sgn)); g.lineTo(this.gx(x1 + nx * sgn), this.gx(z1 + nz * sgn)); g.stroke();
      }
    }
    g.restore();
    this.roads.push({ x0, z0, x1, z1, w });
  }

  paintPatch(x, z, r, color, alpha = 0.5) {
    const g = this.gctx;
    const grd = g.createRadialGradient(this.gx(x), this.gx(z), 0, this.gx(x), this.gx(z), r * this.gscale);
    grd.addColorStop(0, color);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grd;
    g.fillRect(this.gx(x - r), this.gx(z - r), r * 2 * this.gscale, r * 2 * this.gscale);
    g.globalAlpha = 1;
  }

  paintRect(x, z, w, d, color, rot = 0) {
    const g = this.gctx;
    g.save();
    g.translate(this.gx(x), this.gx(z));
    g.rotate(-rot);
    g.fillStyle = color;
    g.fillRect(-w / 2 * this.gscale, -d / 2 * this.gscale, w * this.gscale, d * this.gscale);
    g.restore();
  }

  // Decals persistentes: cráteres, quemaduras, sangre.
  crater(x, z, r) {
    const g = this.gctx;
    const X = this.gx(x), Z = this.gx(z), R = r * this.gscale;
    let grd = g.createRadialGradient(X, Z, 0, X, Z, R * 1.6);
    grd.addColorStop(0, 'rgba(25,18,12,0.55)');
    grd.addColorStop(0.6, 'rgba(30,22,14,0.25)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(X, Z, R * 1.6, 0, 7); g.fill();
    grd = g.createRadialGradient(X - R * 0.15, Z - R * 0.15, 0, X, Z, R * 0.75);
    grd.addColorStop(0, 'rgba(40,30,22,0.85)');
    grd.addColorStop(0.75, 'rgba(70,55,40,0.6)');
    grd.addColorStop(1, 'rgba(160,140,110,0.25)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(X, Z, R * 0.75, 0, 7); g.fill();
    // escombros alrededor
    for (let i = 0; i < 10; i++) {
      const a = rnd(0, 6.28), d = rnd(R * 0.8, R * 1.8);
      g.fillStyle = `rgba(30,24,18,${rnd(0.2, 0.5)})`;
      g.fillRect(X + Math.cos(a) * d, Z + Math.sin(a) * d, rnd(1, 4), rnd(1, 4));
    }
    this.groundDirty = true;
  }

  blood(x, z, r, toxic = false) {
    const g = this.gctx;
    const col = toxic ? [120, 150, 30] : [90, 10, 8];
    for (let i = 0; i < 4; i++) {
      const X = this.gx(x + rnd(-r, r) * 0.6), Z = this.gx(z + rnd(-r, r) * 0.6);
      g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${rnd(0.25, 0.55)})`;
      g.beginPath(); g.ellipse(X, Z, rnd(0.3, 1) * r * this.gscale, rnd(0.2, 0.6) * r * this.gscale, rnd(0, 3), 0, 7); g.fill();
    }
    this.groundDirty = true;
  }

  scorch(x, z, r) {
    this.paintPatch(x, z, r, 'rgba(12,10,8,0.8)', 0.6);
    this.groundDirty = true;
  }

  flushGround() {
    if (this.groundDirty) { this.groundTex.needsUpdate = true; this.groundDirty = false; }
  }

  // ---------------- Estructuras ----------------
  building(x, z, w, d, h, style = 'apartment', rot = 0) {
    const facade = mat('fac_' + style, () => new THREE.MeshStandardMaterial({ map: facadeTexture(style), roughness: 0.92 }));
    const roof = mat('roof_' + style, () => new THREE.MeshStandardMaterial({ map: roofTexture(style), roughness: 0.95 }));
    const geo = boxGeoUV(w, h, d, style === 'house' || style === 'cabin' ? 6 : 8, 6);
    const m = new THREE.Mesh(geo, [facade, facade, roof, roof, facade, facade]);
    m.position.set(x, h / 2, z);
    m.rotation.y = rot;
    m.castShadow = true; m.receiveShadow = true;
    this.group.add(m);
    // pretil y detalles de azotea
    const par = this.pool('parapet', new THREE.BoxGeometry(1, 1, 1), std(0xffffff));
    const c = Math.cos(rot), s = Math.sin(rot);
    const loc = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    if (style !== 'cabin') {
      for (const [lx, lz, sw, sd] of [[0, d / 2 - 0.15, w, 0.3], [0, -d / 2 + 0.15, w, 0.3], [w / 2 - 0.15, 0, 0.3, d], [-w / 2 + 0.15, 0, 0.3, d]]) {
        const [px, pz] = loc(lx, lz);
        par.add(px, h + 0.4, pz, sw, 0.8, sd, rot, style === 'hospital' ? 0xb0b4ae : 0x8e8676);
      }
      const nDet = Math.floor(w * d / 40) + 1;
      const tank = this.pool('rooftank', new THREE.CylinderGeometry(0.6, 0.6, 1, 10), std(0xffffff, 0.6));
      const ac = this.pool('ac', new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.7));
      for (let i = 0; i < nDet; i++) {
        const [px, pz] = loc(rnd(-w / 2 + 1.5, w / 2 - 1.5), rnd(-d / 2 + 1.5, d / 2 - 1.5));
        if (Math.random() < 0.5) tank.add(px, h + 0.7, pz, 1, 1.3, 1, 0, pick([0x2a5a9a, 0x1a1a1a, 0xd0d0d0, 0x3a6aa0]));
        else ac.add(px, h + 0.5, pz, rnd(1, 2.5), rnd(0.8, 1.4), rnd(1, 2.5), rot, pick([0xc8c4bc, 0x9a968e, 0x6a7a8a]));
      }
    } else {
      // tejado a dos aguas
      const rg = new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.2, 4, 1);
      const r = new THREE.Mesh(rg, std(0x2a2018));
      r.position.set(x, h + 1.1, z);
      r.rotation.y = rot + Math.PI / 4;
      r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      r.castShadow = true;
      this.group.add(r);
    }
    this.nav.markRect(x, z, w + 0.4, d + 0.4, rot, 1, true);
    this.rects.push({ x, z, w, d, rot, kind: 'building' });
    this.occupy(x, z, Math.max(w, d) * 0.6);
    return m;
  }

  // Muro bajo destruible formado por segmentos de 2 m.
  wall(x0, z0, x1, z1, opts = {}) {
    const color = opts.color ?? (this.zone.biome === 'military' ? 0xc8a878 : this.zone.biome === 'forest' ? 0x4a3a2a : 0xb8a88a);
    const h = opts.h ?? 1.8, t = opts.t ?? 0.45, hp = opts.hp ?? 220;
    const p = this.pool(opts.pool || 'wall', new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.95));
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 2));
    const rot = -Math.atan2(z1 - z0, x1 - x0);
    const segs = [];
    for (let i = 0; i < n; i++) {
      if (opts.gaps && opts.gaps.includes(i)) continue;
      const t0 = (i + 0.5) / n;
      const x = x0 + (x1 - x0) * t0, z = z0 + (z1 - z0) * t0;
      const sl = len / n;
      const col = new THREE.Color(color).offsetHSL(0, 0, rnd(-0.04, 0.04)).getHex();
      const idx = p.add(x, h / 2, z, sl + 0.05, h, t, rot, col);
      const d = this.addDestructible({
        type: opts.type || 'wall', x, z, hp: hp, pool: p, index: idx, r: 1,
        cells: null, w: sl, d: t, rot,
      });
      d.cells = this.nav.markRect(x, z, sl, t + 0.3, rot, 2, opts.opaque || false, d.id);
      segs.push(d);
    }
    this.rects.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: len, d: t, rot, kind: 'wall' });
    return segs;
  }

  addDestructible(d) {
    d.id = this.destructibles.length;
    d.maxHp = d.hp;
    d.alive = true;
    this.destructibles.push(d);
    return d;
  }

  compound(cx, cz, w, d) {
    const gapSide = Math.floor(rnd(0, 4));
    const hw = w / 2, hd = d / 2;
    const sides = [[cx - hw, cz - hd, cx + hw, cz - hd], [cx + hw, cz - hd, cx + hw, cz + hd], [cx + hw, cz + hd, cx - hw, cz + hd], [cx - hw, cz + hd, cx - hw, cz - hd]];
    sides.forEach((s, i) => {
      const n = Math.round(Math.hypot(s[2] - s[0], s[3] - s[1]) / 2);
      const mid = Math.floor(n / 2);
      this.wall(...s, { gaps: i === gapSide ? [mid - 1, mid] : (Math.random() < 0.3 ? [Math.floor(rnd(0, n))] : []) });
    });
    // casa dentro
    const hw2 = rnd(5, Math.min(9, w - 5)), hd2 = rnd(5, Math.min(8, d - 5));
    this.building(cx + rnd(-1, 1), cz + rnd(-1, 1), hw2, hd2, rnd(3.5, 6.5), pick(['house', 'house', 'shop']));
    if (Math.random() < 0.6 && this.zone.biome !== 'forest') {
      const tx = cx + (Math.random() < 0.5 ? -1 : 1) * (w / 2 - 2.5), tz = cz + (Math.random() < 0.5 ? -1 : 1) * (d / 2 - 2.5);
      this.tree(tx, tz, this.zone.biome === 'military' || this.zone.biome === 'city' ? 'palm' : 'dead');
    }
  }

  tree(x, z, kind = 'pine', scale = 1) {
    if (this.nav.blockedAt(x, z)) return;
    const s = scale * rnd(0.8, 1.25);
    if (kind === 'palm') {
      const trunk = this.pool('palmTrunk', new THREE.CylinderGeometry(0.12, 0.2, 1, 6), std(0x7a5a3a));
      const h = 6 * s;
      trunk.add(x, h / 2, z, 1, h, 1, 0, null, rnd(-0.12, 0.12), rnd(-0.12, 0.12));
      const leaf = this.pool('palmLeaf', new THREE.ConeGeometry(0.5, 3.2, 4, 1), std(0xffffff, 0.8));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + rnd(0, 0.4);
        leaf.add(x + Math.cos(a) * 1.3 * s, h - 0.3, z + Math.sin(a) * 1.3 * s, 1.4 * s, 1 * s, 0.35 * s, -a, new THREE.Color(0x5a7a32).offsetHSL(rnd(-0.03, 0.03), 0, rnd(-0.08, 0.05)).getHex(), 0, Math.PI / 2 + 0.35);
      }
    } else if (kind === 'pine') {
      const trunk = this.pool('pineTrunk', new THREE.CylinderGeometry(0.18, 0.28, 1, 6), std(0x3a2a1e));
      const h = 2.2 * s;
      trunk.add(x, h / 2, z, 1, h, 1);
      const cone = this.pool('pineCone', new THREE.ConeGeometry(1, 1, 7, 1), std(0xffffff, 0.85));
      const base = new THREE.Color(this.zone.biome === 'forest' ? 0x1c3324 : 0x3a5a2c);
      for (let i = 0; i < 3; i++) {
        const r = (2.4 - i * 0.6) * s;
        cone.add(x, h + i * 1.7 * s + 1.2 * s, z, r, 3 * s, r, rnd(0, 3), base.clone().offsetHSL(0, 0, rnd(-0.03, 0.04)).getHex());
      }
    } else if (kind === 'dead') {
      const trunk = this.pool('deadTrunk', new THREE.CylinderGeometry(0.1, 0.22, 1, 5), std(0x4a3a2e));
      const h = 4 * s;
      trunk.add(x, h / 2, z, 1, h, 1, rnd(0, 3), null, rnd(-0.1, 0.1));
      for (let i = 0; i < 4; i++) {
        const a = rnd(0, 6.28);
        trunk.add(x + Math.cos(a) * 0.6, h * rnd(0.55, 0.9), z + Math.sin(a) * 0.6, 0.6, 1.8 * s, 0.6, a, null, Math.cos(a) * 0.8, Math.sin(a) * 0.8);
      }
      const bush = this.pool('bush', new THREE.IcosahedronGeometry(1, 0), std(0xffffff, 0.95));
      if (Math.random() < 0.5) bush.add(x, h, z, 1.5 * s, 1 * s, 1.5 * s, rnd(0, 3), 0x6a6438);
    } else if (kind === 'leafy') {
      const trunk = this.pool('deadTrunk', new THREE.CylinderGeometry(0.1, 0.22, 1, 5), std(0x4a3a2e));
      trunk.add(x, 1.5 * s, z, 1.3, 3 * s, 1.3);
      const bush = this.pool('bush', new THREE.IcosahedronGeometry(1, 0), std(0xffffff, 0.95));
      for (let i = 0; i < 3; i++) bush.add(x + rnd(-0.8, 0.8), 3.5 * s + rnd(0, 1), z + rnd(-0.8, 0.8), 2 * s, 1.6 * s, 2 * s, rnd(0, 3), new THREE.Color(0x4a6a2a).offsetHSL(rnd(-0.03, 0.05), 0, rnd(-0.06, 0.04)).getHex());
    }
    this.nav.markRect(x, z, 0.9, 0.9, 0, 1, this.zone.biome === 'forest');
    this.occupy(x, z, 1.2);
  }

  car(x, z, rot, opts = {}) {
    const colors = [0x7a2a22, 0x2a3a5a, 0xa8a49a, 0x3a3a36, 0x6a6a2a, 0xb08a3a, 0x2a4a3a, 0xd8d4c8];
    const col = opts.color ?? pick(colors);
    const g = new THREE.Group();
    const bodyM = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.3 });
    const len = opts.len ?? 4.3, wid = opts.wid ?? 1.9;
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, 0.8, wid), bodyM);
    body.position.y = 0.75;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(len * 0.5, 0.65, wid * 0.92), new THREE.MeshStandardMaterial({ color: 0x1a1e22, roughness: 0.2, metalness: 0.5 }));
    cab.position.set(-len * 0.05, 1.45, 0);
    const roofM = new THREE.Mesh(new THREE.BoxGeometry(len * 0.46, 0.08, wid * 0.9), bodyM);
    roofM.position.set(-len * 0.05, 1.8, 0);
    g.add(body, cab, roofM);
    const wg = this.pool('wheelGeo', new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10), std(0x111111)).geo;
    const wm = std(0x151515);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const w = new THREE.Mesh(wg, wm);
      w.rotation.x = Math.PI / 2;
      w.position.set(a * len * 0.32, 0.38, b * wid * 0.48);
      g.add(w);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    if (opts.tilt) g.rotation.z = opts.tilt;
    this.group.add(g);
    const d = this.addDestructible({ type: 'car', x, z, hp: 260, object: g, mats: [bodyM], r: 2.2, explodes: { r: 5.5, dmg: 140 }, w: len, d: wid, rot });
    d.cells = this.nav.markRect(x, z, len, wid, rot, 2, false, d.id);
    this.rects.push({ x, z, w: len, d: wid, rot, kind: 'car' });
    this.occupy(x, z, 2.4);
    return d;
  }

  truck(x, z, rot, kind = 'box') {
    const g = new THREE.Group();
    const cabCol = pick([0x8a2a1a, 0x3a5a7a, 0xd8d0c0, 0x4a5a3a]);
    const m1 = new THREE.MeshStandardMaterial({ color: cabCol, roughness: 0.6, metalness: 0.2 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.4), m1);
    cab.position.set(3.2, 1.5, 0);
    let back;
    let m2;
    if (kind === 'tanker') {
      m2 = new THREE.MeshStandardMaterial({ color: 0xc8c8c0, roughness: 0.35, metalness: 0.6 });
      back = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 6.5, 16), m2);
      back.rotation.z = Math.PI / 2;
      back.position.set(-1.3, 1.8, 0);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.27, 1.27, 0.6, 16), new THREE.MeshStandardMaterial({ color: 0xc83a1a }));
      stripe.rotation.z = Math.PI / 2;
      stripe.position.set(-1.3, 1.8, 0);
      g.add(stripe);
    } else {
      m2 = new THREE.MeshStandardMaterial({ color: pick([0xd8d4c8, 0x6a6a62, 0xa89a7a]), roughness: 0.8 });
      back = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3, 2.5), m2);
      back.position.set(-1.3, 2, 0);
    }
    g.add(cab, back);
    const wg = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 10);
    for (const px of [3.2, -0.5, -3.5]) for (const b of [1, -1]) {
      const w = new THREE.Mesh(wg, std(0x111111));
      w.rotation.x = Math.PI / 2;
      w.position.set(px, 0.5, b * 1.15);
      g.add(w);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    this.group.add(g);
    const big = kind === 'tanker';
    const d = this.addDestructible({
      type: big ? 'tanker' : 'car', x, z, hp: big ? 160 : 400, object: g, mats: [m1, m2], r: 4.5,
      explodes: big ? { r: 17, dmg: 600, big: true } : { r: 6, dmg: 160 }, w: 9, d: 2.6, rot,
    });
    d.cells = this.nav.markRect(x, z, 9.5, 2.6, rot, 2, true, d.id);
    this.rects.push({ x, z, w: 9.5, d: 2.6, rot, kind: big ? 'tanker' : 'car' });
    this.occupy(x, z, 5);
    return d;
  }

  barrel(x, z) {
    const p = this.pool('barrel', new THREE.CylinderGeometry(0.4, 0.4, 1.1, 10), std(0xffffff, 0.5, { metalness: 0.4 }));
    const idx = p.add(x, 0.55, z, 1, 1, 1, 0, 0xb02a1a);
    const d = this.addDestructible({ type: 'barrel', x, z, hp: 25, pool: p, index: idx, r: 0.6, explodes: { r: 6, dmg: 150 }, w: 0.8, d: 0.8, rot: 0 });
    d.cells = this.nav.markRect(x, z, 0.8, 0.8, 0, 2, false, d.id);
    this.occupy(x, z, 0.8);
    return d;
  }

  sandbags(x0, z0, x1, z1) {
    return this.wall(x0, z0, x1, z1, { color: 0xa89a6a, h: 1.1, t: 0.9, hp: 300, pool: 'sandbag', type: 'sandbag' });
  }

  barricadeLine(x0, z0, x1, z1) {
    return this.wall(x0, z0, x1, z1, { color: 0x6a5038, h: 1.6, t: 0.5, hp: 180, pool: 'barricade', type: 'barricade' });
  }

  stall(x, z, rot) {
    const cols = [0x3a6ab0, 0xc83a3a, 0xe8e0d0, 0xd88a3a, 0x3a9a6a];
    const canopy = this.pool('canopy', new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.8));
    const pole = this.pool('pole', new THREE.CylinderGeometry(0.05, 0.05, 1, 4), std(0x3a3a3a));
    canopy.add(x, 2.2, z, 2.4, 0.12, 2.0, rot, pick(cols), 0.12);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pole.add(x + a * 1.1, 1.1, z + b * 0.9, 1, 2.2, 1);
    const table = this.pool('table', new THREE.BoxGeometry(1, 1, 1), std(0x6a5038));
    table.add(x, 0.45, z, 1.8, 0.9, 0.9, rot);
    this.nav.markRect(x, z, 1.8, 0.9, rot, 1, false);
  }

  tent(x, z, rot, medical = false) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: medical ? 0x7a7a52 : 0x5a5a3a, roughness: 1 });
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 7, 12, 1, false, 0, Math.PI), m);
    t.rotation.z = Math.PI / 2;
    g.add(t);
    if (medical) {
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshStandardMaterial({ color: 0xffffff, map: crossTexture() }));
      cross.rotation.x = -Math.PI / 2;
      cross.position.set(0, 2.52, 0);
      g.add(cross);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    this.group.add(g);
    this.nav.markRect(x, z, 7, 5, rot, 1, true);
    this.rects.push({ x, z, w: 7, d: 5, rot, kind: 'tent' });
    this.occupy(x, z, 4.5);
  }

  wreckTank(x, z, rot) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x4a4a3a, roughness: 0.8, metalness: 0.2 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.4, 3.4), m);
    hull.position.y = 1;
    const tur = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 2.4), m);
    tur.position.set(-0.4, 2.1, 0);
    tur.rotation.y = rnd(-0.8, 0.8);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.5, 6), m);
    gun.rotation.z = Math.PI / 2 - 0.15;
    gun.position.set(2.2, 0.1, 0);
    tur.add(gun);
    const tracks = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.9, 3.8), std(0x1a1a18));
    tracks.position.y = 0.45;
    g.add(hull, tur, tracks);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    this.group.add(g);
    this.nav.markRect(x, z, 7, 4, rot, 1, true);
    this.scorch(x, z, 6);
    this.rects.push({ x, z, w: 7, d: 4, rot, kind: 'car' });
    this.occupy(x, z, 4.5);
  }

  crate(x, z, res) {
    const p = this.pool('crate', new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.85));
    const idx = p.add(x, 0.4, z, 1.1, 0.8, 0.8, rnd(0, 3), res.medicinas ? 0xd8d8d0 : res.municion ? 0x4a5a3a : 0x8a6a42);
    this.loot.push({ x, z, res, pool: p, index: idx, taken: false, progress: 0 });
    this.occupy(x, z, 1.5);
  }

  freeSpot(minR = 2, tries = 200, filter = null) {
    for (let i = 0; i < tries; i++) {
      const x = rnd(-this.half + 6, this.half - 6), z = rnd(-this.half + 6, this.half - 6);
      if (!this.isFreeNav(x, z, Math.ceil(minR))) continue;
      if (!this.nav.reachable(x, z)) continue;
      if (filter && !filter(x, z)) continue;
      return { x, z };
    }
    return null;
  }

  distStart(x, z) { return Math.hypot(x - this.start.x, z - this.start.z); }
}

let _cross = null;
function crossTexture() {
  if (_cross) return _cross;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#2a9a4a'; g.fillRect(24, 8, 16, 48); g.fillRect(8, 24, 48, 16);
  _cross = new THREE.CanvasTexture(c);
  _cross.colorSpace = THREE.SRGBColorSpace;
  return _cross;
}

// ===================== Generadores por bioma =====================

function genCity(w) {
  const H = w.half;
  const roads = [-36, 0, 36];
  for (const r of roads) {
    w.paintRoad(r, -H, r, H, 10);
    w.paintRoad(-H, r, H, r, 10);
  }
  // bloqueamos ocupación de carreteras para no construir encima
  for (const r of roads) for (let t = -H; t <= H; t += 4) { w.occupy(r, t, 4.5); w.occupy(t, r, 4.5); }
  const blocks = [-54, -18, 18, 54];
  for (const bx of blocks) for (const bz of blocks) {
    const type = Math.random();
    if (bz > 40 && Math.abs(bx) < 30) { // zona de inicio más despejada
      w.compound(bx, bz, 20, 18);
      continue;
    }
    if (type < 0.45) {
      // dos bloques de apartamentos (como en la referencia)
      w.building(bx - 5 + rnd(-1, 1), bz - 4, rnd(10, 13), rnd(9, 12), rnd(11, 19), 'apartment', rnd(-0.05, 0.05));
      if (Math.random() < 0.7) w.building(bx + 7, bz + 7, rnd(8, 10), rnd(8, 10), rnd(8, 14), 'apartment');
    } else if (type < 0.85) {
      w.compound(bx, bz, rnd(18, 24), rnd(16, 22));
    } else {
      // plaza de mercado
      for (let i = 0; i < 6; i++) w.stall(bx + rnd(-8, 8), bz + rnd(-8, 8), rnd(-0.3, 0.3));
      w.tree(bx, bz, 'palm');
    }
  }
  // coches abandonados y barricadas
  for (let i = 0; i < 22; i++) {
    const r = pick(roads);
    const along = rnd(-H + 8, H - 8);
    const vertical = Math.random() < 0.5;
    const x = vertical ? r + rnd(-3, 3) : along, z = vertical ? along : r + rnd(-3, 3);
    if (w.distStart(x, z) < 18 || !w.isFreeNav(x, z, 2)) continue;
    w.car(x, z, (vertical ? Math.PI / 2 : 0) + rnd(-0.5, 0.5));
  }
  for (let i = 0; i < 4; i++) {
    const r = pick(roads), a = rnd(-40, 30);
    if (Math.random() < 0.5) w.sandbags(r - 4, a, r + 4, a);
    else w.barricadeLine(a - 4, r, a + 4, r);
  }
  for (let i = 0; i < 10; i++) { const s = w.freeSpot(1); if (s) w.barrel(s.x, s.z); }
  const s = w.freeSpot(5, 200, (x, z) => w.distStart(x, z) > 60);
  if (s) w.truck(s.x, s.z, rnd(0, 3), 'tanker');
}

function genRoad(w) {
  const H = w.half;
  // autopista norte-sur
  w.paintRoad(-6, -H, -6, H, 9);
  w.paintRoad(6, -H, 6, H, 9);
  w.paintRect(0, 0, 2.5, w.size, 'rgba(90,80,60,0.8)');
  for (let t = -H; t <= H; t += 4) w.occupy(0, t, 11);
  // mediana de hormigón
  w.wall(0, -H + 10, 0, -30, { color: 0xb0aca0, h: 0.9, t: 0.6, hp: 400, pool: 'jersey', type: 'barricade' });
  w.wall(0, -18, 0, H - 30, { color: 0xb0aca0, h: 0.9, t: 0.6, hp: 400, pool: 'jersey', type: 'barricade' });
  // carretera secundaria
  w.paintRoad(-H, 20, H, 32, 7);
  // atasco de coches
  for (let i = 0; i < 46; i++) {
    const lane = pick([-8.5, -4, 4, 8.5]);
    const z = rnd(-H + 10, H - 30);
    if (w.distStart(lane, z) < 16) continue;
    if (!w.isFreeNav(lane, z, 2)) continue;
    if (Math.random() < 0.12) w.truck(lane, z, Math.PI / 2 + rnd(-0.2, 0.2), Math.random() < 0.25 ? 'tanker' : 'box');
    else w.car(lane, z, Math.PI / 2 + rnd(-0.35, 0.35));
  }
  // barricada principal (objetivo)
  const bz = -H + 26;
  const core = [];
  for (let x = -13; x <= 13; x += 2.2) {
    const p = w.pool('roadblock', new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.9));
    const col = pick([0x9a9a92, 0x7a6a52, 0xb04a2a]);
    const idx = p.add(x, 1.2, bz, 2.1, 2.4, 1.6, rnd(-0.1, 0.1), col);
    const d = w.addDestructible({ type: 'roadblock', x, z: bz, hp: 260, pool: p, index: idx, r: 1.5, w: 2.1, d: 1.6, rot: 0 });
    d.cells = w.nav.markRect(x, bz, 2.1, 1.6, 0, 2, true, d.id);
    core.push(d);
  }
  w.rects.push({ x: 0, z: bz, w: 28, d: 1.6, rot: 0, kind: 'roadblock' });
  w.spots.destroy = { x: 0, z: bz, parts: core };
  // granjas y casas a los lados
  for (let i = 0; i < 9; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * rnd(26, H - 14), z = rnd(-H + 20, H - 20);
    if (!w.isFree(x, z, 12)) continue;
    if (Math.random() < 0.5) w.compound(x, z, rnd(16, 22), rnd(14, 20));
    else w.building(x, z, rnd(8, 12), rnd(7, 10), rnd(4, 7), pick(['house', 'shop']), rnd(0, 0.3));
  }
  // gasolinera
  w.paintRect(-28, 0, 22, 16, 'rgba(60,58,56,0.9)');
  w.building(-32, -3, 9, 7, 4.5, 'shop');
  const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 7), std(0xd8d4cc));
  roof.position.set(-22, 4.5, 3);
  roof.castShadow = true;
  w.group.add(roof);
  for (const [px, pz] of [[-27, 1], [-17, 1], [-27, 5], [-17, 5]]) {
    const p = w.pool('pole', new THREE.CylinderGeometry(0.05, 0.05, 1, 4), std(0x3a3a3a));
    p.add(px, 2.25, pz, 4, 4.5, 4);
  }
  for (let i = 0; i < 6; i++) w.barrel(-22 + rnd(-4, 4), 7 + rnd(-1, 1));
  for (let i = 0; i < 70; i++) { const s = w.freeSpot(1); if (s) w.tree(s.x, s.z, Math.random() < 0.6 ? 'dead' : 'leafy'); }
}

function genHospital(w) {
  const H = w.half;
  w.paintRoad(-H, 40, H, 40, 10);
  w.paintRoad(-45, -H, -45, H, 9);
  w.paintRoad(45, -H, 45, H, 9);
  w.paintRoad(-H, -45, H, -45, 9);
  for (let t = -H; t <= H; t += 4) { w.occupy(t, 40, 5); w.occupy(-45, t, 5); w.occupy(45, t, 5); w.occupy(t, -45, 5); }
  // complejo hospitalario central
  w.paintRect(0, -5, 60, 50, 'rgba(90,92,90,0.85)');
  w.building(0, -14, 40, 12, 16, 'hospital');
  w.building(-16, 0, 10, 20, 12, 'hospital');
  w.building(18, 2, 10, 16, 9, 'hospital');
  // aparcamiento con ambulancias
  for (let i = 0; i < 8; i++) {
    const x = -20 + i * 5.5, z = 22;
    if (Math.random() < 0.7) w.car(x, z + rnd(-0.5, 0.5), Math.PI / 2 + rnd(-0.1, 0.1), { color: i % 3 === 0 ? 0xe8e4dc : undefined, len: i % 3 === 0 ? 5 : 4.3 });
  }
  // tiendas de campaña con cruz (como en la referencia)
  w.tent(-6, 10, 0, true);
  w.tent(8, 12, 0.2, true);
  w.sandbags(-12, 16, -2, 16);
  // barrios alrededor
  for (const [x, z] of [[-65, -65], [-65, 0], [-65, 62], [65, -65], [65, 0], [65, 62], [0, 62], [0, -62], [-22, 62], [24, 62], [-22, -62], [24, -62]]) {
    if (!w.isFree(x, z, 6)) continue;
    if (Math.random() < 0.5) w.building(x + rnd(-3, 3), z + rnd(-3, 3), rnd(9, 13), rnd(9, 12), rnd(7, 14), 'apartment');
    else w.compound(x, z, rnd(16, 20), rnd(16, 20));
  }
  for (let i = 0; i < 18; i++) {
    const x = pick([-45, 45]) + rnd(-3, 3), z = rnd(-H + 10, H - 10);
    if (w.distStart(x, z) > 16 && w.isFreeNav(x, z, 2)) w.car(x, z, Math.PI / 2 + rnd(-0.4, 0.4));
  }
  for (let i = 0; i < 25; i++) { const s = w.freeSpot(1); if (s) w.tree(s.x, s.z, 'leafy', 0.9); }
  for (let i = 0; i < 8; i++) { const s = w.freeSpot(1); if (s) w.barrel(s.x, s.z); }
  w.truck(30, 30, 0.3, 'tanker');
}

function genForest(w) {
  const H = w.half;
  // camino serpenteante
  let x = 0, z = H;
  const pts = [];
  while (z > -H) { pts.push([x, z]); z -= 14; x = Math.max(-H + 20, Math.min(H - 20, x + rnd(-14, 14))); }
  pts.push([x, -H]);
  for (let i = 0; i < pts.length - 1; i++) w.paintRoad(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 6, false);
  for (const p of pts) w.occupy(p[0], p[1], 6);
  // claros con cabañas
  const clearings = [];
  for (let i = 0; i < 7; i++) {
    const cx = rnd(-H + 22, H - 22), cz = rnd(-H + 22, H - 30);
    clearings.push({ x: cx, z: cz });
    w.paintPatch(cx, cz, 14, w.biome.groundAlt, 0.8);
    w.occupy(cx, cz, 9);
    if (Math.random() < 0.8) w.building(cx + rnd(-3, 3), cz + rnd(-3, 3), rnd(6, 8), rnd(5, 7), 3.2, 'cabin', rnd(0, 1));
  }
  w.clearings = clearings;
  // hogueras
  for (let i = 0; i < 3; i++) {
    const c = clearings[i];
    const fx = c.x + 6, fz = c.z + 5;
    if (!w.isFreeNav(fx, fz, 1)) continue;
    const light = new THREE.PointLight(0xff8a3a, 30, 22, 1.8);
    light.position.set(fx, 1.5, fz);
    w.group.add(light);
    w.lights.push(light);
    w.fires.push({ x: fx, z: fz });
    w.scorch(fx, fz, 2);
  }
  // bosque denso
  for (let i = 0; i < 900; i++) {
    const s = { x: rnd(-H + 2, H - 2), z: rnd(-H + 2, H - 2) };
    if (!w.isFree(s.x, s.z, 0.8)) continue;
    w.tree(s.x, s.z, Math.random() < 0.85 ? 'pine' : 'dead', rnd(0.8, 1.4));
  }
  // troncos caídos y coches de excursionistas
  for (let i = 0; i < 5; i++) {
    const p = pick(pts);
    if (w.distStart(p[0], p[1]) > 20 && w.isFreeNav(p[0] + 3, p[1], 2)) w.car(p[0] + 3, p[1], rnd(0, 3));
  }
  for (let i = 0; i < 4; i++) { const s = w.freeSpot(1); if (s) w.barrel(s.x, s.z); }
}

function genMilitary(w) {
  const H = w.half;
  w.paintRoad(0, -H, 0, H, 8, true);
  w.paintRoad(-H, -20, H, -20, 8, true);
  for (let t = -H; t <= H; t += 4) { w.occupy(0, t, 5); w.occupy(t, -20, 5); }
  // perímetro y trincheras (inspirado en la referencia)
  const trench = (x0, z0, x1, z1) => {
    const g = w.gctx;
    g.strokeStyle = 'rgba(60,40,25,0.85)';
    g.lineWidth = 2.2 * w.gscale;
    g.beginPath(); g.moveTo(w.gx(x0), w.gx(z0));
    const mx = (x0 + x1) / 2 + rnd(-6, 6), mz = (z0 + z1) / 2 + rnd(-6, 6);
    g.quadraticCurveTo(w.gx(mx), w.gx(mz), w.gx(x1), w.gx(z1));
    g.stroke();
  };
  trench(-60, 30, -10, 40); trench(10, 40, 60, 28); trench(-50, -50, 50, -55);
  // hangares
  for (const [x, z] of [[-40, -48], [40, -48]]) {
    w.building(x, z, 22, 14, 8, 'military');
  }
  // bunkers con sacos
  for (const [x, z] of [[-35, 15], [35, 15], [-55, -10], [55, -10]]) {
    w.building(x, z, 8, 6, 3, 'military');
    w.sandbags(x - 6, z + 5, x + 6, z + 5);
  }
  // torre de radio (punto a defender)
  const tower = new THREE.Group();
  const tm = std(0x9a3a2a, 0.6, { metalness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 22, 5), tm);
    const a = i * Math.PI / 2 + Math.PI / 4;
    leg.position.set(Math.cos(a) * 1.2, 11, Math.sin(a) * 1.2);
    leg.rotation.set(Math.sin(a) * 0.05, 0, -Math.cos(a) * 0.05);
    tower.add(leg);
  }
  for (let y = 2; y < 22; y += 3) {
    for (let k = 0; k < 4; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.1), std(0xd8d4cc));
      const a = k * Math.PI / 2;
      bar.position.set(Math.cos(a) * 1.2, y, Math.sin(a) * 1.2);
      bar.rotation.y = a + Math.PI / 2;
      tower.add(bar);
    }
  }
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.2, 0.5, 16), std(0xe8e4dc, 0.5));
  dish.position.set(0, 22.5, 0.6);
  dish.rotation.x = 1.1;
  tower.add(dish);
  tower.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  tower.position.set(0, 0, 8);
  w.group.add(tower);
  w.building(6, 8, 6, 5, 3, 'military');
  w.nav.markRect(0, 8, 3, 3, 0, 1, false);
  w.spots.defend = { x: 0, z: 2 };
  w.sandbags(-8, -4, 8, -4);
  // dos torretas automáticas aún operativas junto al enlace
  w.spots.turrets = [[-6, -1], [6, -1]].map(([x, z]) => {
    const f = w.nav.nearestFree(w.nav.cellX(x), w.nav.cellZ(z), 4);
    return f ? { x: w.nav.centerX(f[0]), z: w.nav.centerZ(f[1]) } : { x, z };
  });
  // tanques destruidos, tiendas
  for (let i = 0; i < 5; i++) { const s = w.freeSpot(5, 200, (x, z) => w.distStart(x, z) > 20); if (s) w.wreckTank(s.x, s.z, rnd(0, 6)); }
  w.tent(-20, 30, 0.1, true);
  w.tent(22, -5, 1.6, false);
  for (let i = 0; i < 6; i++) { const s = w.freeSpot(3); if (s) w.compound(s.x, s.z, 14, 12); }
  for (let i = 0; i < 12; i++) { const s = w.freeSpot(3); if (s) w.truck(s.x, s.z, rnd(0, 3), Math.random() < 0.2 ? 'tanker' : 'box'); }
  for (let i = 0; i < 40; i++) { const s = w.freeSpot(1); if (s) w.tree(s.x, s.z, 'palm'); }
  for (let i = 0; i < 12; i++) { const s = w.freeSpot(1); if (s) w.barrel(s.x, s.z); }
}

function genRefuge(w, opts) {
  const H = w.half;
  const R = 17;
  w.paintRect(0, 0, R * 2 + 6, R * 2 + 6, 'rgba(70,58,44,0.8)');
  w.paintRoad(0, R, 0, H, 7, false);
  for (let t = R; t < H; t += 4) w.occupy(0, t, 4);
  // muros perimetrales (nivel de muros)
  const lvl = opts.buildings?.muros || 0;
  const hp = [300, 600, 1000, 1600][lvl];
  const col = [0x6a5038, 0x7a7068, 0x8a8a84, 0x6a6e74][lvl];
  const wopts = { color: col, h: 2.4 + lvl * 0.3, t: 0.7, hp, pool: 'refwall', type: 'refwall', opaque: false };
  w.wall(-R, -R, R, -R, wopts);
  w.wall(R, -R, R, R, wopts);
  w.wall(R, R, -R, R, wopts);
  w.wall(-R, R, -R, -R, wopts);
  w.occupy(0, 0, R + 3);
  // generador (núcleo)
  const g = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0x5a6a4a, roughness: 0.6, metalness: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 3), gm);
  base.position.y = 1.2;
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2, 8), std(0x2a2a2a));
  pipe.position.set(1.2, 3, 0.8);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffc060, emissive: 0xffa030, emissiveIntensity: 2 }));
  lamp.position.set(-1.4, 2.7, 0);
  g.add(base, pipe, lamp);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.set(0, 0, -2);
  w.group.add(g);
  const core = w.addDestructible({ type: 'core', x: 0, z: -2, hp: 1600, object: g, mats: [gm], r: 2.5, w: 4, d: 3, rot: 0 });
  core.cells = w.nav.markRect(0, -2, 4, 3, 0, 2, false, core.id);
  w.spots.core = core;
  const light = new THREE.PointLight(0xffb060, 25, 30, 1.6);
  light.position.set(0, 4, -2);
  w.group.add(light);
  w.lights.push(light);
  // edificios del refugio según mejoras (visual)
  const b = opts.buildings || {};
  w.building(-10, -10, 8, 6, 3.5 + (b.taller || 0) * 0.6, 'shop');   // taller
  w.building(10, -10, 7, 6, 3.2 + (b.enfermeria || 0) * 0.8, 'house'); // enfermería
  if (b.enfermeria) w.tent(10, 6, 0, true);
  w.building(-10, 8, 7, 7, 3 + (b.barracones || 0) * 0.7, 'house'); // barracones
  // huerto
  for (let i = 0; i < 2 + (b.huerto || 0) * 2; i++) w.paintRect(6 + (i % 2) * 4, 10 + Math.floor(i / 2) * 2.2, 3, 1.4, 'rgba(50,70,30,0.9)');
  // torre de radio
  const rh = 6 + (b.radio || 0) * 4;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, rh, 6), std(0x9a3a2a, 0.6));
  mast.position.set(-14, rh / 2, 0);
  mast.castShadow = true;
  w.group.add(mast);
  w.nav.markRect(-14, 0, 1, 1, 0, 1, false);
  // exterior en ruinas
  for (let i = 0; i < 10; i++) {
    const s = w.freeSpot(6, 200, (x, z) => Math.hypot(x, z) > R + 14);
    if (!s) continue;
    if (Math.random() < 0.5) w.building(s.x, s.z, rnd(7, 11), rnd(6, 9), rnd(4, 8), pick(['house', 'apartment', 'shop']), rnd(0, 0.5));
    else w.compound(s.x, s.z, 16, 14);
  }
  for (let i = 0; i < 14; i++) { const s = w.freeSpot(2, 200, (x, z) => Math.hypot(x, z) > R + 6); if (s) w.car(s.x, s.z, rnd(0, 6)); }
  for (let i = 0; i < 40; i++) { const s = w.freeSpot(1, 100, (x, z) => Math.hypot(x, z) > R + 4); if (s) w.tree(s.x, s.z, Math.random() < 0.5 ? 'dead' : 'leafy'); }
  for (let i = 0; i < 6; i++) { const s = w.freeSpot(1, 100, (x, z) => Math.hypot(x, z) > R + 8); if (s) w.barrel(s.x, s.z); }
  // posiciones de torretas
  const tn = [0, 2, 4, 6][b.defensas || 0];
  const tpos = [[-R + 2.5, -R + 2.5], [R - 2.5, R - 2.5], [R - 2.5, -R + 2.5], [-R + 2.5, R - 2.5], [0, -R + 2.5], [0, R - 2.5]];
  w.spots.turrets = tpos.slice(0, tn).map(([x, z]) => ({ x, z }));
}

const GENERATORS = { city: genCity, road: genRoad, hospital: genHospital, forest: genForest, military: genMilitary, refuge: genRefuge };

export function generateWorld(zone, opts = {}) {
  const w = new World(zone);
  w.makeGround();
  const H = w.half;
  if (zone.biome === 'refuge') w.start = { x: 0, z: 6 };
  else if (zone.biome === 'road') w.start = { x: 0, z: H - 14 };
  else if (zone.biome === 'forest') w.start = { x: 0, z: H - 12 };
  else w.start = { x: zone.biome === 'city' ? 0 : 0, z: H - 14 };
  w.occupy(w.start.x, w.start.z, 10);
  GENERATORS[zone.biome](w, opts);
  // a partir de aquí, todo lo que el jugador debe alcanzar se coloca en zonas accesibles
  w.nav.computeReach(w.start.x, w.start.z);

  // Botín
  if (zone.biome !== 'refuge') {
    const lootTypes = [
      { chatarra: 25 }, { chatarra: 15, municion: 20 }, { comida: 4 }, { agua: 4 },
      { medicinas: 2 }, { municion: 40 }, { comida: 2, agua: 2 }, { chatarra: 35 },
    ];
    for (let i = 0; i < 12; i++) {
      const s = w.freeSpot(1.5, 300, (x, z) => w.distStart(x, z) > 22);
      if (s) w.crate(s.x, s.z, { ...pick(lootTypes) });
    }
  }

  // Puntos de objetivo
  const objSpots = (count, minStart, minSep) => {
    const out = [];
    for (let k = 0; k < count; k++) {
      let s = null;
      for (let t = 0; t < 60 && !s; t++) {
        const c = w.freeSpot(1.5, 50, (x, z) => w.distStart(x, z) > minStart && out.every((o) => Math.hypot(o.x - x, o.z - z) > minSep));
        if (c) s = c;
      }
      if (!s) s = w.freeSpot(1, 400) || { x: 0, z: 0 };
      out.push(s);
      w.occupy(s.x, s.z, 3);
    }
    return out;
  };
  for (const o of zone.objectives) {
    if (o.type === 'collect') w.spots.collect = objSpots(o.count, 40, 30);
    if (o.type === 'rescue') {
      if (zone.biome === 'forest' && w.clearings) {
        w.spots.rescue = w.clearings.filter((c) => w.distStart(c.x, c.z) > 40).slice(0, o.count).map((c) => {
          const f = w.nav.nearestFree(w.nav.cellX(c.x + 4), w.nav.cellZ(c.z));
          return f ? { x: w.nav.centerX(f[0]), z: w.nav.centerZ(f[1]) } : c;
        }).filter((p) => w.nav.reachable(p.x, p.z));
        if (w.spots.rescue.length < o.count) w.spots.rescue.push(...objSpots(o.count - w.spots.rescue.length, 40, 30));
      } else w.spots.rescue = objSpots(o.count, 40, 30);
    }
  }
  // Extracción
  if (zone.biome === 'road') w.extract = { x: 0, z: -H + 10, r: 11 };
  else if (zone.biome !== 'refuge') w.extract = { x: w.start.x, z: w.start.z, r: 11 };
  if (w.extract && !w.nav.reachable(w.extract.x, w.extract.z)) {
    const f = w.nav.nearestFree(w.nav.cellX(w.extract.x), w.nav.cellZ(w.extract.z), 20);
    if (f) { w.extract.x = w.nav.centerX(f[0]); w.extract.z = w.nav.centerZ(f[1]); }
  }

  // Puntos de aparición de hordas en los bordes
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    let x = Math.cos(a) * H * 1.2, z = Math.sin(a) * H * 1.2;
    x = Math.max(-H + 3, Math.min(H - 3, x));
    z = Math.max(-H + 3, Math.min(H - 3, z));
    const f = w.nav.nearestFree(w.nav.cellX(x), w.nav.cellZ(z), 8);
    if (!f) continue;
    const px = w.nav.centerX(f[0]), pz = w.nav.centerZ(f[1]);
    if (w.distStart(px, pz) < 45 && zone.biome !== 'refuge') continue;
    w.spawnPoints.push({ x: px, z: pz });
  }

  for (const p of Object.values(w.pools)) p.build(w.group);
  w.nav.computeNearWall();
  w.flushGround();
  w.groundTex.needsUpdate = true;
  return w;
}
