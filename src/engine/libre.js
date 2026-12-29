// Cámara libre en perspectiva: lo que el motor necesita para verse a ras de suelo. Cielo, bruma de la distancia y hacia dónde miran los efectos.
import * as THREE from 'three';

export const PITCH = 42 * Math.PI / 180;
export const CAM = new THREE.Vector3(1, Math.SQRT2 * Math.tan(PITCH), 1).normalize();
const RIGHT = new THREE.Vector3(1, 0, -1).normalize(), UP = new THREE.Vector3().crossVectors(CAM, RIGHT).normalize();
/**
 * Hacia dónde mira la cámara, compartido por humo, fogonazos y balas. oD: del mundo hacia la cámara; oR y oU: derecha y arriba de la imagen;
 * oP: 1 en perspectiva; oN y oC: densidad y color de la bruma.
 */
export const OJO = { oD: { value: CAM.clone() }, oR: { value: RIGHT.clone() }, oU: { value: UP.clone() }, oP: { value: 0 }, oN: { value: 0 }, oC: { value: new THREE.Color(1, 1, 1) } };
/** `ojo(p)`: dirección de un punto hacia la cámara. `lejos(p)`: parte de su color que se come la bruma. */
export const MIRA = `uniform vec3 oD,oR,oU; uniform float oP; vec3 ojo(vec3 p){ return oP > .5 ? normalize(cameraPosition-p) : oD; }`;
export const BRUMA = `uniform vec3 oC; uniform float oN;`;
export const LEJOS = `uniform float oN; float lejos(vec3 p){ vec3 d = p-cameraPosition; float k = mix(length(d.xz), length(d), .3)*oN; return oN > 0. ? 1.-exp(-k*k) : 0.; }`;
export const isometrica = () => { OJO.oD.value.copy(CAM); OJO.oR.value.copy(RIGHT); OJO.oU.value.copy(UP); OJO.oP.value = 0; OJO.oN.value = 0; };

// La bruma de three.js mide la profundidad de la imagen; aquí cuenta sobre todo la distancia por el suelo, y se aclara mirando hacia el sol.
// La distancia se mide en cada punto y no en los vértices: la plancha del suelo tiene las esquinas a kilómetro y medio, y repartida desde ellas la bruma se comía el suelo entero, sombras incluidas.
const CH = THREE.ShaderChunk; CH.lights_pars_begin = '#define HAY_SOL\n' + CH.lights_pars_begin;
CH.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif';
CH.fog_vertex = '#ifdef USE_FOG\n vFogP = mvPosition.xyz;\n#endif';
CH.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogP; uniform float fogDensity;\n#endif';
CH.fog_fragment = `#ifdef USE_FOG
  if (fogDensity > 0.) { vec3 fu = viewMatrix[1].xyz; float fk = fogDensity*mix(length(vFogP-fu*dot(vFogP,fu)), length(vFogP), .3); vec3 fc = fogColor;
  #if defined(HAY_SOL) && NUM_DIR_LIGHTS > 0
    fc += directionalLights[0].color*.10*pow(max(0., dot(normalize(vFogP), directionalLights[0].direction)), 6.);
  #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, 1.-exp(-fk*fk)); }
#endif`;

/** Color del horizonte y de lo alto del cielo en cada bioma, a pleno día. nub: cuánto cielo tapan las nubes; moj: humedad de siempre; aire: cuánta luz se ve en el aire. */
export const CIELO = {
  desierto: { hz: [0.98, 0.78, 0.54], ze: [0.20, 0.36, 0.66], nub: 0.30, moj: 0, aire: 0.002 }, nieve: { hz: [0.80, 0.88, 0.97], ze: [0.36, 0.50, 0.70], nub: 0.72, moj: 0, aire: 0.0009 }, selva: { hz: [0.62, 0.72, 0.68], ze: [0.30, 0.44, 0.52], nub: 0.80, moj: 0.55, aire: 0.0014 },
  valle: { hz: [0.82, 0.88, 0.90], ze: [0.15, 0.36, 0.72], nub: 0.42, moj: 0.06, aire: 0.0009 }, ciudad: { hz: [0.82, 0.77, 0.70], ze: [0.24, 0.38, 0.58], nub: 0.55, moj: 0.42, aire: 0.0012 }, bajo: { hz: [0.03, 0.025, 0.02], ze: [0.02, 0.018, 0.015], nub: 0, moj: 0, aire: 0.003 },
};
/** Bóveda del cielo: degradado, disco del sol o de la luna, nubes que corren y estrellas. Solo existe con la cámara en perspectiva. */
export class Boveda {
  constructor(macro, sol) {
    this.u = { hz: { value: new THREE.Vector3(1, 1, 1) }, ze: { value: new THREE.Vector3() }, sc: { value: new THREE.Vector3() }, sd: { value: sol }, nt: { value: 0 }, tm: { value: 0 }, nub: { value: 0.4 }, pol: { value: 0 }, mac: { value: macro } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 hz,ze,sc,sd; uniform float nt,tm,nub,pol; uniform sampler2D mac;
        float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
        void main(){ vec3 r = normalize(d); float y = r.y, s = max(0., dot(r,sd)); vec3 c = mix(hz, ze, pow(clamp(y,0.,1.), .46)*(1.-pol));
          c += sc*(.10*pow(s,6.)+.05*pow(s,60.));
          if (nt > .3 && y > .02) { vec3 q = r*210., i = floor(q); float e = h3(i); vec3 o = q-i-.5; float b = step(.9965,e)*smoothstep(.42,.05,length(o)); c += vec3(.85,.92,1.)*b*(nt-.3)*.9*smoothstep(.02,.3,y)*(.7+.3*sin(tm*3.+e*900.)); }
          float disco = smoothstep(cos(.021), cos(.016), dot(r,sd)); c += mix(sc*5., vec3(.85,.9,1.)*(.55+.45*texture2D(mac, r.xz*9.).r)*1.6, step(.5,nt))*disco*step(0.,y);
          if (y > .012) { vec2 u = r.xz/(y+.16)*.115+vec2(tm*.00055,tm*.0002); float a = texture2D(mac,u).r*.55+texture2D(mac,u*2.63+.31).g*.29+texture2D(mac,u*6.9+.7).r*.16, q = texture2D(mac,u+sd.xz*.012).r*.55+texture2D(mac,u*2.63+.31+sd.xz*.02).g*.29, w = .70-nub*.36, k = smoothstep(w, w+.16, a)*smoothstep(.012,.16,y);
            vec3 cl = mix(hz*1.02+sc*.10, hz*.52+ze*.22, clamp((q/.84-w)*3.2,0.,1.)); cl += sc*.16*pow(s,8.); c = mix(c, cl, k*.88*(1.-pol)); }
          c = mix(c, hz*vec3(.92,.86,.80), pol*.5); gl_FragColor = vec4(c, 0.); }` });
    this.m = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), m); this.m.frustumCulled = false; this.m.renderOrder = -1000; this.m.visible = false;
  }
}
