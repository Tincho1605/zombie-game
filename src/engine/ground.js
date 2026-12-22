// Terreno: arena en mosaico + variación amplia + pintura de caminos y huellas; calcomanías persistentes.
import * as THREE from 'three';
import { A } from './assets.js';

export const SIZE = 640; const TILES = 5, T = SIZE / TILES;
/**
 * El mundo se pinta por zonas. Caminos, huellas y manchas se guardan como trazos; una textura general cubre todo a baja resolución
 * y cada zona cercana a la cámara se repinta con detalle completo cuando hace falta. Las zonas lejanas liberan su memoria.
 */
export class Ground {
  constructor(stage) {
    this.stage = stage; this.ops = []; this.res = stage.q === 'high' ? 1536 : stage.q === 'mid' ? 1280 : 768; this.keep = stage.q === 'low' ? 9 : 14; this.clock = 0;
    this.wide = this.paper(2048); this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.tiles = []; const geo = new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2);
    for (let j = 0; j < TILES; j++) for (let i = 0; i < TILES; i++) { const x = (i + 0.5) * T - SIZE / 2, z = (j + 0.5) * T - SIZE / 2, m = this.sand(this.wide.tex, SIZE, 0, 0), me = new THREE.Mesh(geo, m.mat); me.position.set(x, 0, z); me.receiveShadow = true; stage.scene.add(me); this.tiles.push({ x, z, m, me, tex: null, used: 0 }); }
    const out = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 1.9, SIZE * 1.9).rotateX(-Math.PI / 2), this.sand(this.black, SIZE, 0, 0).mat); out.position.y = -0.06; out.receiveShadow = true; stage.scene.add(out);
    this.decals = { crater: new Decals(stage.scene, A.tex.fx_crater, 2, 2, 700, 1), scorch: new Decals(stage.scene, A.tex.g_splats, 4, 2, 420, 2), blood: new Decals(stage.scene, A.tex.g_splats, 4, 2, stage.q === 'low' ? 700 : 1600, 3) };
  }
  paper(res) { const cv = document.createElement('canvas'); cv.width = cv.height = res; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, res, res); g.globalCompositeOperation = 'lighter'; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; tex.flipY = false; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; return { cv, g, tex }; }
  sand(tex, size, x, z) {
    const u = { tP: { value: tex }, uP: { value: new THREE.Vector3(size, x, z) } }, m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tS: { value: A.tex.g_sand }, tM: { value: A.tex.g_macro } }, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wp; uniform sampler2D tS,tM,tP; uniform vec3 uP;').replace('#include <map_fragment>', `
        vec3 mA = texture2D(tM, wp/118.).rgb, mB = texture2D(tM, wp.yx/37.+.3).rgb, mC = texture2D(tM, wp.yx/410.+.17).rgb;
        vec3 s1 = texture2D(tS, wp/11.).rgb, s2 = texture2D(tS, wp.yx/27.+.37).rgb;
        vec3 c = mix(s1, s2, smoothstep(.38,.62,mB.r)); float lum = dot(c, vec3(.33));
        c *= mix(vec3(.76,.70,.64), vec3(1.16,1.12,1.04), smoothstep(.2,.85,mA.r*.65+mB.g*.35));
        c = mix(c, c*vec3(1.02,.90,.76), smoothstep(.5,.78,mA.g)*.6);
        c = mix(c, c*vec3(1.03,.86,.70), smoothstep(.52,.7,mC.r)*.55); c *= .92+.18*smoothstep(.35,.7,mB.b);
        vec3 P = texture2D(tP, (wp-uP.yz)/uP.x+.5).rgb; float n = (lum-.33)*1.6+(mB.g-.5)*.5;
        float road = smoothstep(.12,.62,P.r+n*.5*step(.02,P.r)); c = mix(c, c*vec3(1.14,1.08,.98)+.012, road*.8);
        float dirt = smoothstep(.15,.75,P.g+n*.6*step(.02,P.g)); c = mix(c, c*vec3(.60,.50,.41), dirt);
        float trk = smoothstep(.10,.8,P.b); c *= 1.-trk*.46;
        float gry = dot(c,vec3(.33)); c = mix(vec3(gry), c, .80); diffuseColor.rgb = c*1.02;`);
    }; return { mat: m, u };
  }
  /** Repite los trazos que tocan una zona sobre un lienzo de resolución `res`. */
  paint(g, res, size, x, z) {
    const k = res / size, X = (v) => (v - x + size / 2) * k, Z = (v) => (v - z + size / 2) * k, h = size / 2;
    for (const o of this.ops) { if (o.x1 < x - h || o.x0 > x + h || o.z1 < z - h || o.z0 > z + h) continue;
      if (o.r) { const R = o.r * k, a = X(o.x), b = Z(o.z), f = g.createRadialGradient(a, b, 0, a, b, R); f.addColorStop(0, o.col); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(a - R, b - R, R * 2, R * 2); }
      else { g.strokeStyle = o.col; g.lineWidth = o.w * k; g.lineCap = g.lineJoin = 'round'; g.filter = o.blur * k > 0.6 ? `blur(${o.blur * k}px)` : 'none'; g.beginPath(); o.pts.forEach(([u, v], i) => (i ? g.lineTo(X(u), Z(v)) : g.moveTo(X(u), Z(v)))); g.stroke(); g.filter = 'none'; } }
  }
  stroke(pts, w, col, blur = 0) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const m = w + blur * 3; this.ops.push({ pts, w, col, blur, x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m }); }
  blob(x, z, r, col) { this.ops.push({ x, z, r, col, x0: x - r, x1: x + r, z0: z - r, z1: z + r }); }
  road(pts, w = 7, rnd = Math.random) {
    const P = smooth(pts, rnd); this.stroke(P, w, 'rgb(120,0,0)', 1.2); this.stroke(P, w * 0.7, 'rgb(90,0,0)', 0.6);
    for (let i = 0; i < 5; i++) { const o = (rnd() - 0.5) * w * 0.6; for (const s of [-0.85, 0.85]) this.stroke(offset(P, o + s, rnd), 0.26, `rgb(0,0,${50 + rnd() * 70 | 0})`, 0.05); }
    return P;
  }
  tracks(pts, rnd = Math.random, gap = 0.95) { const P = smooth(pts, rnd); for (const s of [-gap, gap]) this.stroke(offset(P, s, rnd, 0), 0.34, 'rgb(0,0,110)', 0.05); }
  flush() { const w = this.wide; this.paint(w.g, 2048, SIZE, 0, 0); w.tex.onUpdate = () => { w.cv.width = w.cv.height = 1; w.tex.onUpdate = null; }; w.tex.needsUpdate = true; }
  /** Prepara como mucho una zona por llamada, primero la más cercana al centro de la vista. */
  update(x, z, reach, all) {
    this.clock++; let best = null, bd = 1e9; const near = [];
    for (const t of this.tiles) { const d = Math.hypot(Math.max(0, Math.abs(t.x - x) - T / 2), Math.max(0, Math.abs(t.z - z) - T / 2)); if (d < reach) t.used = this.clock; if (!t.tex && d < reach + 26) { near.push([d, t]); if (d < bd) { bd = d; best = t; } } }
    for (const t of all ? near.map((n) => n[1]) : best ? [best] : []) { const p = this.paper(this.res); this.paint(p.g, this.res, T, t.x, t.z); p.tex.onUpdate = () => { p.cv.width = p.cv.height = 1; p.tex.onUpdate = null; }; t.tex = p.tex; t.used = this.clock; t.m.u.tP.value = p.tex; t.m.u.uP.value.set(T, t.x, t.z); }
    const live = this.tiles.filter((t) => t.tex); if (live.length > this.keep) { const o = live.sort((a, b) => a.used - b.used)[0]; if (o.used < this.clock) { o.tex.dispose(); o.tex = null; o.m.u.tP.value = this.wide.tex; o.m.u.uP.value.set(SIZE, 0, 0); } }
  }
  dispose() { for (const t of this.tiles) t.tex?.dispose(); this.wide.tex.dispose(); this.black.dispose(); }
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
