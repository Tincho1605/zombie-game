// Multitudes: cada tipo de personaje se dibuja en una llamada; el esqueleto se lee de una textura en la GPU.
import { rnd } from '../game/azar.js'; import * as THREE from 'three';
import { A } from './assets.js'; import { Cuerpo } from './mueve.js'; import { relief } from './relief.js'; import { CARAS, Rostros, matices, persona, pideCaras } from './caras.js'; import { Cuerpos, ROPA, pideRopa } from './cuerpos.js'; import { VIVO, PIEL, vive } from './esqueleto.js';

export const BONE = { root: 0, spine: 1, chest: 2, head: 3, uaL: 4, faL: 5, uaR: 6, faR: 7, thL: 8, shL: 9, ftL: 10, thR: 11, shR: 12, ftR: 13, gun: 14, jaw: 15 };
const bits = (...b) => b.reduce((a, k) => a | 1 << BONE[k], 0);
/** Cortes posibles: huesos que se van, hueso por donde se corta y tamaño de la salpicadura. */
export const CUTS = {
  head: { m: bits('head', 'jaw'), b: BONE.head }, armL: { m: bits('uaL', 'faL'), b: BONE.uaL }, armR: { m: bits('uaR', 'faR'), b: BONE.uaR }, foreL: { m: bits('faL'), b: BONE.faL }, foreR: { m: bits('faR'), b: BONE.faR },
  legL: { m: bits('thL', 'shL', 'ftL'), b: BONE.thL }, legR: { m: bits('thR', 'shR', 'ftR'), b: BONE.thR }, shinL: { m: bits('shL', 'ftL'), b: BONE.shL }, shinR: { m: bits('shR', 'ftR'), b: BONE.shR },
  half: { m: bits('root', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'), b: BONE.root, up: BONE.spine }, top: { m: bits('spine', 'chest', 'head', 'jaw', 'uaL', 'faL', 'uaR', 'faR', 'gun'), b: BONE.spine },
};


/* iAnim: fotogramas del movimiento actual y escala; iBl: los del movimiento que se apaga y cuánto queda de él
   iDy: giro del tronco respecto a las piernas, inclinación lateral y frontal, altura de la cintura; iPv: cintura (x, z) y golpe (x, z)
   iMi: cabeza respecto al cuerpo (giro, alza, ladeo) y culatazo del arma
   iEx: x máscara de huesos cortados; y 0 cuerpo, >0 trozo suelto (hueso raíz + 1); z giro del trozo; w semilla propia de cada individuo */
const VS_HEAD = `attribute vec4 iPos,iAnim,iTint,iEx,iBl,iDy,iPv,iMi; attribute vec4 vcol; attribute vec3 aSkin; uniform sampler2D tB; uniform highp sampler2D tV; uniform vec3 uJ[16];
  varying vec4 vC; varying float vFl,vGo,vSd,vPi; varying vec3 vR;
  vec3 rotY(vec3 p, float a){ float c=cos(a),s=sin(a); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }
  vec3 rotA(vec3 p, vec3 k, float a){ float c=cos(a),s=sin(a); return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c); }
  int par(int b){ return b==0?-1:b==1?0:b==2?1:b==3?2:b==4?2:b==5?4:b==6?2:b==7?6:b==8?0:b==9?8:b==10?9:b==11?0:b==12?11:b==13?12:b==14?2:3; }
  vec4 K0,K1,K2;
  void suma(int c, float f, float a){ if(a>.002){ int r=int(f); K0+=texelFetch(tB,ivec2(c,r),0)*a; K1+=texelFetch(tB,ivec2(c+1,r),0)*a; K2+=texelFetch(tB,ivec2(c+2,r),0)*a; } }
  void bone(int b, float w){ int c=b*3; if(iAnim.x<0.){ int r=int(-iAnim.x)-1; K0+=texelFetch(tV,ivec2(c,r),0)*w; K1+=texelFetch(tV,ivec2(c+1,r),0)*w; K2+=texelFetch(tV,ivec2(c+2,r),0)*w; return; } float u=w*(1.-iBl.w), v=w*iBl.w; suma(c,iAnim.x,u*(1.-iAnim.z)); suma(c,iAnim.y,u*iAnim.z); if(v>.002){ suma(c,iBl.x,v*(1.-iBl.z)); suma(c,iBl.y,v*iBl.z); } }
  float alto(int b){ return b==1?.5:(b==0||(b>7&&b<14))?0.:1.; }
  float kT,kC;
  float deC(int b){ return b==3||b==15?1.:0.; }
  float deA(int b){ return b==14||b==5||b==7?1.:b==4||b==6?.55:b==3||b==15?.22:b==2?.12:0.; }
  vec3 dina(vec3 p){ if(abs(iDy.x)>.004){ vec3 o=vec3(iPv.x,0.,iPv.y); p=o+rotY(p-o,-iDy.x*kT); } float h=max(0.,p.y-iDy.w); p.xz+=iPv.zw*h*(1.+.7*h); p.y-=dot(iPv.zw,iPv.zw)*h*.6; float y=max(0.,p.y); p.x+=iDy.y*y; p.z+=iDy.z*y; return p; }
  vec3 joint(int b){ K0=K1=K2=vec4(0.); bone(b,1.); vec4 j=vec4(uJ[b],1.); return vec3(dot(K0,j),dot(K1,j),dot(K2,j)); }
  // la cabeza busca lo que mira y el arma empuja hombro y brazos hacia atrás en cada tiro
  vec3 vivo(vec3 p, int a){ int b=int(aSkin.y); float w=aSkin.z; kC=mix(deC(b),deC(a),w);
    if(kC>.01&&dot(iMi.xyz,iMi.xyz)>1e-5){ vec3 o=joint(3), q=p-o; vec3 m=iMi.xyz*kC; float c=cos(m.y),s=sin(m.y); q=vec3(q.x,q.y*c+q.z*s,q.z*c-q.y*s); c=cos(m.z); s=sin(m.z); q=vec3(q.x*c-q.y*s,q.y*c+q.x*s,q.z); p=o+rotY(q,m.x); }
    if(iMi.w>.004){ float k=mix(deA(b),deA(a),w)*iMi.w; p.z-=.05*k; if(k>0.) p.y+=k*.035*max(0.,p.z-.1); } return p; }
  bool cut(int b){ return ((int(iEx.x)>>b)&1)==1; }
  vec3 pose(){ int a=int(aSkin.x); vGo=0.; kT=mix(alto(int(aSkin.y)),alto(a),aSkin.z); vec3 p, o=vec3(0.); bool gib=iEx.y>.5; int top=int(iEx.y)-1;
    if(gib) o=joint(top);
    if(iEx.x>.5 && cut(a)!=gib){ int b=a; vGo=iEx.x<65535.?1.:0.; if(gib) p=o; else { for(int i=0;i<5;i++){ int q=par(b); if(q<0||!cut(q)) break; b=q; } p=joint(b==0?1:b); kT=alto(b); } K0=vec4(1.,0.,0.,0.);K1=vec4(0.,1.,0.,0.);K2=vec4(0.,0.,1.,0.); }
    else { K0=K1=K2=vec4(0.); ${PIEL}
      // melena: el mechón nace en la nuca y desde ahí cuelga
      if(aSkin.y>20.){ v.y=uJ[3].y+.03; vec3 r=vec3(dot(K0,v),dot(K1,v),dot(K2,v)), d=p-r; float l=length(d); if(l>.002&&!gib) p=r+normalize(mix(d/l,vec3(0.,-1.,0.),.82*smoothstep(0.,.08,l)))*l; } }
    kC=0.; if(!gib&&vGo<=0.&&(iMi.w>.004||dot(iMi.xyz,iMi.xyz)>1e-5)){ vec4 a0=K0,a1=K1,a2=K2; p=vivo(p,a); K0=a0;K1=a1;K2=a2; }
    if(!gib) p=dina(p);
    if(gib) p=rotA(p-o,normalize(vec3(sin(iEx.w*40.),.35,cos(iEx.w*40.))),iEx.z);
    return p*iAnim.w; }
  vec3 poseN(){ vec3 n=vec3(dot(K0.xyz,normal),dot(K1.xyz,normal),dot(K2.xyz,normal)); if(kC>.01) n=rotY(n,iMi.x*kC); if(iEx.y<.5&&abs(iDy.x)>.004) n=rotY(n,-iDy.x*kT); if(iEx.y>.5) n=rotA(n,normalize(vec3(sin(iEx.w*40.),.35,cos(iEx.w*40.))),iEx.z); return normalize(n); }\n`;
const FS_HEAD = `varying vec4 vC; varying float vFl,vGo,vSd,vPi; varying vec3 vR;
  float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float wet = 0.;
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }\n`;
const SURF = {
  // camuflaje de manchas alargadas, polvo de las botas a la rodilla y desgaste
  s: `vec3 q=vR; float cam=step(.9,vC.a); if(cam>.5){ float a=n3(q*vec3(15.,19.,15.)), b=n3(q*vec3(19.,26.,19.)+7.), d=n3(q*vec3(31.,40.,31.)+19.); a=a*.72+d*.28; b=b*.72+d*.28; vec3 k=c*vec3(1.30,1.27,1.22); k=mix(k,c*vec3(.84,.92,.76),smoothstep(.43,.53,a)); k=mix(k,c*vec3(.56,.49,.40),smoothstep(.55,.63,b)); k=mix(k,c*vec3(1.42,1.38,1.30),smoothstep(.66,.70,d)); c=k; }
    c*=.88+.24*n3(q*34.); c=mix(c,vec3(.34,.245,.145),smoothstep(.45,.0,q.y)*.20*n3(q*9.+vSd*9.));`,
  // piel a manchas, sangre seca a chorretones y mugre distinta en cada individuo
  z: `vec3 q=vR; float s=vSd*37.; float a=n3(q*vec3(7.,4.,7.)+s), b=n3(q*vec3(16.,6.,16.)+s*1.7), d=n3(q*38.+s); float cloth=step(.2,vC.a); c*=mix(.80+.36*n3(q*21.+s),.74+.42*d,cloth);
    c=mix(c,c*vec3(.76,.82,.68),smoothstep(.4,.75,a)*(1.-cloth)*.6); float st=n3(q*vec3(26.,4.5,26.)+s*.7), sp=n3(q*vec3(19.,15.,19.)+s*2.3), fr=smoothstep(-.02,.16,q.z)*smoothstep(.85,1.4,q.y); float bl=smoothstep(.60,.74,st*.52+sp*.34+d*.14+fr*.13*step(.35,vSd)); c=mix(c,vec3(.10,.012,.008)*(.7+d),bl*.85); c=mix(c,vec3(.16,.11,.065),smoothstep(.62,.0,q.y)*.55*b+cloth*smoothstep(.58,.76,b)*.3); wet = bl*.5; c=mix(c,vec3(.16,.11,.065),smoothstep(.62,.0,q.y)*.55*b+cloth*smoothstep(.62,.72,b)*.35);`,
};

/**
 * Malla de lejos: junta los vértices del mismo hueso que caen en la misma casilla y tira los triángulos que se quedan planos. Usa los vértices que ya hay,
 * así que solo hace falta otro índice: unas diez veces menos triángulos para un cuerpo que mide treinta píxeles.
 */
function basta(c, casilla = 0.085, k0 = 'idxL') {
  if (c[k0]) return c[k0]; const M = new Map(), rep = new Uint16Array(c.V), n = c.zombie ? c.soft * 3 : c.idx.length, K = 1 / casilla; for (let q = 0; q < n; q++) { const i = c.idx[q]; if (rep[i]) continue; const k = `${c.skin[i * 3]}|${Math.round(c.pos[i * 3] * K)}|${Math.round(c.pos[i * 3 + 1] * K * 0.72)}|${Math.round(c.pos[i * 3 + 2] * K)}`; let v = M.get(k); if (v === undefined) M.set(k, v = i + 1); rep[i] = v; }
  const L = [], ya = new Set(); for (let q = 0; q < n; q += 3) { const [a, b, d] = [rep[c.idx[q]] - 1, rep[c.idx[q + 1]] - 1, rep[c.idx[q + 2]] - 1]; if (a === b || b === d || a === d) continue; const k = [a, b, d].sort((x, y) => x - y).join(); if (ya.has(k)) continue; ya.add(k); L.push(a, b, d); } return (c[k0] = new Uint16Array(L));
}
/** Huesos que no se dibujan en quien lleva la cámara: cabeza y mandíbula. El bit 16 avisa de que no es una herida; la sombra sale entera. */
const SIN_CARA = 1 << 3 | 1 << 15 | 1 << 16;
/** Desde dónde se mira: decide quién se dibuja entero y quién con la malla de lejos. */
export const VISTA = { sombra: 0, boca: 0, per: false, x: 0, y: 0, z: 0, dx: 0, dz: 0, d2: 0, lejos: false, mio: null, ya: 0,
  pon(st) { this.per = !!st.per; this.mio = st.per?.mio || null; if (st.per) { const p = st.pc.position, e = st.pc.matrixWorld.elements, h = Math.hypot(e[8], e[10]) || 1; this.x = p.x; this.y = p.y; this.z = p.z; this.alto = Math.abs(e[9]) > 0.8; this.dx = -e[8] / h; this.dz = -e[10] / h; this.d2 = (st.q === 'low' ? 22 : st.q === 'mid' ? 32 : 44) ** 2; } else { this.lejos = st.zoom > (st.q === 'low' ? 30 : 52); } this.mini = !st.per && st.zoom > (st.q === 'high' ? 92 : 74); this.nano = !st.per && st.zoom > 215; /* sombra: 0 cuerpo entero, 1 malla de lejos, 2 la más ligera */ this.sombra = st.per || st.fino ? 0 : st.zoom > 60 ? 2 : st.zoom > (st.q === 'high' ? 24 : 16) ? 1 : 0;
    // rostros de cerca: cuántos píxeles mide un metro a un metro de la cámara, y desde qué tamaño merece la pena; si hay demasiados se exige más
    const C = CARAS, H = st.rt?.height || 720; this.q = st.q; this.tx = st.target.x; this.tz = st.target.z; this.rr = st.zoom * st.aspect * 1.15 + 3; this.k = st.per ? H / (2 * Math.tan(st.pc.fov * Math.PI / 360)) : H / (2 * st.zoom); C.tope = st.q === 'high' ? 40 : st.q === 'mid' ? 20 : 8; C.base = st.q === 'high' ? 22 : st.q === 'mid' ? 26 : 30; ROPA.tope = st.q === 'high' ? 90 : st.q === 'mid' ? 36 : 8; ROPA.base = st.q === 'high' ? 9 : st.q === 'mid' ? 13 : 26;
    for (const q of [C, ROPA]) { q.umbral = q.n > q.tope ? q.umbral * 1.08 : q.n < q.tope * 0.7 ? Math.max(q.base, q.umbral * 0.985) : Math.max(q.base, q.umbral); q.n = 0; } if (st.q !== 'low' && ++this.ya === 300) pideCaras(st.q); } }; // a los pocos segundos de empezar ya están listos
/** Qué ropa lleva cada uno. Las dos últimas de «z_man» son uniformes: solo salen con semillas de 2 a 3, las de quien era de los nuestros. */
export const ropaDe = (seed, n, tipo) => { const u = tipo === 'z_man' && n > 6 ? 2 : 0; return seed >= 2 ? (u ? n - u + 1 + Math.min(u - 1, (seed - 2) * u | 0) : 0) : (seed * 97.31 + 0.37) % 1 * (n - u + 1) | 0; };
export class CrowdType {
  static datos = A;
  constructor(scene, name, max, pocos) {
    const c = this.c = A.char[name], tipo = name.split('~')[0]; this.max = max; this.n = 0; if (!pocos && A.otros[name]) this.otros = A.otros[name].map((n) => new CrowdType(scene, n, Math.ceil(max / 2))); if (!pocos) { this.L = new CrowdType(scene, name, /^z_(man|woman)$/.test(tipo) ? max * 5 : max, true); }
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setIndex(new THREE.BufferAttribute(pocos ? basta(c) : c.idx, 1));
    g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3, true)); g.setAttribute('aSkin', new THREE.BufferAttribute(c.skin, 3)); g.setAttribute('vcol', new THREE.BufferAttribute(c.col, 4, true));
    const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.p = at('iPos'); this.a = at('iAnim'); this.t = at('iTint'); this.e = at('iEx'); this.b = at('iBl'); this.d = at('iDy'); this.v = at('iPv'); this.m4 = at('iMi'); this.ca = at('iCa'); this.tipo = tipo; this.escena = scene; this.mat = (this.c.bicho ? null : matices(tipo)); this.alto = c.J[3][1] / 1.53 * 0.235; this.pocos = !!pocos; g.instanceCount = 0; const uJ = { value: c.J.map((j) => new THREE.Vector3(...j)) };
    const patch = (s, depth) => {
      s.uniforms.tB = { value: c.bones }; s.uniforms.tV = VIVO.u; s.uniforms.uJ = uJ;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iCa;\n' + (depth ? VS_HEAD.replace('if(iEx.x>.5 &&', 'if(iEx.x>.5 && iEx.x<65535. &&').replace('vec4 v=vec4(position,1.)', 'vec4 v=vec4(iCa.w>.5&&iCa.w<2.5&&vcol.a>.045&&vcol.a<.1?position-normal*.009:position,1.)') : VS_HEAD)).replace('#include <begin_vertex>', `${depth ? 'vec3 pz = pose();' : ''} vC = vcol; vR = position; vSd = iEx.w; vFl = iTint.w; vC.rgb = pow(vC.rgb, vec3(2.2)); vC.rgb *= mix(vec3(1.), iTint.rgb, .25+.75*step(.2,vC.a)); vPi = 0.; if (vC.a>.02&&vC.a<.068) { vPi = 1.; vC.rgb = pow(vcol.rgb,vec3(2.2))*iCa.rgb; } vec3 transformed = rotY(pz, iPos.w)+iPos.xyz; ${depth ? 'if (iCa.w>1.5&&!(vcol.a>.045&&vcol.a<.1)) transformed = iPos.xyz;' : 'if (iCa.w>.5) { bool cab = vcol.a>.045&&vcol.a<.1; if (cab ? iCa.w<2.5 : iCa.w>1.5) transformed = iPos.xyz; }'}`);
      if (!depth) {
        s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 pz = pose(); vec3 objectNormal = rotY(poseN(), iPos.w);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FS_HEAD).replace('#include <map_fragment>', `{ vec3 c = vC.rgb*1.7; vec3 piel = c; ${c.zombie ? SURF.z : SURF.s} if (vPi>.5) { c = piel*${c.zombie ? '(.60+.40*n3(vR*vec3(8.,5.,8.)+vSd*37.))' : '.794'}; wet = 0.; } float go = smoothstep(.02,.22,vGo); c = mix(c, mix(vec3(.23,.016,.012), vec3(.62,.50,.36), smoothstep(.80,.92,vGo)), go); wet = max(wet, go*.7); diffuseColor.rgb = c; }`).replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight*(1.+vFl*vec3(1.3,.5,.4)) + vFl*vec3(.10,.018,.01);\n#include <opaque_fragment>'); relief(s, { bump: 0.012, spec: c.zombie ? 0.05 : 0.07, gloss: 18, rim: 0.2, mat: 'gS += wet*.5; gG = mix(gG,50.,wet); if (fwidth(vC.a) > 1e-4) gB = 0.; { float go = smoothstep(.02,.22,vGo); vec3 pl = cross(dFdx(-vViewPosition), dFdy(-vViewPosition)); if (go > 0.) { normal = normalize(mix(normal, normalize(pl), go)); gS = mix(gS, .16, go); gG = mix(gG, 24., go); } }' });
      }
    };
    const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = (s) => patch(s, false); m.customProgramCacheKey = () => (c.zombie ? 'crowd-z' : 'crowd-s');
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (s) => patch(s, true); d.customProgramCacheKey = () => 'crowd-d';
    const me = this.m = new THREE.Mesh(g, m); me.customDepthMaterial = d; me.frustumCulled = false; me.castShadow = me.receiveShadow = true; scene.add(me);
  }
  /** De lejos basta la malla principal, sin dedos, dientes ni jirones. */
  lod(far) { if (this.otros) for (const o of this.otros) o.lod(far); this.g.setDrawRange(0, far && this.c.zombie ? this.c.soft * 3 : Infinity); }
  begin() { this.n = 0; { const s = VISTA.sombra; if (this.sq !== s) { this.sq = s; this.g.sombra = !s ? null : this.pocos ? (s > 1 ? (this.iM ||= new THREE.BufferAttribute(basta(this.c, 0.16, 'idxM'), 1)) : null) : (this.iS ||= new THREE.BufferAttribute(basta(this.c), 1)); } } if (this.ro) this.ro.n = 0; if (this.cu) this.cu.n = 0; if (this.otros) for (const o of this.otros) o.begin(); if (this.L) { const l = this.L; l.n = 0; const v = VISTA.nano ? 2 : VISTA.mini ? 1 : 0; if ((l.mini || 0) !== v) { l.mini = v; l.iL ||= l.g.index; l.iM ||= new THREE.BufferAttribute(basta(this.c, 0.16, 'idxM'), 1); if (v > 1) l.iN ||= new THREE.BufferAttribute(basta(this.c, 0.40, 'idxN'), 1); l.g.setIndex(v > 1 ? l.iN : v ? l.iM : l.iL); l.m.castShadow = v < 2; } } }
  push(x, y, z, yaw, an, scale, r, g, b, flash, mask = 0, seed = 0, gib = 0, spin = 0) {
    if (this.otros) { const k = ropaDe(seed, this.otros.length, this.tipo); if (k) return this.otros[k - 1].push(x, y, z, yaw, an, scale, r, g, b, flash, mask, seed, gib, spin); }
    if (VISTA.mio && an === VISTA.mio) mask |= SIN_CARA;
    if (this.L) { const V = VISTA; if (V.per) { const ax = x - V.x, az = z - V.z, d = ax * ax + az * az; if (V.mio && d < 0.9 && an !== V.mio && Math.abs(y + 1.9 - V.y) < 2.4) return; if (d > 180 && !V.alto && ax * V.dx + az * V.dz < -9) return; if (d + (y - V.y) ** 2 > V.d2) return this.L.push(x, y, z, yaw, an, scale, r, g, b, flash, mask, seed, gib, spin); } else if (V.lejos) return this.L.push(x, y, z, yaw, an, scale, r, g, b, flash, mask, seed, gib, spin); }
    if (this.n >= this.max) return; const i = this.n++ * 4, P = this.p.array, Q = this.a.array, T = this.t.array, E = this.e.array, B = this.b.array, D = this.d.array, V = this.v.array, H = this.m4.array;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = yaw; T[i] = r; T[i + 1] = g; T[i + 2] = b; T[i + 3] = flash; E[i] = mask; E[i + 1] = gib; E[i + 2] = spin; E[i + 3] = seed; Q[i + 3] = scale;
    if (an.mun) { const u = an.mun; P[i] = u.x; P[i + 1] = u.y + u.baja; P[i + 2] = u.z; P[i + 3] = u.yaw; if (gib) { P[i] = u.px; P[i + 1] = u.py + u.baja; P[i + 2] = u.pz; E[i + 2] = 0; } Q[i] = Q[i + 1] = -(u.fila + 1); Q[i + 2] = B[i] = B[i + 1] = B[i + 2] = B[i + 3] = D[i] = D[i + 1] = D[i + 2] = V[i + 2] = V[i + 3] = H[i] = H[i + 1] = H[i + 2] = H[i + 3] = 0; } // un caído con física: su postura ya está en la textura
    else if (an.play) { const m = an.vis ||= new Cuerpo(this.c, an.sem); m.ve(an, x, z, yaw, scale); P[i + 3] = yaw + m.tw; Q[i] = m.fa; Q[i + 1] = m.fb; Q[i + 2] = m.mix; B[i] = m.fc; B[i + 1] = m.fd; B[i + 2] = m.mix2; B[i + 3] = m.peso; D[i] = m.tw; D[i + 1] = m.li; D[i + 2] = m.lf; D[i + 3] = m.py; V[i] = m.px; V[i + 1] = m.pz; V[i + 2] = m.gx; V[i + 3] = m.gz;
      if (this.pocos) H[i] = H[i + 1] = H[i + 2] = H[i + 3] = 0; else { m.mira(an, x, y, z, yaw, mask); H[i] = m.oy; H[i + 1] = m.op; H[i + 2] = m.ol; H[i + 3] = m.ko; } }
    else { H[i] = H[i + 1] = H[i + 2] = H[i + 3] = 0; Q[i] = an.fa; Q[i + 1] = an.fb; Q[i + 2] = an.mix; B[i + 3] = D[i] = D[i + 1] = D[i + 2] = V[i + 2] = V[i + 3] = 0; }
    this.rostro(an, i, x, y, z, scale, mask, seed, gib);
  }
  /** Tono de piel de cada cual y, si se ve lo bastante grande, su ropa y su cara de verdad en lugar de las sencillas. iCa.w: 1 solo la cara, 2 cara y cuerpo, 3 solo el cuerpo. */
  rostro(an, i, x, y, z, scale, mask, seed, gib) {
    const c = this.ca.array, vivo = !!an.play, sem = this.c.zombie ? seed || an.sem || 0 : an.sem ?? seed, k = vivo ? an.per ??= persona(this.tipo, sem) : persona(this.tipo, sem), m = this.mat?.[k]; if (m) { c[i] = m[0]; c[i + 1] = m[1]; c[i + 2] = m[2]; } else c[i] = c[i + 1] = c[i + 2] = 1; c[i + 3] = 0;
    if (this.pocos) return; const V = VISTA, t = this.alto * scale * V.k / (V.per ? Math.max(0.3, Math.hypot(x - V.x, y + 2.2 - V.y, z - V.z)) : 1), cerca = t > ROPA.umbral * (an.cerca ? 0.9 : 1); if (vivo) an.cerca = cerca; if (!cerca && t < CARAS.umbral) return;
    if (V.per ? !V.alto && (x - V.x) * V.dx + (z - V.z) * V.dz < -0.6 : Math.hypot(x - V.tx, z - V.tz) > V.rr) return; // no se ve
    if (cerca && this.c.lam) { const f = pideRopa(this.c.lam, V.q); if (f.lista) { const C = this.cu ||= new Cuerpos(this.escena, this.c, VS_HEAD, FS_HEAD); if (!C.lleno) { if (vivo && an.vis && !an.mun) this.vive(an.vis, i, scale); C.pon(this, i); ROPA.n++; c[i + 3] = 3; } } }
    if (!m || gib || (mask & SIN_CARA) || t < CARAS.umbral) return;
    if (!CARAS.lista) { pideCaras(V.q); return; } const R = this.ro ||= new Rostros(this.escena, this.tipo, this.c, VS_HEAD); if (R.lleno) return; CARAS.n++; c[i + 3] = c[i + 3] ? 2 : 1;
    // parpadeo, ojos que saltan de un sitio a otro y párpados apretados al disparar
    const s = sem, T = performance.now() / 1000 + s * 97, zo = this.c.zombie, b = T * (0.21 + s * 0.1) % 1, e = Math.floor(T * (0.7 + s * 0.5)), az = Math.sin(e * 127.1 + s * 311.7) * 43758.5453, f = az - Math.floor(az);
    R.pon(this, i, k, Math.max(zo ? 0 : Math.max(0, 1 - Math.abs(b - 0.02) * 60), Math.min(0.45, (this.m4.array[i + 3] || 0) * 0.5)), an.habla > performance.now() / 1000 ? (an.voz ? VISTA.boca * 1.35 : (0.5 + 0.5 * Math.sin(T * 17) * Math.sin(T * 5.3)) * 1.1) : 0, zo ? (f - 0.5) * 0.25 : f < 0.45 ? 0 : (f - 0.72) * 1.1);
  }
  /** Postura de cerca: la calcula «esqueleto.js» y desde aquí todos (cuerpo, rostro, sombra) leen esa fila en lugar de la mezcla a bulto. */
  vive(m, i, s) {
    const r = vive(this.c, m, this.p.array[i + 3], s); if (r < 0) return; const Q = this.a.array, B = this.b.array, D = this.d.array, V = this.v.array, H = this.m4.array; Q[i] = Q[i + 1] = -(r + 1); Q[i + 2] = B[i + 3] = D[i] = D[i + 1] = D[i + 2] = V[i + 2] = V[i + 3] = H[i] = H[i + 1] = H[i + 2] = H[i + 3] = 0;
  }
  end() {
    this.L?.end(); this.ro?.end(); this.cu?.end(); if (this.otros) for (const o of this.otros) o.end();
    this.g.instanceCount = this.n; this.m.visible = this.n > 0; if (!this.n) return;
    for (const a of [this.p, this.a, this.t, this.e, this.b, this.d, this.v, this.m4, this.ca]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}
/** Posición de una articulación en el mundo: de ahí salen los trozos y los chorros de sangre. */
export function jointAt(type, an, b, x, y, z, yaw, s) {
  const c = A.char[type], f = Math.round(an.mix) ? an.fb : an.fa, M = c.mat, o = (f * 16 + b) * 12, J = c.J[b], r = (k) => (M[o + k * 4] * J[0] + M[o + k * 4 + 1] * J[1] + M[o + k * 4 + 2] * J[2]) / 32767 + M[o + k * 4 + 3] / 4096;
  const px = r(0) * s, py = r(1) * s, pz = r(2) * s, C = Math.cos(yaw), S = Math.sin(yaw); return [x + px * C + pz * S, y + py, z - px * S + pz * C];
}
/** Estado de animación de la simulación: qué hace el cuerpo y por dónde va. Lo que se ve lo decide «mueve.js» a partir de esto. */
export class Anim {
  constructor(type, clip) { const t = A.char[type]; this.c = t.clips; this.alt = t.alt; this.k = t; this.sem = rnd(); this.fa = this.fb = this.mix = 0; this.clip = null; this.speed = 1; this.t = 0; this.var = 0; this.vis = null; this.play(clip, true); this.t = rnd() * this.cur.dur; }
  /** Empieza un movimiento. Los de un solo golpe eligen versión cada vez; los que se repiten, siempre la del individuo. */
  play(name, force, v) { if (this.clip === name && !force) return; this.clip = name; this.speed = 1; const L = this.alt[name] || this.alt.idle, n = L.length; this.var = v ?? (n < 2 ? 0 : (this.c[L[0]].loop ? this.sem : rnd()) * n | 0); this.cur = this.c[L[this.var % n]]; this.t = 0; }
  /** Como `play`, pero la recarga dura lo que tarda el arma y se hace de rodillas o de pie según `v`. */
  carga(name, t, v) { if (name !== 'reload') return this.play(name); if (this.clip !== name) { this.play(name, false, v); this.speed = Math.max(0.4, Math.min(1.6, this.cur.dur / Math.max(0.5, t))); } }
  /** Sigue el movimiento de otro cuerpo con distinto equipo, sin que se note el cambio. */
  hereda(o) { this.sem = o.sem; this.fijo = o.fijo; if (o.vis) { this.vis = o.vis; o.vis.cambia(this.k); } }
  get done() { return this.t >= this.cur.dur; }
  /** Sacudida que se ve al recibir un golpe (dirección en el mundo) o al disparar. */
  golpe(x, z, k) { const l = Math.hypot(x, z) || 1; this.ix = (this.ix || 0) + x / l * k; this.iz = (this.iz || 0) + z / l * k; }
  /** Ritmo del paso a la velocidad `v`. */
  pace(v, s) { const c = this.cur; return c.dist ? Math.max(0.35, Math.min(2.4, v * c.dur / (c.dist * s))) : 1; }
  step(dt) { const c = this.cur; this.t += dt * this.speed; let f; if (c.loop) { if (this.t > c.dur) this.t %= c.dur; f = this.t / c.dur * c.n; } else f = Math.min(c.n - 1, this.t / c.dur * (c.n - 1)); const i = Math.floor(f) % c.n; this.fa = c.start + i; this.fb = c.start + (c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1)); this.mix = f - Math.floor(f); }
}
