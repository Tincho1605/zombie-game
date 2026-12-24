// Render: cámara isométrica fija, sol bajo con sombras largas y posproceso propio.
import * as THREE from 'three'; import { Lamps } from './lights.js'; import { SEE } from './relief.js'; import { HALF } from '../game/nav.js';
/** Luz ambiente que reciben el humo y el polvo, que no pasan por la iluminación normal. */
export const AMB = { value: new THREE.Vector3(1, 1, 1) }, SUNC = { value: new THREE.Vector3(1.2, 1.1, 0.95) }, SKYC = { value: new THREE.Vector3(0.45, 0.5, 0.62) };

export const SUN = new THREE.Vector3(-1.35, 1.15, 0.65).normalize();
const PITCH = 42 * Math.PI / 180;
export const CAM = new THREE.Vector3(1, Math.SQRT2 * Math.tan(PITCH), 1).normalize();

const FS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

SEE.cam.value.set(CAM.x / CAM.y, CAM.z / CAM.y);

export class Stage {
  constructor(canvas, quality = 'high') {
    this.q = quality; this.relief = { value: quality === 'low' ? 0 : 1 };
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
    this.target = new THREE.Vector3(80, 0, 80); this.goal = this.target.clone();
    this.zoom = 34; this.zoomGoal = 34; this.shake = 0; this.minZoom = 13; this.maxZoom = 64; this.bounds = null; this.air = null; this.fogTex = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.fog = 0;
    this.lamps = new Lamps(); this.nite = 0; this.shocks = []; this.softFlash = false; this.newScene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const hf = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.o = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false })); this.macro = null;
    this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, hf));
    this.bright = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++){ vec2 o = (vec2(i&1,i>>1)-.5)*2.; c += min(texture2D(t, v+o*px).rgb, vec3(14.)); } c *= .25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(1.15,2.4,l),1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,v).rgb*.227; c += (texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c += (texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703; gl_FragColor = vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    // oclusión ambiental: la cámara ortográfica da la profundidad en metros y basta mirar unos vecinos para saber qué está encajado
    this.ao = pass(`varying vec2 v; uniform sampler2D d; uniform vec2 px, hv; uniform float R;
      vec3 P(vec2 u){ return vec3((u*2.-1.)*hv, -texture2D(d,u).r*899.); }
      void main(){ vec3 p = P(v), a = P(v+vec2(px.x,0.))-p, b = p-P(v-vec2(px.x,0.)), c = P(v+vec2(0.,px.y))-p, e = p-P(v-vec2(0.,px.y)); vec3 n = normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e));
        float g = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2832, s = 0.; for (int i=0;i<11;i++){ float r = (float(i)+.6)/11., t = g+float(i)*2.39996; vec2 o = vec2(cos(t),sin(t))*r*R; vec3 q = P(v+o/(2.*hv))-p; float l = dot(q,q), w = max(0., 1.-l/(R*R*1.6)); s += max(0., dot(q,n)-.035-.0015*R)/(l+.12)*w; }
        gl_FragColor = vec4(clamp(1.-s*R*.155, 0., 1.), fract(-p.z*.25), 0., 1.); }`, { d: { value: null }, px: { value: new THREE.Vector2() }, hv: { value: new THREE.Vector2() }, R: { value: 1.7 } });
    this.aoB = pass(`varying vec2 v; uniform sampler2D t,d; uniform vec2 s; void main(){ float z = texture2D(d,v).r*899., a = 0., w = 0.; for (int i=-3;i<=3;i++){ vec2 u = v+s*float(i); float k = exp(-float(i*i)*.14)*step(abs(texture2D(d,u).r*899.-z), .55+abs(float(i))*.12); a += texture2D(t,u).r*k; w += k; } gl_FragColor = vec4(a/max(w,.001),0.,0.,1.); }`, { t: { value: null }, d: { value: null }, s: { value: new THREE.Vector2() } });
    this.final = pass(`varying vec2 v; uniform sampler2D ao,mac; uniform float aoK,cloud,crisp; uniform vec2 wd; uniform sampler2D t,b1,b2,lm; uniform sampler2D fog; uniform float flash,time,hurt,night,dust,fogOn; uniform vec2 res; uniform vec4 fA; uniform vec2 fO; uniform vec4 wx; uniform vec3 wo; uniform vec4 sh[3]; uniform vec2 fc;
      vec3 tm(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      // nieve y lluvia: capas de copos o trazos que acompañan al mundo cuando se mueve la cámara
      float flakes(vec2 p, float s, float sp, float r){ p = p*s; p.y += wo.z*sp; p.x += sin(wo.z*.7+floor(p.y)*2.1)*.35+wo.z*sp*.22; vec2 i = floor(p), f = fract(p)-.5; vec2 o = vec2(h(i), h(i+7.3))-.5; return smoothstep(r, r*.25, length(f-o*.72))*step(.35, h(i+3.1)); }
      float drops(vec2 p, float s, float sp){ p.x += p.y*.16; p *= vec2(s, s*.13); p.y += wo.z*sp; vec2 i = floor(p), f = fract(p); return smoothstep(.09, .0, abs(f.x-.2-.6*h(i)))*smoothstep(.0,.3,f.y)*smoothstep(.75,.4,f.y)*step(.55, h(i+1.7)); }
      void main(){ vec2 vd = v; float mist = 0.;
        // onda de choque: media esfera transparente que desvía lo que hay detrás y condensa vapor en el borde
        for (int i=0;i<3;i++) if (sh[i].w > .002) { vec2 p = (v-sh[i].xy)*vec2(res.x/res.y,1.)/sh[i].z; float d = p.y > 0. ? length(p) : length(vec2(p.x,p.y/.669)); if (d < 1.03) { float e = smoothstep(.72,.97,d)*smoothstep(1.03,.985,d); vd -= normalize(p+1e-4)*vec2(res.y/res.x,1.)*e*sh[i].w*.022; mist += sh[i].w*(pow(min(d,1.),9.)*.34*smoothstep(1.03,.985,d)+e*.10); } }
        vec4 T = texture2D(t,vd); vec3 c = T.rgb;
        // nitidez con límite, para que el contorno no deje halo
        if (crisp > 0.) { vec2 e = 1./res; vec3 m = (texture2D(t,vd+vec2(e.x,0.)).rgb+texture2D(t,vd-vec2(e.x,0.)).rgb+texture2D(t,vd+vec2(0.,e.y)).rgb+texture2D(t,vd-vec2(0.,e.y)).rgb)*.25; vec3 q = clamp(c-m, -.16, .16); c = max(c*.55, c+q*crisp); }
        if (aoK > 0.) { float a = texture2D(ao,v).r; a = mix(1., a, aoK*clamp(T.a,0.,1.)*(1.-smoothstep(1.6,3.5,max(c.r,c.g)))); c *= mix(vec3(a), vec3(1.), vec3(.16,.08,.05)*(1.-a)); }
        if (cloud > 0.) { vec2 w = (fO-.5+(v.x*2.-1.)*fA.xy+(v.y*2.-1.)*fA.zw)*${(HALF * 2).toFixed(1)}; float n = texture2D(mac,(w+wd)/330.).r*.65+texture2D(mac,(w.yx+wd*1.3)/140.).g*.35; c *= 1.-cloud*smoothstep(.47,.66,n)*vec3(1.,.93,.80); }
        if (night > .01) { vec3 L = min(texture2D(lm,v).rgb, vec3(2.6))*night; float y = dot(c, vec3(.3,.59,.11)), e = 1.-smoothstep(.45,1.6,max(c.r,max(c.g,c.b))); c += mix(c, vec3(y)*vec3(1.22,.98,.70), .6)*L*5.4*e+L*vec3(.010,.011,.014); } c += texture2D(b1,v).rgb*.35+texture2D(b2,v).rgb*.45;
        if (fogOn > 0.) { vec2 w = fO+(v.x*2.-1.)*fA.xy+(v.y*2.-1.)*fA.zw; float k = texture2D(fog, w).r; k = smoothstep(.15,.85,k); float g = dot(c, vec3(.33)); c = mix(vec3(.25,.225,.19)*(.55+.35*g)*mix(1.,.2,night), c, mix(1., k, fogOn)); }
        c = mix(c, vec3(.82,.58,.34)*.9*mix(1.,.22,night), dust*(.55+.45*v.y));
        if (wx.x+wx.y+wx.z > .003) { vec2 p = vec2((v.x-.5)*res.x/res.y, v.y-.5)+wo.xy; float m = wx.z*(.75+.25*sin(p.x*3.+wo.z*.2)*sin(p.y*4.-wo.z*.13)); c = mix(c, wx.x > wx.y ? vec3(.80,.88,1.0) : vec3(.50,.60,.50)*1., m*mix(1.,.25,night));
          if (wx.x > .01) { float k = flakes(p,13.,1.5,.10)*.9+flakes(p*1.05+3.,21.,2.1,.09)*.65+flakes(p*1.1+9.,34.,2.8,.08)*.45; c = mix(c, vec3(1.25,1.3,1.4)*mix(1.,.4,night), clamp(k*wx.x,0.,1.)*.8); }
          if (wx.y > .01) c += vec3(.55,.65,.68)*(drops(p,46.,9.)*.30+drops(p+2.3,72.,12.)*.18)*wx.y*mix(1.,.35,night); }
        c = mix(c, vec3(1.25,1.22,1.2)*mix(1.,.3,night), min(.6,mist)); { vec2 p = (v-fc)*vec2(res.x/res.y,1.); c += flash*(.22+.95*exp(-dot(p,p)*7.))*vec3(5.6,5.,4.2); } c = tm(c*.70);
        float l = dot(c,vec3(.3,.59,.11)); c = mix(vec3(l),c,.95); c = mix(c, c*c*(3.-2.*c), .34);
        c = mix(c*vec3(.90,.97,1.12), c*vec3(1.03,1.,.95), smoothstep(.04,.55,l));
        vec2 q = v-.5; float vg = dot(q,q); c *= 1.-vg*.62; c = mix(c, vec3(.45,.03,.01), hurt*smoothstep(.12,.5,vg));
        c = pow(c,vec3(1./2.2)); c += (h(v*res+fract(time)*91.)-.5)*.018; gl_FragColor = vec4(c,1.); }`,
      { ao: { value: null }, mac: { value: null }, aoK: { value: 0 }, cloud: { value: 0 }, crisp: { value: 0 }, wd: { value: new THREE.Vector2() }, t: { value: null }, lm: { value: null }, b1: { value: null }, b2: { value: null }, flash: { value: 0 }, time: { value: 0 }, hurt: { value: 0 }, night: { value: 0 }, dust: { value: 0 }, fog: { value: null }, fogOn: { value: 0 }, fA: { value: new THREE.Vector4() }, fO: { value: new THREE.Vector2() }, wx: { value: new THREE.Vector4() }, wo: { value: new THREE.Vector3() }, fc: { value: new THREE.Vector2(0.5, 0.5) }, sh: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, res: { value: new THREE.Vector2(1, 1) } });
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2(); this.v3 = new THREE.Vector3();
    this.resize();
  }
  /** Cambia sombras y suavizado en caliente. */
  setQuality(q) {
    this.q = q; this.relief.value = q === 'low' ? 0 : 1; const s = this.shadowRes = q === 'high' ? 4096 : q === 'mid' ? 2048 : 1024, sh = this.sun.shadow; sh.mapSize.set(s, s); sh.map?.dispose(); sh.map = null; sh.camera.right = 0;
    this.rt.samples = q === 'low' ? 0 : 4; this.rt.dispose(); this.scale = 1; this.resize();
  }
  /** Escena limpia para cada partida; libera lo que la anterior tenía en la GPU. */
  newScene() {
    const quality = this.q;
    if (this.scene) { this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && (o.geometry.isInstancedBufferGeometry || o.geometry.type === 'PlaneGeometry')) o.geometry.dispose(); }); this.sun.shadow.map?.dispose(); }
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0xb98c57);
    const sun = this.sun = new THREE.DirectionalLight(0xffe9cf, 4.0);
    sun.castShadow = true; const s = quality === 'high' ? 4096 : quality === 'mid' ? 2048 : 1024; sun.shadow.mapSize.set(s, s);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2; this.shadowRes = s;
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
    this.lamps.rt.setSize(...q(3)); this.b[0].setSize(...q(4)); this.b[1].setSize(...q(4)); this.b[2].setSize(...q(16)); this.b[3].setSize(...q(16)); const ah = q(this.q === 'high' ? 1.5 : 2); this.o[0].setSize(...ah); this.o[1].setSize(...ah);
    this.final.uniforms.res.value.set(W, H); this.aspect = w / h;
  }
  /** Radio del suelo visible, con margen para la sombra de lo que queda fuera. */
  get reach() { return Math.hypot(this.zoom * this.aspect, this.zoom / Math.sin(PITCH)) + 24; }
  look(x, z, instant) { const B = z > 1354 ? this.deep?.(x, z) || this.bounds : z < 1310 ? null : this.bounds; if (!B !== !this.bounds) instant = true; this.bounds = B; this.goal.set(x, 0, z); if (instant) this.target.copy(this.goal); }
  /** Límites de la cámara: la superficie o, si `bounds` lo dice, una galería subterránea. */
  clamp() { const B = this.bounds || this.cerco || [-1490, -1490, 1490, 1290], g = this.goal; g.x = Math.max(B[0], Math.min(B[2], g.x)); g.z = Math.max(B[1], Math.min(B[3], g.z)); }
  update(dt) {
    this.clamp();
    this.zoomGoal = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoomGoal));
    const k = 1 - Math.exp(-dt * 11); this.target.lerp(this.goal, k); this.zoom += (this.zoomGoal - this.zoom) * k;
    this.shake = Math.max(0, this.shake - dt * (0.6 + this.shake * 1.7));
    const s = Math.min(1.6, this.shake) ** 1.4 * 1.5, t = performance.now() / 1000;
    const c = this.cam, z = this.zoom, sx = s * Math.sin(t * 47) * 0.8, sy = s * Math.sin(t * 61 + 1);
    c.top = z; c.bottom = -z; c.left = -z * this.aspect; c.right = z * this.aspect;
    c.position.copy(this.target).addScaledVector(CAM, 330); c.position.x += sx * 0.7 + sy * 0.3; c.position.z -= sx * 0.7; c.position.y += sy * 0.6;
    this.v3.copy(c.position).addScaledVector(CAM, -330); c.lookAt(this.v3); c.updateProjectionMatrix(); c.updateMatrixWorld();
    // sombra ajustada al encuadre, con anclaje a texel para que no vibre
    const halfV = z / Math.sin(PITCH), R = Math.hypot(z * this.aspect, halfV) * 0.86 + 12, sc = this.sun.shadow.camera;
    const Rq = Math.ceil(R / 4) * 4; if (sc.right !== Rq) { sc.left = -Rq; sc.right = Rq; sc.top = Rq; sc.bottom = -Rq; sc.near = 1; sc.far = 520; sc.updateProjectionMatrix(); }
    const tx = 2 * Rq / this.shadowRes; const T = this.sun.target.position.set(Math.round(this.target.x / tx) * tx, 0, Math.round(this.target.z / tx) * tx);
    this.sun.position.copy(T).addScaledVector(SUN, 240);
    for (const l of this.flashes) { const u = l.userData; if (u.life > 0) { u.life -= dt; l.intensity = Math.max(0, u.life / u.max) ** 2 * u.k; } else l.intensity = 0; }
    const f = this.final.uniforms; f.flash.value *= Math.exp(-dt * 4.6); if (this.glare) { this.v3.set(this.glare.x, 6, this.glare.z).project(this.cam); f.fc.value.set(this.v3.x / 2 + 0.5, this.v3.y / 2 + 0.5); } f.hurt.value *= Math.exp(-dt * 2.2); f.time.value = t % 10;
    this.shocks = this.shocks.filter((q) => (q.t += dt) < q.T); f.sh.value.forEach((u, i) => { const q = this.shocks[i]; if (!q) return u.set(0, 0, 1, 0); this.v3.set(q.x, 0, q.z).project(c); const k = q.t / q.T, r = q.R * (0.08 + 0.92 * (1 - (1 - k) ** 1.5)); u.set(this.v3.x / 2 + 0.5, this.v3.y / 2 + 0.5, r / (2 * z), q.k * (1 - k) ** 1.3); }); this.v3.copy(c.position).addScaledVector(CAM, -330);
    // la cámara es ortográfica: el punto del suelo bajo cada píxel es una función lineal de la pantalla
    f.fog.value = this.fogTex; f.fogOn.value = this.fog; if (this.world) { const W = this.world, a = z * this.aspect * Math.SQRT1_2 / W, b = z / Math.sin(PITCH) * Math.SQRT1_2 / W; f.fA.value.set(a, -a, -b, -b); f.fO.value.set(this.v3.x / W + 0.5, this.v3.z / W + 0.5); }
    f.mac.value = this.macro; f.cloud.value = this.macro && this.world ? 0.30 * (1 - this.nite) * (1 - (this.air?.dust || 0)) : 0; f.wd.value.set(t * 3.1 % 23100, t * 1.4 % 23100); f.crisp.value = this.q === 'low' ? 0.5 : 0.85;
  }
  /** Luz y tiempo según el bioma que se mira; storm (0 a 1) es la tormenta de arena. */
  mood(m, dt, storm = 0) {
    const a = this.air ||= { sun: [...m.sun], sky: [...m.sky], snow: m.snow, rain: m.rain, mist: m.mist, dust: 0 }, k = Math.min(1, dt * 1.6), f = this.final.uniforms; for (const n of ['sun', 'sky']) a[n].forEach((v, i) => { a[n][i] += (m[n][i] - v) * k; }); for (const n of ['snow', 'rain', 'mist']) a[n] += (m[n] - a[n]) * k; a.dust += (storm - a.dust) * k;
    this.sun.color.setRGB(a.sun[0], a.sun[1], a.sun[2], THREE.SRGBColorSpace); this.sun.intensity = a.sun[3]; this.hemi.color.setRGB(a.sky[0], a.sky[1], a.sky[2], THREE.SRGBColorSpace); this.hemi.intensity = a.sky[3];
    // la noche apaga el sol hasta dejar luz de luna; en el crepúsculo la luz se vuelve naranja
    const n = this.nite, d = 4 * n * (1 - n), C = this.tc ||= new THREE.Color(), mix = (c, r, g, b, q) => c.lerp(C.setRGB(r, g, b, THREE.SRGBColorSpace), q); mix(this.sun.color, 1, 0.55, 0.28, d * 0.75); mix(this.sun.color, 0.66, 0.76, 1, n * n); mix(this.hemi.color, 0.54, 0.64, 0.92, n); this.sun.intensity *= 1 - 0.86 * n; this.hemi.intensity *= 1 - 0.74 * n; AMB.value.set(1 - 0.82 * n, 1 - 0.79 * n, 1 - 0.68 * n); f.night.value = n; { const s = this.sun, h = this.hemi, a = s.intensity / Math.PI, b = h.intensity / Math.PI; SUNC.value.set(s.color.r * a, s.color.g * a, s.color.b * a); SKYC.value.set(h.color.r * b, h.color.g * b, h.color.b * b); }
    f.wx.value.set(a.snow, a.rain, a.mist, 0); f.dust.value = a.dust * 0.62; const z = this.zoom * 2, x = this.target.x, y = this.target.z; f.wo.value.set((x - y) * Math.SQRT1_2 / z, -(x + y) * Math.SQRT1_2 * Math.sin(PITCH) / z, performance.now() / 1000 % 900);
  }
  /** Destello que ciega desde un punto del suelo. */
  blind(x, z, k) { const f = this.final.uniforms.flash; this.glare = { x, z }; f.value = Math.max(f.value, this.softFlash ? k * 0.18 : k); }
  /** Onda de choque visible: crece hasta R metros y se desvanece. */
  shock(x, z, R, k = 1) { if (this.q === 'low' && k < 0.8) return; if (this.shocks.length > 2) this.shocks.sort((a, b) => b.k - a.k).length = 2; this.shocks.push({ x, z, R, k, t: 0, T: 0.26 + R / 170 }); }
  flash(x, y, z, k = 900, life = 0.3, col = 0xffa24a, dist = 60) {
    const l = this.flashes.reduce((a, b) => (a.userData.life < b.userData.life ? a : b)); l.position.set(x, y, z); l.color.set(col); l.distance = dist; l.userData = { life, max: life, k };
  }
  render() {
    const r = this.r, full = (m, rt) => { this.quad.material = m; r.setRenderTarget(rt); r.render(this.quad, this.pcam); };
    r.info.reset(); r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    if (this.nite > 0.01) this.lamps.render(r, this.cam);
    const occ = this.q !== 'low', F = this.final.uniforms; F.aoK.value = occ ? 0.95 : 0;
    const [a, b, c, d] = this.b, B = this.blur.uniforms, sh = r.shadowMap.enabled; r.shadowMap.enabled = false;
    if (occ) { const [p, q] = this.o, D = this.rt.depthTexture, A = this.ao.uniforms, U = this.aoB.uniforms; A.d.value = U.d.value = D; A.px.value.set(1 / this.rt.width, 1 / this.rt.height); A.hv.value.set(this.cam.right, this.cam.top); A.R.value = 1.15 + this.zoom * 0.018; full(this.ao, p); U.t.value = p.texture; U.s.value.set(1 / p.width, 0); full(this.aoB, q); U.t.value = q.texture; U.s.value.set(0, 1 / p.height); full(this.aoB, p); F.ao.value = p.texture; }
    this.bright.uniforms.t.value = this.rt.texture; this.bright.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); full(this.bright, a);
    B.t.value = a.texture; B.d.value.set(1 / a.width, 0); full(this.blur, b); B.t.value = b.texture; B.d.value.set(0, 1 / a.height); full(this.blur, a);
    B.t.value = a.texture; B.d.value.set(1 / c.width, 0); full(this.blur, d); B.t.value = d.texture; B.d.value.set(0, 1 / c.height); full(this.blur, c);
    const f = this.final.uniforms; f.t.value = this.rt.texture; f.lm.value = this.lamps.rt.texture; f.b1.value = a.texture; f.b2.value = c.texture; full(this.final, null); r.shadowMap.enabled = sh;
  }
  ground(px, py, out = new THREE.Vector3()) {
    this.v2.set(px / this.w * 2 - 1, 1 - py / this.h * 2); this.ray.setFromCamera(this.v2, this.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction; return out.copy(o).addScaledVector(d, -o.y / d.y);
  }
  screen(x, y, z) { const v = this.v3.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  onScreen(x, z, m = 1.15) { const v = this.v3.set(x, 0, z).project(this.cam); return Math.abs(v.x) < m && Math.abs(v.y) < m; }
}
