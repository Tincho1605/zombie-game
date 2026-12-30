// Relieve, brillo y luz de contorno para todos los materiales: el sol rasante dibuja el grano de la arena, el metal y los cristales.
import * as THREE from 'three'; import { RUIDO, envejece, vejez } from './vejez.js'; import { grano } from './grano.js'; import { LUZ, CIELOR, CHARCO, FRESNEL, mapaFisico } from './luz.js';
const CH = THREE.ShaderChunk, pars = CH.lights_lambert_pars_fragment;
/**
 * Amplía un material Lambert dentro de onBeforeCompile hasta un sombreado físico: brillo del sol según la rugosidad (GGX), metal, cielo reflejado, humedad y luz propia.
 * bump: metros de relieve entre negro y blanco; spec: fuerza del brillo; gloss: concentración; rim: luz del cielo en los bordes de lo que no tiene mapas.
 * trans: luz que atraviesa las hojas. tras: material transparente, que no apunta cuánto refleja.
 * mat es código GLSL que puede cambiar gS (brillo), gG (concentración) y gB (relieve) a partir de `diffuseColor`; o bien gR (rugosidad), gM (metal), gE (luz que da), gW (cuánto se moja) y gV (vidrio).
 * fin es código que corre con todo ya decidido, antes de iluminar. mapa: uniforme con la lámina física del atlas. luzP: cuánto lucen de noche las partes que dan luz.
 */
