// Efectos: secuencias renderizadas en Blender, trazadoras, cascotes, humo y sombra de las columnas.
import * as THREE from 'three';
import { A, Pool } from './assets.js';
import { AMB, CAM, SUN } from './scene.js';

const RIGHT = new THREE.Vector3(1, 0, -1).normalize(), UP = new THREE.Vector3().crossVectors(CAM, RIGHT).normalize();
const V3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;

/** El humo rebaja el canal alfa de la imagen para que la oclusión de lo que tapa no se vea a través de él. */
const VEIL = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
/** Capa de carteles animados que comparten atlas. */
class Layer {
  constructor(scene, map, cols, rows, max, order, additive = false) {
    this.max = max; this.items = []; const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.a = at('iA'); this.b = at('iB'); this.c = at('iC');
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...(additive ? { blending: THREE.AdditiveBlending } : VEIL), uniforms: { t: { value: map }, amb: AMB },
      vertexShader: `attribute vec4 iA,iB,iC; varying vec2 u0,u1,q; varying float m; varying vec4 c;
        vec2 fr(float f){ return vec2((mod(f,${cols}.)+uv.x)/${cols}., 1.-(floor(f/${cols}.)+1.-uv.y)/${rows}.); }
        void main(){ float f = floor(iB.z); u0 = fr(f); u1 = fr(f+1.); m = iB.z-f; q = uv; c = iC; float a = iB.w; vec2 p = vec2(position.x*cos(a)-position.y*sin(a), position.x*sin(a)+position.y*cos(a))*iB.xy;
          vec3 w = iA.xyz+${V3(RIGHT)}*p.x+${V3(UP)}*p.y+${V3(CAM)}*iA.w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform sampler2D t; uniform vec3 amb; varying vec2 u0,u1,q; varying float m; varying vec4 c;
        void main(){ vec4 s = mix(texture2D(t,u0),texture2D(t,u1),m); float a = s.a; s.rgb /= max(1., .0001+1.); vec3 k = s.rgb*c.rgb*vec3(1.16,1.05,.92);
          float hot = smoothstep(.72,1.,max(s.r,s.g))*step(s.b+.12,s.r); k *= mix(amb, vec3(1.), max(hot, smoothstep(1.3,1.5,c.r)))*(1.15+hot*2.6); float al = a*smoothstep(0.,1.,c.a*1.9-(1.-a)*.9)*min(1.,c.a*1.6); al *= smoothstep(0.,.05,q.y)*smoothstep(0.,.03,q.x)*smoothstep(1.,.97,q.x); if(al<.004) discard; gl_FragColor = vec4(k,al); }` });
    const me = this.m = new THREE.Mesh(g, this.mat); me.frustumCulled = false; me.renderOrder = order; scene.add(me);
  }
  add(o) { if (this.items.length >= this.max) this.items.shift(); this.items.push(o); return o; }
  update(dt) {
    const I = this.items; let n = 0;
    for (let i = 0; i < I.length; i++) { const o = I[i]; o.t += dt; if (o.t >= o.life) continue; if (o.vx || o.vy || o.vz) { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const d = Math.exp(-dt * (o.drag || 0)); o.vx *= d; o.vy *= d; o.vz *= d; } I[n++] = o; }
    I.length = n; I.sort((p, q) => (p.x + p.z) - (q.x + q.z)); const a = this.a.array, b = this.b.array, c = this.c.array;
    for (let i = 0; i < n; i++) {
      const o = I[i], k = o.t / o.life, j = i * 4, s = o.s0 + (o.s1 - o.s0) * Math.sqrt(k); a[j] = o.x; a[j + 1] = o.y; a[j + 2] = o.z; a[j + 3] = o.push ?? s * 0.6; b[j] = s * (o.w || 1); b[j + 1] = s;
      b[j + 2] = o.loop ? (o.f0 + o.t * o.fps) % (o.n - 1) : Math.min(o.n - 1.001, (o.ease ? o.ease(k) : k) * (o.n - 1)); b[j + 3] = o.rot || 0; c[j] = o.r; c[j + 1] = o.g; c[j + 2] = o.b; c[j + 3] = o.al * (k < o.fin ? k / o.fin : 1) * (k > o.fout ? 1 - (k - o.fout) / (1 - o.fout) : 1);
    }
    this.g.instanceCount = n; this.m.visible = n > 0; for (const t of [this.a, this.b, this.c]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
  }
}
const base = { t: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, al: 1, fin: 0, fout: 0.6 };

