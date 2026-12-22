// Luces de la noche: focos, faros y hogueras se suman en una textura pequeña que ilumina la imagen final.
import * as THREE from 'three';
const MAX = 420;
export class Lamps {
  constructor() {
    this.scene = new THREE.Scene(); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.n = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.index = q.index; g.attributes.position = q.attributes.position;
    const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.a = at('iA'); this.b = at('iB');
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute vec4 iA,iB; varying vec2 p; varying vec4 c; void main(){ p = position.xz; c = iB; gl_Position = projectionMatrix*viewMatrix*vec4(iA.x+p.x*iA.z, 0., iA.y+p.y*iA.z, 1.); p = vec2(p.x*cos(iA.w)-p.y*sin(iA.w), p.x*sin(iA.w)+p.y*cos(iA.w)); }',
      fragmentShader: 'varying vec2 p; varying vec4 c; void main(){ float r = length(p), f = max(0., 1.-r); if (c.a > 0.) { float a = abs(atan(p.x, p.y)); f = f*(.35+.65*f)*smoothstep(c.a, c.a*.55, a)*smoothstep(0., .05, r)*1.5; } else f = f*f*(3.-2.*f); if (f < .002) discard; gl_FragColor = vec4(c.rgb*f, 1.); }' });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.scene.add(me);
  }
  begin() { this.n = 0; }
  /** Luz redonda si ang es 0; si no, un haz que sale de (x, z) hacia yaw con esa media apertura. */
  add(x, z, r, k, col, ang = 0, yaw = 0) { if (this.n >= MAX) return; const i = this.n++ * 4, a = this.a.array, b = this.b.array; a[i] = x; a[i + 1] = z; a[i + 2] = r; a[i + 3] = yaw; b[i] = col[0] * k; b[i + 1] = col[1] * k; b[i + 2] = col[2] * k; b[i + 3] = ang; }
  render(r, cam) { this.g.instanceCount = this.n; for (const t of [this.a, this.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; } r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(); if (this.n) r.render(this.scene, cam); }
}
