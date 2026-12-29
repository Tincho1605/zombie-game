// Lo que la luz hace después de dibujar la escena: brillo de lo que deslumbra, reflejos de la propia imagen en el agua y luz que se ve en el aire. Y la corrección de color.
import * as THREE from 'three'; import { LUZ, CIELOR, CHARCO } from './luz.js';
const FS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', HF = { type: THREE.HalfFloatType, depthBuffer: false };
const pase = (fragmentShader, uniforms, mas = {}) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...mas });
const rt = () => new THREE.WebGLRenderTarget(4, 4, HF), PUNTO = 'vec3 P(vec2 u){ float k = texture2D(d,u).r; if (per > .5) { float z = 126./(1400.-k*1399.91); return vec3((u*2.-1.)*hv*z, -z); } return vec3((u*2.-1.)*hv, -k*fz); } float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }';

/** Brillo: la imagen se reduce varias veces y se vuelve a ampliar sumando, así el halo va del borde de una bombilla a media pantalla sin escalones. */
export class Brillo {
  constructor() {
    this.r = [0, 1, 2, 3, 4, 5].map(rt); this.n = 6;
    // el primer paso separa lo que deslumbra y no deja que un solo punto muy vivo parpadee
    this.entra = pase('varying vec2 v; uniform sampler2D t; uniform vec2 px; vec3 q(vec2 o){ vec3 c = min(texture2D(t, v+o*px).rgb, vec3(40.)); float l = max(c.r,max(c.g,c.b)), k = max(l-1.12, 0.); k = max(k, .5*pow(clamp(l-.80,0.,.64),2.)/.64); return c*k/max(l,1e-4); } void main(){ vec3 s = vec3(0.); float w = 0.; for (int i=0;i<4;i++) { vec3 c = q((vec2(i&1,i>>1)-.5)*2.); float k = 1./(1.+max(c.r,max(c.g,c.b))*.35); s += c*k; w += k; } gl_FragColor = vec4(s/w, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.baja = pase(`varying vec2 v; uniform sampler2D t; uniform vec2 px; vec3 q(float x, float y){ return texture2D(t, v+vec2(x,y)*px).rgb; }
      void main(){ vec3 c = q(0.,0.)*.125+(q(-2.,-2.)+q(2.,-2.)+q(-2.,2.)+q(2.,2.))*.03125+(q(0.,-2.)+q(-2.,0.)+q(2.,0.)+q(0.,2.))*.0625+(q(-1.,-1.)+q(1.,-1.)+q(-1.,1.)+q(1.,1.))*.125; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.sube = pase(`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float k; vec3 q(float x, float y){ return texture2D(t, v+vec2(x,y)*px).rgb; }
      void main(){ gl_FragColor = vec4((q(0.,0.)*4.+(q(-1.,0.)+q(1.,0.)+q(0.,-1.)+q(0.,1.))*2.+q(-1.,-1.)+q(1.,-1.)+q(-1.,1.)+q(1.,1.))/16.*k, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.9 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  }
  talla(W, H, q) { const d = q === 'high' ? 2 : 4; this.n = q === 'high' ? 6 : q === 'mid' ? 5 : 4; this.r.forEach((t, i) => (i < this.n ? t.setSize(Math.max(2, W / (d << i) | 0), Math.max(2, H / (d << i) | 0)) : t.setSize(2, 2))); }
  haz(full, tex, W, H) {
    const R = this.r, E = this.entra.uniforms, B = this.baja.uniforms, S = this.sube.uniforms; E.t.value = tex; E.px.value.set(W / R[0].width / 4 / W, H / R[0].height / 4 / H); full(this.entra, R[0]);
    for (let i = 1; i < this.n; i++) { B.t.value = R[i - 1].texture; B.px.value.set(1 / R[i - 1].width, 1 / R[i - 1].height); full(this.baja, R[i]); }
    for (let i = this.n - 1; i > 0; i--) { S.t.value = R[i].texture; S.px.value.set(1 / R[i].width, 1 / R[i].height); full(this.sube, R[i - 1], true); } return R[0].texture;
  }
}

/** Reflejos: donde el suelo está mojado o hay agua, cristal o chapa lisa, se busca en la propia imagen lo que se vería reflejado. Guarda la diferencia con el cielo que el material ya puso. */
export class Reflejos {
  constructor() {
    this.r = rt(); const u = this.u = { ...LUZ, t: { value: null }, d: { value: null }, lm: { value: null }, hv: { value: new THREE.Vector2() }, per: { value: 0 }, fz: { value: 1499 }, vi: { value: new THREE.Matrix4() }, L: { value: 20 }, lC: { value: null } };
    this.m = pase(`varying vec2 v; uniform sampler2D t,d,lm; uniform vec2 hv; uniform float per,fz,L; uniform mat4 vi; uniform vec3 lC; ${CIELOR} ${CHARCO} ${PUNTO}
      vec2 U(vec3 q){ return (per > .5 ? q.xy/(hv*max(.01,-q.z)) : q.xy/hv)*.5+.5; }
      void main(){ gl_FragColor = vec4(0.); float a = texture2D(t,v).a; vec2 tz = vec2(textureSize(d,0)), v1 = (floor(v*tz)+.5)/tz; if (a > .985 || texture2D(d,v1).r > .99996) return; vec3 p = P(v1), w = (vi*vec4(p,1.)).xyz, up = (vec4(0.,1.,0.,0.)*vi).xyz, n = up; if (w.z > 1342.) return; float ref = 1.-a; // bajo tierra no hay agua ni cielo que reflejar
        if (a < .13 && abs(w.y) < .5) ref = charco(w.xz)*.36;
        if (ref < .02) return;
        if (w.y > .35) { vec2 e = 1./vec2(textureSize(d,0)); vec3 x = P(v1+vec2(e.x,0.))-p, b = p-P(v1-vec2(e.x,0.)), y = P(v1+vec2(0.,e.y))-p, c = p-P(v1-vec2(0.,e.y)); n = normalize(cross(abs(x.z)<abs(b.z)?x:b, abs(y.z)<abs(c.z)?y:c)); }
        else { vec2 g = gotas(w.xz)*.35; if (w.y < -.4) { float h = eT*.05; g += (vec2(textureLod(eMac,w.xz/9.+h,0.).r, textureLod(eMac,w.zx/7.-h,0.).g)-.5)*.16; } n = normalize((vec4(g.x,1.,g.y,0.)*vi).xyz); }
        vec3 V = per > .5 ? normalize(-p) : vec3(0.,0.,1.), r = reflect(-V, n); float j = ign(gl_FragCoord.xy), s0 = 0., hit = 0., px = (per > .5 ? -p.z : 1.)*hv.y*2./tz.y*1.6; vec2 u = v;
        for (int i=0;i<PASOS;i++) { float s = .12+L*pow((float(i)+j)/float(PASOS), 1.7); vec3 q = p+r*s; u = U(q); if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1. || (per > .5 && q.z > -.1)) break; float dz = P(u).z-q.z;
          if (dz > .03+px+s*.004 && dz < max(1.2,(s-s0)*1.8)) { float A = s0, B = s; for (int k=0;k<5;k++) { float m = (A+B)*.5; q = p+r*m; if (P(U(q)).z-q.z > .015+px*.6) B = m; else A = m; } u = U(p+r*B); hit = 1.-smoothstep(.75,1.,s/L); break; } s0 = s; }
        if (hit <= 0.) return; vec2 b = smoothstep(vec2(0.), vec2(.06), u)*smoothstep(vec2(0.), vec2(.06), 1.-u); hit *= b.x*b.y; vec3 c = min(texture2D(t,u).rgb, vec3(12.));
        if (eNoc > .02 && per < .5) c *= 1.+texture2D(lm,u).rgb*eNoc*5.; vec3 wr = (vi*vec4(r,0.)).xyz; gl_FragColor = vec4((c-cielo(wr,.06,w.xz))*ref*hit, 1.); }`, u, { defines: { PASOS: 20 } });
  }
  talla(W, H, q) { this.r.setSize(Math.max(2, W / 2 | 0), Math.max(2, H / 2 | 0)); const n = q === 'high' ? 22 : 12; if (this.m.defines.PASOS !== n) { this.m.defines.PASOS = n; this.m.needsUpdate = true; } }
}

/** Luz en el aire: el polvo, la humedad y la niebla dejan ver los rayos del sol entre los edificios y los haces de focos y faros. Va a un tercio de resolución y se suaviza. */
export class Aire {
  constructor() {
    this.r = [rt(), rt()]; const u = this.u = { d: { value: null }, lm: { value: null }, tS: { value: null }, mS: { value: new THREE.Matrix4() }, hv: { value: new THREE.Vector2() }, per: { value: 0 }, fz: { value: 1499 }, vi: { value: new THREE.Matrix4() }, D: { value: new THREE.Vector3() }, lC: { value: null },
      sol: { value: new THREE.Vector3() }, cie: { value: new THREE.Vector3() }, be: { value: 0 }, bn: { value: 0 }, eMac: LUZ.eMac, eSd: LUZ.eSd, eT: LUZ.eT, alto: { value: 14 }, sm: { value: 1 } };
    this.m = pase(`precision highp sampler2DShadow; varying vec2 v; uniform sampler2D d,lm,eMac; uniform sampler2DShadow tS; uniform mat4 mS,vi; uniform vec2 hv; uniform float per,fz,be,bn,alto,sm,eT; uniform vec3 D,lC,sol,cie,eSd; ${PUNTO}
      void main(){ vec3 p = P(v), w = (vi*vec4(p,1.)).xyz, o, r; float T; if (per > .5) { o = cameraPosition; r = w-o; T = length(r); r /= T; T = min(T, 80.); } else { o = w; r = D; T = max(0., (alto*1.9-max(w.y,-1.))/D.y); if (w.y < -1.) o.y = 0.; }
        float j = ign(gl_FragCoord.xy), ds = T/float(PASOS), S = 0., A = 0.; vec3 N = vec3(0.);
        for (int i=0;i<PASOS;i++) { vec3 x = o+r*ds*(float(i)+j); float h = max(x.y,0.), q = exp(-h/alto)*(.45+1.1*textureLod(eMac, x.xz/73.+vec2(eT*.004,h*.013), 2.).r); vec4 c = mS*vec4(x,1.); float s = sm > .5 && all(greaterThan(c.xyz,vec3(0.))) && all(lessThan(c.xyz,vec3(1.))) ? texture(tS, vec3(c.xy, c.z-.0006)) : 1.; S += q*s; A += q;
          if (bn > 0.) { vec3 l = per > .5 ? textureLod(lm, vec2(x.x-lC.x, lC.y-x.z)/(2.*lC.z)+.5, 0.).rgb : textureLod(lm, v-vec2(0., (h-max(w.y,0.))*.743/(2.*hv.y))-vec2(0., max(w.y,0.)*.743/(2.*hv.y)), 0.).rgb; N += (per > .5 ? l/(1.+l*.9) : min(l,vec3(3.)))*exp(-h*.38); } }
        float co = dot(per > .5 ? r : -D, eSd), g = .70, f = per > .5 ? .35+.65*(1.-g*g)/pow(max(.02,1.+g*g-2.*g*co),1.5)*.55 : 1.; float od = be*A*ds; N *= ds*bn; if (per > .5) N /= 1.+N*2.6; /* a ras de suelo se atraviesa mucha neblina: sin tope, varios focos juntos queman la imagen */ if (per < .5) { S = max(0., S-.6*A); od *= .45; } gl_FragColor = vec4(sol*S*ds*be*f+cie*od*.45+N, exp(-od)); }`, u, { defines: { PASOS: 12 } });
    this.b = pase('varying vec2 v; uniform sampler2D t; uniform vec2 s; void main(){ vec4 c = texture2D(t,v)*.227; c += (texture2D(t,v+s*1.385)+texture2D(t,v-s*1.385))*.3162; c += (texture2D(t,v+s*3.231)+texture2D(t,v-s*3.231))*.0703; gl_FragColor = c; }', { t: { value: null }, s: { value: new THREE.Vector2() } });
  }
  talla(W, H, q) { const k = q === 'high' ? 3 : 4, n = q === 'high' ? 16 : 9; for (const t of this.r) t.setSize(Math.max(2, W / k | 0), Math.max(2, H / k | 0)); if (this.m.defines.PASOS !== n) { this.m.defines.PASOS = n; this.m.needsUpdate = true; } }
  haz(full) { const [a, b] = this.r, B = this.b.uniforms; full(this.m, a); B.t.value = a.texture; B.s.value.set(1 / a.width, 0); full(this.b, b); B.t.value = b.texture; B.s.value.set(0, 1 / a.height); full(this.b, a); return a.texture; }
}

// ---------- corrección de color ----------
/** Por bioma: som (tinte de las sombras), luz (tinte de las luces), s (saturación), c (contraste), m (tonos medios; más de 1 aclara). De noche y al caer el sol se mezcla con las suyas. */
export const GRADO = {
  desierto: { som: [0.94, 0.98, 1.10], luz: [1.07, 1.0, 0.90], s: 1.03, c: 0.05, m: 1.0 }, nieve: { som: [0.88, 0.97, 1.16], luz: [1.01, 1.01, 1.0], s: 0.94, c: 0.05, m: 1.0 }, selva: { som: [0.88, 1.0, 1.06], luz: [1.03, 1.0, 0.94], s: 0.96, c: 0.06, m: 1.03 },
  valle: { som: [0.90, 0.98, 1.10], luz: [1.05, 0.99, 0.95], s: 0.90, c: 0.04, m: 1.02 }, ciudad: { som: [0.87, 0.98, 1.13], luz: [1.07, 1.0, 0.91], s: 1.04, c: 0.07, m: 1.05 }, bajo: { som: [0.95, 0.97, 1.05], luz: [1.08, 0.99, 0.86], s: 0.96, c: 0.06, m: 1.05 },
};
const NOCHE = { som: [0.86, 0.96, 1.16], luz: [1.07, 1.0, 0.88], s: 1.0, c: -0.02, m: 1.18 }, OCASO = { som: [0.90, 0.92, 1.16], luz: [1.14, 0.98, 0.80], s: 1.04, c: 0.10, m: 0.98 };
/** Lo que elige quien juega: cuánto se nota la gradación, saturación y contraste de más. */
export const COLORES = { natural: { n: 'Natural', k: 1, s: 1, c: 0 }, cine: { n: 'Cine', k: 1.75, s: 0.88, c: 0.14 }, vivo: { n: 'Vivo', k: 1.1, s: 1.2, c: 0.06 }, neutro: { n: 'Sin retocar', k: 0, s: 1, c: -0.05 } };
/** Lleva los uniformes `f` hacia la gradación de este momento. n: noche, o: ocaso, q: cuánto se acerca. */
export function gradua(f, G, n, o, q, cual = 'natural') {
  const C = COLORES[cual] || COLORES.natural, Z = (k, i) => { const v = (x) => (i === undefined ? x[k] : x[k][i]), a = v(G) + (v(OCASO) - v(G)) * o; return a + (v(NOCHE) - a) * n; }, va = (v, x) => v + (x - v) * q;
  for (const [u, k] of [[f.cS, 'som'], [f.cL, 'luz']]) u.value.set(...[0, 1, 2].map((i) => va(u.value.getComponent(i), 1 + (Z(k, i) - 1) * C.k))); f.cM.value.set(va(f.cM.value.x, (1 + (Z('s') - 1) * C.k) * C.s), va(f.cM.value.y, Z('c') * C.k + C.c), va(f.cM.value.z, Z('m')));
}
/** Curva de película: la del estándar ACES (ajuste de Stephen Hill), que lleva las luces hacia el blanco en vez de quemarlas en un color. */
export const CURVA = `vec3 tm(vec3 c){ c *= 1.85; c = vec3(dot(c,vec3(.59719,.35458,.04823)), dot(c,vec3(.07600,.90834,.01566)), dot(c,vec3(.02840,.13383,.83777))); c = (c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  return clamp(vec3(dot(c,vec3(1.60475,-.53108,-.07367)), dot(c,vec3(-.10208,1.10813,-.00605)), dot(c,vec3(-.00327,-.07276,1.07602))),0.,1.); }`;
