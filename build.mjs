// Empaqueta el juego en un único dist/index.html autocontenido (sin dependencias externas).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !watch,
  format: 'esm',
  target: 'es2020',
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="./src/main.js"></script>',
  () => `<script type="module">${js}</script>`,
);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
