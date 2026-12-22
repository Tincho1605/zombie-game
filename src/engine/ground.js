// Terreno: arena en mosaico + variación amplia + pintura de caminos y huellas; calcomanías persistentes.
import * as THREE from 'three';
import { A } from './assets.js';

export const SIZE = 340;
export class Ground {
  constructor(stage) {
    const res = this.res = stage.q === 'high' ? 4096 : 2048, cv = document.createElement('canvas'); cv.width = cv.height = res;
    this.g = cv.getContext('2d'); this.k = res / SIZE; this.g.fillStyle = '#000'; this.g.fillRect(0, 0, res, res); this.g.globalCompositeOperation = 'lighter';
    const t = this.tex = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.flipY = false;
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tS: { value: A.tex.g_sand }, tM: { value: A.tex.g_macro }, tP: { value: t } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wp; uniform sampler2D tS,tM,tP;').replace('#include <map_fragment>', `
        vec3 mA = texture2D(tM, wp/118.).rgb, mB = texture2D(tM, wp.yx/37.+.3).rgb;
        vec3 s1 = texture2D(tS, wp/11.).rgb, s2 = texture2D(tS, wp.yx/27.+.37).rgb;
        vec3 c = mix(s1, s2, smoothstep(.38,.62,mB.r)); float lum = dot(c, vec3(.33));
        c *= mix(vec3(.76,.70,.64), vec3(1.16,1.12,1.04), smoothstep(.2,.85,mA.r*.65+mB.g*.35));
        c = mix(c, c*vec3(1.02,.90,.76), smoothstep(.5,.78,mA.g)*.6);
        c *= .92+.18*smoothstep(.35,.7,mB.b);
        vec3 P = texture2D(tP, wp/${SIZE.toFixed(1)}+.5).rgb; float n = (lum-.33)*1.6+(mB.g-.5)*.5;
        float road = smoothstep(.12,.62,P.r+n*.5*step(.02,P.r)); c = mix(c, c*vec3(1.14,1.08,.98)+.012, road*.8);
        float dirt = smoothstep(.15,.75,P.g+n*.6*step(.02,P.g)); c = mix(c, c*vec3(.60,.50,.41), dirt);
        float trk = smoothstep(.10,.8,P.b); c *= 1.-trk*.46;
        float gry = dot(c,vec3(.33)); c = mix(vec3(gry), c, .80); diffuseColor.rgb = c*1.02;`);
    };
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 2.2, SIZE * 2.2).rotateX(-Math.PI / 2), m); pl.receiveShadow = true; stage.scene.add(pl);
    this.decals = { crater: new Decals(stage.scene, A.tex.fx_crater, 2, 2, 420, 1), scorch: new Decals(stage.scene, A.tex.g_splats, 4, 2, 260, 2), blood: new Decals(stage.scene, A.tex.g_splats, 4, 2, stage.q === 'low' ? 500 : 1100, 3) };
  }
  p(x) { return (x / SIZE + 0.5) * this.res; }
  /** Trazo suave en un canal (r: camino, g: tierra removida, b: rodada). */
  stroke(pts, w, col, blur = 0) {
    const g = this.g; g.strokeStyle = col; g.lineWidth = w * this.k; g.lineCap = g.lineJoin = 'round'; g.filter = blur ? `blur(${blur * this.k}px)` : 'none';
    g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(this.p(x), this.p(z)) : g.moveTo(this.p(x), this.p(z)))); g.stroke(); g.filter = 'none';
  }
  blob(x, z, r, col) { const g = this.g, R = r * this.k, X = this.p(x), Y = this.p(z), f = g.createRadialGradient(X, Y, 0, X, Y, R); f.addColorStop(0, col); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(X - R, Y - R, R * 2, R * 2); }
  road(pts, w = 7, rnd = Math.random) {
    const P = smooth(pts, rnd); this.stroke(P, w, 'rgb(120,0,0)', 1.2); this.stroke(P, w * 0.7, 'rgb(90,0,0)', 0.6);
    for (let i = 0; i < 5; i++) { const o = (rnd() - 0.5) * w * 0.6; for (const s of [-0.85, 0.85]) this.stroke(offset(P, o + s, rnd), 0.26, `rgb(0,0,${50 + rnd() * 70 | 0})`, 0.05); }
  }
  tracks(pts, rnd = Math.random, gap = 0.95) { const P = smooth(pts, rnd); for (const s of [-gap, gap]) this.stroke(offset(P, s, rnd, 0), 0.34, 'rgb(0,0,110)', 0.05); }
  flush() { this.tex.needsUpdate = true; }
  crater(x, z, r) { this.decals.crater.add(x, z, r * 2.15, 0, Math.random() * 4 | 0, 1); }
  scorch(x, z, r, a = 0.8) { this.decals.scorch.add(x, z, r * 2, Math.random() * 6.28, 4 + (Math.random() * 4 | 0), a); }
  blood(x, z, r, a = 0.85) { this.decals.blood.add(x, z, r * 2, Math.random() * 6.28, Math.random() * 4 | 0, a); }
}
function smooth(p, rnd) {
  const v = p.map(([x, z]) => new THREE.Vector3(x, 0, z)), c = new THREE.CatmullRomCurve3(v, false, 'centripetal'), n = Math.ceil(c.getLength() / 3);
  return c.getPoints(n).map((q) => [q.x + (rnd() - 0.5) * 0.25, q.z + (rnd() - 0.5) * 0.25]);
}
function offset(P, o, rnd, w = 0.35) {
  let j = 0; return P.map(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; j = j * 0.9 + (rnd() - 0.5) * w; return [x - dz / l * (o + j), z + dx / l * (o + j)]; });
}

class Decals {
  constructor(scene, map, cols, rows, max, order) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.attributes.normal = q.attributes.normal;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = 0; this.max = max; this.i = 0; this.g = g;
    const m = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA,iB; varying float vA;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvA = iB.z; vMapUv = vec2((mod(iB.y,${cols}.)+uv.x)/${cols}., 1.-(floor(iB.y/${cols}.)+1.-uv.y)/${rows}.);`)
        .replace('#include <begin_vertex>', 'float ca=cos(iB.x),sa=sin(iB.x); vec3 transformed = vec3(position.x*ca-position.z*sa,0.,position.x*sa+position.z*ca)*iA.z+vec3(iA.x,.02+iA.w,iA.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vA; diffuseColor.rgb *= 1.12;');
    };
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = order; me.receiveShadow = true; scene.add(me);
  }
  add(x, z, s, rot, frame, alpha) { const i = this.i % this.max; this.i++; this.a.setXYZW(i, x, z, s, (i % 13) * 0.0012); this.b.setXYZW(i, rot, frame, alpha, 0); this.a.needsUpdate = this.b.needsUpdate = true; this.g.instanceCount = Math.min(this.i, this.max); }
}
