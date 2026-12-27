// Cuerpos de cerca. Desde lejos basta la malla ligera, con un color por vértice; cuando la cámara se acerca, el mismo individuo se dibuja con
// la malla detallada y su lámina de tela: pliegues, costuras, correas, manchas y roturas. Cada familia (tropa, refugio, infectados…) se baja la primera vez que hace falta.
import * as THREE from 'three'; import { A, bytes, raw } from './assets.js'; import { relief } from './relief.js'; import { GRANO } from './grano.js'; import { melena } from './caras.js'; import { VIVO, PIEL } from './esqueleto.js';
export const ROPA = { umbral: 9, base: 9, tope: 90, n: 0, fam: {}, malla: {} };
const DATOS = ['iPos', 'iAnim', 'iTint', 'iEx', 'iBl', 'iDy', 'iPv', 'iMi', 'iCa'];

async function lamina(b64, srgb, media) {
  const op = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let b = await createImageBitmap(new Blob([raw(b64)], { type: 'image/webp' }), op);
  if (media) { const m = await createImageBitmap(b, { ...op, resizeWidth: b.width >> 1, resizeHeight: b.height >> 1, resizeQuality: 'high' }); b.close(); b = m; }
  const t = new THREE.Texture(b); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = media ? 4 : 8; t.onUpdate = () => { t.onUpdate = null; t.source.data = { width: b.width, height: b.height, close() {} }; b.close(); }; t.needsUpdate = true; return t;
}
function malla(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), V = h.verts; let o = 4 + n; const de = (T, k) => { const a = new T(buf.slice(o, o + k * T.BYTES_PER_ELEMENT)); o += k * T.BYTES_PER_ELEMENT; return a; };
  const p = de(Int16Array, V * 3), uv = de(Uint16Array, V * 2), idx = de(Uint16Array, h.tris * 3), nor = de(Int8Array, V * 3), b = de(Uint8Array, V * 4), w = de(Uint8Array, V * 4), pos = new Float32Array(V * 3), sk = new Float32Array(V * 3);
  // cuatro huesos por punto; el cuarto peso es lo que falta hasta uno, y en su sitio viaja lo suelta que va la tela ahí
  for (let i = 0; i < V * 3; i++) pos[i] = p[i] / 8192; for (let i = 0; i < V; i++) { const s = w[i * 4] + w[i * 4 + 1] || 1; sk[i * 3] = b[i * 4]; sk[i * 3 + 1] = b[i * 4 + 1]; sk[i * 3 + 2] = w[i * 4] / s; }
  return { h, idx: new THREE.BufferAttribute(idx, 1), position: new THREE.BufferAttribute(pos, 3), uv: new THREE.BufferAttribute(uv, 2, true), normal: new THREE.BufferAttribute(nor, 3, true), aSkin: new THREE.BufferAttribute(sk, 3), aHu: new THREE.BufferAttribute(b, 4), aPe: new THREE.BufferAttribute(w, 4, true) };
}
/** Baja una familia: mallas y láminas. */
async function baja(f, lam, q) { try { const d = await (await fetch(`assets/ropa_${lam}.json`)).json(); for (const k in d.m) ROPA.malla[k] = malla(await bytes(d.m[k])); [f.color, f.relieve] = await Promise.all([lamina(d.c, true, q !== 'high'), lamina(d.n, false, q !== 'high')]); f.lista = true; } catch (e) { f.mal = true; console.warn('Sin ropa de cerca:', lam, e.message); } }
const COLA = []; let ocupada = false;
const sigue = () => { const f = !ocupada && COLA.shift(); if (!f) return; ocupada = true; f.va = true; baja(f, f.lam, f.q).then(() => { ocupada = false; sigue(); }); };
/** Pide la ropa de una familia; mientras llega sigue la malla ligera. Van de una en una para no dar tirones, y la que se está viendo pasa delante de las que solo se preparan. */
export function pideRopa(lam, q, prisa = true) {
  if (!lam) return; let f = ROPA.fam[lam]; if (f) { if (prisa && !f.va && !f.urge) { f.urge = true; COLA.splice(COLA.indexOf(f), 1); const i = COLA.findIndex((x) => !x.urge); COLA.splice(i < 0 ? COLA.length : i, 0, f); } return f; }
  f = ROPA.fam[lam] = { lista: false, lam, q, urge: prisa }; if (prisa) { const i = COLA.findIndex((x) => !x.urge); COLA.splice(i < 0 ? COLA.length : i, 0, f); } else COLA.push(f); sigue(); return f;
}

