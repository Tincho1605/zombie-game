// Render: cámara isométrica fija, sol bajo con sombras largas y posproceso propio.
import * as THREE from 'three'; import { CAM, PITCH, OJO, CIELO, Boveda, isometrica } from './libre.js'; import { Lamps } from './lights.js'; import { SEE } from './relief.js'; import { HALF } from '../game/nav.js'; import { detalle } from './assets.js'; import { GRANO, pideGrano } from './grano.js'; import { LUZ, pideMapas } from './luz.js'; import { Brillo, Reflejos, Aire, GRADO, CURVA, gradua } from './post.js';
/** Luz ambiente que reciben el humo y el polvo, que no pasan por la iluminación normal. */
export const AMB = { value: new THREE.Vector3(1, 1, 1) }, SUNC = { value: new THREE.Vector3(1.2, 1.1, 0.95) }, SKYC = { value: new THREE.Vector3(0.45, 0.5, 0.62) };

export const SUN = new THREE.Vector3(-1.35, 1.15, 0.65).normalize();
export { CAM };
/** Película: saturación, contraste, tinte y rareza (1 visión nocturna, 2 ojos de infectado, 3 cámara de seguridad). */
export const TONOS = {
  natural: { s: 1, c: 0, t: [1, 1, 1] }, guerra: { s: 0.58, c: 0.34, t: [0.97, 1.0, 1.03] }, calido: { s: 1.06, c: 0.12, t: [1.09, 1.0, 0.86] }, frio: { s: 0.80, c: 0.16, t: [0.86, 0.98, 1.14] }, terror: { s: 0.42, c: 0.42, t: [0.90, 1.0, 0.88] }, negro: { s: 0, c: 0.38, t: [1, 1, 1] },
  nocturna: { s: 0, c: 0.10, t: [0.42, 1.12, 0.50], x: 1 }, infectado: { s: 0.22, c: 0.42, t: [1.22, 0.76, 0.62], x: 2 }, vigilancia: { s: 0.35, c: 0.14, t: [0.92, 1.03, 0.97], x: 3 },
};
/** Hasta dónde sube la cámara: media altura de la pantalla en metros. Con esto cabe casi el mundo entero. */
export const AIRE = 620;
/** Luz de mediodía sin bioma: a la que tiende todo cuando se ve el mundo entero, para que no cambie de color al mover la cámara. */
const ALTA = { sun: [1, 0.94, 0.83, 3.85], sky: [0.71, 0.80, 0.94, 2.25] };
const V0 = new THREE.Vector3(), V1 = new THREE.Vector3(), rampa = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

const FS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

SEE.cam.value.set(CAM.x / CAM.y, CAM.z / CAM.y);

