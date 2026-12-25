// Bandada de cuervos: cruza la vista mientras se la oye, o levanta el vuelo cuando algo revienta cerca. Solo adorno: no toca la partida.
import * as THREE from 'three';
const N = 16, R = Math.random, O = new THREE.Object3D();
export class Aves {
  constructor(st) { this.st = st; this.t = -1; }
  monta() {
    // cuerpo fino y dos alas que baten: el vértice sabe si es ala (x lejos del centro) y cada pájaro lleva su compás
    const g = new THREE.BufferGeometry(), P = [], I = [], cu = [[0, 0.02, 0.42], [0.07, 0, 0.1], [0, 0.03, -0.18], [-0.07, 0, 0.1], [0.10, 0, -0.42], [-0.10, 0, -0.42]]; cu.forEach((v) => P.push(...v)); I.push(0, 1, 2, 0, 2, 3, 2, 4, 5);
    for (const s of [1, -1]) { const b = P.length / 3; P.push(s * 0.05, 0.01, 0.16, s * 0.05, 0.01, -0.12, s * 0.42, 0.01, 0.20, s * 0.40, 0.01, -0.13, s * 0.86, 0.01, 0.02, s * 0.74, 0.01, -0.16); I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.fase = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('fase', this.fase); this.u = { T: { value: 0 }, sombra: { value: 0 } };
    const mat = (sombra) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: sombra, depthWrite: !sombra, uniforms: { T: this.u.T, luz: this.luz ||= { value: new THREE.Color(1, 1, 1) } }, vertexShader: `attribute vec2 fase; uniform float T; varying float w; void main(){ vec3 p = position; float a = abs(p.x), f = T*fase.y+fase.x, pl = smoothstep(-.35,.25,sin(T*.9+fase.x*3.)), b = sin(f*6.2832)*mix(.25,1.,pl); w = a; float an = b*.95*smoothstep(.04,.4,a); p.y += sin(an)*a + (a>.5 ? sin(an+.5*cos(f*6.2832)*pl)*(a-.42)*.6 : 0.); p.x *= cos(an*.8); p.y -= b*.04; vec4 q = instanceMatrix*vec4(p,1.); ${sombra ? 'q.xz += vec2(1.17,-.56)*q.y; q.y = .12;' : ''} gl_Position = projectionMatrix*viewMatrix*q; }`, fragmentShader: sombra ? 'void main(){ gl_FragColor = vec4(0.,0.,0.,.34); }' : 'uniform vec3 luz; varying float w; void main(){ gl_FragColor = vec4(luz*mix(vec3(.030,.032,.040),vec3(.055,.058,.07),w),1.); }' });
    this.m = new THREE.InstancedMesh(g, mat(false), N); this.s = new THREE.InstancedMesh(g, mat(true), N); this.s.instanceMatrix = this.m.instanceMatrix; for (const m of [this.m, this.s]) { m.frustumCulled = false; m.visible = false; } this.s.renderOrder = 2;
  }
  /** lado: por dónde entran (-1 izquierda, 1 derecha). de: punto del que salen asustados. */
  suelta(lado = R() < 0.5 ? -1 : 1, de = null) {
    const st = this.st; if (this.t >= 0 || st.zoom > 100 || st.per) return false; if (!this.m) this.monta(); if (this.m.parent !== st.scene) { st.scene.add(this.m, this.s); } this.t = 0; const W = st.zoom * st.aspect + 5, T = st.target, u = Math.SQRT1_2, f = (R() - 0.5) * 0.9; // en pantalla, la derecha es (u, -u)
    const rx = u, rz = -u, ux = -u, uz = -u, off = (R() - 0.3) * st.zoom * 0.9; this.n = de ? 9 + (R() * 7 | 0) : 7 + (R() * 9 | 0); this.v = 10.5 + R() * 2.5; this.de = de; if (de) { this.x = de.x; this.z = de.z; const a = R() * 6.28; this.dx = Math.cos(a); this.dz = Math.sin(a); } else { this.x = T.x + rx * W * lado + ux * off; this.z = T.z + rz * W * lado + uz * off; const l = Math.hypot(1, f); this.dx = (-lado * rx + f * ux) / l; this.dz = (-lado * rz + f * uz) / l; } this.fin = de ? 9 : 2 * W / this.v + 2; this.lado = lado;
    this.A = Array.from({ length: this.n }, (_, i) => ({ a: (i % 2 ? 1 : -1) * (0.8 + R() * 1.6) * Math.ceil(i / 2) * 0.7, b: -Math.ceil(i / 2) * (0.7 + R() * 1.3) - R(), h: 9 + R() * 4, k: R() * 6.28, e: 0.9 + R() * 0.35, g: R() * 6.28, r: de ? R() * 0.5 : 0 })); this.A.forEach((_, i) => { this.fase.array[i * 2] = R() * 9; this.fase.array[i * 2 + 1] = 2.6 + R() * 1.1; }); this.fase.needsUpdate = true; this.m.count = this.s.count = this.n; this.m.visible = this.s.visible = true; return true;
  }
  /** Dónde va la bandada, para que se la oiga desde ahí. */
  get sitio() { return this.t < 0 ? null : { x: this.x, z: this.z }; }
  update(dt) {
    if (this.t < 0) return; this.t += dt; this.u.T.value += dt; const t = this.t, n = 1 - this.st.nite * 0.8; this.luz.value.setScalar(n); const sube = this.de ? Math.min(1, t / 2.2) : 1, v = this.v * (this.de ? Math.min(1, 0.25 + t * 0.5) : 1); this.x += this.dx * v * dt; this.z += this.dz * v * dt; const px = -this.dz, pz = this.dx, yaw = Math.atan2(this.dx, this.dz);
    this.A.forEach((q, i) => { const e = this.de ? Math.min(1, Math.max(0, t - q.r) / 2) : 1, s = 1 + (1 - e) * 0.4, o = Math.sin(t * 0.8 + q.k), X = this.x + (px * (q.a + o * 0.5) + this.dx * q.b) * s, Z = this.z + (pz * (q.a + o * 0.5) + this.dz * q.b) * s; O.position.set(X, (q.h + Math.sin(t * 1.1 + q.g) * 0.5) * (this.de ? 0.12 + 0.88 * e * sube : 1), Z); O.rotation.set((this.de && e < 1 ? -0.5 : 0) * (1 - e), yaw + o * 0.12, -Math.cos(t * 0.8 + q.k) * 0.25, 'YXZ'); O.scale.setScalar(q.e * 1.35); O.updateMatrix(); this.m.setMatrixAt(i, O.matrix); });
    this.m.instanceMatrix.needsUpdate = true; if (t > this.fin) { this.t = -1; this.m.visible = this.s.visible = false; }
  }
}
