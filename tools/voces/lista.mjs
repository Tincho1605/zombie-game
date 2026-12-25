// Todas las frases que necesitan voz: conversaciones, gritos, misiones y Supervivencia. Uso: node tools/voces/lista.mjs > frases.json
import fs from 'node:fs'; import { frases, idVoz } from '../../src/ui/charlas.js';
const lee = (f) => fs.readFileSync(new URL('../../src/' + f, import.meta.url), 'utf8'), QUIEN = [[/Salas/, 'V'], [/Ibarra/, 'I'], [/Rivas/, 'R'], [/Dávila/, 'D'], [/Cuervo/, 'D'], [/Prisionero/, 't'], [/observatorio/, 'c']], N = {}, o = frases();
for (const f of ['game/misiones.js', 'game/relato.js', 'game/historia.js']) {
  const t = lee(f); for (const m of t.matchAll(/\b([A-Z]{2,4}) = '([^']+)'/g)) N[m[1]] = m[2];
  for (const m of t.matchAll(/(?:\[|\bdi\(|'talk', )(?:([A-Z]{2,4})|'([^']{3,40})'), '((?:\\'|[^'])*)'/g)) { const w = m[2] || N[m[1]], q = w && QUIEN.find(([r]) => r.test(w)); if (q) { const x = m[3].replace(/\\'/g, "'"); o.set(idVoz(q[1], x), [q[1], x]); } }
}
console.log(JSON.stringify(Object.fromEntries(o)));