/** Toda la ropa, en fila y sin prisa, antes de que haga falta: así nadie sale en primer plano con el cuerpo de lejos. */
export function vestuario(q) { if (q !== 'low') for (const n in A.char) pideRopa(A.char[n].lam, q, false); }
export const vestidos = () => Object.values(ROPA.fam).every((f) => f.lista || f.mal);

const MANCHAS = {
  h: 'c = mix(c, vec3(.34,.245,.145), smoothstep(.45,.0,q.y)*.20*n3(q*9.+vSd*9.));',
  // cada infectado lleva su propia sangre y su propia mugre encima de la que trae la lámina
  z: `float s = vSd*37.; float a = n3(q*vec3(7.,4.,7.)+s), b = n3(q*vec3(16.,6.,16.)+s*1.7), d = n3(q*38.+s), e = n3(q*90.+s); c *= mix(.86+.2*b, .84+.2*d, 1.-pi); c = mix(c, c*vec3(.78,.84,.70), smoothstep(.4,.75,a)*pi*.45);
    float st = n3(q*vec3(26.,4.5,26.)+s*.7), sp = n3(q*vec3(19.,15.,19.)+s*2.3), fr = smoothstep(-.02,.16,q.z)*smoothstep(.85,1.4,q.y); float bl = smoothstep(.655,.70,st*.50+sp*.32+d*.13+e*.07+fr*.12*step(.35,vSd)); c = mix(c, vec3(.075,.008,.006)*(.6+.8*d), bl*.82); wet = bl*.55;
    c = mix(c, vec3(.16,.11,.065), smoothstep(.55,.0,q.y)*.42*b+(1.-pi)*smoothstep(.60,.78,b)*.25);`,
  // las criaturas ya traen lo suyo pintado: solo salpicaduras sueltas y polvo en los pies
  m: `float s = vSd*37.; float a = n3(q*vec3(16.,6.,16.)+s), d = n3(q*38.+s), e = n3(q*90.+s); c *= .86+.18*a+.10*d; float bl = smoothstep(.73,.80,n3(q*vec3(22.,5.,22.)+s*.7)*.55+n3(q*vec3(19.,15.,19.)+s*2.3)*.3+d*.12+e*.06); c = mix(c, vec3(.075,.008,.006)*(.6+.8*d), bl*.65); wet = bl*.5; c = mix(c, vec3(.16,.11,.065), smoothstep(.45,.0,q.y)*.30*a);`,
};
/** Piel de cuatro huesos, y la tela detrás: cada punto persigue su sitio con el retraso que le toca a la prenda, sin separarse más de un palmo. */
const CUATRO = `for(int i=0;i<4;i++){ float w=i<3?aPe[i]:1.-aPe.x-aPe.y-aPe.z; if(w>.004) bone(int(aHu[i]+.5),w); } vec4 v=vec4(position,1.); p=vec3(dot(K0,v),dot(K1,v),dot(K2,v));
      if(aPe.w>.02&&iAnim.x<0.){ int r=int(-iAnim.x)-1; vec4 A=vec4(0.),B=A,C=A; for(int i=0;i<4;i++){ float w=i<3?aPe[i]:1.-aPe.x-aPe.y-aPe.z; if(w>.004){ int c=48+int(aHu[i]+.5)*3; A+=texelFetch(tV,ivec2(c,r),0)*w; B+=texelFetch(tV,ivec2(c+1,r),0)*w; C+=texelFetch(tV,ivec2(c+2,r),0)*w; } }
        vec3 d=vec3(dot(A,v),dot(B,v),dot(C,v))-p; p+=d*aPe.w*min(1.,.10/max(length(d),1e-4)); }`;
