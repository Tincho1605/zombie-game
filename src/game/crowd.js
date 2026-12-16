import * as THREE from 'three';

// Render instanciado de humanoides con animación procedural.
// Cada parte del cuerpo es un InstancedMesh: cientos de personajes en ~7 draw calls.

const PARTS = [
  // nombre, geometría (w,h,d), desplazamiento de pivote de la geometría (y), color
  { key: 'legL', size: [0.2, 0.86, 0.22], pivotY: -0.43, color: 'pants' },
  { key: 'legR', size: [0.2, 0.86, 0.22], pivotY: -0.43, color: 'pants' },
  { key: 'torso', size: [0.52, 0.66, 0.3], pivotY: 0.33, color: 'shirt' },
  { key: 'head', size: [0.27, 0.3, 0.28], pivotY: 0.15, color: 'skin' },
  { key: 'armL', size: [0.14, 0.66, 0.15], pivotY: -0.33, color: 'arm' },
  { key: 'armR', size: [0.14, 0.66, 0.15], pivotY: -0.33, color: 'arm' },
  { key: 'gun', size: [0.08, 0.12, 0.78], pivotY: 0, color: 'gun' },
  { key: 'pack', size: [0.36, 0.42, 0.18], pivotY: 0, color: 'pack' },
];

const _base = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _r = new THREE.Matrix4();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
const _chest = new THREE.Matrix4();
const _c = new THREE.Color();

export class Crowd {
  constructor(scene, capacity = 600) {
    this.cap = capacity;
    this.slots = [];
    this.freeList = [];
    for (let i = capacity - 1; i >= 0; i--) this.freeList.push(i);
    this.meshes = {};
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    for (const p of PARTS) {
      const g = new THREE.BoxGeometry(...p.size);
      g.translate(0, p.pivotY, 0);
      const m = new THREE.InstancedMesh(g, mat, capacity);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = true;
      m.receiveShadow = false;
      m.frustumCulled = false;
      for (let i = 0; i < capacity; i++) { m.setMatrixAt(i, _zero); m.setColorAt(i, _c.set(0xffffff)); }
      m.count = capacity;
      scene.add(m);
      this.meshes[p.key] = m;
    }
    this.colorDirty = false;
    this.maxUsed = 0;
  }

  dispose(scene) {
    for (const m of Object.values(this.meshes)) { scene.remove(m); m.geometry.dispose(); }
  }

  alloc(o) {
    if (!this.freeList.length) return null;
    const i = this.freeList.pop();
    const s = {
      i, active: true, x: 0, y: 0, z: 0, yaw: 0, scale: o.scale || 1, phase: Math.random() * 10,
      speed: 0, pose: o.pose || 'idle', zombie: !!o.zombie, armed: !!o.armed, attack: 0, aim: 0,
      fall: 0, dead: false, deadT: 0, sink: 0, lean: 0, hit: 0, armLen: o.armLen || 1,
      bulk: o.bulk || 1, pack: !!o.pack,
    };
    this.slots[i] = s;
    if (i + 1 > this.maxUsed) this.maxUsed = i + 1;
    this.setColors(s, o.colors);
    return s;
  }

  setColors(s, col) {
    const map = { pants: col.pants, shirt: col.shirt, skin: col.skin, arm: col.arm ?? col.shirt, gun: 0x1d1d1d, pack: col.pack ?? 0x4a4030 };
    for (const p of PARTS) this.meshes[p.key].setColorAt(s.i, _c.set(map[p.color]));
    this.colorDirty = true;
  }

  release(s) {
    if (!s || !s.active) return;
    s.active = false;
    for (const p of PARTS) this.meshes[p.key].setMatrixAt(s.i, _zero);
    this.freeList.push(s.i);
  }

