import * as THREE from 'three';
import { ringTexture, smokeTexture, softCircleTexture } from '../engine/textures.js';

const VS = `
attribute float size;
attribute float alpha;
attribute vec3 color;
attribute float rot;
varying float vAlpha;
varying vec3 vColor;
varying float vRot;
uniform float uScale;
#include <fog_pars_vertex>
void main() {
  vAlpha = alpha;
  vColor = color;
  vRot = rot;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FS = `
uniform sampler2D map;
varying float vAlpha;
varying vec3 vColor;
varying float vRot;
#include <fog_pars_fragment>
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float s = sin(vRot), co = cos(vRot);
  c = vec2(c.x * co - c.y * s, c.x * s + c.y * co) + 0.5;
  vec4 t = texture2D(map, c);
  gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
  if (gl_FragColor.a < 0.003) discard;
  #include <fog_fragment>
}`;

class ParticleSystem {
  constructor(scene, cap, texture, additive) {
    this.cap = cap;
    this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap);
    this.alpha = new Float32Array(cap);
    this.rot = new Float32Array(cap);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('rot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    // estado CPU
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.s0 = new Float32Array(cap);
    this.s1 = new Float32Array(cap);
    this.a0 = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.spin = new Float32Array(cap);
    this.c0 = new Float32Array(cap * 3);
    this.c1 = new Float32Array(cap * 3);
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: texture }, uScale: { value: 600 } }]),
      vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mat.uniforms.map.value = texture;
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
    scene.add(this.points);
  }

  add(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, a0 = 1, grav = 0, drag = 0, spin = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.life[i] = 0; this.max[i] = life;
    this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0;
    this.grav[i] = grav; this.drag[i] = drag; this.spin[i] = spin;
    this.rot[i] = Math.random() * 6.28;
    this.c0[i3] = c0.r; this.c0[i3 + 1] = c0.g; this.c0[i3 + 2] = c0.b;
    this.c1[i3] = c1.r; this.c1[i3 + 1] = c1.g; this.c1[i3 + 2] = c1.b;
  }

  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] += dt;
      const t = this.life[i] / this.max[i];
      if (t >= 1) {
        // mover el último a esta posición
        const last = --this.n;
        if (i !== last) this.copy(last, i);
        continue;
      }
      const i3 = i * 3;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= d; this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt; this.vel[i3 + 2] *= d;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.02 && this.grav[i] > 0) { this.pos[i3 + 1] = 0.02; this.vel[i3] *= 0.5; this.vel[i3 + 2] *= 0.5; this.vel[i3 + 1] = 0; }
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      const fadeIn = Math.min(1, t * 12);
      this.alpha[i] = this.a0[i] * fadeIn * (1 - t) * (1 - t * 0.3);
      this.rot[i] += this.spin[i] * dt;
      this.col[i3] = this.c0[i3] + (this.c1[i3] - this.c0[i3]) * t;
      this.col[i3 + 1] = this.c0[i3 + 1] + (this.c1[i3 + 1] - this.c0[i3 + 1]) * t;
      this.col[i3 + 2] = this.c0[i3 + 2] + (this.c1[i3 + 2] - this.c0[i3 + 2]) * t;
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    for (const k of ['position', 'color', 'size', 'alpha', 'rot']) this.geo.attributes[k].needsUpdate = true;
  }

  copy(a, b) {
    const a3 = a * 3, b3 = b * 3;
    for (let k = 0; k < 3; k++) {
      this.pos[b3 + k] = this.pos[a3 + k]; this.vel[b3 + k] = this.vel[a3 + k];
      this.c0[b3 + k] = this.c0[a3 + k]; this.c1[b3 + k] = this.c1[a3 + k]; this.col[b3 + k] = this.col[a3 + k];
    }
    this.life[b] = this.life[a]; this.max[b] = this.max[a]; this.s0[b] = this.s0[a]; this.s1[b] = this.s1[a];
    this.a0[b] = this.a0[a]; this.grav[b] = this.grav[a]; this.drag[b] = this.drag[a]; this.spin[b] = this.spin[a];
    this.rot[b] = this.rot[a]; this.size[b] = this.size[a]; this.alpha[b] = this.alpha[a];
  }

  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

const C = (h) => new THREE.Color(h);
const COL = {
  fire0: C(0xfff0b0), fire1: C(0xff5a10), smoke0: C(0x5a5048), smoke1: C(0x2a2622),
  dust0: C(0xb8a080), dust1: C(0x8a7a60), blood0: C(0x8a1010), blood1: C(0x3a0606),
  tox0: C(0xb8e040), tox1: C(0x5a7a10), spark0: C(0xffffc0), spark1: C(0xff8a20),
  white: C(0xffffff), gas0: C(0x9acd32), gas1: C(0x5a7a20), heal0: C(0x80ff90), heal1: C(0x20a040),
  lightsmoke0: C(0xd8d0c4), lightsmoke1: C(0x8a847c),
};
const rnd = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.add = new ParticleSystem(scene, 5000, softCircleTexture(), true);
    this.norm = new ParticleSystem(scene, 7000, smokeTexture(), false);
    // trazadoras
    this.tcap = 400;
    this.tpos = new Float32Array(this.tcap * 6);
    this.tcol = new Float32Array(this.tcap * 6);
    this.tracers = [];
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tpos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(this.tcol, 3).setUsage(THREE.DynamicDrawUsage));
    this.tgeo = tg;
    this.tlines = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tlines.frustumCulled = false;
    scene.add(this.tlines);
    // luces de destello
    this.flashes = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffa040, 0, 30, 1.6);
      l.userData.t = 0;
      scene.add(l);
      this.flashes.push(l);
    }
    // marcadores de suelo (anillos)
    this.rings = [];
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.onBigFlash = null;
    this.emitters = []; // emisores persistentes (fuego, gas, humo)
  }

  setScale(s) {
    this.add.mat.uniforms.uScale.value = s;
    this.norm.mat.uniforms.uScale.value = s;
  }

  clear() {
    this.add.clear(); this.norm.clear();
    this.tracers.length = 0;
    this.emitters.length = 0;
    for (const r of this.rings) this.scene.remove(r.mesh);
    this.rings.length = 0;
    for (const l of this.flashes) l.intensity = 0;
  }

  tracer(x0, y0, z0, x1, y1, z1, color = 0xffd080, life = 0.06) {
    if (this.tracers.length >= this.tcap) this.tracers.shift();
    this.tracers.push({ x0, y0, z0, x1, y1, z1, c: C(color), t: 0, life });
  }

  flash(x, y, z, intensity = 60, color = 0xffa040, dist = 30) {
    let best = this.flashes[0];
    for (const l of this.flashes) if (l.intensity < best.intensity) best = l;
    best.position.set(x, y, z);
    best.color.set(color);
    best.intensity = intensity;
    best.distance = dist;
    best.userData.decay = intensity * 5;
  }

  ring(x, z, r, color = 0xff9a30, life = 0.8, grow = 0.4) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ map: ringTexture(), color, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.08, z);
    m.scale.setScalar(r * 2);
    m.renderOrder = 1;
    this.scene.add(m);
    this.rings.push({ mesh: m, t: 0, life, r, grow });
  }

  muzzle(x, y, z, dx, dz, big = false) {
    const s = big ? 2.2 : 1.3;
    for (let i = 0; i < 3; i++) {
      this.add.add(x + dx * 0.2 * i, y, z + dz * 0.2 * i, dx * 3, 0.3, dz * 3, 0.05, s * 1.4, s * 0.6, COL.spark0, COL.fire1, 1.3);
    }
    this.norm.add(x, y, z, dx * 1.5 + rnd(-0.3, 0.3), 0.6, dz * 1.5 + rnd(-0.3, 0.3), 0.6, 0.4, 1.6, COL.lightsmoke0, COL.lightsmoke1, 0.25, 0, 1.5);
  }

  blood(x, y, z, toxic = false, n = 6) {
    const c0 = toxic ? COL.tox0 : COL.blood0, c1 = toxic ? COL.tox1 : COL.blood1;
    for (let i = 0; i < n; i++) {
      this.norm.add(x, y, z, rnd(-2.5, 2.5), rnd(1, 4), rnd(-2.5, 2.5), rnd(0.3, 0.6), rnd(0.25, 0.5), rnd(0.1, 0.3), c0, c1, 0.95, 14, 0.5);
    }
  }

  dust(x, z, r = 1, n = 6) {
    for (let i = 0; i < n; i++) {
      this.norm.add(x + rnd(-r, r), 0.3, z + rnd(-r, r), rnd(-1, 1), rnd(0.3, 1.2), rnd(-1, 1), rnd(0.8, 1.6), 1, 3.5, COL.dust0, COL.dust1, 0.35, 0, 1.2, rnd(-0.5, 0.5));
    }
  }

  sparks(x, y, z, n = 6) {
    for (let i = 0; i < n; i++) this.add.add(x, y, z, rnd(-6, 6), rnd(2, 8), rnd(-6, 6), rnd(0.2, 0.5), 0.35, 0.1, COL.spark0, COL.spark1, 1, 18, 0.5);
  }

  heal(x, z) {
    for (let i = 0; i < 2; i++) this.add.add(x + rnd(-0.4, 0.4), rnd(0.3, 1.5), z + rnd(-0.4, 0.4), 0, 1.2, 0, 0.8, 0.5, 0.2, COL.heal0, COL.heal1, 0.8);
  }

  rocketTrail(x, y, z) {
    this.add.add(x, y, z, rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5), 0.12, 1.6, 0.5, COL.fire0, COL.fire1, 1);
    this.norm.add(x, y, z, rnd(-0.4, 0.4), rnd(0, 0.6), rnd(-0.4, 0.4), rnd(1.5, 2.6), 0.8, 3.2, COL.lightsmoke0, COL.lightsmoke1, 0.5, -0.2, 0.8, rnd(-0.6, 0.6));
  }

  launch(x, y, z) {
    for (let i = 0; i < 14; i++) {
      this.norm.add(x + rnd(-1, 1), y, z + rnd(-1, 1), rnd(-3, 3), rnd(0.5, 3), rnd(-3, 3), rnd(1.5, 3), 1.5, 5, COL.lightsmoke0, COL.lightsmoke1, 0.55, -0.3, 1.2, rnd(-0.5, 0.5));
    }
    this.flash(x, y + 1, z, 30, 0xffc070, 18);
  }

  explosion(x, z, r = 6, big = false) {
    const k = big ? 2.6 : 1;
    const nf = big ? 90 : 30, ns = big ? 160 : 40;
    for (let i = 0; i < nf; i++) {
      const a = rnd(0, 6.28), sp = rnd(2, 9) * k * (r / 6);
      this.add.add(x + rnd(-1, 1), rnd(0.5, 2) * k, z + rnd(-1, 1), Math.cos(a) * sp, rnd(2, 9) * k, Math.sin(a) * sp, rnd(0.25, 0.7) * (big ? 1.8 : 1), rnd(2, 4) * k, rnd(4, 7) * k, COL.fire0, COL.fire1, 1.1, -2, 2.5);
    }
    for (let i = 0; i < ns; i++) {
      const a = rnd(0, 6.28), sp = rnd(1, 6) * (r / 6);
      const up = big ? rnd(2, 14) : rnd(1, 5);
      this.norm.add(x + rnd(-2, 2) * k, rnd(0.5, 3) * k, z + rnd(-2, 2) * k, Math.cos(a) * sp, up, Math.sin(a) * sp, rnd(2.5, 5) * (big ? 2.4 : 1), rnd(3, 5) * k, rnd(7, 12) * k, COL.smoke0, COL.smoke1, 0.75, big ? -0.6 : -0.2, 0.9, rnd(-0.4, 0.4));
    }
    // polvo bajo
    for (let i = 0; i < 20 * k; i++) {
      const a = rnd(0, 6.28), sp = rnd(6, 14) * (r / 6);
      this.norm.add(x, 0.4, z, Math.cos(a) * sp, 0.3, Math.sin(a) * sp, rnd(1.2, 2.4), 2, 6 * k, COL.dust0, COL.dust1, 0.5, 0, 2.2);
    }
    // escombros
    for (let i = 0; i < 16 * k; i++) {
      this.norm.add(x, 1, z, rnd(-9, 9) * k, rnd(5, 14) * k, rnd(-9, 9) * k, rnd(0.8, 1.6), 0.4, 0.3, C(0x2a2018), C(0x1a1410), 1, 22, 0.2, 8);
    }
    this.sparks(x, 1, z, 12 * k);
    this.flash(x, 3, z, big ? 400 : 90, 0xff9a40, big ? 90 : 32);
    if (big) {
      // columna persistente (hongo) como en el clímax de la referencia
      this.emitters.push({ type: 'column', x, z, t: 0, life: 9 });
      if (this.onBigFlash) this.onBigFlash();
    } else {
      this.emitters.push({ type: 'smoke', x, z, t: 0, life: 4, r: 1.5 });
    }
  }

  fire(x, z, r, life) { this.emitters.push({ type: 'fire', x, z, r, t: 0, life }); }
  gas(x, z, r, life) { this.emitters.push({ type: 'gas', x, z, r, t: 0, life }); }
  burning(obj, life = 8) { this.emitters.push({ type: 'burn', x: obj.x, z: obj.z, r: 1.5, t: 0, life }); }

  update(dt, camHeight) {
    this.setScale(window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.75) * 1.45);
    // emisores persistentes
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const e = this.emitters[i];
      e.t += dt;
      if (e.t > e.life) { this.emitters.splice(i, 1); continue; }
      const fade = 1 - e.t / e.life;
      if (e.type === 'fire' || e.type === 'burn') {
        const n = Math.ceil(e.r * 2 * dt * 30);
        for (let k = 0; k < n; k++) {
          const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * e.r;
          this.add.add(e.x + Math.cos(a) * d, 0.3, e.z + Math.sin(a) * d, rnd(-0.3, 0.3), rnd(2, 4), rnd(-0.3, 0.3), rnd(0.4, 0.8), rnd(1, 2), 0.4, COL.fire0, COL.fire1, 0.9 * fade, -1);
        }
        if (Math.random() < dt * 12) this.norm.add(e.x + rnd(-e.r, e.r) * 0.5, 1.5, e.z + rnd(-e.r, e.r) * 0.5, rnd(-0.3, 0.3), rnd(1.5, 3), rnd(-0.3, 0.3), rnd(2.5, 4), 1.5, 5, COL.smoke0, COL.smoke1, 0.5 * fade, -0.2, 0.3, rnd(-0.4, 0.4));
      } else if (e.type === 'gas') {
        if (Math.random() < dt * 18) {
          const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * e.r;
          this.norm.add(e.x + Math.cos(a) * d, rnd(0.3, 1.2), e.z + Math.sin(a) * d, rnd(-0.4, 0.4), rnd(0.1, 0.4), rnd(-0.4, 0.4), rnd(1.5, 2.5), 2, 4.5, COL.gas0, COL.gas1, 0.4 * Math.min(1, fade * 2), -0.05, 0.6, rnd(-0.3, 0.3));
        }
      } else if (e.type === 'smoke') {
        if (Math.random() < dt * 10) this.norm.add(e.x + rnd(-1, 1), 0.5, e.z + rnd(-1, 1), rnd(-0.3, 0.3), rnd(1, 2), rnd(-0.3, 0.3), rnd(3, 5), 2, 6, COL.smoke0, COL.smoke1, 0.4 * fade, -0.15, 0.4, rnd(-0.3, 0.3));
      } else if (e.type === 'column') {
        const n = Math.ceil(dt * 50 * fade);
        for (let k = 0; k < n; k++) {
          const h = rnd(0, 1);
          const y = h * 40 * Math.min(1, e.t / 2.5);
          const spread = 3 + (h > 0.7 ? (h - 0.7) * 40 : 0);
          this.norm.add(e.x + rnd(-spread, spread), y, e.z + rnd(-spread, spread), rnd(-0.6, 0.6), rnd(1, 4), rnd(-0.6, 0.6), rnd(3, 6), rnd(5, 8), rnd(10, 16), COL.smoke0, COL.smoke1, 0.55 * fade, -0.3, 0.2, rnd(-0.2, 0.2));
          if (k % 3 === 0 && e.t < 3) this.add.add(e.x + rnd(-3, 3), y * 0.4, e.z + rnd(-3, 3), 0, rnd(2, 5), 0, rnd(0.5, 1), 5, 8, COL.fire0, COL.fire1, 0.6 * (1 - e.t / 3));
        }
      }
    }
    this.add.update(dt);
    this.norm.update(dt);
    // trazadoras
    let n = 0;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.t += dt;
      if (t.t > t.life) { this.tracers.splice(i, 1); continue; }
    }
    for (const t of this.tracers) {
      const k = 1 - t.t / t.life;
      const o = n * 6;
      // segmento que avanza
      const p0 = Math.min(1, (t.t / t.life) * 1.2), p1 = Math.max(0, p0 - 0.45);
      this.tpos[o] = t.x0 + (t.x1 - t.x0) * p1; this.tpos[o + 1] = t.y0 + (t.y1 - t.y0) * p1; this.tpos[o + 2] = t.z0 + (t.z1 - t.z0) * p1;
      this.tpos[o + 3] = t.x0 + (t.x1 - t.x0) * p0; this.tpos[o + 4] = t.y0 + (t.y1 - t.y0) * p0; this.tpos[o + 5] = t.z0 + (t.z1 - t.z0) * p0;
      this.tcol[o] = t.c.r * k * 0.4; this.tcol[o + 1] = t.c.g * k * 0.4; this.tcol[o + 2] = t.c.b * k * 0.4;
      this.tcol[o + 3] = t.c.r * k; this.tcol[o + 4] = t.c.g * k; this.tcol[o + 5] = t.c.b * k;
      n++;
    }
    this.tgeo.setDrawRange(0, n * 2);
    this.tgeo.attributes.position.needsUpdate = true;
    this.tgeo.attributes.color.needsUpdate = true;
    // luces
    for (const l of this.flashes) if (l.intensity > 0) l.intensity = Math.max(0, l.intensity - (l.userData.decay || 100) * dt);
    // anillos
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { this.scene.remove(r.mesh); r.mesh.material.dispose(); this.rings.splice(i, 1); continue; }
      r.mesh.material.opacity = 1 - k;
      r.mesh.scale.setScalar(r.r * 2 * (1 + k * r.grow));
    }
  }
}
