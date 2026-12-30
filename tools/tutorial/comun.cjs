// Lo común a grabar un tutorial (graba.cjs) y a rodar esas mismas escenas para un vídeo (tools/video/funciones.cjs): preparar la página y mover ratón y teclas de verdad.
const W = 1280, H = 720;
/** Deja la página lista, con el cursor dibujado encima y las ayudas de las escenas. En un vídeo se oye el juego, sin música ni voces. */
const prepara = (p, video = false, q = 'mid') => p.evaluate(([video, q]) => { if (new URLSearchParams(location.search).get('q') !== 'alta' || video) { app.save.quality = q; app.stage.setQuality(q); }
    app.manual = true; app.adapt = () => {}; app.save.tut = true; app.save.diff = 'normal'; app.save.rap = { nivel: 1, guia: true, ayuda: 0, mejor: 0, ganadas: 0 }; if (video) Object.assign(app.audio.vol, { mus: 0, say: 0 }); else app.audio.play = () => {}; const s = document.createElement('style');
    s.textContent = `body>*:not(#gl):not(#ov):not(#hud):not(#cur):not(#tks):not(.veo){display:none!important}#hud>*{visibility:hidden}#hud .ver,#hud .ver *{visibility:visible}*{animation:none!important;transition:none!important}
      #cur{position:fixed;left:0;top:0;z-index:99;pointer-events:none}#cur>svg.f{position:absolute;left:-5px;top:-4px;width:68px;height:68px;filter:drop-shadow(0 3px 3px rgba(0,0,0,.55))}#cur .m{position:absolute;left:62px;top:40px}#cur .raton{width:64px;height:80px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.7))}#cur .raton .rb{fill:#575044!important}#cur.izq .raton .izq,#cur.der .raton .der{fill:#ff9a2e!important}
      #cur u{position:absolute;left:-80px;top:-80px;width:160px;height:160px;border-radius:50%;border:8px solid #ff9a2e;background:none;overflow:visible;opacity:0}#tks{position:fixed;z-index:98;pointer-events:none;left:0;top:0}#tks kbd{position:absolute;animation:none!important;width:58px;height:58px;font-size:32px}#tks kbd.ap{background:#ff9a2e;transform:translateY(4px);box-shadow:none}`; document.head.append(s);
    const c = document.createElement('div'); c.id = 'cur'; c.innerHTML = `<u></u><svg class="f" viewBox="0 0 32 32"><path d="M3 2l22 13-10 2.500-5 9.500z" fill="#fff" stroke="#1c1914" stroke-width="2.200" stroke-linejoin="round"/></svg><div class="m"><svg class="raton" viewBox="0 0 64 80"><path class="rc" d="M32 5c13 0 21 9 21 22v23c0 14-8 24-21 24S11 64 11 50V27C11 14 19 5 32 5z"/><path class="rb izq" d="M30.500 7.500C19.500 8.200 13.500 16 13.500 27v6h17z"/><path class="rb der" d="M33.500 7.500C44.500 8.200 50.500 16 50.500 27v6h-17z"/></svg></div>`; document.body.append(c); const k = document.createElement('div'); k.id = 'tks'; document.body.append(k);
    // ayudas para las escenas
    window.horda = () => { app.save.inicio = 'base'; app.play(); app.cine = []; app.levelUp = () => {}; app.fired = true; const g = window.g = app.game; for (let i = 0; i < 5; i++) app.tick(0.033); g.launchWave = () => {}; g.nextWave = g.ambushT = g.raidT = g.stormT = g.mineT = 1e9; g.zeds = []; g.sfx = () => {}; app.ctl.enabled = true; app.stage.minZoom = 3; app.stage.maxZoom = 90; for (const s of [...g.squads]) quita(s); document.body.className = 'ingame'; return g; };
    window.rapido = (w) => { const g = window.g = app.playRapida(); app.primero = true; g.sfx = () => {}; g.wave = w; g.rap.t = 1e9; g.supply = 2000; app.stage.minZoom = 3; app.stage.cerco = null; for (const s of g.squads.filter((q) => !q.d.arty)) quita(s); return g; };
    window.quita = (s) => { g.squads.splice(g.squads.indexOf(s), 1); if (s.obj) g.scene.remove(s.obj); }; window.mira = (x, z, k) => { const st = app.stage; st.shake *= 0.4; st.look(x, z, true); if (k) st.zoom = st.zoomGoal = k; };
    window.claro = (r, junto) => { let b = null, bs = -1; for (let k = 0; k < 500; k++) { const a = k * 2.4, d = junto ? 32 + k * 0.012 : 62 + k * 0.16, x = g.hq.x + Math.cos(a) * d, z = g.hq.z + Math.sin(a) * d; let n = 0; for (let i = -r; i <= r; i += 2) for (let j = -r; j <= r; j += 2) if (!g.nav.isBlocked(x + i, z + j)) n++; let c = 0; g.map.propsNear(x, z, r, () => c++); const s = n - c * 3; if (s > bs) { bs = s; b = [x, z]; } } return b; };
    /** Puntos de pantalla para el cursor. */
    window.en = (x, z, y = 0) => app.stage.screen(x, y, z); window.boton = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    window.teclas = (L) => { k.innerHTML = L.map(([t, x, y]) => `<kbd class="tecla" data-t="${t}" style="left:${x}px;top:${y}px">${t}</kbd>`).join(''); }; window.D = Math.SQRT1_2;
  }, [video, q]);
