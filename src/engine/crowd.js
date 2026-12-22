// Multitudes: cada tipo de personaje se dibuja en una llamada; la animación sale de texturas horneadas en Blender.
import * as THREE from 'three';
import { A } from './assets.js';

const VS_HEAD = `attribute vec4 iPos; attribute vec4 iAnim; attribute vec4 iTint; attribute vec4 vcol; uniform sampler2D tPos,tNor; varying vec4 vC; varying float vFl;
  vec3 rotY(vec3 p, float a){ float c=cos(a),s=sin(a); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }
  vec3 vatP(){ return mix(texelFetch(tPos,ivec2(gl_VertexID,int(iAnim.x)),0).xyz, texelFetch(tPos,ivec2(gl_VertexID,int(iAnim.y)),0).xyz, iAnim.z)*iAnim.w; }
  vec3 vatN(){ return normalize(mix(texelFetch(tNor,ivec2(gl_VertexID,int(iAnim.x)),0).xyz, texelFetch(tNor,ivec2(gl_VertexID,int(iAnim.y)),0).xyz, iAnim.z)*2.-1.); }\n`;

export class CrowdType {
  constructor(scene, name, max) {
    const c = this.c = A.char[name]; this.max = max; this.n = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setIndex(new THREE.BufferAttribute(c.idx, 1));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.V * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(c.V * 3), 3));
    g.setAttribute('vcol', new THREE.BufferAttribute(c.col, 4, true));
    const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.p = at('iPos'); this.a = at('iAnim'); this.t = at('iTint'); g.instanceCount = 0;
    const patch = (s, depth) => {
      s.uniforms.tPos = { value: c.pt }; s.uniforms.tNor = { value: c.nt };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS_HEAD).replace('#include <begin_vertex>', 'vC = vcol; vFl = iTint.w; vC.rgb = pow(vC.rgb, vec3(2.2)); vC.rgb *= mix(vec3(1.), iTint.rgb, .25+.75*step(.2,vC.a)); vec3 transformed = rotY(vatP(), iPos.w)+iPos.xyz;');
      if (!depth) {
        s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = rotY(vatN(), iPos.w);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC; varying float vFl;').replace('#include <map_fragment>', 'diffuseColor.rgb = vC.rgb*1.7;').replace('#include <opaque_fragment>', 'outgoingLight += vFl*vec3(.9,.25,.12); #include <opaque_fragment>'.replace(' #', '\n#'));
      }
    };
    const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = (s) => patch(s, false);
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (s) => patch(s, true);
    const me = this.m = new THREE.Mesh(g, m); me.customDepthMaterial = d; me.frustumCulled = false; me.castShadow = me.receiveShadow = true; scene.add(me);
  }
  begin() { this.n = 0; }
  push(x, y, z, yaw, an, scale, r, g, b, flash) {
    if (this.n >= this.max) return; const i = this.n++ * 4, P = this.p.array, Q = this.a.array, T = this.t.array;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = yaw; Q[i] = an.fa; Q[i + 1] = an.fb; Q[i + 2] = an.mix; Q[i + 3] = scale; T[i] = r; T[i + 1] = g; T[i + 2] = b; T[i + 3] = flash;
  }
  end() {
    this.g.instanceCount = this.n; this.m.visible = this.n > 0; if (!this.n) return;
    for (const a of [this.p, this.a, this.t]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}
/** Estado de animación con fundido corto entre clips. */
export class Anim {
  constructor(type, clip) { this.c = A.char[type].clips; this.fa = this.fb = this.mix = 0; this.clip = null; this.blend = 1; this.speed = 1; this.t = 0; this.play(clip, true); this.t = Math.random() * this.cur.dur; }
  play(name, force) { if (this.clip === name && !force) return; this.from = this.mix > 0.5 ? this.fb : this.fa; this.blend = this.clip ? 0 : 1; this.clip = name; this.cur = this.c[name] || this.c.idle; this.t = 0; }
  get done() { return this.t >= this.cur.dur; }
  step(dt) {
    const c = this.cur; this.t += dt * this.speed; let f;
    if (c.loop) { if (this.t > c.dur) this.t %= c.dur; f = this.t / c.dur * c.n; } else f = Math.min(c.n - 1, this.t / c.dur * (c.n - 1));
    const i = Math.floor(f) % c.n, j = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1);
    if (this.blend < 1) { this.blend += dt * 7; this.fa = this.from; this.fb = c.start + i; this.mix = Math.min(1, this.blend); } else { this.fa = c.start + i; this.fb = c.start + j; this.mix = f - Math.floor(f); }
  }
}
