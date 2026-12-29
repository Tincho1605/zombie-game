// Luces de la noche: focos, faros y hogueras se suman en una textura pequeña que ilumina la imagen final.
import * as THREE from 'three';
const MAX = 420, MAXB = 260;
export class Lamps {
  constructor() {
    this.scene = new THREE.Scene(); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.n = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.index = q.index; g.attributes.position = q.attributes.position;
    const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.a = at('iA'); this.b = at('iB');
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute vec4 iA,iB; varying vec2 p; varying vec4 c; void main(){ p = position.xz; c = iB; gl_Position = projectionMatrix*viewMatrix*vec4(iA.x+p.x*iA.z, 0., iA.y+p.y*iA.z, 1.); p = vec2(p.x*cos(iA.w)-p.y*sin(iA.w), p.x*sin(iA.w)+p.y*cos(iA.w)); }',
      fragmentShader: 'varying vec2 p; varying vec4 c; void main(){ float r = length(p), f = max(0., 1.-r); if (c.a > 0.) { float a = abs(atan(p.x, p.y)); f = f*(.35+.65*f)*smoothstep(c.a, c.a*.55, a)*smoothstep(0., .05, r)*1.5; } else f = f*f*(3.-2.*f); if (f < .002) discard; gl_FragColor = vec4(c.rgb*f, 1.); }' });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.scene.add(me);
    // bombillas: el punto que deslumbra, con su halo, en el sitio donde está la lámpara
    const h = this.hg = new THREE.InstancedBufferGeometry(), e = new THREE.PlaneGeometry(2, 2); h.index = e.index; h.attributes.position = e.attributes.position; h.instanceCount = 0; this.m = 0;
    const bt = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4); a.setUsage(THREE.DynamicDrawUsage); h.setAttribute(k, a); return a; }; this.c = bt('iA'); this.d = bt('iB');
    this.halos = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 iA,iB; varying vec2 p; varying vec3 c; void main(){ p = position.xy; c = iB.rgb; vec4 q = viewMatrix*vec4(iA.xyz,1.); q.xy += p*iA.w; q.z += .35; gl_Position = projectionMatrix*q; }',
      fragmentShader: 'varying vec2 p; varying vec3 c; void main(){ float r = length(p); if (r > 1.) discard; float n = smoothstep(.12,.05,r), h = pow(1.-r, 3.5); gl_FragColor = vec4(c*(n*2.6+h*.34)+vec3(n*.8), 0.); }' })); this.halos.frustumCulled = false; this.halos.renderOrder = 60; this.halos.visible = false;
  }
  begin() { this.n = this.m = 0; }
  /** Una bombilla en (x, y, z): s es el radio de su halo, en metros. */
  bombilla(x, y, z, s, k, col) { if (this.m >= MAXB) return; const i = this.m++ * 4, a = this.c.array, b = this.d.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = s; b[i] = col[0] * k; b[i + 1] = col[1] * k; b[i + 2] = col[2] * k; }
  sube() { this.hg.instanceCount = this.m; this.halos.visible = this.m > 0; if (this.m) for (const t of [this.c, this.d]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.m * 4); t.needsUpdate = true; } }
  /** Luz redonda si ang es 0; si no, un haz que sale de (x, z) hacia yaw con esa media apertura. */
  add(x, z, r, k, col, ang = 0, yaw = 0) { if (this.n >= MAX) return; const i = this.n++ * 4, a = this.a.array, b = this.b.array; a[i] = x; a[i + 1] = z; a[i + 2] = r; a[i + 3] = yaw; b[i] = col[0] * k; b[i + 1] = col[1] * k; b[i + 2] = col[2] * k; b[i + 3] = ang; }
  render(r, cam) { this.g.instanceCount = this.n; for (const t of [this.a, this.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; } r.setRenderTarget(this.rt); r.setClearColor(0x000000, 1); r.clear(); if (this.n) r.render(this.scene, cam); }
}
