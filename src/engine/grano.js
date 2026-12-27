// Grano de cerca: yeso, hormigón, metal, roca, tela, arena, nieve, bosque y asfalto fotografiados (Poly Haven, CC0).
// El dibujo grande de cada modelo sigue en su atlas; esto le añade lo que un atlas no puede guardar: el relieve y el poro de la materia a menos de un metro.
// Son doce capas en una sola textura: relieve x, relieve y, claro/oscuro y aspereza. Se bajan con el menú ya en pantalla.
import * as THREE from 'three';
const N = 12; export const CAPA = { yeso: 0, hormigon: 1, pintura: 2, oxido: 3, roca: 4, tela: 5, arena: 6, nieve: 7, bosque: 8, asfalto: 9, corteza: 10, madera: 11 };
const vacia = new THREE.DataArrayTexture(new Uint8Array(N * 4).fill(128), 1, 1, N); vacia.needsUpdate = true;
export const GRANO = { tex: { value: vacia }, k: { value: 0 }, lado: 0, pide: null, ya: false, espera: null };
/** Baja y monta las capas. lado: 1024 en alta, 512 en media; en baja no se usa. */
export function pideGrano(q) {
  GRANO.ya = true;
  const lado = q === 'high' ? 1024 : q === 'mid' ? 512 : 0; GRANO.k.value = lado && GRANO.lado ? 1 : 0; if (!lado || GRANO.lado >= lado || GRANO.pide) return GRANO.pide;
  return (GRANO.pide = (async () => {
    for (let i = 0; i < 200 && GRANO.espera?.(); i++) await new Promise((f) => setTimeout(f, 250)); // primero la ropa, que se echa más en falta
    const D = new Uint8Array(lado * lado * 4 * N), cv = document.createElement('canvas'); cv.width = lado; cv.height = lado * 4; const g = cv.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < N; i++) {
      const r = await fetch(`assets/detalle/${String(i).padStart(2, '0')}.webp`); if (!r.ok) throw new Error('detalle ' + i); const b = await createImageBitmap(await r.blob()); g.drawImage(b, 0, 0, lado, lado * 4); b.close();
      for (let c = 0; c < 4; c++) { const p = g.getImageData(0, c * lado, lado, lado).data; for (let k = 0, o = i * lado * lado * 4 + c; k < p.length; k += 4, o += 4) D[o] = p[k]; } await new Promise((f) => setTimeout(f, 12)); // a ratos, sin parar el menú
    }
    const t = new THREE.DataArrayTexture(D, lado, lado, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; GRANO.tex.value = t; GRANO.lado = lado; GRANO.k.value = 1;
  })().catch((e) => console.info('Sin grano de cerca: ' + e.message)).finally(() => { GRANO.pide = null; }));
}
const f = (v) => v.toFixed(3);
/** Cabecera común: la textura y una lectura por los tres lados, para que ninguna cara salga estirada. */
const LEE = `uniform highp sampler2DArray tGr; uniform float uGr;
  void grTri(vec3 P, vec3 X, vec3 Y, vec3 w, float c, float e, out vec4 t, out vec3 d){ t = vec4(0.); d = vec3(0.); vec4 q;
    if (w.x > .04) { q = textureGrad(tGr, vec3(P.zy/e,c), X.zy/e, Y.zy/e); t += q*w.x; d += vec3(0.,q.y-.5,q.x-.5)*2.*w.x; }
    if (w.y > .04) { q = textureGrad(tGr, vec3(P.xz/e,c), X.xz/e, Y.xz/e); t += q*w.y; d += vec3(q.x-.5,0.,q.y-.5)*2.*w.y; }
    if (w.z > .04) { q = textureGrad(tGr, vec3(P.xy/e,c), X.xy/e, Y.xy/e); t += q*w.z; d += vec3(q.x-.5,q.y-.5,0.)*2.*w.z; } }`;
/**
 * Añade grano a un material de modelo. `capa` y `esc` son código GLSL (pueden mirar gn, la cara; vGp, el punto; diffuseColor); esc: metros que ocupa una repetición.
 * tono: cuánto manda el claro/oscuro; rel: cuánto el relieve; brillo: cuánto la aspereza.
 */
export function grano(s, { capa = '0.', esc = '2.', tono = 0.7, rel = 0.8, brillo = 0.8, antes = '' }) {
  s.uniforms.tGr = GRANO.tex; s.uniforms.uGr = GRANO.k;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp,vGn,vGx,vGy,vGz;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { mat3 q = mat3(1.);\n#ifdef USE_INSTANCING\nq = mat3(instanceMatrix);\n#endif\nfloat l = length(q[0]); vGp = position*l; vGn = normal; mat3 o = normalMatrix*q; vGx = o[0]/l; vGy = o[1]/l; vGz = o[2]/l; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp,vGn,vGx,vGy,vGz;\n' + LEE).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (uGr > 0.) { vec3 X = dFdx(vGp), Y = dFdy(vGp); float px = max(length(X),length(Y)); if (px < .14) { vec3 gn = normalize(vGn), w = pow(abs(gn), vec3(5.)); w /= w.x+w.y+w.z; float gk = smoothstep(.14,.03,px)*uGr, gt = ${f(tono)}, gr = ${f(rel)}; ${antes} vec4 t; vec3 d; grTri(vGp, X, Y, w, ${capa}, ${esc}, t, d);
      diffuseColor.rgb *= mix(1., clamp(t.b*2.,.25,1.8), gk*gt); normal = normalize(normal+(d.x*normalize(vGx)+d.y*normalize(vGy)+d.z*normalize(vGz))*gk*gr); gS *= mix(1., clamp(2.-t.a*2.,.2,1.8), gk*${f(brillo)}); } }`);
}
/** Lo mismo para el suelo, que siempre mira hacia arriba: dos escalas giradas para que no se vea la repetición. `pesos`: arena, nieve, bosque y asfalto. */
export function granoSuelo(s, wp, pesos, extra = '1.') {
  s.uniforms.tGr = GRANO.tex; s.uniforms.uGr = GRANO.k; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LEE).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (uGr > 0.) { vec2 X = dFdx(${wp}), Y = dFdy(${wp}); float px = max(length(X),length(Y)); if (px < .17) { vec4 W4 = clamp(${pesos},0.,1.); W4 /= max(.001,W4.x+W4.y+W4.z+W4.w); vec4 t = vec4(0.), q; vec2 d = vec2(0.); const mat2 G2 = mat2(.8,.6,-.6,.8);
      for (int i=0;i<4;i++) if (W4[i] > .05) { float e = i==0 ? 2.6 : i==1 ? 3.4 : i==2 ? 3. : 2.4, c = float(6+i); q = textureGrad(tGr, vec3(${wp}/e,c), X/e, Y/e); t += q*W4[i]*.62; d += (q.xy-.5)*2.*W4[i]*.62; q = textureGrad(tGr, vec3(G2*${wp}/(e*2.7)+.31,c), G2*X/(e*2.7), G2*Y/(e*2.7)); t += q*W4[i]*.38; d += (transpose(G2)*(q.xy-.5))*2.*W4[i]*.38; }
      float gk = smoothstep(.17,.035,px)*uGr*${extra}; diffuseColor.rgb *= mix(1., clamp(t.b*2.,.3,1.75), gk*.8); normal = normalize(normal+(viewMatrix*vec4(d.x,0.,d.y,0.)).xyz*gk*.9); gS *= mix(1., clamp(2.-t.a*2.,.2,1.8), gk*.7); } }`);
}
