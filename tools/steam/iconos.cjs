// Iconos de los logros, 256 × 256: conseguido (ID.jpg) y pendiente (ID_gris.jpg). Uso: node tools/steam/iconos.cjs
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), { chromium } = require('playwright'), R = path.join(__dirname, '../..'), out = path.join(R, 'docs/steam/logros');
(async () => {
  const { I } = await import(pathToFileURL(path.join(R, 'src/ui/icons.js'))), { LOGROS } = await import(pathToFileURL(path.join(R, 'src/game/logros.js'))); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 256, height: 256 } });
  for (const [id, ic] of LOGROS) { if (!I[ic]) console.log('sin dibujo', id, ic); for (const g of [0, 1]) { await p.setContent(`<style>*{margin:0}body{width:256px;height:256px;display:grid;place-items:center;background:${g ? 'radial-gradient(circle at 50% 38%,#4a4844,#211f1c 78%)' : 'radial-gradient(circle at 50% 38%,#8a4a14,#2a1a0c 78%)'};box-shadow:inset 0 0 0 8px ${g ? '#5b5852' : '#ff9a2e'}}svg{width:148px;height:148px;fill:${g ? '#8b877f' : '#ffe9c4'};filter:drop-shadow(0 5px 7px #0009)}</style><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${I[ic] || I.star}"/></svg>`); await p.screenshot({ path: path.join(out, `${id}${g ? '_gris' : ''}.jpg`), type: 'jpeg', quality: 92 }); } }
  await b.close(); console.log(LOGROS.length, 'logros');
})();