  update(dt) {
    const M = this.meshes;
    for (let i = 0; i < this.maxUsed; i++) {
      const s = this.slots[i];
      if (!s || !s.active) continue;
      s.phase += dt * (s.zombie ? 5.5 : 8.5) * Math.min(2.2, s.speed * 0.45 + (s.speed > 0.05 ? 0.35 : 0));
      const amp = Math.min(1, s.speed * 0.35);
      if (s.dead) {
        s.deadT += dt;
        s.fall = Math.min(1, s.fall + dt * 3.2);
        if (s.deadT > 6) s.sink += dt * 0.25;
      }
      if (s.attack > 0) s.attack = Math.max(0, s.attack - dt * 3);
      if (s.hit > 0) s.hit = Math.max(0, s.hit - dt * 5);
      const sc = s.scale;
      // matriz base: posición, giro, caída, escala
      _base.makeTranslation(s.x, s.y - s.sink, s.z);
      _base.multiply(_r.makeRotationY(s.yaw));
      if (s.fall > 0) {
        const f = 1 - Math.pow(1 - s.fall, 3);
        _base.multiply(_r.makeRotationX(-f * Math.PI / 2 + f * 0.08));
        _base.multiply(_t.makeTranslation(0, f * 0.12, 0));
      }
      const leanX = (s.zombie ? 0.28 : 0.06) * (s.dead ? 0 : 1) - s.hit * 0.3;
      _base.multiply(_t.makeScale(sc * s.bulk, sc, sc * s.bulk));

      const sw = Math.sin(s.phase) * amp;
      // piernas
      for (const [k, side] of [['legL', 1], ['legR', -1]]) {
        _m.copy(_base).multiply(_t.makeTranslation(side * 0.13, 0.88, 0)).multiply(_r.makeRotationX(sw * 0.75 * side));
        M[k].setMatrixAt(i, _m);
      }
      // torso (con inclinación)
      const torso = _m.copy(_base).multiply(_t.makeTranslation(0, 0.86, 0)).multiply(_r.makeRotationX(leanX + Math.abs(sw) * 0.04));
      M.torso.setMatrixAt(i, torso);
      const chest = _chest.copy(torso);
      // cabeza
      _m.copy(chest).multiply(_t.makeTranslation(0, 0.68, 0.02)).multiply(_r.makeRotationZ(s.zombie ? Math.sin(s.phase * 0.5) * 0.25 : 0));
      M.head.setMatrixAt(i, _m);
      // brazos
      for (const [k, side] of [['armL', 1], ['armR', -1]]) {
        let ax, az = side * 0.08;
        if (s.zombie) {
          ax = -1.35 + Math.sin(s.phase * 0.7 + side) * 0.15 - leanX;
          if (s.attack > 0) ax = -1.35 - Math.sin(s.attack * Math.PI) * 1.1;
        } else if (s.armed && s.aim > 0.5) {
          ax = -1.45 - leanX;
          az = side * (side > 0 ? -0.55 : 0.15);
        } else if (s.armed) {
          ax = -0.6 - leanX;
          az = side * (side > 0 ? -0.5 : 0.2);
        } else {
          ax = -sw * 0.7 * side;
        }
        _m.copy(chest).multiply(_t.makeTranslation(side * 0.34, 0.6, 0)).multiply(_r.makeRotationX(ax)).multiply(_r.makeRotationZ(az));
        if (s.armLen !== 1) _m.multiply(_t.makeScale(1, s.armLen, 1));
        M[k].setMatrixAt(i, _m);
      }
      // arma
      if (s.armed && !s.dead) {
        const up = s.aim > 0.5 ? 0.42 : 0.2;
        const fwd = s.aim > 0.5 ? 0.42 : 0.25;
        _m.copy(chest).multiply(_t.makeTranslation(-0.1, up, fwd));
        if (s.aim <= 0.5) _m.multiply(_r.makeRotationX(0.6));
        M.gun.setMatrixAt(i, _m);
      } else M.gun.setMatrixAt(i, _zero);
      if (s.pack) {
        _m.copy(chest).multiply(_t.makeTranslation(0, 0.36, -0.24));
        M.pack.setMatrixAt(i, _m);
      } else M.pack.setMatrixAt(i, _zero);
    }
    for (const m of Object.values(M)) {
      m.instanceMatrix.needsUpdate = true;
      if (this.colorDirty && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.colorDirty = false;
  }
}
