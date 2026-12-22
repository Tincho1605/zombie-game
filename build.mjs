// Empaqueta el código y copia los recursos a dist/. Con --dev genera además la página de pruebas visuales.
import { build } from 'esbuild'; import fs from 'node:fs';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist/assets', { recursive: true });
fs.cpSync('assets', 'dist/assets', { recursive: true });
const dev = process.argv.includes('--dev');
if (fs.existsSync('src/main.js')) { await build({ entryPoints: ['src/main.js'], bundle: true, minify: !dev, format: 'esm', outfile: 'dist/game.js', target: 'es2022' }); fs.copyFileSync('src/index.html', 'dist/index.html'); fs.copyFileSync('src/style.css', 'dist/style.css'); }
if (dev) await build({ entryPoints: ['src/dev-bot.js'], bundle: true, format: 'esm', outfile: 'dist/dev-bot.js' });
if (dev && fs.existsSync('src/dev.js')) { await build({ entryPoints: ['src/dev.js'], bundle: true, format: 'esm', outfile: 'dist/dev.js', target: 'es2022' }); fs.writeFileSync('dist/dev.html', '<!DOCTYPE html><body style="margin:0"><script type="module" src="dev.js"></script>'); }
const kb = fs.readdirSync('dist', { recursive: true }).reduce((s, f) => s + (fs.statSync('dist/' + f).isFile() ? fs.statSync('dist/' + f).size : 0), 0); console.log('dist:', (kb / 1048576).toFixed(1), 'MB');
