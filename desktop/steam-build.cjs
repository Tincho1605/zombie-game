// Compilación para Steam: npx electron-builder --config desktop/steam-build.cjs --win dir   (o --linux dir). El número de la aplicación va en HORDA_APP.
// Es la misma aplicación sin instalador ni actualizador propio (de eso se encarga Steam) y con la biblioteca de Steam dentro.
const b = require('../package.json').build, app = +process.env.HORDA_APP || 480; // 480 es la aplicación de pruebas de Valve
const fuera = { win32: ['linux64', 'osx'], linux: ['win64', 'osx'], darwin: ['linux64', 'win64'] };
// el sistema de destino manda sobre el de la máquina que compila: así, desde Linux, la versión de Windows lleva la biblioteca de Windows
const arg = (...n) => n.some((x) => process.argv.includes(x)), so = process.env.HORDA_SO || (arg('--win', '--windows', '-w') ? 'win32' : arg('--linux', '-l') ? 'linux' : arg('--mac', '--macos', '-m') ? 'darwin' : process.platform);
module.exports = {
  ...b, publish: null, directories: { ...b.directories, output: process.env.HORDA_DEMO === '1' ? 'steam/demo' : 'steam/completo' }, ...(process.env.HORDA_DEMO === '1' ? { appId: b.appId + '.demo', productName: b.productName + ' Demo' } : {}), extraMetadata: { steam: app },
  files: [...b.files, '!node_modules/electron-updater/**', { from: 'node_modules/steamworks.js', to: 'node_modules/steamworks.js', filter: ['package.json', 'index.js', 'LICENSE', 'dist/**', ...(fuera[so] || []).map((d) => `!dist/${d}/**`)] }],
  asarUnpack: ['node_modules/steamworks.js/**'], win: { ...b.win, target: 'dir' }, linux: { ...b.linux, target: 'dir' }, ...(b.mac ? { mac: { ...b.mac, target: 'dir' } } : {}),
};
