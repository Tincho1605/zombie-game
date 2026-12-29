// Luz física compartida por todos los materiales: el cielo que se refleja en ellos, la humedad que deja la lluvia, los charcos y lo que da luz por la noche.
import * as THREE from 'three';
/**
 * eHz, eZe, eSu: color del horizonte, de lo alto y del suelo que se refleja; eSol: color del sol; eSd: hacia dónde está; eMoj: humedad (0 seco, 1 empapado); eNoc: noche; eT: reloj; eLl: lluvia que cae ahora;
 * eMac: manchas grandes, para nubes y charcos; uPb: cuánto cuentan los mapas físicos (0 si no se han bajado o la calidad es baja).
 */
export const LUZ = {
  eHz: { value: new THREE.Vector3(0.9, 0.85, 0.75) }, eZe: { value: new THREE.Vector3(0.25, 0.4, 0.65) }, eSu: { value: new THREE.Vector3(0.3, 0.25, 0.2) }, eSol: { value: new THREE.Vector3(1.2, 1.1, 0.9) }, eSd: { value: new THREE.Vector3(0, 1, 0) },
  eMoj: { value: 0 }, eNoc: { value: 0 }, eT: { value: 0 }, eLl: { value: 0 }, eMac: { value: null }, uPb: { value: 0 },
};
/** Lo que un reflejo ve del cielo. r: hacia dónde mira; ru: rugosidad, que lo emborrona; o: desplazamiento, para que dos sitios no reflejen la misma nube. */
export const CIELOR = `uniform vec3 eHz,eZe,eSu,eSol,eSd; uniform float eMoj,eNoc,eT,eLl; uniform sampler2D eMac;
  vec3 cielo(vec3 r, float ru, vec2 o){ float y = r.y, w = .035+ru*.8; vec3 up = mix(eHz, eZe, pow(clamp(y*(1.-ru*.45)+ru*.12,0.,1.),.5));
    if (ru < .5 && y > .04) { vec2 u = r.xz/(y+.22)*.13+o*.0011+eT*.00055; float a = textureLod(eMac,u,1.+ru*5.).r*.62+textureLod(eMac,u*2.7+.31,1.+ru*5.).g*.38; up = mix(up, eHz*1.12+eSol*.05, smoothstep(.46,.66,a)*(1.-ru*2.)*.75*smoothstep(.04,.2,y)); }
    return mix(eSu, up, smoothstep(-w,w,y))+eSol*mix(.16,.035,ru)*pow(max(dot(r,eSd),0.), mix(48.,3.,ru)); }`;
/** Dónde se queda el agua y las ondas de las gotas al caer. */
export const CHARCO = `float charcoU(vec2 w, float mas){ if (eMoj < .03) return 0.; float n = textureLod(eMac,w/37.,2.).r*.56+textureLod(eMac,w.yx/13.+.4,2.).g*.36+textureLod(eMac,w/4.1,2.).b*.08, u = .745-.165*eMoj+mas; return smoothstep(u,u+.035,n); }
  float charco(vec2 w){ return charcoU(w, 0.); }
  vec2 gotas(vec2 w){ vec2 s = vec2(0.); if (eLl > .02) for (int k=0;k<2;k++) { vec2 p = w*(k==0 ? 1.7 : 2.9)+float(k)*7.3, i = floor(p), f = fract(p)-.5; float h = fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453), t = fract(eT*1.1+h); vec2 q = f-(vec2(h,fract(h*7.7))-.5)*.5; float d = length(q); s += q/max(d,.001)*sin((d-t*.5)*40.)*smoothstep(.10,.0,abs(d-t*.5))*(1.-t)*.35*eLl; } return s; }`;
/** Cuánto refleja una superficie según su color de frente, su rugosidad y el ángulo (aproximación de Karis). */
export const FRESNEL = 'vec3 brilla(vec3 F, float ru, float nv){ vec4 r = ru*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a = min(r.x*r.x, exp2(-9.28*nv))*r.x+r.y; vec2 q = vec2(-1.04,1.04)*a+r.zw; return F*q.x+min(1.,50.*F.g)*q.y; }';

// ---------- mapas físicos de los modelos ----------
const nada = new THREE.DataTexture(new Uint8Array([128, 128, 200, 128]), 1, 1); nada.needsUpdate = true;
const MAPAS = {}; let lado = 0, pide = null, q0 = 'high';
/** Uniforme con la lámina de un atlas; hasta que se baja vale una plana. */
export const mapaFisico = (g) => (MAPAS[g] ||= { value: nada });
/**
 * Baja relieve, rugosidad, metal y luz de cada atlas con el menú ya en pantalla (assets/pbr, hechos por tools/blender/pbr.py). En alta van enteros, en media a la mitad y en baja no se usan.
 * espera: lo que debe bajar antes.
 */
export function pideMapas(q, espera) {
  q0 = q; const L = q === 'high' ? 1 : q === 'mid' ? 0.5 : 0; LUZ.uPb.value = L && lado ? 1 : 0; if (!L || lado >= L || pide) return pide;
  return (pide = (async () => {
    for (let i = 0; i < 240 && espera?.(); i++) await new Promise((f) => setTimeout(f, 250));
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }), hay = {};
    for (const n of Object.keys(MAPAS)) {
      const r = await fetch(`assets/pbr/${n}.webp`); if (!r.ok) throw new Error('mapa ' + n); const b = await createImageBitmap(await r.blob()), W = Math.max(256, b.width * L | 0), D = new Uint8Array(W * W * 4); cv.width = W; cv.height = W * 4; g.drawImage(b, 0, 0, W, W * 4); b.close();
      for (let c = 0; c < 4; c++) { const p = g.getImageData(0, c * W, W, W).data; for (let k = 0; k < p.length; k += 4) D[k + c] = p[k]; if (c & 1) await new Promise((f) => setTimeout(f, 8)); }
      const t = new THREE.DataTexture(D, W, W); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; hay[n] = t;
    }
    for (const n in hay) { if (MAPAS[n].value !== nada) MAPAS[n].value.dispose(); MAPAS[n].value = hay[n]; } lado = L; LUZ.uPb.value = q0 === 'low' ? 0 : 1; cv.width = cv.height = 1;
  })().catch((e) => console.info('Sin mapas físicos: ' + e.message)).finally(() => { pide = null; }));
}
