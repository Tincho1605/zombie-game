// Terreno: arena en mosaico + variación amplia + pintura de caminos y huellas; calcomanías persistentes.
import * as THREE from 'three'; import { VE } from './vejez.js';
import { A } from './assets.js'; import { relief } from './relief.js'; import { granoSuelo } from './grano.js'; import { biomePixels, biomeAt, GRID } from '../game/biomes.js'; import { HALF, N as NC } from '../game/nav.js'; import { Huellas, HUE } from './huellas.js';

export const SIZE = 3200; const TILES = 25, T = SIZE / TILES, W2 = (HALF * 2).toFixed(1);
/**
 * El mundo se pinta por zonas. Caminos, huellas y manchas se guardan como trazos; una textura general cubre todo a baja resolución
 * y cada zona cercana a la cámara se repinta con detalle completo cuando hace falta. Las zonas lejanas liberan su memoria.
 */
export class Ground {
  constructor(stage) {
    this.stage = stage; stage.mio(this); this.huellas = new Huellas(stage); /* celdas excavadas: el suelo no se dibuja y se ve la zanja */ this.hoyos = new Uint8Array(NC * NC); const ht = this.tHoyo = new THREE.DataTexture(this.hoyos, NC, NC, THREE.RedFormat); ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.unpackAlignment = 1; ht.needsUpdate = true; this.huellas.u.tHoyo = { value: ht }; this.ops = []; this.res = stage.q === 'high' ? 1536 : stage.q === 'mid' ? 1280 : 768; this.keep = stage.q === 'low' ? 9 : 14; this.clock = 0;
    this.wres = stage.q === 'low' ? 2048 : 4096; this.wide = this.paper(this.wres); const bt = this.bio = new THREE.DataTexture(biomePixels(), GRID, GRID); bt.minFilter = bt.magFilter = THREE.LinearFilter; bt.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.tiles = []; this.has = new Set(); this.tgeo = new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2);
    // plancha que se ve más allá de las zonas. Va en trozos: con dos triángulos de kilómetros, a ras de suelo se perdía precisión y tapaba la arena en blanco
    const out = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 1.5, SIZE * 1.5, 48, 48).rotateX(-Math.PI / 2), this.sand(this.black, SIZE, 0, 0, true).mat); out.position.y = -0.06; out.renderOrder = -1; out.material.polygonOffset = true; out.material.polygonOffsetFactor = 1; out.material.polygonOffsetUnits = 4; out.receiveShadow = true; stage.scene.add(out);
    // desde lo alto basta una sola plancha con la textura general: una llamada en vez de cientos
    const todo = this.todo = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE, 25, 25).rotateX(-Math.PI / 2), this.sand(this.wide.tex, SIZE, 0, 0, true).mat); todo.receiveShadow = true; todo.frustumCulled = false; todo.visible = false; stage.scene.add(todo);
    this.decals = { crater: new Decals(stage.scene, A.tex.fx_crater, 2, 2, 700, 1, ht), scorch: new Decals(stage.scene, A.tex.g_splats, 4, 2, 420, 2, ht), ejecta: new Decals(stage.scene, A.tex.fx_ejecta, 2, 2, 60, 0.5, ht), blood: new Decals(stage.scene, A.tex.g_splats, 4, 2, stage.q === 'low' ? 700 : 1600, 3, ht) };
  }
  hoyo(i, v) { if (this.hoyos[i] === v) return; this.hoyos[i] = v; this.tHoyo.needsUpdate = true; }
  /** Crea las zonas del suelo que hacen falta alrededor de un punto; el resto del mundo no existe todavía para la GPU. */
  cover(x, z, r) {
    const c = (v) => Math.max(0, Math.min(TILES - 1, Math.floor((v + SIZE / 2) / T))); for (let j = c(z - r); j <= c(z + r); j++) for (let i = c(x - r); i <= c(x + r); i++) { const k = j * TILES + i; if (this.has.has(k)) continue; this.has.add(k); const X = (i + 0.5) * T - SIZE / 2, Z = (j + 0.5) * T - SIZE / 2, m = this.sand(this.wide.tex, SIZE, 0, 0), me = new THREE.Mesh(this.tgeo, m.mat); me.position.set(X, 0, Z); me.visible = !this.todo.visible; me.receiveShadow = true; this.stage.scene.add(me); this.tiles.push({ x: X, z: Z, m, me, tex: null, used: 0 }); }
  }
  paper(res) { const cv = document.createElement('canvas'); cv.width = cv.height = res; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, res, res); g.globalCompositeOperation = 'lighter'; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; tex.flipY = false; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; return { cv, g, tex }; }
  /** Material del suelo. `alto`: el de la plancha que se ve desde muy arriba; ahí el dibujo de cada textura solo sería una trama repetida, así que cuentan las manchas grandes y unas lomas suaves. */
  sand(tex, size, x, z, alto = false) {
    const u = { tP: { value: tex }, uP: { value: new THREE.Vector3(size, x, z) } }, m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tS: { value: A.tex.g_sand }, tM: { value: A.tex.g_macro }, tSn: { value: A.tex.g_snow }, tJ: { value: A.tex.g_jungle }, tV: { value: A.tex.g_valley }, tB: { value: this.bio }, uRel: this.stage.relief }, this.huellas.u, VE, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wp; uniform sampler2D tS,tM,tP,tSn,tJ,tV,tB; uniform vec3 uP; uniform float uRel, uVe;\n#define BI ' + (alto ? ',3.2' : '') + '\n' + HUE).replace('#include <map_fragment>', `
        hoyo(wp); vec3 mA = texture2D(tM, wp/118.).rgb, mB = texture2D(tM, wp.yx/37.+.3).rgb, mC = texture2D(tM, wp.yx/410.+.17).rgb;
        vec3 s1 = texture2D(tS, wp/11. BI).rgb, s2 = texture2D(tS, wp.yx/27.+.37 BI).rgb;
        vec3 c = mix(s1, s2, smoothstep(.38,.62,mB.r)); float lum = dot(c, vec3(.33));
        c *= mix(vec3(.76,.70,.64), vec3(1.16,1.12,1.04), smoothstep(.2,.85,mA.r*.65+mB.g*.35));
        c = mix(c, c*vec3(1.02,.90,.76), smoothstep(.5,.78,mA.g)*.6);
        c = mix(c, c*vec3(1.03,.86,.70), smoothstep(.52,.7,mC.r)*.55); c *= .92+.18*smoothstep(.35,.7,mB.b);
        vec3 W = texture2D(tB, (wp+(mB.rg-.5)*46.+(s1.rg-.3)*8.)/${W2}+.5).rgb; float U = smoothstep(.34,.66,texture2D(tB, (wp+(mB.rg-.5)*24.)/${W2}+.5).a); W = smoothstep(.34,.66,W); vec3 dry = c; float wg = min(1.,W.g+W.b);
        if (W.r > .001) { vec3 q = mix(texture2D(tSn, wp/15. BI).rgb, texture2D(tSn, wp.yx/41.+.2 BI).rgb, .42); q *= mix(vec3(.80,.85,.95), vec3(1.02), smoothstep(.25,.75,mA.r*.6+mB.g*.4)); c = mix(c, q, W.r); }
        if (W.g > .001) { vec3 q = mix(texture2D(tJ, wp/13. BI).rgb, texture2D(tJ, wp.yx/33.+.4 BI).rgb, smoothstep(.35,.65,mB.r)); c = mix(c, q*mix(.62,1.25,smoothstep(.2,.8,mA.g)), W.g); }
        if (W.b > .001) { vec3 q = mix(texture2D(tV, wp/14. BI).rgb, texture2D(tV, wp.yx/37.+.4 BI).rgb, smoothstep(.35,.65,mB.r)); q = mix(q, q*vec3(1.25,1.08,.62), smoothstep(.5,.75,mC.r)); c = mix(c, q*mix(.72,1.2,smoothstep(.2,.8,mA.r)), W.b); }
        if (U > .001) { float d1 = dot(texture2D(tS, wp/6. BI).rgb, vec3(.33)); vec3 q = mix(vec3(.225,.215,.20), vec3(.315,.30,.275), smoothstep(.25,.75,mA.r*.5+mB.g*.5))*(.62+d1*1.15); q = mix(q, vec3(.19,.20,.13)*(.7+d1), smoothstep(.58,.74,mB.r)*.7); c = mix(c, q, U); dry = mix(dry, q, U); }
        vec3 P = texture2D(tP, (wp-uP.yz)/uP.x+.5).rgb; float n = (lum-.33)*1.6+(mB.g-.5)*.5;
        float road = smoothstep(.12,.62,P.r+n*.5*step(.02,P.r)); c = mix(c, dry*mix(vec3(.92,.88,.84), vec3(.62,.55,.46), W.g), road*wg*.82); c = mix(c, vec3(.36,.36,.38)*(.7+lum), road*W.r*.6); c = mix(c, c*vec3(1.14,1.08,.98)+.012, road*.8);
        float dirt = smoothstep(.15,.75,P.g+n*.6*step(.02,P.g)); c = mix(c, c*vec3(.60,.50,.41), dirt);
        float trk = smoothstep(.10,.8,P.b); c *= 1.-trk*(.46-.2*W.r);
        hC = hue(wp); float hd = hC.r*(1.-road*.45), hr = hC.g*(1.-road*.5), dz = max(0., 1.-W.r-W.g-W.b-U);
        c = mix(c, c*vec3(.40,.50,.72), min(1.,hd*1.1)*W.r); c = mix(c, vec3(.30,.25,.21)*(.55+lum*1.2), smoothstep(.80,1.,hd)*W.r*.62); c *= 1.+hr*W.r*.22;
        c = mix(c, vec3(.150,.108,.070)*(.55+lum*1.3), min(1.,hd*1.5)*W.g); c = mix(c, vec3(.215,.160,.105)*(.55+lum*1.3), smoothstep(.22,.9,hd)*W.b*.9); c = mix(c, c*vec3(1.24,1.16,.92), min(1.,hC.b*1.4)*(1.-smoothstep(.35,.9,hd))*W.b*.8);
        c *= 1.-min(1.,hd*1.2)*(dz*.50+U*.34); c *= 1.+hr*dz*.30; c = mix(c, vec3(.20,.012,.010)*(.6+lum), min(1.,hC.a)*.78);
        if (uVe > .01) { float hv = smoothstep(.52,.80, mB.g*.42+mA.b*.30+lum*.35+uVe*.17)*smoothstep(.12,.7,uVe)*max(U*.85, road*.75)*(1.-W.r); c = mix(c, mix(vec3(.085,.105,.04), vec3(.22,.20,.09), mB.r)*(.55+lum*1.3), hv*.8); }
        float gry = dot(c,vec3(.33)); c = mix(vec3(gry), c, .80+.12*wg); diffuseColor.rgb = c*1.02; wS = W; wR = road; wT = trk;`).replace('#include <common>', '#include <common>\nvec3 wS; float wR, wT; float loma(vec2 p);').replace('void main() {', 'float loma(vec2 p){ return texture2D(tM, p/610.).r*30.+texture2D(tM, p.yx/233.+.3).g*9.; }\nvoid main() {');
      relief(s, { bump: 0, spec: 0.03, gloss: 9, rim: 0.03, mat: `gS += wS.r*.10+wS.g*(.07+hC.r*.5)+hC.a*.25; gG += wS.r*26.+wS.g*24.;
        ${alto ? 'if (uRel > .5) { float e = max(5., fwidth(wp.x)*2.); vec2 X = vec2(e,0.), Z = vec2(0.,e); float h = loma(wp); normal = normalize((viewMatrix*vec4(-clamp((loma(wp+X)-h)/e,-.5,.5), 1., -clamp((loma(wp+Z)-h)/e,-.5,.5), 0.)).xyz); } if (false)' : ''}
        if (uRel > .5) { float e = max(.08, fwidth(wp.x)*1.1), h0, h1, h2, k; ${['wS.r > .5:tSn:15.:.16', 'wS.g > .5:tJ:13.:.34', 'wS.b > .5:tV:14.:.30', ':tS:11.:.30'].map((q) => { const [c, t, d, k] = q.split(':'), S = (o) => `dot(textureLod(${t}, (wp+${o})/${d}, log2(max(1., e*1024./${d}*.75))).rgb, vec3(.33))`; return `${c ? `if (${c})` : ''} { h0 = ${S('vec2(0.)')}; h1 = ${S('vec2(e,0.)')}; h2 = ${S('vec2(0.,e)')}; k = ${k}; }`; }).join(' else ')}
          vec2 sl = clamp((vec2(h1,h2)-h0)/e*k*(1.-wR*.55)*(1.-hC.r*.6), -.55, .55); { float e2 = max(.045, fwidth(wp.x)), q0 = hAlt(hC), am = (wS.r*.16+wS.g*.12+wS.b*.085+max(0.,1.-wS.r-wS.g-wS.b)*.10)*(1.-wR*.35); sl += clamp(vec2(hAlt(hue(wp+vec2(e2,0.)))-q0, hAlt(hue(wp+vec2(0.,e2)))-q0)/e2*am, -.85, .85); } normal = normalize((viewMatrix*vec4(-sl.x, 1., -sl.y, 0.)).xyz); }`,
        // la lluvia empapa la tierra y llena de agua los surcos de los caminos; en la nieve, no
        fin: `if (eMoj > .12) { float se = 1.-wS.r, ch = charcoU(wp, .06)*se${alto ? '*0.' : ''}; ch = max(ch, smoothstep(.45,.85,wT)*smoothstep(.25,.7,eMoj)*se*${alto ? '0.' : 'smoothstep(.35,.6,texture2D(tM, wp/13.).b)'}); mo *= se; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.42, ch); gR = mix(gR+(1.-se)*.3*eMoj, .05, ch); gF = mix(gF, vec3(.34), ch); if (ch > 0.) { vec2 g = gotas(wp); normal = normalize(mix(normal, (viewMatrix*vec4(g.x*.5,1.,g.y*.5,0.)).xyz, ch)); } }` });
      if (!alto) granoSuelo(s, 'wp', 'vec4(1.-wS.r-wS.g-wS.b, wS.r, wS.g+wS.b, 0.)', '(1.-wR*.5)'); }; if (alto) m.customProgramCacheKey = () => 'suelo-alto'; return { mat: m, u };
  }
  /** Repite los trazos que tocan una zona sobre un lienzo de resolución `res`. */
  paint(g, res, size, x, z) {
    const k = res / size, M = 14, X = (v) => (v - x + size / 2) * k, Z = (v) => (v - z + size / 2) * k, h = size / 2;
    for (const o of this.ops) { if (o.x1 < x - h || o.x0 > x + h || o.z1 < z - h || o.z0 > z + h) continue;
      if (o.r) { const R = o.r * k, a = X(o.x), b = Z(o.z), f = g.createRadialGradient(a, b, 0, a, b, R); f.addColorStop(0, o.col); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(a - R, b - R, R * 2, R * 2); }
      else { g.strokeStyle = o.col; g.lineWidth = o.w * k; g.lineCap = g.lineJoin = 'round'; g.filter = k > 2 && o.blur * k > 0.6 ? `blur(${o.blur * k}px)` : 'none'; g.beginPath(); let on = false, n = 0; const P = o.pts, far = (q) => Math.abs(q[0] - x) > h + M + o.w || Math.abs(q[1] - z) > h + M + o.w; for (let i = 1; i < P.length; i++) { if (P.length > 9 && far(P[i]) && far(P[i - 1])) { on = false; continue; } if (!on) g.moveTo(X(P[i - 1][0]), Z(P[i - 1][1])); g.lineTo(X(P[i][0]), Z(P[i][1])); on = true; n++; } if (n) g.stroke(); g.filter = 'none'; } }
  }
  stroke(pts, w, col, blur = 0) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const m = w + blur * 3; this.ops.push({ pts, w, col, blur, x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m }); }
  blob(x, z, r, col) { this.ops.push({ x, z, r, col, x0: x - r, x1: x + r, z0: z - r, z1: z + r }); }
  road(pts, w = 7, rnd = Math.random) {
    const P = smooth(pts, rnd); this.stroke(P, w, 'rgb(120,0,0)', 1.2); this.stroke(P, w * 0.7, 'rgb(90,0,0)', 0.6);
    for (let i = 0; i < 5; i++) { const o = (rnd() - 0.5) * w * 0.6; for (const s of [-0.85, 0.85]) this.stroke(offset(P, o + s, rnd), 0.26, `rgb(0,0,${50 + rnd() * 70 | 0})`, 0.05); }
    return P;
  }
  tracks(pts, rnd = Math.random, gap = 0.95) { const P = smooth(pts, rnd); for (const s of [-gap, gap]) this.stroke(offset(P, s, rnd, 0), 0.34, 'rgb(0,0,110)', 0.05); }
  flush() { const w = this.wide; this.paint(w.g, this.wres, SIZE, 0, 0); w.tex.onUpdate = () => { w.cv.width = w.cv.height = 1; w.tex.onUpdate = null; }; w.tex.needsUpdate = true; }
  /** Prepara como mucho una zona por llamada, primero la más cercana al centro de la vista. `next` {x, z, r, only}: a dónde irá luego la cámara; se pinta sin prisa para que no haya tirones al llegar. Con `only` la cámara va de paso y lo que cruza se queda en baja resolución. */
  update(x, z, reach, all, next) {
    if (this.fuera) return;
    { const st = this.stage, alto = !st.per && st.zoom > (this.todo.visible ? 205 : 220); if (alto !== this.todo.visible) { this.todo.visible = alto; for (const t of this.tiles) t.me.visible = !alto; } if (alto) return; }
    this.clock++; this.cover(x, z, reach + 26); let best = null, bd = 1e9; const near = [], st = this.stage, R = st.per || st.zoom < 70 ? this.res : this.res >> 1; // de lejos sobra con la mitad de resolución
    for (const t of this.tiles) { const d = Math.hypot(Math.max(0, Math.abs(t.x - x) - T / 2), Math.max(0, Math.abs(t.z - z) - T / 2)); if (d > reach + 26) continue; if (st.cabe(t.x, t.z, 92, 0)) t.used = this.clock; else if (d > 0 && !st.cabe(t.x, t.z, 112, 0)) continue; const q = t.tex ? (t.r < R ? 300 : -1) : 0; if (q >= 0) { near.push([d, t]); if (d + q < bd) { bd = d + q; best = t; } } }
    if (next?.only || (bd > 0 && this.clock < (this.rest || 0))) best = null; if (best) this.rest = this.clock + 8;
    if (next) { this.cover(next.x, next.z, next.r); let nd = next.r, nt = null; for (const t of this.tiles) { const d = Math.hypot(Math.max(0, Math.abs(t.x - next.x) - T / 2), Math.max(0, Math.abs(t.z - next.z) - T / 2)); if (d < next.r) { t.used = this.clock; if (!t.tex && d < nd) { nd = d; nt = t; } } } if (!best && nt && this.clock > (this.rest || 0)) { best = nt; this.rest = this.clock + 20; } }
    for (const t of all ? near.map((n) => n[1]) : best ? [best] : []) { const p = this.paper(R); this.paint(p.g, R, T, t.x, t.z); t.tex?.dispose(); t.r = R; p.tex.onUpdate = () => { p.cv.width = p.cv.height = 1; p.tex.onUpdate = null; }; t.tex = p.tex; t.used = this.clock; t.m.u.tP.value = p.tex; t.m.u.uP.value.set(T, t.x, t.z); }
    const live = this.tiles.filter((t) => t.tex); if (live.length > this.keep) { const o = live.sort((a, b) => a.used - b.used)[0]; if (o.used < this.clock) { o.tex.dispose(); o.tex = null; o.m.u.tP.value = this.wide.tex; o.m.u.uP.value.set(SIZE, 0, 0); } }
  }
  /** Un barrio de la ciudad real trae su propio suelo: el de los biomas deja de dibujarse. */
  aparta() { this.fuera = true; for (const t of this.tiles) t.me.visible = false; this.todo.visible = false; }
  dispose() { this.huellas.dispose(); this.tHoyo.dispose(); for (const t of this.tiles) t.tex?.dispose(); this.wide.tex.dispose(); this.black.dispose(); this.bio.dispose(); this.tgeo.dispose(); }
  /** El cráter enseña la tierra de debajo: oscura en la nieve, rojiza en la selva. */
  crater(x, z, r) { this.decals.crater.add(x, z, r * 2.15, 0, Math.random() * 4 | 0, 1, SOIL[biomeAt(x, z)] || 0); }
  /** Tierra echada encima: se borran el socavón y lo quemado de alrededor. */
  rellena(x, z, r) { for (const k of ['crater', 'scorch', 'ejecta']) { const D = this.decals[k], n = Math.min(D.i, D.max), a = D.a.array, b = D.b.array; for (let i = 0; i < n; i++) if (Math.hypot(a[i * 4] - x, a[i * 4 + 1] - z) < r * 0.8) b[i * 4 + 2] = 0; D.b.needsUpdate = true; } }
  scorch(x, z, r, a = 0.8) { this.decals.scorch.add(x, z, r * 2, Math.random() * 6.28, 4 + (Math.random() * 4 | 0), a); }
  /** Rayos de tierra quemada alrededor de un impacto grande. */
  ejecta(x, z, r, a = 0.95) { this.decals.ejecta.add(x, z, r * 2, Math.random() * 6.28, Math.random() * 4 | 0, a); }
  blood(x, z, r, a = 0.85) { this.decals.blood.add(x, z, r * 2, Math.random() * 6.28, Math.random() * 4 | 0, a); }
}
export function smooth(p, rnd) {
  const v = p.map(([x, z]) => new THREE.Vector3(x, 0, z)), c = new THREE.CatmullRomCurve3(v, false, 'centripetal'), n = Math.ceil(c.getLength() / 3);
  return c.getPoints(n).map((q) => [q.x + (rnd() - 0.5) * 0.25, q.z + (rnd() - 0.5) * 0.25]);
}
function offset(P, o, rnd, w = 0.35) {
  let j = 0; return P.map(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; j = j * 0.9 + (rnd() - 0.5) * w; return [x - dz / l * (o + j), z + dx / l * (o + j)]; });
}

const SOIL = { nieve: 1, selva: 2, valle: 3 };
class Decals {
  constructor(scene, map, cols, rows, max, order, hoyo) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.attributes.normal = q.attributes.normal;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.instanceCount = 0; this.max = max; this.i = 0; this.g = g;
    const m = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order }); m.customProgramCacheKey = () => 'decal-' + order;
    m.onBeforeCompile = (s) => {
      s.uniforms.tHoyo = { value: hoyo }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA,iB; varying float vA; varying vec3 vT; varying vec2 wq;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvA = iB.z; vT = iB.w < .5 ? vec3(1.) : iB.w < 1.5 ? vec3(.60,.58,.60) : iB.w < 2.5 ? vec3(.56,.50,.42) : vec3(.78,.72,.62); vMapUv = vec2((mod(iB.y,${cols}.)+uv.x)/${cols}., 1.-(floor(iB.y/${cols}.)+1.-uv.y)/${rows}.);`)
        .replace('#include <begin_vertex>', 'float ca=cos(iB.x),sa=sin(iB.x); vec3 transformed = vec3(position.x*ca-position.z*sa,0.,position.x*sa+position.z*ca)*iA.z+vec3(iA.x,.02+iA.w,iA.y); wq = transformed.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA; varying vec3 vT; varying vec2 wq; uniform sampler2D tHoyo;').replace('#include <map_fragment>', 'if (texture2D(tHoyo, wq/3072.+.5).r > .5) discard;\n#include <map_fragment>\ndiffuseColor.a *= vA; diffuseColor.rgb *= vT*1.12;'); relief(s, { bump: 0.05, spec: order === 3 ? 0.35 : 0.02, gloss: order === 3 ? 60 : 9, rim: 0, tras: true });
    };
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = order; me.receiveShadow = true; scene.add(me);
  }
  add(x, z, s, rot, frame, alpha, tint = 0) { const i = this.i % this.max; this.i++; this.a.setXYZW(i, x, z, s, (i % 13) * 0.0012); this.b.setXYZW(i, rot, frame, alpha, tint); this.a.needsUpdate = this.b.needsUpdate = true; this.g.instanceCount = Math.min(this.i, this.max); }
}
