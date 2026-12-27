// Paso del tiempo: un solo número (0 recién abandonado, 1 unos veinte años, 2 medio siglo) que leen a la vez fachadas, coches, asfalto y terreno.
export const VE = { uVe: { value: 0 } };
/** Ruido de valor compartido por los sombreadores que lo necesitan; la guarda evita declararlo dos veces. */
export const RUIDO = `
#ifndef CON_RUIDO
#define CON_RUIDO
  float hh3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hh3(i),hh3(i+vec3(1,0,0)),f.x),mix(hh3(i+vec3(0,1,0)),hh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh3(i+vec3(0,0,1)),hh3(i+vec3(1,0,1)),f.x),mix(hh3(i+vec3(0,1,1)),hh3(i+vec3(1,1,1)),f.x),f.y),f.z); }
#endif`;
/** Grupos de modelos que nadie cuida: envejecen a la vista. Lo que construye el jugador no está en la lista. */
const PIEDRA = ['apt_a', 'apt_b', 'house_a', 'house_b', 'torres1', 'torres2', 'torres3', 'urbano', 'market', 'depot', 'hospital', 'radio', 'ruinas', 'camp'], CHAPA = ['cars', 'field'];
export const envejece = (g) => (PIEDRA.includes(g) ? 1 : CHAPA.includes(g) ? 2 : 0);
/** Añade el envejecimiento a un material ; la piedra ya trae su posición en el mundo, la chapa la calcula. */
export function vejez(s, tipo) {
  let pos = 'vSee'; if (tipo === 2) { pos = 'vPo'; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPo;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq = instanceMatrix*q;\n#endif\nvPo = (modelMatrix*q).xyz; }'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPo;'); }
  s.uniforms.uVe = VE.uVe; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uVe; ${RUIDO}`);
  // chorretones, desconchones, grietas, musgo en lo horizontal y enredadera que sube desde el suelo; o, en la chapa, óxido
  const piedra = `
    float ve = uVe*(.62+.76*vn3(vec3(p.xz/23.,3.))); vec3 pn = normalize(cross(dFdx(p), dFdy(p))); float pl = abs(pn.y), n1 = vn3(p*.55), n2 = vn3(p*2.3+5.), lar = abs(pn.x) > abs(pn.z) ? p.z : p.x;
    float cho = vn3(vec3(lar*2.6, p.y*.16, 2.))*(1.-pl); c *= 1.-smoothstep(.42,.86,cho+ve*.22)*min(.62,ve*.75);
    c = mix(c, vec3(dot(c,vec3(.33)))*vec3(1.02,.98,.90), min(.45,ve*.34));
    float des = smoothstep(.70,.76,n1*.62+n2*.38+ve*.13)*(1.-pl)*step(.05,ve); c = mix(c, vec3(.36,.24,.17)*(.55+.8*n2), des*.72);
    float gr = min(abs(vn3(p*.62+9.)-.5), abs(vn3(p*1.35+4.)-.5)*1.5); c *= 1.-smoothstep(.006+.016*ve,.001,gr)*smoothstep(.25,.8,ve+n1*.35)*.72;
    vec3 hoja = mix(vec3(.055,.085,.028), vec3(.15,.17,.06), n2*.7+.3*vn3(p*6.)); hoja = mix(hoja, vec3(.17,.13,.07), smoothstep(.62,.8,n1)*.6);
    float mus = smoothstep(.62,.74,n1*.55+n2*.25+ve*.30)*pl; c = mix(c, hoja*1.25, mus*min(.92,ve*1.25));
    float sube = ve*8.5*(.35+1.15*vn3(vec3(lar*.23,1.,p.x*.05+p.z*.05))), hi = smoothstep(sube, sube*.55, p.y+(n2-.5)*2.6)*smoothstep(.40,.52,vn3(vec3(lar*1.1,p.y*.7,7.))*.6+n2*.4+min(.12,ve*.1))*(1.-pl)*smoothstep(.22,.5,ve); c = mix(c, hoja, hi*.94);`;
  const chapa = `float n1 = vn3(p*1.3), n2 = vn3(p*4.7+3.), ve = uVe*(.7+.6*vn3(vec3(p.xz/7.,1.))), ox = smoothstep(.66,.84,n1*.6+n2*.4+ve*.30); float lu = dot(c,vec3(.33)); c = mix(c, vec3(lu)*vec3(1.05,1.,.92), min(.5,ve*.45)); c = mix(c, mix(vec3(.21,.085,.035), vec3(.36,.17,.075), n2)*(.45+lu*1.6), ox*min(.95,ve*1.5)); vec3 pn = normalize(cross(dFdx(p), dFdy(p))); c = mix(c, vec3(.10,.12,.05), smoothstep(.60,.72,n1*.5+n2*.2+ve*.22)*abs(pn.y)*smoothstep(.5,1.,ve)*.85);`;
  // el hueco oscuro de una ventana no se desconcha
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n if (uVe > .01) { vec3 p = ${pos}, c = diffuseColor.rgb; float vid = smoothstep(.05,.02,max(c.r,max(c.g,c.b))); ${tipo === 1 ? piedra : chapa} diffuseColor.rgb = mix(c, diffuseColor.rgb, vid); }`);
}
