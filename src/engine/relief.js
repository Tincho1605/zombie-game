// Relieve, brillo y luz de contorno para todos los materiales: el sol rasante dibuja el grano de la arena, el metal y los cristales.
import * as THREE from 'three';
const CH = THREE.ShaderChunk, pars = CH.lights_lambert_pars_fragment;
/**
 * Amplía un material Lambert dentro de onBeforeCompile.
 * bump: metros de relieve entre negro y blanco; spec: fuerza del brillo; gloss: concentración; rim: luz del cielo en los bordes.
 * trans: luz que atraviesa las hojas.
 * mat es código GLSL que puede cambiar gS (brillo), gG (concentración) y gB (relieve) a partir de `diffuseColor`.
 */
export function relief(s, { bump = 0.02, spec = 0.1, gloss = 22, rim = 0.12, trans = 0, mat = '' } = {}) {
  const f = (v) => v.toFixed(4);
  s.fragmentShader = s.fragmentShader
    .replace('#include <lights_lambert_pars_fragment>', 'float gS, gG, gB;\n' + pars.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
      vec3 hv = normalize(directLight.direction+geometryViewDir); reflectedLight.directSpecular += irradiance*gS*pow(saturate(dot(geometryNormal,hv)), gG)*(gG+8.)*.012;`))
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      gS = ${f(spec)}; gG = ${f(gloss)}; gB = ${f(bump)}; ${mat}
      { float hh = sqrt(dot(diffuseColor.rgb, vec3(.3,.59,.11))); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy,normal), R2 = cross(normal,sx); float fd = dot(sx,R1); vec2 dh = clamp(vec2(dFdx(hh),dFdy(hh)),-.12,.12)*gB; normal = normalize(abs(fd)*normal-sign(fd)*(dh.x*R1+dh.y*R2)+1e-6); }`)
    .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', `vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + totalEmissiveRadiance;
      { float rf = pow(1.-saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += hemisphereLights[0].skyColor*rf*(${f(rim)}+gS*.35)*(.35+diffuseColor.rgb); ${trans ? `outgoingLight += diffuseColor.rgb*vec3(1.05,1.1,.7)*directionalLights[0].color*${f(trans)};` : ''} }`);
}
// Los cristales son azul oscuro en los atlas: se reconocen por el color y reflejan el cielo.
const GLASS = 'float gl = smoothstep(.004,.02,diffuseColor.b-diffuseColor.r)*smoothstep(.16,.05,diffuseColor.b); gS += gl*1.1; gG = mix(gG,90.,gl); gB *= 1.-gl;';
const P = { metal: { bump: 0.03, spec: 0.16, gloss: 26, rim: 0.2, mat: GLASS }, build: { bump: 0.07, spec: 0.035, gloss: 12, rim: 0.08, mat: GLASS }, rock: { bump: 0.11, spec: 0.03, gloss: 10, rim: 0.08 }, leaf: { bump: 0, spec: 0.05, gloss: 14, rim: 0.12, trans: 0.17, mat: 'normal = normalize(mix(normal, (viewMatrix*vec4(-.25,1.,.1,0.)).xyz, .6));' } };
const KIND = { metal: ['light', 'heavy', 'air', 'armor', 'helo', 'defs', 'cars', 'convoy', 'army', 'mining', 'industry', 'aurora', 'field'], rock: ['mesas', 'cliffs', 'ores', 'nest'], leaf: ['flora', 'fsnow', 'fjungle', 'fvalley'] };
export const surface = (m, group) => { const k = Object.keys(KIND).find((q) => KIND[q].includes(group)) || 'build'; m.onBeforeCompile = (s) => relief(s, P[k]); m.customProgramCacheKey = () => 'relief-' + k; return m; };