export class FX {
  constructor(stage, ground) {
    const s = this.scene = stage.scene; this.stage = stage; this.ground = ground;
    this.big = new Layer(s, A.tex.fx_big, 8, 6, 10, 12); this.mid = new Layer(s, A.tex.fx_mid, 5, 5, 70, 11); this.puffs = new Layer(s, A.tex.fx_puff, 4, 4, stage.q === 'low' ? 260 : 620, 10); this.fires = new Layer(s, A.tex.fx_fire, 8, 3, 170, 9);
    // trazadoras
    const g = this.tg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; const at = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(300 * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.t0 = at('p0', 3); this.t1 = at('p1', 3); this.tc = at('cw', 4); this.tr = [];
    const tm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: `attribute vec3 p0,p1; attribute vec4 cw; varying vec3 c; varying vec2 q; void main(){ q = position.xy; c = cw.rgb; vec3 d = p1-p0; vec3 s = normalize(cross(d,${V3(CAM)})); vec3 w = mix(p0,p1,position.x+.5)+s*position.y*cw.w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'varying vec3 c; varying vec2 q; void main(){ float a = (1.-abs(q.y)*2.)*smoothstep(-.5,.4,q.x); gl_FragColor = vec4(mix(c*3.2,vec3(4.,3.4,2.2),a*a*.6),min(1.,a*1.5)); }' });
    const tme = this.tm = new THREE.Mesh(g, tm); tme.frustumCulled = false; tme.renderOrder = 13; s.add(tme);
    // cascotes
    this.chunks = new Pool(s, 'chunk', 220); for (let i = 0; i < 220; i++) this.chunks.hide(this.chunks.m.count++); this.ch = Array.from({ length: 220 }, () => ({ on: false })); this.ci = 0;
    // sombra proyectada por la columna de humo
    this.shadowMat = (tex) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex }, f: { value: 0 }, a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D t; uniform float f,a; varying vec2 u; void main(){ float i = floor(f); vec2 k = vec2((mod(i,8.)+u.x)/8., 1.-(floor(i/8.)+1.-u.y)/6.); float s = 0.; for(int x=-2;x<3;x++) for(int y=-2;y<3;y++) s += textureLod(t,k+vec2(x,y)*.0016,2.).a; s /= 25.; gl_FragColor = vec4(.085,.055,.035,s*a*.66); }' });
    this.shadows = [];
    this.emit = [];   // focos persistentes: incendios y humo
    this.wind = new THREE.Vector3(0.9, 0, -0.35);
  }
  puff(x, y, z, o = {}) { return this.puffs.add({ ...base, x, y, z, life: 1.6, s0: 1, s1: 3, n: 12, rot: Math.random() * 0.8 - 0.4, w: Math.random() < 0.5 ? -1 : 1, fout: 0.25, ...o }); }
  dust(x, z, n = 1, s = 1) { for (let i = 0; i < n; i++) this.puff(x + (Math.random() - 0.5) * s * 2, 0.4 * s, z + (Math.random() - 0.5) * s * 2, { r: 0.98, g: 0.78, b: 0.52, al: 0.5, s0: 0.7 * s, s1: 2.6 * s, life: 0.9 + Math.random() * 0.7, vx: (Math.random() - 0.5) * 2 * s, vz: (Math.random() - 0.5) * 2 * s, vy: 0.5 * s, drag: 2 }); }
  bloodHit(x, y, z, k = 1) { this.puff(x, y, z, { r: 0.62, g: 0.07, b: 0.045, al: 0.8, s0: 0.35 * k, s1: 1.15 * k, life: 0.32, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, vy: 1.2, fout: 0.1 }); }
  /** Chorro de sangre al arrancar un miembro. */
  gush(x, y, z, vx, vz, k = 1) { for (let i = 0; i < 4; i++) this.puff(x, y, z, { r: 0.46, g: 0.03, b: 0.02, al: 0.95, s0: 0.22 * k, s1: (0.7 + Math.random() * 0.7) * k, life: 0.4 + Math.random() * 0.3, vx: vx * 0.4 + (Math.random() - 0.5) * 5, vz: vz * 0.4 + (Math.random() - 0.5) * 5, vy: 1.5 + Math.random() * 3.5, drag: 1.6, fout: 0.1 }); }
  drip(x, y, z, k = 1) { this.puff(x, y, z, { r: 0.42, g: 0.03, b: 0.02, al: 0.85, s0: 0.24 * k, s1: 0.42 * k, life: 0.34, vy: -1.5, fout: 0.1 }); }
  /** Tierra que salta por los aires. */
  dirt(x, z, k = 1) { const n = Math.ceil(3 * k); for (let i = 0; i < n; i++) this.puff(x + (Math.random() - 0.5) * k, 0.3 * k, z + (Math.random() - 0.5) * k, { r: 0.50, g: 0.36, b: 0.23, al: 0.85, s0: 0.6 * k ** 0.6, s1: 2.1 * k ** 0.7, life: 0.7 + Math.random() * 0.6, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, vy: 1.2 + Math.random() * 2.4 * k ** 0.4, drag: 2 }); if (k > 0.7) for (let i = 0; i < Math.min(9, 2 * k); i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; this.chunk(x, 0.2, z, 0.07 + Math.random() * 0.12 * k ** 0.5, Math.cos(a) * v, 4 + Math.random() * 4 * k ** 0.4, Math.sin(a) * v); } }
  smokeTrail(x, y, z, s = 1, c = 0.92) { this.puff(x, y, z, { r: c, g: c, b: c, al: 0.75, s0: 0.8 * s, s1: 2.7 * s, life: 1.5 + Math.random() * 0.9, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, vy: 0.3, drag: 1 }); }
  tracer(a, b, col = [1, 0.7, 0.28], w = 0.13, len = 5) { if (this.tr.length < 300) { const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); this.tr.push({ a, b, d, t: 0, v: 125, col, w, len }); } }
  muzzle(x, y, z, s = 1) { this.fires.add({ ...base, x, y, z, life: 0.055, s0: 1.1 * s, s1: 1.4 * s, w: 0.62, n: 24, loop: true, f0: Math.random() * 20, fps: 30, rot: Math.random() * 6.28, fout: 0.95, push: 0.5, r: 1.6, g: 1.5, b: 1.2 }); }
  flame(x, y, z, o = {}) { return this.fires.add({ ...base, x, y, z, life: 0.5, s0: 1, s1: 2.6, w: 0.64, n: 24, loop: true, f0: Math.random() * 20, fps: 26, fout: 0.5, ...o }); }
  chunk(x, y, z, s, vx, vy, vz) { const i = this.ci++ % 220, c = this.ch[i]; Object.assign(c, { on: true, rest: false, x, y, z, s, vx, vy, vz, rx: Math.random() * 6, ry: Math.random() * 6, w: (Math.random() - 0.5) * 14, life: 9 }); }
  debris(x, z, n, k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (3 + Math.random() * 9) * k; this.chunk(x, 0.6, z, (0.12 + Math.random() * 0.34) * k, Math.cos(a) * v, (7 + Math.random() * 11) * k, Math.sin(a) * v); } }
  small(x, y, z, s = 1) { this.mid.add({ ...base, x, y: y + 3.2 * s, z, life: 1.2, s0: 10 * s, s1: 10 * s, n: 19, fout: 0.45, push: 6 * s, w: Math.random() < 0.5 ? -1 : 1, ease: (k) => k ** 0.8 }); this.stage.flash(x, 3, z, 260 * s, 0.18); }
  medium(x, z, s = 1) {
    this.mid.add({ ...base, x, y: 5.4 * s, z, life: 2.7, s0: 17 * s, s1: 17 * s, n: 19, fout: 0.5, push: 8 * s, w: Math.random() < 0.5 ? -1 : 1, ease: (k) => Math.min(1, k * 1.25) ** 0.85 });
    this.debris(x, z, 9 * s | 0, 0.8 * s); this.stage.flash(x, 4, z, 900 * s, 0.28); for (let i = 0; i < 3; i++) this.emit.push({ x: x + (Math.random() - 0.5) * 2 * s, y: 0.3, z: z + (Math.random() - 0.5) * 2 * s, t: 5 + Math.random() * 7, cd: 0, rate: 0.35, kind: 'smoke', s: 0.8 * s, c: 0.3 });
  }
  huge(x, z, s = 1) {
    const life = 13; this.big.add({ ...base, x, y: 27 * s, z, life, s0: 70 * s, s1: 70 * s, w: 0.75, n: 40, fout: 0.72, push: 34 * s, ease: (k) => Math.min(1, (k * life / 7.6)) ** 0.645 });
    const L = 70 * s * 1.28, W = 52 * s, g = new THREE.PlaneGeometry(W, L), dir = new THREE.Vector3(-SUN.x, 0, -SUN.z).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const P = g.attributes.position, off = L * 0.114; for (let i = 0; i < 4; i++) { const px = P.getX(i), py = P.getY(i) + L / 2 - off; P.setXYZ(i, side.x * px + dir.x * py, 0.05, side.z * px + dir.z * py); }
    const m = this.shadowMat(A.tex.fx_big); m.side = THREE.DoubleSide; const me = new THREE.Mesh(g, m); me.position.set(x, 0, z); me.renderOrder = 5; me.frustumCulled = false; this.scene.add(me); this.shadows.push({ me, t: 0, life });
    this.debris(x, z, 90, 1.9 * s); this.stage.flash(x, 14, z, 26000 * s, 1.6, 0xffb060, 190); this.stage.final.uniforms.flash.value = Math.min(1.3, 0.35 + 0.95 * s);
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28, v = 34 * s; this.puff(x + Math.cos(a) * 6 * s, 1.2, z + Math.sin(a) * 6 * s, { r: 1, g: 0.80, b: 0.56, al: 0.55, s0: 4 * s, s1: 12 * s, life: 2.6 + Math.random(), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.6, drag: 1.7, fout: 0.1 }); }
    for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, d = Math.random() * 11 * s; this.emit.push({ x: x + Math.cos(a) * d, y: 0.2, z: z + Math.sin(a) * d, t: 12 + Math.random() * 16, cd: 0, rate: i < 3 ? 0.09 : 0.3, kind: i < 3 ? 'fire' : 'smoke', s: 1.7, c: 0.28 }); }
  }
  collapse(x, z, w, d, h) {
    for (let i = 0; i < 70; i++) { const px = x + (Math.random() - 0.5) * w, pz = z + (Math.random() - 0.5) * d, a = Math.atan2(pz - z, px - x), v = 3 + Math.random() * 8; this.puff(px, Math.random() * h * 0.7, pz, { r: 0.95, g: 0.82, b: 0.64, al: 0.8, s0: 3, s1: 9 + Math.random() * 6, life: 3 + Math.random() * 4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: -1 + Math.random() * 3, drag: 1.1, fout: 0.25 }); }
    for (let i = 0; i < 46; i++) this.chunk(x + (Math.random() - 0.5) * w, Math.random() * h, z + (Math.random() - 0.5) * d, 0.3 + Math.random() * 0.9, (Math.random() - 0.5) * 11, Math.random() * 6, (Math.random() - 0.5) * 11);
  }
  burn(x, z, t = 20, s = 1, y = 0.1) { const e = { x, y, z, t, cd: 0, rate: 0.09, kind: 'fire', s, c: 0.22 }; this.emit.push(e); return e; }
  update(dt) {
    const E = this.emit; let n = 0;
    for (const e of E) {
      e.t -= dt; if (e.t <= 0) continue; E[n++] = e; e.cd -= dt; if (e.cd > 0) continue; e.cd = e.rate * (0.7 + Math.random() * 0.6); const k = Math.min(1, e.t / 5), j = e.s * 0.7;
      if (e.kind === 'fire') { this.flame(e.x + (Math.random() - 0.5) * j, e.y + 1.1 * e.s, e.z + (Math.random() - 0.5) * j, { s0: 1.7 * e.s * k, s1: 2.6 * e.s * k, life: 0.55, vy: 1.4 }); if (Math.random() < 0.3) this.puff(e.x, e.y + 2.6 * e.s, e.z, { r: e.c, g: e.c * 0.95, b: e.c * 0.9, al: 0.7 * k, s0: 1.2 * e.s, s1: 5 * e.s, life: 3.2, vx: this.wind.x, vz: this.wind.z, vy: 3, drag: 0.2 }); }
      else this.puff(e.x + (Math.random() - 0.5) * j, e.y + 0.4, e.z + (Math.random() - 0.5) * j, { r: e.c * 1.25, g: e.c * 1.12, b: e.c, al: 0.55 * k, s0: 0.8 * e.s, s1: 3.4 * e.s, life: 2.8, vx: this.wind.x, vz: this.wind.z, vy: 1.8, drag: 0.2 });
    }
    E.length = n; for (const l of [this.big, this.mid, this.puffs, this.fires]) l.update(dt);
    let m = 0; const T = this.tr; for (const t of T) { t.t += dt * t.v; if (t.t - t.len < t.d) T[m++] = t; } T.length = m;
    T.forEach((t, i) => { const a = Math.max(0, Math.min(1, (t.t - t.len) / t.d)), b = Math.min(1, t.t / t.d), L = (k) => [t.a.x + (t.b.x - t.a.x) * k, t.a.y + (t.b.y - t.a.y) * k, t.a.z + (t.b.z - t.a.z) * k]; this.t0.setXYZ(i, ...L(a)); this.t1.setXYZ(i, ...L(b)); this.tc.setXYZW(i, ...t.col, t.w); });
    this.tg.instanceCount = m; this.tm.visible = m > 0; for (const a of [this.t0, this.t1, this.tc]) a.needsUpdate = true;
    this.ch.forEach((c, i) => {
      if (!c.on) return; c.life -= dt; if (c.life <= 0) { c.on = false; this.chunks.hide(i); return; }
      if (!c.rest) { c.vy -= 24 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.w * dt; if (c.y < c.s * 0.2 && c.vy < 0) { c.y = c.s * 0.2; if (c.vy < -6) { c.vy *= -0.32; c.vx *= 0.5; c.vz *= 0.5; c.w *= 0.5; } else c.rest = true; } } else if (c.life < 1) c.y -= dt * 0.5;
      this.chunks.set(i, c.x, c.y, c.z, c.ry, c.s, c.rx);
    });
    this.shadows = this.shadows.filter((s) => { s.t += dt; const k = s.t / s.life, u = s.me.material.uniforms; u.f.value = Math.min(1, s.t / 7.6) ** 0.645 * 39; u.a.value = Math.min(1, s.t * 1.2) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); if (k >= 1) { this.scene.remove(s.me); s.me.geometry.dispose(); s.me.material.dispose(); return false; } return true; });
  }
}