export function relief(s, { bump = 0.02, spec = 0.1, gloss = 22, rim = 0.12, trans = 0, mat = '', fin = '', mapa = null, luzP = 0, tras = false } = {}) {
  const f = (v) => v.toFixed(4); Object.assign(s.uniforms, LUZ); if (mapa) s.uniforms.tPb = mapa;
  s.fragmentShader = s.fragmentShader
    .replace('#include <lights_lambert_pars_fragment>', `float gS, gG, gB, gR, gM, gE, gW, gV, gK, gA, gS0; vec3 gF, gU; ${mapa ? 'uniform sampler2D tPb; uniform float uPb;' : ''}\n${CIELOR}\n${CHARCO}\n${FRESNEL}\n` + pars.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
      { vec3 hv = normalize(directLight.direction+geometryViewDir); float nh = saturate(dot(geometryNormal,hv)), nv = saturate(dot(geometryNormal,geometryViewDir))+.02, vh = saturate(dot(geometryViewDir,hv)), d = nh*nh*(gA-1.)+1., a = sqrt(gA);
        reflectedLight.directSpecular += irradiance*1.7*min(gA/(d*d)*.5/mix(2.*dotNL*nv+.02, dotNL+nv, a)*RECIPROCAL_PI, mix(26., 2.5, gV))*(gF+(1.-gF)*pow(1.-vh,5.)*min(1.,50.*gF.g)); }`))
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      gS = ${f(spec)}; gG = ${f(gloss)}; gB = ${f(bump)}; gR = -1.; gM = gE = gV = gK = 0.; gW = 1.; gU = vec3(0.);
      ${mapa ? `if (uPb > 0.) { vec4 q = texture2D(tPb, vMapUv); vec2 e = (q.xy*2.-1.)*1.5; e /= max(1., length(e)*1.1); gR = q.z; float m = q.w*2.-1.; gM = clamp(m*1.06-.05,0.,1.); gE = clamp(-m*1.1-.08,0.,1.)*smoothstep(.10,.32,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))); gB *= .35;
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a*s0.x+b*s1.x, B = a*s0.y+b*s1.y; float k = max(dot(T,T), dot(B,B)); if (k > 0.) { k = inversesqrt(k)*faceDirection; normal = normalize(T*(e.x*k)-B*(e.y*k)+normal*sqrt(max(.05, 1.-dot(e,e)))); } }` : ''} ${mat} gS0 = max(gS, 1e-4);
      if (gB > 0.) { float hh = sqrt(dot(diffuseColor.rgb, vec3(.3,.59,.11))); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy,normal), R2 = cross(normal,sx); float fd = dot(sx,R1); vec2 dh = clamp(vec2(dFdx(hh),dFdy(hh)),-.12,.12)*gB; normal = normalize(normal-sign(fd)*(dh.x*R1+dh.y*R2)/max(abs(fd),1e-12)); }`)
    .replace('#include <lights_lambert_fragment>', `vec3 gC = diffuseColor.rgb; { // con el relieve y el grano ya puestos se decide de qué está hecho este punto
        float con = step(0., gR); gR = mix(pow(2./(gG+2.),.25), clamp(gR*pow(clamp(gS/gS0,.25,4.),-.35),.04,1.), con); gF = vec3(mix(min(.5,gS*.30), .055+.03*gV, con));
        float ar = dot(normal, (viewMatrix*vec4(0.,1.,0.,0.)).xyz), mo = eMoj*gW*(.30+.70*smoothstep(-.1,.75,ar)); diffuseColor.rgb *= 1.-mo*.45*smoothstep(.30,.85,gR)*(1.-gM); gR = mix(gR, min(gR,.30), mo*.75); gF = max(gF, vec3(.03*mo));
        ${fin}
        gF = mix(gF, mix(diffuseColor.rgb, vec3(.56,.55,.53), .45), gM); diffuseColor.rgb *= 1.-gM; vec3 dx = dFdx(normal), dy = dFdy(normal); float a = max(gR,.045); a *= a; gA = clamp(a*a+min(.18, .5*(dot(dx,dx)+dot(dy,dy))), 0., 1.); }
      #include <lights_lambert_fragment>`)
    .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', `vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + totalEmissiveRadiance;
      { float nv = saturate(dot(normal, geometryViewDir)), rs = pow(gA,.25), rf = pow(1.-nv, 3.); vec3 rw = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix), wv = (vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition; rw.y = mix(rw.y, abs(rw.y)*.45+.06, gV*step(rw.y,0.)); // un cristal en vertical, visto desde arriba, solo reflejaría la acera: se inclina para que se vea el cielo
        vec3 q = brilla(gF, rs, nv); outgoingLight += cielo(normalize(rw), rs, wv.xz+wv.y*3.)*q*${mapa ? '1.4' : '1.'}; gK = max(gK, max(q.r,max(q.g,q.b))*smoothstep(.40,.14,rs));
        outgoingLight += hemisphereLights[0].skyColor*rf*(${f(rim)})*${mapa ? '(1.-.75*uPb)' : '.8'}*(.35+gC); ${trans ? `outgoingLight += diffuseColor.rgb*vec3(1.05,1.1,.7)*directionalLights[0].color*${f(trans)};` : ''} outgoingLight += gU; ${luzP ? `outgoingLight += pow(gC, vec3(1.35))*gE*(.35+eNoc*${f(luzP)});` : ''} }`)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n      gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 40.); /* el borde de un triángulo que cruza el plano de la cámara puede dispararse */${tras ? '' : '\n      gl_FragColor.a = 1.-clamp(gK,0.,.85);'}`);
}
// Los cristales son azul oscuro en los atlas: se reconocen por el color y reflejan el cielo.
const GLASS = 'float gl = smoothstep(.004,.02,diffuseColor.b-diffuseColor.r)*smoothstep(.16,.05,diffuseColor.b); gl = max(gl, step(0.,gR)*step(gR,.13)*step(gM+gE,.2)); gS += gl*.45; gG = mix(gG,400.,gl); gB *= 1.-gl; gV = gl;';
/** Puntos que nunca deben quedar tapados (escuadras y cursor): x, z y radio. Lo alto que los oculta se dibuja en trama. `cut` corta todo por encima de esa altura. */
export const SEE = { pts: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) }, n: { value: 0 }, cut: { value: 999 }, cam: { value: new THREE.Vector2(1, 1) } };
export function veil(s) {
  Object.assign(s.uniforms, { uSee: SEE.pts, uSeeN: SEE.n, uCut: SEE.cut, uSl: SEE.cam });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee;').replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 q = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq = instanceMatrix*q;\n#endif\nvSee = (modelMatrix*q).xyz; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee; uniform vec4 uSee[14]; uniform int uSeeN; uniform float uCut; uniform vec2 uSl;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    if (vSee.y > 1.3) { float k = smoothstep(uCut-.05, uCut+.25, vSee.y)*.97; vec2 g = vSee.xz-uSl*vSee.y; for (int i=0;i<14;i++) { if (i >= uSeeN) break; vec2 d = g-uSee[i].xy; if (dot(vSee.xz-uSee[i].xy, uSl) < -.8 || vSee.y < uSee[i].w+1.3) continue; k = max(k, (1.-smoothstep(uSee[i].z*.55, uSee[i].z, length(d)))*.9); }
      if (k > .01) { const int B[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); ivec2 b = ivec2(gl_FragCoord.xy) & 3; if ((float(B[b.y*4+b.x])+.5)/16. < k) discard; } }`);
}
/** Vista aérea: a 1, los modelos usan el color medio que lleva cada vértice (`aCol`, válido si su alfa es 0) y la cara plana de cada triángulo. */
export const AEREA = { value: 0 }, AEREC = { value: 0 };
function aerea(s, hoja, casa) {
  s.uniforms.uAe = casa ? AEREC : AEREA; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; varying vec4 vAe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAe = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vAe; uniform float uAe;').replace('#include <color_fragment>', 'if (uAe > .5 && vAe.a < .5) diffuseColor.rgb = vAe.rgb;\n#include <color_fragment>').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (uAe > .5 && vAe.a < .5) { gS = min(gS, .03); gR = max(gR, .8); gM = gE = 0.; normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))' + (hoja ? '+normalize((viewMatrix*vec4(-.25,1.,.1,0.)).xyz)*.8' : '') + '); }');
}
/** De noche queda alguna ventana encendida: un piso con generador, una vela, una televisión que parpadea. Va por huecos de unos dos metros y medio y por plantas. */
const VENTANA = `if (eNoc > .02 && gl > .5 && abs(normal.y) < 2.) { vec3 wn = normalize(cross(dFdx(vSee), dFdy(vSee))); if (abs(wn.y) < .15) { vec3 i = floor(vSee/vec3(2.6,3.1,2.6)); float h = fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453), t = fract(h*91.7);
  if (h > .90) { vec3 b = fract(vSee/vec3(2.6,3.1,2.6)); b = min(b, 1.-b); gU = smoothstep(.02,.09,min(min(b.x,b.z),b.y))*(t < .72 ? vec3(1.,.62,.26) : t < .88 ? vec3(1.,.45,.12)*(.75+.25*sin(eT*9.+h*50.)*sin(eT*5.3)) : vec3(.42,.62,1.)*(.7+.3*step(.4,fract(eT*.7+h*9.))))*eNoc*(.55+t)*1.5; } } }`;
const CASAS = ['apt_a', 'apt_b', 'house_a', 'house_b', 'torres1', 'torres2', 'torres3', 'hospital', 'posts'], SIN_LUZ = ['cars', 'urbano', 'props', 'flora', 'market', 'apt_a', 'apt_b', 'house_a', 'house_b', 'torres1', 'torres2', 'torres3'];
const P = { metal: { bump: 0.03, spec: 0.16, gloss: 26, rim: 0.2, mat: GLASS }, build: { bump: 0.07, spec: 0.035, gloss: 12, rim: 0.08, mat: GLASS }, rock: { bump: 0.11, spec: 0.03, gloss: 10, rim: 0.08 }, leaf: { bump: 0, spec: 0.05, gloss: 14, rim: 0.12, trans: 0.17, mat: 'gM = 0.; gW = .2; gR = max(gR, .7); normal = normalize(mix(normal, (viewMatrix*vec4(-.25,1.,.1,0.)).xyz, .6));' } };
const KIND = { metal: ['light', 'heavy', 'air', 'armor', 'helo', 'defs', 'cars', 'convoy', 'army', 'mining', 'industry', 'aurora', 'field', 'aereo'], rock: ['mesas', 'cliffs', 'ores', 'nest'], leaf: ['flora', 'fsnow', 'fjungle', 'fvalley'] };
const clase = (group) => Object.keys(KIND).find((q) => KIND[q].includes(group)) || 'build';
/** Casas y bloques: desde lo alto conservan sus ventanas más tiempo que el resto. */
export const esCasa = (group) => clase(group) === 'build';
/** Qué grano lleva cada clase de cosa: yeso en las paredes y hormigón en lo que mira hacia arriba; pintura gastada en lo del ejército y óxido en lo abandonado. */
const LISO = 'gt *= 1.-gl; gr *= 1.-gl;', TEJE = ['camp', 'market'], GRANOS = { build: { capa: 'gn.y > .7 ? 1. : 0.', esc: 'gn.y > .7 ? 2.6 : 3.7', tono: 0.62, rel: 0.8, antes: LISO }, metal: { capa: '2.', esc: '1.5', tono: 0.55, rel: 0.35, antes: LISO }, rock: { capa: '4.', esc: '3.4', tono: 0.8, rel: 1.1 } }, OXIDO = { capa: '3.', esc: '1.9', tono: 0.7, rel: 0.5, antes: LISO }, TELA = { capa: '5.', esc: '.55', tono: 0.45, rel: 0.5, antes: LISO };
export const surface = (m, group) => { const k = clase(group); const old = envejece(group), gr = TEJE.includes(group) ? TELA : old === 2 ? OXIDO : GRANOS[k], see = (k === 'build') || k === 'leaf' || k === 'rock', casa = CASAS.includes(group); m.userData.viejo = old; m.userData.grupo = group; m.onBeforeCompile = (s) => { aerea(s, k === 'leaf', k === 'build'); relief(s, { ...P[k], mapa: mapaFisico(group), luzP: SIN_LUZ.includes(group) ? 0 : 7, ...(casa ? { mat: P[k].mat + VENTANA } : {}) }); if (see) veil(s); if (old) vejez(s, old); if (gr) grano(s, gr); }; m.customProgramCacheKey = () => `relief-${k}-${old}-${gr?.capa}-${casa}-${SIN_LUZ.includes(group)}`; return m; };

// ---------- edificios rotos ----------
/** Quita lo que ya no está según la máscara de celdas: borde mellado, ladrillo o ferralla a la vista, hollín y grietas alrededor. */
function agujero(s, U, color) {
  Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLoc; uniform highp sampler3D uMask; uniform vec3 uM0,uM1,uLad; uniform vec4 uRo; ${RUIDO}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    if (uRo.w > 0. && vLoc.y > uRo.w) discard;
    vec2 mk = texture(uMask, ((vLoc-uM0)*uM1).xzy).rg; vec3 vo = vLoc+uRo.x; float r1 = vn3(vo*1.35), r2 = vn3(vo*4.3), kr = mk.r+(r1*.6+r2*.4-.5)*.95-uRo.y*1.35; if ((mk.r < .985 || uRo.y > 0.) && kr < .5) discard;`);
  if (color) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float ho = clamp(mk.g*(.5+.8*r1),0.,1.), ed = mk.r < .985 || uRo.y > 0. ? smoothstep(.17,.02,kr-.5) : 0.; vec3 la = uLad*(.55+.75*r2);
      if (!gl_FrontFacing && uRo.w > 0.) diffuseColor.rgb = vec3(.075,.068,.06); else if (!gl_FrontFacing && uRo.z > .5) diffuseColor.rgb = la*.62; else diffuseColor.rgb = mix(diffuseColor.rgb, la, ed*.85);
      float gr = min(abs(vn3(vo*.8+7.)-.5), abs(vn3(vo*1.7+3.)-.5)*1.4); diffuseColor.rgb *= 1.-smoothstep(.022,.004,gr)*smoothstep(.12,.45,mk.g)*.75;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.20,.17,.155)+vec3(.006), ho*${color.toFixed(2)}); }`);
}
/** Material de un edificio dañado: con `base`, el suyo; sin ella, el interior (`dentro`) o el de las sombras. */
export function rotura(base, U, dentro) {
  if (!base && !dentro) { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (s) => agujero(s, U, 0); m.customProgramCacheKey = () => 'roto-sombra'; return m; }
  if (!dentro && base.userData.urbe) { const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { base.onBeforeCompile(s); agujero(s, U, 0.88); }; m.customProgramCacheKey = () => 'roto-urbe'; return m; }
  const m = new THREE.MeshLambertMaterial(dentro ? { vertexColors: true, side: THREE.DoubleSide } : { map: base.map, side: THREE.DoubleSide }); const old = !dentro && base.userData.viejo; m.onBeforeCompile = (s) => { relief(s, { ...P.build, mapa: dentro || !base.userData.grupo ? null : mapaFisico(base.userData.grupo) }); veil(s); agujero(s, U, dentro ? 0.55 : 0.88); if (old) vejez(s, old); if (!dentro) grano(s, GRANOS.build); }; m.customProgramCacheKey = () => (dentro ? 'roto-dentro' : 'roto-piel-' + (old || 0)); return m;
}

/** Chapa quemada: conserva su dibujo, muy oscurecido, con hollín, óxido recién hecho y ceniza clara en lo que mira hacia arriba. */
const QUE = new Map();
const quemada = (m) => {
  let n = QUE.get(m.map); if (n) return n; n = new THREE.MeshLambertMaterial({ map: m.map, side: m.side });
  n.onBeforeCompile = (s) => {
    relief(s, { bump: 0.03, spec: 0.05, gloss: 12, rim: 0.08 }); grano(s, { capa: '3.', esc: '1.4', tono: 0.85, rel: 0.7 });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + RUIDO).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = vGp; float lu = dot(diffuseColor.rgb, vec3(.33)), n1 = vn3(p*.9), n2 = vn3(p*3.6+4.), ox = smoothstep(.50,.72,n1*.6+n2*.4), ce = smoothstep(.55,.95,normalize(vGn).y)*smoothstep(.42,.66,n2*.6+n1*.4); vec3 c = vec3(.016,.014,.013)+diffuseColor.rgb*.10; c = mix(c, mix(vec3(.085,.034,.014), vec3(.19,.085,.035), n2)*(.6+lu), ox*.75); diffuseColor.rgb = mix(c, vec3(.17,.16,.15), ce*.55); }`);
  }; n.customProgramCacheKey = () => 'quemada'; QUE.set(m.map, n); return n;
};
export const quema = (o) => o.traverse((q) => { if (q.isMesh && q.material.isMeshLambertMaterial) q.material = Array.isArray(q.material) ? q.material.map(quemada) : quemada(q.material); });
