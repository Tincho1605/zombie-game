// Empaqueta el código y copia los recursos a dist/. Con --dev genera además la página de pruebas visuales.
import { build, transform } from 'esbuild'; import fs from 'node:fs'; import { gzipSync } from 'node:zlib';
const pack = (f) => gzipSync(fs.readFileSync(f), { level: 9 }).toString('base64');
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist/assets', { recursive: true });
fs.cpSync('assets', 'dist/assets', { recursive: true });
// los binarios viajan comprimidos y como JSON en base64: los alojamientos restringidos no sirven .glb ni .bin a cualquiera
// y los personajes van juntos en un solo archivo, para no pasar del máximo de archivos de una publicación
{ const B = fs.readdirSync('dist/assets').filter((f) => f.endsWith('.bin')), o = {}; for (const f of B) { o[f.slice(0, -4)] = pack('dist/assets/' + f); fs.rmSync('dist/assets/' + f); }
  // la ropa de cerca, un archivo por familia: su lámina de color, la de relieve y las mallas que la usan
  const D = 'dist/assets/ropa/', R = {}; o.ropa = {}; for (const f of fs.readdirSync(D).filter((q) => q.endsWith('.bin'))) { const b = fs.readFileSync(D + f), h = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), n = f.slice(0, -4); o.ropa[n] = h.lam; (R[h.lam] ||= {})[n] = pack(D + f); }
  for (const l in R) fs.writeFileSync(`dist/assets/ropa_${l}.json`, JSON.stringify({ m: R[l], c: fs.readFileSync(D + l + '.webp').toString('base64'), n: fs.readFileSync(D + l + '_n.webp').toString('base64') })); fs.rmSync(D, { recursive: true });
  fs.writeFileSync('dist/assets/chars.json', JSON.stringify(o)); }
for (const f of fs.readdirSync('dist/assets')) if (/\.glb$/.test(f)) { fs.writeFileSync(`dist/assets/${f.replace('.', '_')}.json`, JSON.stringify(pack('dist/assets/' + f))); fs.rmSync('dist/assets/' + f); }
// las voces de radio, en un solo archivo
{ const D = 'dist/assets/sfx/', o = {}; for (const f of fs.readdirSync(D).filter((q) => q.startsWith('v_'))) { o[f.slice(0, -4)] = fs.readFileSync(D + f).toString('base64'); fs.rmSync(D + f); } fs.writeFileSync('dist/assets/voces.json', JSON.stringify(o)); }
// las conversaciones de radio, en otro paquete que se baja aparte
{ const D = 'dist/assets/radio/', o = {}; if (fs.existsSync(D)) { for (const f of fs.readdirSync(D)) o[f.slice(0, -4)] = fs.readFileSync(D + f).toString('base64'); fs.rmSync(D, { recursive: true }); } fs.writeFileSync('dist/assets/radio.json', JSON.stringify(o)); }
// pisadas, caídas y ruidos de la radio, y las instrucciones habladas
for (const k of ['pasos', 'guia']) { const D = `dist/assets/${k}/`, o = {}; if (!fs.existsSync(D)) continue; for (const f of fs.readdirSync(D)) o[f.slice(0, -4)] = fs.readFileSync(D + f).toString('base64'); fs.rmSync(D, { recursive: true }); fs.writeFileSync(`dist/assets/${k}.json`, JSON.stringify(o)); }
// las pieles y peinados de los rostros de cerca, que se bajan cuando hacen falta
{ const D = 'dist/assets/caras/', o = {}; if (fs.existsSync(D)) { for (const f of fs.readdirSync(D)) o[f.slice(0, -5)] = fs.readFileSync(D + f).toString('base64'); fs.rmSync(D, { recursive: true }); } fs.writeFileSync('dist/assets/caras.json', JSON.stringify(o)); }
fs.copyFileSync('vendor/jolt/jolt-physics.wasm-compat.js', 'dist/assets/jolt.js'); // el motor de física, que se baja aparte
fs.writeFileSync('dist/assets/creditos.json', JSON.stringify(fs.readFileSync('docs/CREDITOS.md', 'utf8')));
const dev = process.argv.includes('--dev');
if (fs.existsSync('src/main.js')) { const mates = (await transform(fs.readFileSync('src/engine/mates.js', 'utf8'), { minify: !dev })).code; await build({ entryPoints: ['src/main.js'], bundle: true, minify: !dev, format: 'iife', define: { COMPLETO: String(+process.env.HORDA_COMPLETO || 480), DEMO: process.env.HORDA_DEMO === '1' ? 'true' : 'false', VERSION: JSON.stringify(JSON.parse(fs.readFileSync('package.json')).version) }, banner: { js: mates }, supported: { 'exponent-operator': false }, outfile: 'dist/game.js', target: 'es2022' }); fs.copyFileSync('src/index.html', 'dist/index.html'); fs.copyFileSync('src/style.css', 'dist/style.css'); }
if (dev) await build({ entryPoints: ['src/dev-bot.js'], bundle: true, format: 'esm', outfile: 'dist/dev-bot.js' });
if (dev && fs.existsSync('src/dev.js')) { await build({ entryPoints: ['src/dev.js'], bundle: true, format: 'esm', outfile: 'dist/dev.js', target: 'es2022' }); fs.writeFileSync('dist/dev.html', '<!DOCTYPE html><body style="margin:0"><script type="module" src="dev.js"></script>'); }
const kb = fs.readdirSync('dist', { recursive: true }).reduce((s, f) => s + (fs.statSync('dist/' + f).isFile() ? fs.statSync('dist/' + f).size : 0), 0); console.log('dist:', (kb / 1048576).toFixed(1), 'MB');
