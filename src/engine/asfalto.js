// Asfalto, aceras y solares: cintas y losas planas que se apoyan sobre el terreno, con marcas viales, grietas y suciedad calculadas en el sombreador.
import * as THREE from 'three'; import { A } from './assets.js'; import { relief } from './relief.js'; import { granoSuelo } from './grano.js'; import { HALF } from '../game/nav.js';
import { HUE } from './huellas.js'; import { VE, RUIDO } from './vejez.js';
/** Clases de superficie. */
export const FIRME = { pista: 0, carretera: 1, avenida: 2, acera: 3, cruce: 4, solar: 5, plaza: 5.2, peatonal: 5.4, cueva: 6 };
const CH = 192;
export class Asfalto {
  constructor(stage, ground) { this.stage = stage; stage.mio(this); this.ground = ground; this.ch = new Map(); this.mesh = []; }
  bin(x, z) { const k = this.una ? 0 : Math.floor(x / CH) * 4096 + Math.floor(z / CH); let c = this.ch.get(k); if (!c) this.ch.set(k, c = { p: [], q: [], k: [], i: [] }); return c; }
  quad(c, P, Q, kind, y) { const n = c.p.length / 3; for (let j = 0; j < 4; j++) { c.p.push(P[j][0], y, P[j][1]); c.q.push(...Q[j]); c.k.push(kind); } c.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  /** Cinta a lo largo de unos puntos seguidos; fade(x, z) de 0 a 1 borra las marcas cerca de los cruces. */
  cinta(P, w, kind, fade) {
    const h = w / 2 + 0.7; let v = 0, a = null; for (let i = 0; i < P.length; i++) { const p = P[Math.max(0, i - 1)], q = P[Math.min(P.length - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, [x, z] = P[i]; if (i) v += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]); const f = fade ? fade(x, z) : 1, e = Math.min(1, Math.min(i, P.length - 1 - i) / 2 + 0.01), b = { l: [x + nx * h, z + nz * h], r: [x - nx * h, z - nz * h], v, f: f * e + 2 * (e < 1 ? 0 : 0) };
      if (a) this.quad(this.bin(x, z), [a.l, b.l, b.r, a.r], [[-h, a.v, w / 2, a.f], [-h, b.v, w / 2, b.f], [h, b.v, w / 2, b.f], [h, a.v, w / 2, a.f]], kind, 0.010); a = b; }
  }
  /** Losa rectangular centrada en (x, z). */
  losa(x, z, w, d, kind, y = 0.012) { const a = w / 2, b = d / 2; this.quad(this.bin(x, z), [[x - a, z - b], [x - a, z + b], [x + a, z + b], [x + a, z - b]], [[-a, -b, a, b], [-a, b, a, b], [a, b, a, b], [a, -b, a, b]], kind, y); }
  /** Tramo recto de calle entre dos cruces; vertical va a lo largo de z. */
  calle(x, z, len, w, vertical, kind) { const a = w / 2, b = len / 2, P = vertical ? [[x - a, z - b], [x - a, z + b], [x + a, z + b], [x + a, z - b]] : [[x - b, z + a], [x + b, z + a], [x + b, z - a], [x - b, z - a]]; this.quad(this.bin(x, z), P, [[-a - 1, 0, a + 1, 1], [-a - 1, len, a + 1, 1], [a + 1, len, a + 1, 1], [a + 1, 0, a + 1, 1]], kind, 0.010); }
  build() {
    const m = this.mat ||= this.material(); for (const c of this.ch.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(c.q, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(c.k, 1)); const n = new Float32Array(c.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(c.i); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 0.5; o.matrixAutoUpdate = false; this.stage.scene.add(o); this.mesh.push(o); } this.ch.clear();
  }
  dispose() { for (const o of this.mesh) o.geometry.dispose(); }
  material() { // el firme lleva grano de asfalto donde se ve el betún, y de tierra o nieve donde lo tapan
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, /* el alfa que deja en la imagen (casi cero) le dice al pase de reflejos «esto es calle»: el charco lo calcula él */ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tS: { value: A.tex.g_sand }, tM: { value: A.tex.g_macro }, tB: { value: this.ground.bio }, tSn: { value: A.tex.g_snow } }, this.ground.huellas.u, VE);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aQ; attribute float aK; varying vec4 q; varying float kd; varying vec2 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nq = aQ; kd = aK; wp = (modelMatrix*vec4(position,1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 q; varying float kd; varying vec2 wp; uniform sampler2D tS,tM,tB,tSn; uniform float uVe; float mk, vHo;\n' + HUE + RUIDO).replace('#include <map_fragment>', `
        hoyo(wp); vec3 A1 = texture2D(tM, wp/61.).rgb, A2 = texture2D(tM, wp.yx/19.+.3).rgb, D = texture2D(tS, wp/4.3).rgb; float d = dot(D, vec3(.33)), al = 1.; vec3 c; mk = 0.; vec4 W = texture2D(tB, wp/${(HALF * 2).toFixed(1)}+.5);
        hC = hue(wp); W.r *= 1.-min(1.,hC.r*1.5);
        float cr = (1.-smoothstep(.0,.014,abs(texture2D(tM, wp/31.).g-.5)))*smoothstep(.45,.6,A2.b)+(1.-smoothstep(0.,.010,abs(texture2D(tM, wp.yx/47.+.6).r-.46)))*smoothstep(.5,.66,A1.b);
        float ve = uVe*(.55+.9*A1.r), g1 = abs(vn3(vec3(wp*.42,1.))-.5), g2 = abs(vn3(vec3(wp*1.15,4.))-.5), gri = max(smoothstep(.010+.030*ve,.002,g1), smoothstep(.008+.022*ve,.001,g2)*.8)*smoothstep(.12,.7,ve+A2.b*.5-.1)*step(.02,uVe); cr = min(1.6, cr+gri*1.35);
        float ba = vn3(vec3(wp*.36,9.))*.72+vn3(vec3(wp*1.4,2.))*.28; vHo = smoothstep(.80-.13*min(1.5,ve), .86-.13*min(1.5,ve), ba)*step(.05,uVe);
        if (kd < 2.5 || (kd > 3.5 && kd < 4.5)) {
          c = mix(vec3(.105,.105,.110), vec3(.175,.170,.163), smoothstep(.25,.75,A1.r*.55+A2.g*.45))*(.55+d*1.35); c = mix(c, vec3(.062,.062,.066)*(.7+d), smoothstep(.60,.63,A1.g)*.75); c *= 1.-cr*.62;
          float u = abs(q.x), e = q.z-u, wear = smoothstep(.30,.52,A2.r*.6+d*.75)*(1.-min(.85,ve*.62));
          if (kd < 3.) { float ru = exp(-pow((abs(u-q.z*.5)-.85)*2.2,2.)); c *= 1.-ru*.16; al = smoothstep(-.7,.35,e+(A2.r-.5)*2.2); }
          float n = fwidth(q.x)*.7; vec3 pa = vec3(.62,.60,.54);
          if (kd > .5 && kd < 3.) { float L = 0.; if (kd < 1.5) L = (1.-smoothstep(.07,.07+n,u))*step(fract(q.y/9.),.5); else L = 1.-smoothstep(.07,.07+n,abs(u-.18)); if (kd > 1.5) L = max(L, (1.-smoothstep(.06,.06+n,abs(u-q.z*.52)))*step(fract(q.y/8.),.42)); L = max(L, 1.-smoothstep(.06,.06+n,abs(e-.42))); mk = L*wear*clamp(q.w,0.,1.); c = mix(c, kd > 1.5 && u < .5 ? vec3(.60,.42,.12) : pa, mk*.8); }
          if (kd > 3.5) { vec2 a = abs(q.xy), h = q.zw-a; float in1 = min(h.x,h.y), z1 = max(step(h.x,3.)*step(h.y,99.)*step(1.2,h.x)*step(a.y,h.y+a.y-3.4)*step(.5,fract(q.y/1.1)), step(1.2,h.y)*step(h.y,3.)*step(a.x,h.x+a.x-3.4)*step(.5,fract(q.x/1.1))); mk = z1*wear; c = mix(c, pa, mk*.78); }
          float snd = smoothstep(.52,.78,A2.g*.7+A1.b*.45+(1.-smoothstep(0.,2.6,e))*.30)*(kd > 3. ? .5 : 1.); vec3 dst = mix(vec3(.52,.40,.27)*(.6+d), vec3(.30,.24,.17)*(.6+d), min(1.,W.g+W.b+W.a*.8)); c = mix(c, dst, snd*mix(.62,.35,W.a)*(1.-W.r)); if (W.r > .01) { float sn = smoothstep(.25,.62,A2.g*.55+A1.r*.35+(1.-smoothstep(0.,2.2,e))*.45-(kd<3. ? exp(-pow((abs(u-q.z*.5)-.85)*1.7,2.))*.5 : 0.)); c = mix(c, texture2D(tSn, wp/13.).rgb*.93, sn*W.r*.93); }
        } else if (kd < 5.5) {
          vec2 h = q.zw-abs(q.xy); float e = min(h.x,h.y); vec2 t = abs(fract(wp/1.6)-.5); float jp = fwidth(wp.x+wp.y)/1.6, jn = smoothstep(.482-jp,.497-jp*.3,max(t.x,t.y))*(1.-smoothstep(.035,.09,jp)); c = mix(vec3(.225,.212,.19), vec3(.335,.318,.288), smoothstep(.25,.75,A1.g*.5+A2.r*.5))*(.62+d*1.05); c *= 1.-jn*.34; c *= 1.-cr*.45; c = mix(c, c*vec3(.55,.50,.45), (kd > 5.1 ? smoothstep(.60,.86,vn3(vec3(wp*.21,3.))*.62+vn3(vec3(wp*.9,8.))*.38) : smoothstep(.56,.76,A2.b))*.7);
          if (kd < 3.5) { float side = (h.x < h.y ? sign(q.x)*.5 : -sign(q.y)*.9); c = mix(c, vec3(.52,.51,.48)*(.75+d*.7), 1.-smoothstep(.22,.26,e)); c *= 1.-(1.-smoothstep(.02,.07,abs(e-.26)))*.35; c *= mix(1.-.5*step(0.,-side)*1., 1., smoothstep(.0,.10,e)); al = 1.-smoothstep(3.0,4.3,e+(A2.r-.5)*2.4)*.96; }
          else if (kd > 5.1) { vec2 l = abs(fract(wp/6.4)-.5); float lp = fwidth(wp.x+wp.y)/6.4; c *= 1.-smoothstep(.488-lp,.496-lp*.3,max(l.x,l.y))*.10; if (kd > 5.3) { c *= 1.16; al = smoothstep(0.,.5,e+(A2.g-.5)*.5); c *= 1.-smoothstep(.5,.1,abs(e-.7))*.22; } else { c *= .74+A1.r*.16+vn3(vec3(wp*.055,5.))*.26; al = 1.-smoothstep(.30,.62,W.b+(A2.r-.5)*.5); } } else { vec2 p = q.xy; float b = (1.-smoothstep(.05,.09,abs(fract(p.x/2.8)-.5)*2.8))*step(2.2, abs(p.y))*step(abs(p.y), 7.2); mk = b*smoothstep(.3,.5,A2.r); c = mix(c*.62, vec3(.60,.58,.52), mk*.7); al = smoothstep(0.,1.,e+(A2.g-.5)*1.4); }
          c = mix(c, texture2D(tSn, wp/13.).rgb*.93, W.r*.8*smoothstep(.3,.6,A2.g));
        } else { float r1 = dot(texture2D(tS, wp/7.).rgb, vec3(.33)); c = mix(vec3(.17,.125,.09), vec3(.30,.235,.175), smoothstep(.25,.75,A1.r*.5+A2.g*.5))*(.45+r1*1.5); vec2 h = q.zw-abs(q.xy); al = 1.; c *= mix(.45,1.,smoothstep(0.,2.4,min(h.x,h.y)+(A2.r-.5)*1.6)); }
        if (uVe > .01 && kd < 5.5) { // baches con tierra o agua, y hierba que levanta el firme desde las juntas
          if (kd < 2.5 || (kd > 3.5 && kd < 4.5)) { float bo = smoothstep(.02,.5,vHo)*smoothstep(1.,.5,vHo); c = mix(c, vec3(.20,.155,.105)*(.45+d*1.1), vHo*.86); c *= 1.-bo*.45; c = mix(c, vec3(.035,.045,.05), smoothstep(.9,1.,vHo)*smoothstep(.5,.7,A2.b)*(1.-W.r)*.8); }
          float ju = kd > 2.5 && kd < 3.5 ? smoothstep(.40,.5,max(abs(fract(wp.x/1.6)-.5),abs(fract(wp.y/1.6)-.5))) : 0., ce = kd < 3. ? exp(-max(0.,q.z-abs(q.x))*1.1) : 0., ver = smoothstep(.62,.84, vn3(vec3(wp*2.1,6.))*.34+A2.g*.34+min(.36,ve*.27)+max(gri,ju*.8)*.26+ce*.22)*smoothstep(.18,.55,ve); vec3 hj = mix(vec3(.075,.10,.035), vec3(.23,.21,.085), vn3(vec3(wp*3.7,1.))); c = mix(c, hj*(.6+d*1.1), ver*(1.-W.r*.8)*.93); mk *= 1.-ver; }
        c = mix(c, vec3(.17,.135,.095)*(.5+d), min(.62,hC.b*.75)); c = mix(c, vec3(.17,.010,.008), min(1.,hC.a)*.7); diffuseColor = vec4(c*1.25, al);`);
      relief(s, { bump: 0.05, spec: 0.05, gloss: 16, rim: 0.04, mat: 'gS += mk*.05+smoothstep(.9,1.,vHo)*.5; gB += min(.05,uVe*.05);', tras: true,
        fin: 'if (eMoj > .03 && kd < 5.9) { float ch = charco(wp); diffuseColor.rgb *= 1.-ch*.55; gR = mix(gR, .04, ch); gF = mix(max(gF, vec3(.05*eMoj)), vec3(.34), ch); if (ch > 0.) { vec2 g = gotas(wp); normal = normalize(mix(normal, (viewMatrix*vec4(g.x*.5,1.,g.y*.5,0.)).xyz, ch)); } }' }); granoSuelo(s, 'wp', 'vec4(smoothstep(.015,.07,diffuseColor.r-diffuseColor.b), 0., 0., 1.-smoothstep(.015,.07,diffuseColor.r-diffuseColor.b))', '.8');
    }; m.customProgramCacheKey = () => 'asfalto'; return m;
  }
}
