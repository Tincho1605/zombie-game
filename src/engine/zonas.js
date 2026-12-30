// Cómo se ven las zonas contaminadas: suelo abrasado que aún brilla o charcos de residuos que reflejan el cielo, y una niebla baja que se arrastra por encima.
import * as THREE from 'three'; import { A } from './assets.js'; import { SKYC, SUNC } from './scene.js';
const RUIDO = `uniform sampler2D n; uniform float t,s; varying vec2 p; float N(vec2 q){ return texture2D(n, q).r; }
  float nubes(vec2 q, float v){ return N(q*.0062+vec2(v*.004,s))*.5 + N(q*.017+vec2(s,-v*.007))*.32 + N(q*.047-vec2(v*.012,s*2.))*.18; }`;
const VS = 'varying vec2 p; void main(){ vec4 q = modelMatrix*vec4(position,1.); p = (modelMatrix*vec4(position,0.)).xz; gl_Position = projectionMatrix*viewMatrix*q; }';
const SUELO = `${RUIDO} uniform vec3 sun,sky; uniform float R,rad,calor,ve;
  void main(){ float d = length(p)/R, b = N(p*.011+s)*.55+N(p*.035+s*3.)*.3+N(p*.11)*.15, e = 1.-smoothstep(.62,1.,d+(b-.5)*.75); if (e < .01) discard; vec3 c; float a;
    if (rad > .5) { float g = 1.-abs(N(p*.021+s*5.)*2.-1.), h = 1.-abs(N(p*.052+s*7.)*2.-1.), r = smoothstep(.87,1.,g*.62+h*.38), k = 1.-smoothstep(.1,.85,d), dc = d+(b-.5)*.13, lado = p.x/max(1.,length(p));
      vec3 ce = mix(vec3(.060,.055,.050), vec3(.20,.185,.165), smoothstep(.35,.7,b)); c = ce*(sun*.8+sky); a = e*mix(.5,.86,smoothstep(.9,.2,d))*(.72+.5*b);
      float ho = 1.-smoothstep(.20,.33,dc), bo = smoothstep(.24,.33,dc)*(1.-smoothstep(.34,.47,dc)), pa = smoothstep(.10,.22,dc)*(1.-smoothstep(.27,.34,dc)); c = mix(c, c*vec3(.52,.50,.48), ho); c *= 1.+pa*lado*.95-bo*lado*.6+bo*.55; a = mix(a, .96, max(ho,bo*.8));
      c += vec3(3.2,.62,.06)*r*r*calor*k*2.6 + vec3(1.5,.24,.02)*calor*calor*(1.-smoothstep(0.,.2,dc))*smoothstep(.45,.75,b); c += vec3(.16,.62,.14)*r*(.30+.22*sin(t*.9+b*21.))*(1.-calor)*k*(.35+.65*ve); }
    else { float q = smoothstep(.47,.60,N(p*.017+s*4.)*.62+N(p*.06+s)*.38+(1.-d)*.16-.05), or = smoothstep(.36,.47,N(p*.017+s*4.)*.62+N(p*.06+s)*.38+(1.-d)*.16-.05)-q;
      float o1 = N(p*.09+vec2(t*.011,0.)), o2 = N(p*.13-vec2(0.,t*.014)), l = o1+o2-1.; vec3 lq = mix(vec3(.13,.16,.018), vec3(.36,.37,.035), smoothstep(.2,.8,b))*(sun*.75+sky);
      lq += sky*(.34+.9*max(0.,l))*vec3(.92,1.,.62) + sun*pow(max(0.,1.-abs(l-.08)*5.),6.)*.38; float bu = smoothstep(.93,1.,N(p*.23+vec2(floor(t*1.3)*.37,s)))*fract(t*1.3); lq += vec3(.5,.55,.12)*bu*.5*(sun+sky);
      lq += vec3(.09,.13,.01)*ve; c = mix(vec3(.105,.095,.045)*(sun*.8+sky), lq, q); a = e*max(q*.93, or*.62+.30*e*(.5+b)); }
    gl_FragColor = vec4(c, clamp(a,0.,1.)); }`;
const NIEBLA = `${RUIDO} uniform vec3 sun,sky; uniform float R,rad,al,h,ve;
  void main(){ float d = length(p)/R, m = nubes(p+h*vec2(7.,3.), t*(1.+h*.13)), a = smoothstep(.40-.05*h*.2,.78,m)*(1.-smoothstep(.45,1.,d+(m-.5)*.5)); if (a*al < .004) discard;
    vec3 k = rad > .5 ? vec3(.60,.62,.52) : vec3(.70,.74,.24); vec3 c = k*(sun*(.35+.75*m)+sky*.9)*.62; c += (rad > .5 ? vec3(.02,.05,.018) : vec3(.05,.065,.006))*ve; gl_FragColor = vec4(c, a*al); }`;
const G = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const VEIL = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
export class Zonas {
  constructor(stage) { this.st = stage; this.M = new Map(); this.t = 0; }
  una(q) {
    const g = new THREE.Group(), base = { n: { value: A.tex.g_macro }, t: { value: 0 }, s: { value: q.s }, R: { value: 1 }, rad: { value: q.k === 'rad' ? 1 : 0 }, sun: SUNC, sky: SKYC, ve: { value: 0 }, calor: { value: q.calor } }; g.position.set(q.x, 0, q.z); g.userData = base;
    const pon = (y, fs, u, o, f = 1) => { const m = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...VEIL, uniforms: { ...base, ...u }, vertexShader: VS, fragmentShader: fs, polygonOffset: y < 0.1, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.y = y; m.renderOrder = o; m.frustumCulled = false; m.userData.f = f; g.add(m); };
    pon(0.035, SUELO, {}, 4); const C = this.st.q === 'low' ? [[1.6, 0.42]] : q.k === 'rad' ? [[0.7, 0.19], [1.7, 0.18], [3.1, 0.15], [5, 0.1]] : [[0.5, 0.34], [1.2, 0.32], [2.1, 0.25], [3.2, 0.16]]; for (const [y, al] of C) pon(y, NIEBLA, { al: { value: al }, h: { value: y } }, 8, 1.06); this.st.scene.add(g); return g;
  }
  update(L, dt) {
    if (!L?.length && !this.M.size) return; this.t += dt; const V = new Set(L); for (const [q, g] of this.M) if (!V.has(q)) { this.st.scene.remove(g); for (const m of g.children) m.material.dispose(); this.M.delete(q); }
    for (const q of L) { let g = this.M.get(q); if (!g) this.M.set(q, g = this.una(q)); g.visible = this.st.onScreen(q.x, q.z, 1.9); if (!g.visible) continue; const u = g.userData, k = Math.min(1, (q.t + 0.02) / (q.k === 'rad' ? 3 : 0.01)); for (const m of g.children) m.scale.set(q.r * k * m.userData.f, 1, q.r * k * m.userData.f); u.R.value = q.r * k; u.t.value = this.t; u.ve.value = this.st.nite; u.calor.value = q.calor; }
  }
}