export class Stage {
  constructor(canvas, quality = 'high') {
    this.q = quality; this.relief = { value: quality === 'low' ? 0 : 1 };
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.cam = this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1500); this.pc = new THREE.PerspectiveCamera(50, 1.78, 0.09, 1400); this.lc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120); this.per = null;
    this.target = new THREE.Vector3(80, 0, 80); this.goal = this.target.clone();
    this.zoom = 34; this.zoomGoal = 34; this.shake = 0; this.minZoom = 3.2; this.maxZoom = AIRE; this.bounds = null; this.air = null; this.fogTex = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.fog = 0;
    this.lamps = new Lamps(); this.nite = 0; this.shocks = []; this.softFlash = false; this.alterna = false; this.turnoS = 0; r.shadowMap.autoUpdate = false; this.newScene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const hf = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : quality === 'mid' ? 2 : 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.o = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false })); this.macro = null;
    this.brillo = new Brillo(); this.reflejos = new Reflejos(); this.aire = new Aire(); LUZ.eSd.value = SUN;
    this.blur = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,v).rgb*.227; c += (texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c += (texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703; gl_FragColor = vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    // oclusión ambiental: la cámara ortográfica da la profundidad en metros y basta mirar unos vecinos para saber qué está encajado
    this.ao = pass(`varying vec2 v; uniform sampler2D d; uniform vec2 px, hv; uniform float R,per,fz;
      vec3 P(vec2 u){ float k = texture2D(d,u).r; if (per > .5) { float z = 126./(1400.-k*1399.91); return vec3((u*2.-1.)*hv*z, -z); } return vec3((u*2.-1.)*hv, -k*fz); }
      void main(){ vec3 p = P(v); if (per > .5 && p.z < -140.) { gl_FragColor = vec4(1.); return; } vec3 a = P(v+vec2(px.x,0.))-p, b = p-P(v-vec2(px.x,0.)), c = P(v+vec2(0.,px.y))-p, e = p-P(v-vec2(0.,px.y)); vec3 n = normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e));
        float g = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2832, s = 0.; for (int i=0;i<11;i++){ float r = (float(i)+.6)/11., t = g+float(i)*2.39996; vec2 o = vec2(cos(t),sin(t))*r*R; vec3 q = P(v+o/(2.*hv*(per > .5 ? -p.z : 1.)))-p; float l = dot(q,q), w = max(0., 1.-l/(R*R*1.6)); s += max(0., dot(q,n)-.035-.0015*R)/(l+.12)*w; }
        gl_FragColor = vec4(clamp(1.-s*R*.155, 0., 1.), fract(-p.z*.25), 0., 1.); }`, { d: { value: null }, px: { value: new THREE.Vector2() }, hv: { value: new THREE.Vector2() }, R: { value: 1.7 }, per: { value: 0 }, fz: { value: 1499 } });
    this.aoB = pass(`varying vec2 v; uniform sampler2D t,d; uniform vec2 s; uniform float per,fz,tz; float Z(vec2 u){ float k = texture2D(d,u).r; return per > .5 ? 126./(1400.-k*1399.91) : k*fz; } void main(){ float z = Z(v), a = 0., w = 0.; for (int i=-3;i<=3;i++){ vec2 u = v+s*float(i); float k = exp(-float(i*i)*.14)*step(abs(Z(u)-z), (.55+abs(float(i))*.12)*(per > .5 ? max(.25,z*.03) : tz)); a += texture2D(t,u).r*k; w += k; } gl_FragColor = vec4(a/max(w,.001),0.,0.,1.); }`, { t: { value: null }, d: { value: null }, s: { value: new THREE.Vector2() }, per: { value: 0 }, fz: { value: 1499 }, tz: { value: 1 } });
    this.final = pass(`varying vec2 v; uniform sampler2D ao,mac; uniform float aoK,cloud,crisp; uniform vec2 wd; uniform sampler2D t,b1,rf,vo,lm; uniform vec3 cS,cL,cM; uniform float bri,hayR,hayA,bK; uniform sampler2D fog; uniform float flash,time,hurt,night,dust,fogOn; uniform vec2 res; uniform vec4 fA; uniform vec2 fO; uniform vec4 wx; uniform vec3 wo; uniform vec4 sh[3]; uniform vec2 fc; uniform float per,barra,len,raro; uniform sampler2D tD,tB; uniform vec3 cP,cF,cR,cU,lC,dof,tn; uniform vec2 gr,sn; uniform float alt,alt2,cel;
      // nubes vistas desde arriba: cuatro escalas de la misma lámina, giradas para que no se note que se repite. Desde lo más alto, bancos más grandes: si no, parecen ruido
      float nubA(vec2 w){ return texture2D(mac,w/830.).r*.44+texture2D(mac,w.yx/311.+.37).g*.30+texture2D(mac,w/119.+.61).b*.17+texture2D(mac,w.yx/47.+.2).r*.09; }
      float nubB(vec2 w){ return texture2D(mac,w/2300.+.1).g*.47+texture2D(mac,w.yx/870.+.37).r*.29+texture2D(mac,w/331.+.61).b*.16+texture2D(mac,w.yx/127.+.2).g*.08; }
      float nub(vec2 w){ return alt2 <= 0. ? nubA(w) : alt2 >= 1. ? nubB(w) : mix(nubA(w), nubB(w), alt2); }
      ${CURVA}
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      // nieve y lluvia: capas de copos o trazos que acompañan al mundo cuando se mueve la cámara
      float flakes(vec2 p, float s, float sp, float r){ p = p*s; p.y += wo.z*sp; p.x += sin(wo.z*.7+floor(p.y)*2.1)*.35+wo.z*sp*.22; vec2 i = floor(p), f = fract(p)-.5; vec2 o = vec2(h(i), h(i+7.3))-.5; return smoothstep(r, r*.25, length(f-o*.72))*step(.35, h(i+3.1)); }
      float drops(vec2 p, float s, float sp){ p.x += p.y*.16; p *= vec2(s, s*.13); p.y += wo.z*sp; vec2 i = floor(p), f = fract(p); return smoothstep(.09, .0, abs(f.x-.2-.6*h(i)))*smoothstep(.0,.3,f.y)*smoothstep(.75,.4,f.y)*step(.55, h(i+1.7)); }
      void main(){ vec2 vd = v; float mist = 0.; if (len > 0.) { vec2 q = (v-.5)*vec2(res.x/res.y,1.); vd = .5+(v-.5)*(1.+len*(dot(q,q)-.25*(1.+res.x*res.x/(res.y*res.y)))); }
        // onda de choque: media esfera transparente que desvía lo que hay detrás y condensa vapor en el borde
        for (int i=0;i<3;i++) if (sh[i].w > .002) { vec2 p = (v-sh[i].xy)*vec2(res.x/res.y,1.)/sh[i].z; float d = p.y > 0. ? length(p) : length(vec2(p.x,p.y/.669)); if (d < 1.03) { float e = smoothstep(.72,.97,d)*smoothstep(1.03,.985,d); vd -= normalize(p+1e-4)*vec2(res.y/res.x,1.)*e*sh[i].w*.022; mist += sh[i].w*(pow(min(d,1.),9.)*.34*smoothstep(1.03,.985,d)+e*.10); } }
        vec4 T = texture2D(t,vd); vec3 c = T.rgb; float zl = 0.; vec3 W = vec3(0.); if (len > 0.) { vec2 q = (v-.5)*len*.016; c.r = texture2D(t,vd+q).r; c.b = texture2D(t,vd-q).b; }
        if (per > .5) { zl = 126./(1400.-texture2D(tD,vd).r*1399.91); W = cP+(cF+cR*(vd.x*2.-1.)+cU*(vd.y*2.-1.))*zl; }
        // nitidez con límite, para que el contorno no deje halo
        if (crisp > 0.) { vec2 e = 1./res; vec3 m = (texture2D(t,vd+vec2(e.x,0.)).rgb+texture2D(t,vd-vec2(e.x,0.)).rgb+texture2D(t,vd+vec2(0.,e.y)).rgb+texture2D(t,vd-vec2(0.,e.y)).rgb)*.25; vec3 q = clamp(c-m, -.16, .16); c = max(c*.55, c+q*crisp); }
        if (dof.y > 0.) { float k = clamp(abs(1./max(zl,.05)-1./dof.x)*dof.y, 0., 1.); c = mix(c, texture2D(tB,vd).rgb, smoothstep(.04,.75,k)); }
        if (aoK > 0.) { float a = texture2D(ao,vd).r; a = mix(1., a, (per > .5 ? smoothstep(110.,45.,zl) : 1.)*aoK*clamp(2.-T.a,0.,1.)*(1.-smoothstep(1.6,3.5,max(c.r,c.g)))); c *= mix(vec3(a), vec3(1.), vec3(.16,.08,.05)*(1.-a)); }
        if (hayR > .5) c = max(c*.62, c+texture2D(rf,vd).rgb*clamp(2.-T.a,0.,1.));
        if (cloud > 0. && zl < 900. && alt < 1.) { vec2 w = per > .5 ? W.xz : (fO-.5+(v.x*2.-1.)*fA.xy+(v.y*2.-1.)*fA.zw)*${(HALF * 2).toFixed(1)}; float n = texture2D(mac,(w+wd)/330.).r*.65+texture2D(mac,(w.yx+wd*1.3)/140.).g*.35; c *= 1.-cloud*(1.-alt)*smoothstep(.47,.66,n)*vec3(1.,.93,.80); }
        if (night > .01) { vec3 L = per > .5 ? texture2D(lm, vec2(W.x-lC.x, lC.y-W.z)/(2.*lC.z)+.5).rgb*exp(-max(0.,W.y-3.)*.22)*step(zl,900.) : min(texture2D(lm,v).rgb, vec3(2.6)); if (per > .5) L *= 1.15/(1.+L*.7); L *= night*(per > .5 ? .35+.65*night : 1.); float y = dot(c, vec3(.3,.59,.11)), e = 1.-smoothstep(.45,1.6,max(c.r,max(c.g,c.b))); c += mix(c, vec3(y)*vec3(1.22,.98,.70), .6)*L*5.4*e+L*vec3(.010,.011,.014); }
        if (hayA > .5) { vec4 q = texture2D(vo,v); c = c*q.a+q.rgb; } c += texture2D(b1,v).rgb*bK;
        // lo que aún no se ha explorado: de cerca, neblina oscura; desde lo alto, un mar de nubes por el que asoma el terreno apagado
        if (fogOn > 0. || alt > 0.) { vec2 u = fO+(v.x*2.-1.)*fA.xy+(v.y*2.-1.)*fA.zw, m = (u-.5)*${(HALF * 2).toFixed(1)}, ce = vec2(cel,0.), dv = wd*1.7; float dia = mix(1.,.20,night), k = 1.; if (alt > 0. && night > 0.) { float lu = night*smoothstep(.2,1.,alt); c = mix(c, vec3(dot(c,vec3(.33)))*vec3(.86,.97,1.22), lu*.45)*(1.+1.15*lu); } float so = 1., fu = 0.;
          if (fogOn > 0.) { k = (texture2D(fog,u).r*2.+texture2D(fog,u+ce).r+texture2D(fog,u-ce).r+texture2D(fog,u+ce.yx).r+texture2D(fog,u-ce.yx).r)/6.; vec2 b = abs(u-.5); fu = smoothstep(.485,.53,max(b.x,b.y)); k *= 1.-fu;
            float e = (texture2D(mac,(m+dv*.4)/71.).r-.5)*.85+(texture2D(mac,(m.yx-dv*.3)/23.+.3).g-.5)*.5; k = smoothstep(.20,.80,k+e*k*(1.-k)*4.); k = mix(1.,k,fogOn); }
          float g = dot(c,vec3(.33)); vec3 cerca = (c*.10+vec3(g)*.10+vec3(.125,.118,.108)*(.55+.9*texture2D(mac,(m+dv)/57.).b))*mix(1.,.24,night), lejos = cerca;
          if (alt > 0.) { // la capa de nubes proyecta sombra en lo explorado y el sol le dibuja el relieve
            if (fogOn > 0.) so = 1.-.42*alt*k*(1.-smoothstep(.1,.9,texture2D(fog,u+sn*34./${(HALF * 2).toFixed(1)}).r));
            float L = mix(26.,74.,alt2), n = nub(m+dv), s = nub(m+dv+sn*L), luz = clamp(.34+(n-s)*9.+(n-.53)*2.2,0.,1.), co = smoothstep(.465-fu*.3,.63-fu*.25,n); vec3 nu = mix(vec3(.17,.205,.275), vec3(.80,.765,.70), luz)*.70*dia+vec3(.004,.007,.014)*night;
            lejos = mix(mix(vec3(g),c,.68)*.50*(1.-.38*smoothstep(.46,.60,s))+vec3(.012,.016,.024)*dia, nu, co*.90);
            // cúmulos sueltos sobre lo explorado, con su sombra en el suelo
            float al = smoothstep(.35,1.,alt), a = nub(m*1.35+dv*1.6+700.), d = nub((m+sn*70.)*1.35+dv*1.6+700.); so *= 1.-.34*al*smoothstep(.585,.68,d); c *= so; vec2 q = (v-.5)*2.; float orla = .25+.75*smoothstep(.25,1.1,dot(q,q)); float a2 = nub((m+sn*22.)*1.35+dv*1.6+700.); c = mix(c, mix(vec3(.42,.47,.56),vec3(1.12,1.07,.98),clamp(.55+(a-a2)*6.,0.,1.))*.9*dia, al*orla*.72*smoothstep(.61,.72,a)); }
          c = mix(mix(cerca,lejos,alt), c, k); c = mix(c, vec3(.66,.74,.86)*.62*mix(1.,.10,night), alt*(.035+.13*smoothstep(.25,1.,v.y))); }
        c = mix(c, vec3(.82,.58,.34)*.9*mix(1.,.22,night), dust*(.55+.45*v.y));
        if (wx.x+wx.y+wx.z > .003) { vec2 p = vec2((v.x-.5)*res.x/res.y, v.y-.5)+wo.xy; float m = wx.z*(.75+.25*sin(p.x*3.+wo.z*.2)*sin(p.y*4.-wo.z*.13)); c = mix(c, wx.x > wx.y ? vec3(.80,.88,1.0) : vec3(.50,.60,.50)*1., m*mix(1.,.25,night));
          if (wx.x > .01) { float k = flakes(p,13.,1.5,.10)*.9+flakes(p*1.05+3.,21.,2.1,.09)*.65+flakes(p*1.1+9.,34.,2.8,.08)*.45; c = mix(c, vec3(1.25,1.3,1.4)*mix(1.,.4,night), clamp(k*wx.x,0.,1.)*.8); }
          if (wx.y > .01) c += vec3(.55,.65,.68)*(drops(p,46.,9.)*.30+drops(p+2.3,72.,12.)*.18)*wx.y*mix(1.,.35,night); }
        c = mix(c, vec3(1.25,1.22,1.2)*mix(1.,.3,night), min(.6,mist)); { vec2 p = (v-fc)*vec2(res.x/res.y,1.); c += flash*(.22+.95*exp(-dot(p,p)*7.))*vec3(5.6,5.,4.2); } c = tm(max(c, 0.)*.70*bri);
        if (raro > .5 && raro < 1.5) c = c*2.6+.012; float l = dot(c,vec3(.3,.59,.11)); c = mix(vec3(l),c,1.16*gr.x*cM.x); c = pow(clamp(c,0.,1.), vec3(1./cM.z)); c = mix(c, c*c*(3.-2.*c), .37+gr.y+cM.y);
        if (raro < .5) { float q = smoothstep(.02,.60,l); c *= mix(cS, cL, q); c += (cS-1.)*.012*(1.-q); } c *= tn;
        vec2 q = v-.5; float vg = dot(q,q); c *= 1.-vg*.62; c = mix(c, vec3(.45,.03,.01), hurt*smoothstep(.12,.5,vg));
        c = pow(max(c,0.),vec3(1./2.2)); if (raro > .5) { vec2 q2 = (v-.5)*vec2(res.x/res.y,1.); float d2 = length(q2); if (raro < 1.5) { c *= smoothstep(.86,.62,d2)*(.93+.07*sin(v.y*res.y*1.6)); c += (h(v*res*.5+fract(time)*57.)-.5)*.13*vec3(.4,1.,.4); } else if (raro < 2.5) { c *= 1.-smoothstep(.36,.98,d2)*.9; } else { c *= .92+.08*sin(v.y*res.y*1.3); c += (h(floor(v*res*.4)+fract(time)*31.)-.5)*.07; } }
        c += (h(v*res+fract(time)*91.)-.5)*(per > .5 ? .032 : .018); c *= step(barra, v.y)*step(v.y, 1.-barra); gl_FragColor = vec4(c,1.); }`,
      { ao: { value: null }, mac: { value: null }, aoK: { value: 0 }, cloud: { value: 0 }, crisp: { value: 0 }, wd: { value: new THREE.Vector2() }, t: { value: null }, lm: { value: null }, b1: { value: null }, rf: { value: null }, vo: { value: null }, hayR: { value: 0 }, hayA: { value: 0 }, bK: { value: 0.22 }, bri: { value: 1 }, cS: { value: new THREE.Vector3(1, 1, 1) }, cL: { value: new THREE.Vector3(1, 1, 1) }, cM: { value: new THREE.Vector3(1, 0, 1) }, flash: { value: 0 }, time: { value: 0 }, hurt: { value: 0 }, night: { value: 0 }, dust: { value: 0 }, fog: { value: null }, fogOn: { value: 0 }, fA: { value: new THREE.Vector4() }, fO: { value: new THREE.Vector2() }, wx: { value: new THREE.Vector4() }, wo: { value: new THREE.Vector3() }, fc: { value: new THREE.Vector2(0.5, 0.5) }, sh: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, res: { value: new THREE.Vector2(1, 1) }, per: { value: 0 }, barra: { value: 0 }, len: { value: 0 }, raro: { value: 0 }, tD: { value: null }, tB: { value: null }, cP: { value: new THREE.Vector3() }, cF: { value: new THREE.Vector3() }, cR: { value: new THREE.Vector3() }, cU: { value: new THREE.Vector3() }, lC: { value: new THREE.Vector3(0, 0, 130) }, dof: { value: new THREE.Vector3(10, 0, 0) }, tn: { value: new THREE.Vector3(1, 1, 1) }, gr: { value: new THREE.Vector2(1, 0) }, alt: { value: 0 }, alt2: { value: 0 }, cel: { value: 1 / 384 }, sn: { value: new THREE.Vector2(SUN.x / SUN.y, SUN.z / SUN.y) } });
    this.copia = pass('varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++){ vec2 o = (vec2(i&1,i>>1)-.5)*2.; c += clamp(texture2D(t, v+o*px).rgb, 0., 9.); } gl_FragColor = vec4(c*.25,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } }); this.dq = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, hf));
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2(); this.v3 = new THREE.Vector3();
    this.resize(); this.mide();
  }
  /** Cambia sombras y suavizado en caliente. */
  setQuality(q, escala = 1) { if (GRANO.ya) { pideGrano(q); pideMapas(q, () => GRANO.pide); }
    if (q !== this.q || !this.shadowRes) { this.q = q; this.relief.value = q === 'low' ? 0 : 1; const s = this.shadowRes = q === 'high' ? 4096 : q === 'mid' ? 2048 : 1024, sh = this.sun.shadow; sh.mapSize.set(s, s); sh.map?.dispose(); sh.map = null; sh.camera.right = 0; this.rt.samples = q === 'low' ? 0 : q === 'mid' ? 2 : 4; this.rt.dispose(); }
    this.scale = escala; this.resize();
  }
  /** Calidad, resolución interna y sombras alternas, de una vez. */
  nivel(q, escala, alterna) { this.alterna = alterna; if (q !== this.q || escala !== this.scale) this.setQuality(q, escala); }
  /** Prepara los sombreadores de todo lo que hay en la escena, aunque aún no se vea: si no, la primera explosión o el primer tanque paran la partida mientras se compilan. */
  calienta() { const r = this.r, a = r.getRenderTarget(); r.setRenderTarget(this.rt); try { if (r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(this.scene, this.oc).catch(() => {}); else r.compile(this.scene, this.oc); } catch { /* se compilarán al aparecer */ } r.setRenderTarget(a); }
  /** Milisegundos de tarjeta gráfica por fotograma, si el navegador deja medirlos. */
  crono(fin) {
    const gl = this.r.getContext(), X = this.cX === undefined ? (this.cX = gl.getExtension('EXT_disjoint_timer_query_webgl2')) : this.cX; if (!X) return; if (fin) { if (this.cV) { gl.endQuery(X.TIME_ELAPSED_EXT); this.cV = false; this.cQ = this.cN; } return; }
    if (this.cQ) { if (gl.getQueryParameter(this.cQ, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(X.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(this.cQ, gl.QUERY_RESULT) / 1e9; if (v > 0 && v < 0.5) this.gpu = this.gpu ? this.gpu * 0.8 + v * 0.2 : v; } this.cQ = null; } return; } if ((this.cT = (this.cT || 0) + 1) % 8) return; this.cN ||= gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, this.cN); this.cV = true;
  }
  /** Apunta algo que ocupa sitio en la tarjeta gráfica y se va con este mundo. */
  mio(o) { this.mios.add(o); return o; }
  /** Escena limpia para cada partida; libera lo que la anterior tenía en la GPU. */
  newScene() {
    const quality = this.q; for (const o of this.mios ||= new Set()) o.dispose(); this.mios.clear();
    if (this.scene) { this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && (o.geometry.isInstancedBufferGeometry || o.geometry.type === 'PlaneGeometry' || o.geometry.type === 'SphereGeometry')) o.geometry.dispose(); }); this.sun.shadow.map?.dispose(); }
    this.scene = new THREE.Scene(); this.scene.add(this.lamps.halos); this.scene.background = new THREE.Color(0xb98c57); this.scene.fog = new THREE.FogExp2(0xffffff, 0); if (this.macro) { this.cielo = new Boveda(this.macro, SUN); this.scene.add(this.cielo.m); this.cielo.m.visible = !!this.per; } else this.cielo = null;
    const sun = this.sun = new THREE.DirectionalLight(0xffe9cf, 4.0);
    sun.castShadow = true; const s = quality === 'high' ? 4096 : quality === 'mid' ? 2048 : 1024; sun.shadow.mapSize.set(s, s);
    sun.shadow.radius = 2; this.shadowRes = s;
    this.scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xb4c0e0, 0xb39a80, 2.15); this.scene.add(this.hemi);
    // luces de fogonazo reutilizables
    this.flashes = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa040, 0, 60, 1.6); l.userData = { life: 0, k: 1 }; this.scene.add(l); return l; });
  }
  resize(w = innerWidth, h = innerHeight) {
    const dpr = Math.min(devicePixelRatio || 1, this.q === 'high' ? 2 : this.q === 'mid' ? 1.35 : 1) * (this.scale || 1);
    this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); this.rt.setSize(W, H);
    const q = (d) => [Math.max(2, W / d | 0), Math.max(2, H / d | 0)];
    this.lamps.rt.setSize(...q(3)); this.brillo.talla(W, H, this.q); if (this.q !== 'low') { this.reflejos.talla(W, H, this.q); this.aire.talla(W, H, this.q); } const ah = q(this.q === 'high' ? 1.5 : 2); this.o[0].setSize(...ah); this.o[1].setSize(...ah);
    this.final.uniforms.res.value.set(W, H); this.aspect = w / h; for (const t of this.dq) t.setSize(...q(3));
  }
  /** Radio del suelo visible, con margen para la sombra de lo que queda fuera. */
  get reach() { return this.per ? this.per.R * 0.74 + 14 : Math.hypot(this.zoom * this.aspect, this.zoom / Math.sin(PITCH)) + 24; }
  /**
   * ¿Se ve algo de radio m y altura h en (x, z)? Cuenta lo que asoma por abajo por ser alto y la sombra que entra desde fuera. En la isométrica es el rectángulo justo de la pantalla:
   * menos de la mitad de sitio que el círculo de `reach`, y lo que no cabe ni se anima ni se manda a la tarjeta gráfica.
   */
  cabe(x, z, m = 3, h = 3) {
    const V = this.vis, dx = x - V.x, dz = z - V.z; m += V.m;
    if (V.per) { if (dx * dx + dz * dz > (V.R + m) ** 2) return false; if (!V.cono) return true; const a = x - V.cx, b = z - V.cz, f = a * V.dx + b * V.dz, k = m + h * 1.7; return f > -k && Math.abs(a * V.dz - b * V.dx) < (Math.max(0, f) + k) * V.cono + k; }
    const u = (dx - dz) * Math.SQRT1_2, v = (dx + dz) * Math.SQRT1_2; return u > -V.a - m - 1.23 * h && u < V.a + m && v > -V.b - m - 0.43 * h && v < V.b + m + 1.12 * h;
  }
  /** Encuadre que usa `cabe`. Si la cámara va de camino a otro sitio se amplía, para que nada aparezca de golpe por el borde. */
  mide() {
    const V = this.vis ||= {}, T = this.target, p = this.per; V.px = p ? 0 : 2 * this.zoom / Math.max(300, this.rt.height); this.alcance = this.reach; V.x = T.x; V.z = T.z; V.per = !!p; V.m = 1.5 + Math.min(60, Math.hypot(this.goal.x - T.x, this.goal.z - T.z) * 0.4) + Math.max(0, this.zoomGoal - this.zoom) * 0.4; if (!p) { V.a = this.zoom * this.aspect; V.b = this.zoom / Math.sin(PITCH); return; }
    V.R = this.reach; const e = this.pc.matrixWorld.elements, h = Math.hypot(e[8], e[10]), s = Math.abs(e[9]), tv = Math.tan(this.pc.fov * Math.PI / 360), q = h - tv * s; V.cono = 0; if (q > 0.25) { V.cx = this.pc.position.x; V.cz = this.pc.position.z; V.dx = -e[8] / h; V.dz = -e[10] / h; V.cono = Math.hypot(tv * this.aspect, tv * 0.4) / q * 1.12; }
  }
  /**
   * Cámara libre en perspectiva; null vuelve a la isométrica donde estaba. x, y, z: dónde está; tx, ty, tz: a dónde mira; fov: ángulo vertical; giro: inclinación del horizonte;
   * R: hasta dónde se dibuja; S: medio lado de la zona con sombras; foco y dof: distancia enfocada y cuánto se desenfoca lo demás; tono: película de TONOS; barra: franja negra; len: curvatura del objetivo.
   */
  toma(v) {
    const F = this.final.uniforms, was = !!this.per; if (v && !was) this.antes = { goal: this.goal.clone(), zoom: this.zoomGoal }; this.per = v; this.cam = v ? this.pc : this.oc; if (this.cielo) this.cielo.m.visible = !!v; F.per.value = this.reflejos.u.per.value = this.aire.u.per.value = this.ao.uniforms.per.value = this.aoB.uniforms.per.value = v ? 1 : 0;
    const T = TONOS[v?.tono] || TONOS.natural; F.gr.value.set(T.s, T.c); F.tn.value.set(...T.t); F.raro.value = T.x || 0; F.barra.value = v?.barra || 0; F.len.value = v?.len || 0; F.dof.value.set(v?.foco || 10, this.q === 'low' ? 0 : v?.dof || 0, 0);
    if (!v && was) { isometrica(); this.scene.fog.density = 0; const a = this.antes; this.goal.copy(a.goal); this.target.copy(a.goal); this.zoom = this.zoomGoal = a.zoom; }
  }
  /** Encuadre de la cámara libre: deja en `target` el centro de lo que se ve, que es lo que usan el decorado, los efectos y el sonido. */
  libre(dt) {
    const v = this.per, c = this.cam, t = performance.now() / 1000, s = Math.min(1.6, this.shake) ** 1.4; this.shake = Math.max(0, this.shake - dt * (0.6 + this.shake * 1.7));
    c.fov = v.fov; c.aspect = this.aspect; c.position.set(v.x, v.y, v.z); V0.set(v.tx, v.ty, v.tz); if (V0.distanceToSquared(c.position) < 1e-6) V0.z += 0.01; c.up.set(0, 1, 0); if (Math.hypot(v.tx - v.x, v.tz - v.z) < 0.02 * Math.abs(v.ty - v.y)) c.up.set(-Math.SQRT1_2, 0, -Math.SQRT1_2); c.lookAt(V0);
    c.rotateZ((v.giro || 0) + s * 0.05 * Math.sin(t * 43)); c.rotateX(s * 0.03 * Math.sin(t * 57 + 1)); c.rotateY(s * 0.03 * Math.sin(t * 49 + 2)); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const F = this.final.uniforms, e = c.matrixWorld.elements, k = Math.tan(c.fov * Math.PI / 360); OJO.oR.value.set(e[0], e[1], e[2]); OJO.oU.value.set(e[4], e[5], e[6]); OJO.oD.value.set(e[8], e[9], e[10]); OJO.oP.value = 1;
    F.cP.value.copy(c.position); F.cF.value.copy(OJO.oD.value).negate(); F.cR.value.copy(OJO.oR.value).multiplyScalar(k * this.aspect); F.cU.value.copy(OJO.oU.value).multiplyScalar(k); this.ao.uniforms.hv.value.set(k * this.aspect, k);
    // centro de lo que se ve: delante de la cámara, más cerca cuanto más hacia abajo mira
    const hx = -e[8], hz = -e[10], h = Math.hypot(hx, hz), R = v.R, a = Math.min(R * 0.55, h < 0.94 ? Math.max(0, c.position.y) * h / Math.max(0.08, Math.sqrt(1 - h * h)) * 1.15 + R * 0.55 * h * h : 1e9) / (h || 1); this.target.set(c.position.x + hx * a, 0, c.position.z + hz * a); this.goal.copy(this.target); this.zoom = this.zoomGoal = Math.max(9, Math.min(34, v.y * 0.7 + 6)); this.oido = c.position;
    const S = v.S || 60, b = Math.min(S * 0.85, a * (h || 1)) / (h || 1), sc = this.sun.shadow.camera; if (sc.right !== S) { sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = 520; sc.updateProjectionMatrix(); } const tx = 2 * S / this.shadowRes, T = this.sun.target.position.set(Math.round((c.position.x + hx * b) / tx) * tx, 0, Math.round((c.position.z + hz * b) / tx) * tx); this.sun.position.copy(T).addScaledVector(SUN, 240); this.pega(tx, sc.far);
    this.scene.fog.density = OJO.oN.value = 1.75 / R * (1 + 2.2 * (this.air?.dust || 0)); if (this.cielo) { this.cielo.u.tm.value = t % 9000; } return { k, t };
  }
  /**
   * Cuánto se separa la sombra de lo que la proyecta: 3,4 puntos del mapa de sombras, lo justo para que el suelo no salga a rayas. En metros, y no en una parte fija del alcance:
   * con eso la sombra caía 31 cm más allá de los pies y de cerca todo el mundo parecía flotar.
   */
  pega(tx, far) { const s = this.sun.shadow; s.bias = -1.3 * tx / far; s.normalBias = 2.1 * tx / 0.61; }
  look(x, z, instant) { const B = z > 1354 ? this.deep?.(x, z) || this.bounds : z < 1310 ? null : this.bounds; if (!B !== !this.bounds) instant = true; this.bounds = B; this.goal.set(x, 0, z); if (instant) { this.target.copy(this.goal); if (!this.per) this.mide(); } }
  /** Límites de la cámara: la superficie o, si `bounds` lo dice, una galería subterránea. */
  clamp() { const B = this.bounds || this.cerco || [-1490, -1490, 1490, 1290], g = this.goal; g.x = Math.max(B[0], Math.min(B[2], g.x)); g.z = Math.max(B[1], Math.min(B[3], g.z)); }
  update(dt) {
    if (this.per) { detalle(0, 0); this.comun(dt, this.libre(dt)); return this.mide(); } this.oido = null; this.clamp();
    this.zoomGoal = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoomGoal));
    const k = 1 - Math.exp(-dt * 11); this.target.lerp(this.goal, k); this.zoom += (this.zoomGoal - this.zoom) * k;
    this.shake = Math.max(0, this.shake - dt * (0.6 + this.shake * 1.7));
    { const m = 2 * this.zoom / Math.max(300, this.rt.height), q = this.q === 'high' ? 1 : this.q === 'mid' ? 0.8 : 0.55, k = this.fino ? 0 : m > 0.46 * q ? 3 : m > 0.15 * q ? 2 : m > 0.068 * q ? 1 : 0; detalle(k, this.fino ? 0 : m > 0.34 * q ? 3 : m > 0.10 * q ? 2 : m > 0.024 ? 1 : 0, k > 2 && m < 0.82 * q ? 2 : k); }
    const s = Math.min(1.6, this.shake) ** 1.4 * 1.5, t = performance.now() / 1000;
    const c = this.cam, z = this.zoom, sx = s * Math.sin(t * 47) * 0.8, sy = s * Math.sin(t * 61 + 1);
    c.top = z; c.bottom = -z; c.left = -z * this.aspect; c.right = z * this.aspect;
    const lj = this.lejos = 330 + Math.max(0, z - 100) * 1.25, fz = Math.max(1500, lj + z * 1.12 + 120); if (c.far !== fz) { c.far = fz; this.ao.uniforms.fz.value = this.aoB.uniforms.fz.value = this.reflejos.u.fz.value = this.aire.u.fz.value = fz - 1; } c.position.copy(this.target).addScaledVector(CAM, lj); c.position.x += sx * 0.7 + sy * 0.3; c.position.z -= sx * 0.7; c.position.y += sy * 0.6;
    this.v3.copy(c.position).addScaledVector(CAM, -lj); c.lookAt(this.v3); c.updateProjectionMatrix(); c.updateMatrixWorld();
    // sombra ajustada al encuadre, con anclaje a texel para que no vibre
    const halfV = z / Math.sin(PITCH), R = Math.hypot(z * this.aspect, halfV) * 0.86 + 12, sc = this.sun.shadow.camera;
    const Rq = Math.ceil(R / 4) * 4, lejos = Math.max(240, Rq * 0.95); if (sc.right !== Rq) { sc.left = -Rq; sc.right = Rq; sc.top = Rq; sc.bottom = -Rq; sc.near = 1; sc.far = lejos * 2 + 40; sc.updateProjectionMatrix(); }
    const tx = 2 * Rq / this.shadowRes; const T = this.sun.target.position.set(Math.round(this.target.x / tx) * tx, 0, Math.round(this.target.z / tx) * tx); this.pega(tx, sc.far);
    this.sun.position.copy(T).addScaledVector(SUN, lejos); this.comun(dt, { t }); this.mide();
  }
  /** Lo que comparten las dos cámaras: destellos, ondas de choque, niebla de guerra y nubes. */
  comun(dt, { k: tan, t }) {
    const c = this.cam, z = this.zoom, per = !!this.per; if (per) this.v3.copy(this.target);
    for (const l of this.flashes) { const u = l.userData; if (u.life > 0) { u.life -= dt; l.intensity = Math.max(0, u.life / u.max) ** 2 * u.k; } else l.intensity = 0; }
    const f = this.final.uniforms; f.flash.value *= Math.exp(-dt * (this.cegado > 0 ? 2.4 : 4.6)); if (this.cegado > 0) this.cegado -= dt; if (this.glare) { this.v3.set(this.glare.x, 6, this.glare.z).project(this.cam); f.fc.value.set(this.v3.x / 2 + 0.5, this.v3.y / 2 + 0.5); } f.hurt.value *= Math.exp(-dt * 2.2); f.time.value = t % 10;
    this.shocks = this.shocks.filter((q) => (q.t += dt) < q.T); f.sh.value.forEach((u, i) => { const q = this.shocks[i]; if (!q) return u.set(0, 0, 1, 0); this.v3.set(q.x, 0, q.z).project(c); const k = q.t / q.T, r = q.R * (0.08 + 0.92 * (1 - (1 - k) ** 1.5)); if (per && this.v3.z > 1) return u.set(0, 0, 1, 0); u.set(this.v3.x / 2 + 0.5, this.v3.y / 2 + 0.5, r / (2 * (per ? tan * Math.max(3, V1.set(q.x, 0, q.z).distanceTo(c.position)) : z)), q.k * (1 - k) ** 1.3); }); if (!per) this.v3.copy(c.position).addScaledVector(CAM, -this.lejos);
    // la cámara es ortográfica: el punto del suelo bajo cada píxel es una función lineal de la pantalla
    f.fog.value = this.fogTex; f.fogOn.value = per ? 0 : this.fog; f.alt.value = this.alto = per || this.bounds || !this.world ? 0 : rampa(95, 300, z); f.alt2.value = per ? 0 : rampa(170, 400, z); if (this.fogTex.image.width > 1) f.cel.value = 0.62 / this.fogTex.image.width; if (this.world) { const W = this.world, a = z * this.aspect * Math.SQRT1_2 / W, b = z / Math.sin(PITCH) * Math.SQRT1_2 / W; f.fA.value.set(a, -a, -b, -b); f.fO.value.set(this.v3.x / W + 0.5, this.v3.z / W + 0.5); }
    f.mac.value = this.macro; f.cloud.value = this.macro && this.world ? 0.30 * (1 - this.nite) * (1 - (this.air?.dust || 0)) : 0; f.wd.value.set(t * 3.1 % 23100, t * 1.4 % 23100); f.crisp.value = this.q === 'low' ? 0.5 : 0.85;
  }
  /** Luz y tiempo según el bioma que se mira; storm (0 a 1) es la tormenta de arena. */
  mood(m, dt, storm = 0) {
    const a = this.air ||= { sun: [...m.sun], sky: [...m.sky], snow: m.snow, rain: m.rain, mist: m.mist, dust: 0 }, tx = this.target.x, tz = this.target.z, k = Math.hypot(tx - (a.x ?? tx), tz - (a.z ?? tz)) > 90 ? 1 : Math.min(1, dt * 1.6), f = this.final.uniforms; a.x = tx; a.z = tz; /* si la cámara salta lejos, el tiempo de allí ya está puesto */ for (const n of ['sun', 'sky']) a[n].forEach((v, i) => { a[n][i] += (m[n][i] + (ALTA[n][i] - m[n][i]) * (this.per ? 0 : this.alto || 0) - v) * k; }); for (const n of ['snow', 'rain', 'mist']) a[n] += (m[n] - a[n]) * k; a.dust += (storm - a.dust) * k;
    this.sun.color.setRGB(a.sun[0], a.sun[1], a.sun[2], THREE.SRGBColorSpace); this.sun.intensity = a.sun[3]; this.hemi.color.setRGB(a.sky[0], a.sky[1], a.sky[2], THREE.SRGBColorSpace); this.hemi.intensity = a.sky[3];
    // la noche apaga el sol hasta dejar luz de luna; en el crepúsculo la luz se vuelve naranja
    const n = this.nite, d = 4 * n * (1 - n), C = this.tc ||= new THREE.Color(), mix = (c, r, g, b, q) => c.lerp(C.setRGB(r, g, b, THREE.SRGBColorSpace), q); mix(this.sun.color, 1, 0.55, 0.28, d * 0.75); mix(this.sun.color, 0.66, 0.76, 1, n * n); mix(this.hemi.color, 0.54, 0.64, 0.92, n); this.sun.intensity *= 1 - 0.86 * n; this.hemi.intensity *= 1 - 0.74 * n; AMB.value.set(1 - 0.82 * n, 1 - 0.79 * n, 1 - 0.68 * n); f.night.value = n; if (this.rayo) { const q = this.rayo; q.t += dt; let e = 0; q.P.forEach((p, i) => { const u = q.t - p; if (u >= 0) e = Math.max(e, (i ? 0.75 : 0.55) * Math.exp(-u * (i === q.P.length - 1 ? 6 : 22))); }); this.luz = e * q.k; if (q.t > 1.4) this.rayo = null, this.luz = 0; else { const I = this.luz * (q.canon ? 0.5 : 2.6); if (q.canon) mix(this.hemi.color, 1, 0.62, 0.34, Math.min(1, I)); else mix(this.hemi.color, 0.80, 0.88, 1, Math.min(1, I * 0.8)); this.hemi.intensity += I * 2.4; this.sun.intensity += q.canon ? 0 : I * 1.1; AMB.value.addScalar(I * 0.55); } } { const s = this.sun, h = this.hemi, a = s.intensity / Math.PI, b = h.intensity / Math.PI; SUNC.value.set(s.color.r * a, s.color.g * a, s.color.b * a); SKYC.value.set(h.color.r * b, h.color.g * b, h.color.b * b); }
    { const q = 1 - (this.alto || 0); f.wx.value.set(a.snow * q, a.rain * q, a.mist * q, 0); } f.dust.value = a.dust * (this.per ? 0.3 : 0.62);
    { const H = CIELO[m.cielo] || CIELO.desierto, S = this.hz ||= { hz: [...H.hz], ze: [...H.ze], nub: H.nub }; for (const q of ['hz', 'ze']) H[q].forEach((v, i) => { S[q][i] += (v - S[q][i]) * k; }); S.nub += (H.nub - S.nub) * k; this.clima(m, H, S, n, d, k, dt); if (this.per) { const U = this.cielo?.u, dia = 1 - n, P = a.dust, L = 0.94 * dia ** 1.5; V0.set(...S.hz).multiplyScalar(L); V0.x += d * 0.50 + 0.012 * n; V0.y += d * 0.20 + 0.018 * n; V0.z += d * 0.06 + 0.034 * n; V0.multiplyScalar(1 - 0.25 * P); V1.set(...S.ze).multiplyScalar(L); V1.x += d * 0.06 + 0.003 * n; V1.y += d * 0.04 + 0.006 * n; V1.z += d * 0.10 + 0.016 * n; this.scene.fog.color.setRGB(V0.x, V0.y, V0.z); OJO.oC.value.copy(this.scene.fog.color);
      if (U) { U.hz.value.copy(V0); U.ze.value.copy(V1); U.sc.value.set(this.sun.color.r, this.sun.color.g, this.sun.color.b).multiplyScalar(this.sun.intensity * (1 - S.nub * 0.5)); U.nt.value = n; U.nub.value = S.nub; U.pol.value = Math.min(1, P * 1.3); } } } const z = this.zoom * 2, x = this.target.x, y = this.target.z; if (this.per) { const D = OJO.oD.value; f.wo.value.set(Math.atan2(D.x, D.z) * 1.1, -D.y * 1.4, performance.now() / 1000 % 900); } else f.wo.value.set((x - y) * Math.SQRT1_2 / z, -(x + y) * Math.SQRT1_2 * Math.sin(PITCH) / z, performance.now() / 1000 % 900);
  }
  /** Humedad, bruma, cielo que se refleja y corrección de color de este momento. n: noche, d: cuánto se está poniendo el sol, k: cuánto se acerca en este paso. */
  clima(m, H, S, n, d, k, dt) {
    const a = this.air, L = 0.95 * (1 - n) ** 1.4 + 0.02 * n, f = this.final.uniforms, u = LUZ, ll = a.rain, base = Math.max(H.moj || 0, m.moja || 0), salta = k === 1;
    u.eHz.value.set(S.hz[0] * L + d * 0.45 + 0.030 * n, S.hz[1] * L + d * 0.17 + 0.042 * n, S.hz[2] * L + d * 0.05 + 0.080 * n).addScalar((this.luz || 0) * 0.6); u.eZe.value.set(S.ze[0] * L + d * 0.05 + 0.004 * n, S.ze[1] * L + d * 0.04 + 0.008 * n, S.ze[2] * L + d * 0.10 + 0.020 * n); u.eSu.value.copy(SKYC.value).multiplyScalar(0.30).addScaledVector(SUNC.value, 0.13); u.eSol.value.copy(SUNC.value).multiplyScalar(1 - S.nub * 0.5);
    // llover empapa en medio minuto; secarse cuesta un par de ellos
    const q = Math.max(base, Math.min(1, ll * 1.25)); this.moj = salta || this.moj === undefined ? q : this.moj + Math.max(-dt / 130, Math.min(dt / 28, q - this.moj)); u.eMoj.value = this.moj; u.eLl.value = ll; u.eNoc.value = n; u.eT.value = performance.now() / 1000 % 1000; u.eMac.value ||= this.macro;
    this.niebla = (H.aire || 0.0015) + d * 0.0035 + ll * 0.0022 + a.mist * 0.010 + a.dust * 0.012 + a.snow * 0.0010;
    gradua(f, GRADO[m.cielo] || GRADO.desierto, n * n, d, salta ? 1 : k, this.color); f.bri.value = this.claro || 1;
  }
  /** Rayo: ilumina el cielo entero con dos o tres parpadeos. Con los destellos suaves activados apenas se nota. canon: resplandor cálido y débil de una batería lejana. */
  relampago(k = 1, canon = false) { this.rayo = { t: 0, k: k * (this.softFlash ? 0.15 : 1), canon, P: canon ? [0, 0.16] : [0, 0.09, 0.2 + Math.random() * 0.12, ...(Math.random() < 0.5 ? [0.48 + Math.random() * 0.2] : [])] }; }
  /** Destello que ciega desde un punto del suelo. */
  blind(x, z, k) { const f = this.final.uniforms.flash; this.glare = { x, z }; f.value = Math.max(f.value, this.softFlash ? k * 0.18 : k); }
  /** Onda de choque visible: crece hasta R metros y se desvanece. */
  shock(x, z, R, k = 1, T = 0.26 + R / 170) { if (this.q === 'low' && k < 0.8) return; if (this.shocks.length > 2) this.shocks.sort((a, b) => b.k - a.k).length = 2; this.shocks.push({ x, z, R, k, t: 0, T }); }
  flash(x, y, z, k = 900, life = 0.3, col = 0xffa24a, dist = 60) {
    const l = this.flashes.reduce((a, b) => (a.userData.life < b.userData.life ? a : b)); l.position.set(x, y, z); l.color.set(col); l.distance = dist; l.userData = { life, max: life, k };
  }
  render() {
    const r = this.r, full = (m, rt) => { this.quad.material = m; r.setRenderTarget(rt); r.render(this.quad, this.pcam); };
    this.crono(); r.info.reset(); r.setRenderTarget(this.rt); /* con el equipo justo, las sombras se rehacen un fotograma sí y otro no */ if (!this.alterna || this.per || (this.turnoS ^= 1) || !this.sun.shadow.map) r.shadowMap.needsUpdate = true; r.render(this.scene, this.cam);
    if (this.nite > 0.01) { if (this.per) { const l = this.lc, H = Math.min(150, this.per.R * 0.7); l.left = l.bottom = -H; l.right = l.top = H; l.position.set(this.target.x, 60, this.target.z); l.up.set(0, 0, -1); l.lookAt(this.target.x, 0, this.target.z); l.updateProjectionMatrix(); l.updateMatrixWorld(); this.final.uniforms.lC.value.set(this.target.x, this.target.z, H); this.lamps.render(r, l); } else this.lamps.render(r, this.cam); }
    const occ = this.q !== 'low', F = this.final.uniforms; F.aoK.value = occ ? 0.95 : 0;
    const B = this.blur.uniforms, sh = r.shadowMap.enabled; r.shadowMap.enabled = false;
    if (occ) { const [p, q] = this.o, D = this.rt.depthTexture, A = this.ao.uniforms, U = this.aoB.uniforms; A.d.value = U.d.value = D; A.px.value.set(1 / this.rt.width, 1 / this.rt.height); if (!this.per) A.hv.value.set(this.cam.right, this.cam.top); A.R.value = this.per ? 0.95 : 1.15 + this.zoom * 0.018; U.tz.value = this.per ? 1 : Math.max(1, this.zoom * 2 / p.height * 3.4); full(this.ao, p); U.t.value = p.texture; U.s.value.set(1 / p.width, 0); full(this.aoB, q); U.t.value = q.texture; U.s.value.set(0, 1 / p.height); full(this.aoB, p); F.ao.value = p.texture; }
    if (occ) this.luces(full);
    F.b1.value = this.brillo.haz((m, t, suma) => { r.autoClear = !suma; full(m, t); r.autoClear = true; }, this.rt.texture, this.rt.width, this.rt.height);
    const f = this.final.uniforms; if (this.per) f.tD.value = this.rt.depthTexture; if (f.dof.value.y > 0) { const [p, q] = this.dq, C = this.copia.uniforms; C.t.value = this.rt.texture; C.px.value.set(0.75 / this.rt.width, 0.75 / this.rt.height); full(this.copia, p); for (const s of [1, 1.9]) { B.t.value = p.texture; B.d.value.set(s / p.width, 0); full(this.blur, q); B.t.value = q.texture; B.d.value.set(0, s / p.height); full(this.blur, p); } f.tB.value = p.texture; }
    f.t.value = this.rt.texture; f.lm.value = this.lamps.rt.texture; full(this.final, null); r.shadowMap.enabled = sh; this.crono(true);
  }
  /** Reflejos en la imagen y luz en el aire. Cada uno solo se calcula si hay algo que reflejar o aire que se vea. */
  luces(full) {
    const F = this.final.uniforms, R = this.reflejos, A = this.aire, D = this.rt.depthTexture, hv = this.ao.uniforms.hv.value, z = this.per ? 0 : this.zoom, hayR = z < 95 && (this.q === 'high' || LUZ.eMoj.value > 0.03 || this.hayAgua), hondo = this.target.z > 1354 ? 1 : 0, /* bajo tierra no hay niebla del cielo y las lámparas ya van muy juntas */ be = hondo ? 0 : (this.niebla || 0) * (1 - (this.alto || 0)) * (z > 60 ? Math.max(0, 1 - (z - 60) / 90) : 1), bn = this.nite * (hondo ? 0.006 : 0.026) * (z > 60 ? Math.max(0, 1 - (z - 60) / 90) : 1);
    if ((F.hayR.value = hayR ? 1 : 0)) { const u = R.u; u.t.value = this.rt.texture; u.d.value = D; u.lm.value = this.lamps.rt.texture; u.hv.value.copy(hv); u.vi.value.copy(this.cam.matrixWorld); u.L.value = this.per ? 26 : Math.min(26, 5 + z * 0.8); u.lC.value = F.lC.value; full(R.m, R.r); F.rf.value = R.r.texture; }
    if ((F.hayA.value = be > 1e-4 || bn > 1e-4 ? 1 : 0)) { const u = A.u, s = this.sun.shadow, m = s.map?.depthTexture; u.d.value = D; u.lm.value = this.lamps.rt.texture; u.tS.value = m || null; u.sm.value = m ? 1 : 0; u.mS.value.copy(s.matrix); u.hv.value.copy(hv); u.vi.value.copy(this.cam.matrixWorld); u.D.value.copy(CAM); u.lC.value = F.lC.value; u.be.value = this.per ? be * 0.16 : be * 1.7; u.bn.value = bn; u.sol.value.copy(SUNC.value); u.cie.value.copy(SKYC.value); u.alto.value = this.per ? 9 : 10; F.vo.value = A.haz(full); }
  }
  ground(px, py, out = new THREE.Vector3()) {
    this.v2.set(px / this.w * 2 - 1, 1 - py / this.h * 2); this.ray.setFromCamera(this.v2, this.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction; return out.copy(o).addScaledVector(d, -o.y / d.y);
  }
  screen(x, y, z) { const v = this.v3.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  onScreen(x, z, m = 1.15) { if (this.per) { const c = this.cam.position, D = OJO.oD.value; if ((x - c.x) * D.x + (z - c.z) * D.z - c.y * D.y > -0.4) return false; if (Math.hypot(x - c.x, z - c.z) > this.per.R) return false; } const v = this.v3.set(x, 0, z).project(this.cam); return Math.abs(v.x) < m && Math.abs(v.y) < m; }
}