/** Los cuerpos detallados de un tipo. Comparte esqueleto y posturas con la multitud a la que sirve. */
export class Cuerpos {
  constructor(scene, c, VS, FS, max = 64) {
    const f = ROPA.fam[c.lam], M = ROPA.malla[c.nombre]; if (!M.peinada) { M.peinada = true; const s = M.aSkin.array, w = M.aPe.array; melena(M.position.array, s, c.J[3][1], c.J[3][1] / 1.53); for (let i = 0; i < w.length / 4; i++) if (s[i * 3 + 1] > 20) { w[i * 4] = 255; w[i * 4 + 1] = w[i * 4 + 2] = 0; w[i * 4 + 3] = 190; } } this.max = max; this.n = 0; const g = new THREE.InstancedBufferGeometry(); g.setIndex(M.idx); for (const k of ['position', 'uv', 'normal', 'aSkin', 'aHu', 'aPe']) g.setAttribute(k, M[k]);
    this.at = DATOS.map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; this.g = g;
    const z = c.zombie, bicho = M.h.bicho, im = f.color.image, U = { tB: { value: c.bones }, tV: VIVO.u, uJ: { value: c.J.map((j) => new THREE.Vector3(...j)) }, uRopa: { value: f.color }, uReli: { value: f.relieve }, uKp: { value: new THREE.Vector3(...M.h.kp) }, uAl: { value: im.height / im.width } };
    const V = VS.replace('attribute vec4 vcol;', 'attribute vec4 aHu,aPe;').replace('varying vec4 vC;', '').replace(PIEL, CUATRO), F = FS.replace('varying vec4 vC;', '');
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, shadowSide: THREE.BackSide }); m.customProgramCacheKey = () => 'cuerpo-' + (bicho ? 'm' : z ? 'z' : 'h');
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { tGr: GRANO.tex, uGr: GRANO.k }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iCa; varying vec2 vU; varying vec3 vPl,vTi; varying float vAr;\n' + V).replace('#include <beginnormal_vertex>', 'vec3 pz = pose(); vec3 objectNormal = rotY(poseN(), iPos.w);')
        .replace('#include <begin_vertex>', 'vU = uv; vR = position; vSd = iEx.w; vFl = iTint.w; vPl = iCa.rgb; vTi = iTint.rgb; vPi = 0.; vAr = aSkin.x > 13.5 && aSkin.x < 14.5 ? 1. : 0.; vec3 transformed = rotY(pz, iPos.w)+iPos.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRopa,uReli; uniform highp sampler2DArray tGr; uniform float uGr; vec4 tel; uniform vec3 uKp; uniform float uAl; varying vec2 vU; varying vec3 vPl,vTi; varying float vAr; float pi, corte;\n' + F)
        .replace('#include <map_fragment>', `{ vec4 t = texture2D(uRopa, vU); pi = smoothstep(.62,.88,t.a); vec3 q = vR, c = t.rgb*mix(vec3(1.40), 1.26*uKp*vPl, pi)*mix(vec3(1.), vTi, 1.-.75*max(pi,vAr)); ${bicho ? MANCHAS.m : z ? MANCHAS.z : 'if (vAr < .5) ' + MANCHAS.h}
          { vec3 qx = dFdx(vR), qy = dFdy(vR), an = abs(cross(qx,qy)); float px = max(length(qx),length(qy)); tel = vec4(.5,.5,.5,0.); if (uGr > 0. && px < .008) { vec2 u = an.x > an.y && an.x > an.z ? vR.zy : an.z > an.y ? vR.xy : vR.xz; float hz = smoothstep(.008,.0018,px)*(1.-pi)*(vAr > .5 ? .35 : 1.); tel = textureGrad(tGr, vec3(u/.26,5.), (an.x > an.y && an.x > an.z ? qx.zy : an.z > an.y ? qx.xy : qx.xz)/.26, (an.x > an.y && an.x > an.z ? qy.zy : an.z > an.y ? qy.xy : qy.xz)/.26); c *= mix(1., clamp(tel.b*2.,.4,1.6), hz*.6); tel = vec4(tel.xy-.5, 0., hz); } else tel = vec4(0.); }
          corte = smoothstep(.02,.22,vGo); c = mix(c, mix(vec3(.23,.016,.012), vec3(.62,.50,.36), smoothstep(.80,.92,vGo)), corte); wet = max(wet, corte*.7); diffuseColor.rgb = c; }`)
        .replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight*(1.+vFl*vec3(1.3,.5,.4)) + vFl*vec3(.10,.018,.01);\n#include <opaque_fragment>');
      relief(s, { bump: 0, spec: 0.1, gloss: 14, rim: bicho ? 0.05 : 0.15, mat: `{ vec3 r = texture2D(uReli, vU).xyz; vec2 e = ((r.xy*2.-1.)*1.25+tel.xy*tel.w*.9)*(1.-corte), u = vec2(vU.x, -vU.y*uAl); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(u), s1 = dFdy(u); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a*s0.x+b*s1.x, B = a*s0.y+b*s1.y;
          float k = max(dot(T,T), dot(B,B)); k = k == 0. ? 0. : inversesqrt(k)*faceDirection; normal = normalize(T*(e.x*k)+B*(e.y*k)+normal*sqrt(max(.05, 1.-dot(e,e)))); gS = r.z*.55+wet*.5+pi*.04; gG = mix(10.+46.*r.z, 55., wet);
          // un corte no tiene normal propia: se usa la del plano que se ve, sin el brillo del cielo
          normal = normalize(mix(normal, normalize(cross(q0, q1)), corte)); gS = mix(gS, .16, corte); gG = mix(gG, 24., corte); }` });
      // la piel deja pasar algo de luz, igual que en el rostro
      s.fragmentShader = s.fragmentShader.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 W = pi*${z ? 'vec3(.18,.10,.07)' : 'vec3(.27,.12,.07)'}, irradiance = saturate((vec3(dot(geometryNormal, directLight.direction))+W)/(1.+W)) * directLight.color;`);
    };
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.customProgramCacheKey = () => 'cuerpo-d'; d.onBeforeCompile = (s) => { s.uniforms.tB = U.tB; s.uniforms.tV = U.tV; s.uniforms.uJ = U.uJ; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + V.replace('if(iEx.x>.5 &&', 'if(iEx.x>.5 && iEx.x<65535. &&')).replace('#include <begin_vertex>', 'vec3 pz = pose(); vR = position; vec3 transformed = rotY(pz, iPos.w)+iPos.xyz;'); };
    const me = this.m = new THREE.Mesh(g, m); me.customDepthMaterial = d; me.frustumCulled = false; me.castShadow = me.receiveShadow = true; scene.add(me);
  }
  get lleno() { return this.n >= this.max; }
  /** Copia la postura que la multitud acaba de calcular para el individuo `i`. */
  pon(t, i) { const j = this.n++ * 4, S = [t.p, t.a, t.t, t.e, t.b, t.d, t.v, t.m4, t.ca]; for (let q = 0; q < 9; q++) { const a = S[q].array, b = this.at[q].array; b[j] = a[i]; b[j + 1] = a[i + 1]; b[j + 2] = a[i + 2]; b[j + 3] = a[i + 3]; } }
  end() { this.m.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}