/** Cada llamada pone el ratón y las teclas donde tocan en ese segundo y devuelve cómo va el cursor. */
function conduce(p, S, paso, salta = (js) => p.evaluate(js)) {
  const G = S.guion, lleg = new Map(), hecho = new Set(); let x = W * 0.86, y = H * 0.8, ox = x, oy = y, clic = { t: -9 }, bot = '';
  return async (t) => {
    for (const a of G) {
      if (a.a && t >= a.t && t <= a.t + a.d + paso) { if (!lleg.has(a)) { ox = x; oy = y; lleg.set(a, 1); } const [X, Y] = await p.evaluate(a.a), u = Math.min(1, (t - a.t) / a.d), e = u * u * (3 - 2 * u); x = ox + (X - ox) * e; y = oy + (Y - oy) * e; await p.mouse.move(x, y); }
      if (hecho.has(a) || t < a.t) continue; if (a.a) continue; hecho.add(a);
      if (a.js) await p.evaluate(a.js); if (a.baja) { bot = a.baja; await p.mouse.down({ button: a.baja === 'der' ? 'right' : 'left' }); clic = { t, x, y }; } if (a.sube) { bot = ''; await p.mouse.up({ button: a.sube === 'der' ? 'right' : 'left' }); }
      if (a.clic) { const button = a.clic === 'der' ? 'right' : 'left'; await p.mouse.down({ button }); await p.mouse.up({ button }); bot = a.clic; clic = { t, x, y, fin: t + 0.32 }; }
      if (a.tecla) { await p.keyboard.down(a.tecla); await p.evaluate((q) => document.querySelector(`#tks [data-t="${q}"]`)?.classList.add('ap'), a.tecla.toUpperCase()); } if (a.suelta) { await p.keyboard.up(a.suelta); await p.evaluate((q) => document.querySelector(`#tks [data-t="${q}"]`)?.classList.remove('ap'), a.suelta.toUpperCase()); }
      if (a.salta) await salta(a.salta);
    }
    if (clic.fin && t > clic.fin) { bot = ''; clic.fin = 0; }
    return [x, y, bot, t - clic.t, clic.x || 0, clic.y || 0];
  };
}
/** Dibuja el cursor (se ejecuta dentro de la página). */
const cursor = ([x, y, bot, ct, cx, cy]) => { const c = document.querySelector('#cur'), u = c.firstChild; c.className = bot; c.style.transform = `translate(${x}px,${y}px)`; const o = Math.max(0, 1 - ct / 0.45); u.style.opacity = ct >= 0 ? o : 0; u.style.transform = `translate(${cx - x}px,${cy - y}px) scale(${0.25 + ct * 1.9})`; };
/** Paneles que se enseñan y la partida de la escena. */
async function monta(p, S) { if (S.css) await p.addStyleTag({ content: S.css }); if (S.veo) await p.evaluate((q) => document.querySelector(q)?.classList.add('veo'), S.veo); await p.evaluate(`(${S.monta})()`); await p.evaluate((deja) => { app.hud.banner = app.hud.toast = () => {}; if (!deja) document.querySelectorAll('#banner,#toasts').forEach((e) => e.remove()); }, S.deja); if (S.sin) await p.evaluate(() => { document.querySelector('#cur').style.display = 'none'; }); }
module.exports = { prepara, conduce, cursor, monta, W, H, escenas: { ...require('./escenas.cjs'), ...require('./escenas2.cjs'), ...require('./escenas3.cjs'), ...require('./escenas4.cjs'), ...require('./escenas5.cjs'), ...require('./escenas6.cjs'), ...require('./escenas7.cjs') } };
