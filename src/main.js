import { loadAll } from './engine/assets.js'; import { Stage } from './engine/scene.js'; import { Ground } from './engine/ground.js'; import { FX } from './engine/fx.js'; import { GameMap, HQ } from './game/map.js'; import { Game } from './game/game.js'; import { Overlay } from './ui/overlay.js'; import { Control } from './ui/control.js'; import { Hud } from './ui/hud.js'; import { Tutorial } from './ui/tutorial.js'; import { Sound } from './engine/audio.js'; import { BUILD_ORDER } from './game/data.js';

const KEY = 'horda-cero', $ = (s) => document.querySelector(s);
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const app = window.app = {
  save: { diff: 'normal', medals: 0, perks: {}, runs: 0, wins: 0, best: 0, tut: false, quality: matchMedia('(pointer:coarse)').matches ? 'mid' : 'high', ...load() }, state: 'load',
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* sin almacenamiento: se juega igual */ } },
  world() { this.stage.newScene(); this.ground = new Ground(this.stage); this.map = new GameMap(this.stage, this.ground); this.fx = new FX(this.stage, this.ground); this.fresh = true; },
  toMenu() { this.game = null; this.tut = null; this.ctl.enabled = false; document.body.className = 'inmenu'; this.world(); this.state = 'menu'; this.stage.zoomGoal = 44; this.stage.look(46, 40, true); this.hud.hint(null); this.hud.menu(); this.audio.music('menu'); },
  play() {
    if (!this.fresh) this.world(); this.fresh = false; this.hud.screen(''); const s = this.save, g = this.game = new Game(this.stage, this.ground, this.map, this.fx, this.audio, { diff: s.diff, perks: s.perks }); this.ctl.bind(g); this.overlay.arrows = []; this.overlay.floats = []; document.body.className = 'ingame'; this.wire(g);
    const tel = g.squad('tel', 90, 100, 3.6); g.squad('rifle', 82, 86); g.squad('mg', 92, 84); g.squad('technical', 80, 94); if (s.perks.mg) g.squad('mg', 100, 84); if (g.mod.startRank) g.healAll();
    const H = this.horde = { x: 61, z: 27 }, n = Math.round(84 * g.diff.horde ** 0.4); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 15, p = g.nav.free(H.x + Math.cos(a) * d * 0.8, H.z + Math.sin(a) * d * 1.15, 5), z = g.zed(['man', 'woman', 'man', 'woman', 'runner'][i % 5], p[0], p[1], false); if (z) z.hx = H.x, z.hz = H.z; }
    this.fired = false; this.state = 'play'; this.tut = s.tut ? null : new Tutorial(this); this.stage.zoom = 22; this.stage.zoomGoal = 26; this.stage.look(88, 94, true); this.cine = [[1.4, () => { this.stage.look(H.x + 2, H.z + 2); this.stage.zoomGoal = innerWidth < 760 ? 34 : 30; }], [2.4, () => { this.ctl.enabled = true; this.ctl.select([tel]); }]]; this.ctl.enabled = false; this.ctl.artyMove = false;
    this.hud.banner('ZONA CERO', 'Un misil. Una avenida llena de infectados.', '', 3600); this.audio.music('calm'); this.fallback = 28;
  },
  wire(g) {
    const H = this.hud, O = this.overlay; g.listen('deny', (t) => H.deny(t)); g.listen('toast', (t, k) => H.toast(t, k)); g.listen('float', (x, z, t) => O.float(x, z, t)); g.listen('combo', (n, b) => H.combo(n, b));
    g.listen('fire', (s, x, z) => { if (this.fired || s.type !== 'tel') return; this.fired = true; const st = this.stage, z0 = st.zoomGoal; this.ctl.select([]); this.ctl.enabled = false; this.cine = [[0.35, () => { st.look(s.x - 2, s.z - 2); st.zoomGoal = 19; }], [5.6, () => { st.look(x - 11, z - 11); st.zoomGoal = Math.max(42, z0); }]]; });
    g.listen('impact', (x, z, n) => { if (g.phase === 'intro') { g.noise(x, z, 60); g.after(2.6, () => { this.ctl.enabled = true; g.startWaves(this.save.tut ? 40 : 75); }); } });
    g.listen('wave', (n, k, src) => { H.banner(`HORDA ${n}`, `${k} infectados desde ${src.map((q) => q.name.toLowerCase()).filter((q, i, a) => a.indexOf(q) === i).map((q) => 'el ' + q).join(' y ').replace(/el colmena/g, 'la colmena')}`, 'bad'); src.forEach((q) => O.arrow(q.x, q.z, 7, 'HORDA')); });
    g.listen('tide', () => { H.banner('LA MAREA', 'Todos los infectados de la comarca vienen a por ti. Aguanta.', 'bad', 6000); g.supply += 400; }); g.listen('capture', (s) => { H.banner(s.name.toUpperCase(), `Sector asegurado · ${s.gives}`, 'good'); O.float(s.x, s.z, '+60'); }); g.listen('sectorAttack', (s) => { H.toast(`Atacan: ${s.name}`, 'bad'); O.arrow(s.x, s.z, 6, s.name); }); g.listen('sectorLost', (s) => H.toast(`Has perdido: ${s.name}`, 'bad'));
    g.listen('nest', (n, left) => H.banner('NIDO DESTRUIDO', left ? `Quedan ${left}` : 'Era el último', 'good', 4200)); g.listen('alert', (x, z) => O.arrow(x, z, 4, '')); g.listen('lost', (s) => H.toast(`${s.d.name}: unidad perdida`, 'bad')); g.listen('ready', (s) => H.toast(`${s.d.name} en la base`, 'good', 1800)); g.listen('loaded', (s) => H.toast(`${s.d.name}: listo para disparar`, 'good', 2200)); g.listen('rank', (s) => O.float(s.x, s.z, '★ ASCENSO')); g.listen('scream', (q) => { if (this.stage.onScreen(q.x, q.z)) H.toast('Una aulladora los enfurece. ¡Mátala!', 'bad', 2200); }); g.listen('collapse', (b) => { if (b.squads.length) H.toast('Edificio derrumbado', 'bad'); });
    g.listen('end', (win) => { const s = this.save; s.medals += g.medals; s.runs++; if (win) s.wins++; s.best = Math.max(s.best, g.stats.kills); this.store(); this.state = 'end'; this.ctl.enabled = false; H.end(g, win, s); this.audio.music(win ? 'menu' : 'calm'); });
  },
  recruit(i) { if (this.state === 'play') this.game.recruit(BUILD_ORDER[i]); },
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.ctl.enabled = false; this.hud.paused(); this.audio.duck(true); }, resume() { this.state = 'play'; this.ctl.enabled = true; this.hud.screen(''); this.audio.duck(false); },
  skipTutorial() { this.save.tut = true; this.store(); this.tut = null; this.hud.hint(null); },
  cycleQuality() { const q = ['high', 'mid', 'low'], s = this.save; s.quality = q[(q.indexOf(s.quality) + 1) % 3]; this.stage.setQuality(s.quality); this.store(); },
  levelUp() { const g = this.game; this.state = 'cards'; this.ctl.enabled = false; this.audio.play('level'); this.hud.level(g, g.offer(3 + (this.save.perks.card ? 1 : 0)), (c) => { g.take(c); this.hud.toast(c.name, 'good', 1600); this.state = 'play'; this.ctl.enabled = true; }); },
  tick(dt) {
    const g = this.game, s = this.stage; if (this.cine?.length) { this.cineT = (this.cineT || 0) + dt; while (this.cine.length && this.cineT >= this.cine[0][0]) this.cine.shift()[1](); if (!this.cine.length) this.cineT = 0; } else this.cineT = 0;
    if (this.state === 'menu') { this.mt = (this.mt || 0) + dt; s.look(46 + Math.cos(this.mt * 0.05) * 34, 44 + Math.sin(this.mt * 0.05) * 34); this.fx.update(dt); this.mb = (this.mb ?? 1) - dt; if (this.mb < 0) { this.mb = 2.5 + Math.random() * 4; const x = s.target.x + (Math.random() - 0.5) * 80, z = s.target.z + (Math.random() - 0.5) * 80; this.fx.medium(x, z, 0.8 + Math.random() * 0.5); this.ground.crater(x, z, 3); } }
    if (g && (this.state === 'play' || this.state === 'end')) { this.ctl.update(dt); g.step(dt); this.fx.update(dt * g.scale); this.tut?.update(dt); if (this.tut?.done) this.tut = null; this.hud.update(g, dt); if (g.phase === 'intro' && !this.fired && this.ctl.enabled) { this.fallback -= dt; if (this.fallback < 0) { for (const z of g.zeds) if (Math.hypot(z.x - this.horde.x, z.z - this.horde.z) < 26) z.hunt = true; g.startWaves(70); this.fired = true; } } if (g.pending && this.state === 'play' && this.ctl.enabled && g.slow <= 0 && !g.over && !this.ctl.p.size) { this.lw = (this.lw || 0) + dt; if (this.lw > 1.8) { this.lw = 0; this.levelUp(); } } this.audio.mood(g, dt); s.final.uniforms.hurt.value = Math.max(s.final.uniforms.hurt.value, g.hq.hurt > 0 ? 0.35 : 0); g.hq.hurt = 0; }
    s.update(dt); this.audio.at(s);
  },
  frame(now) {
    const raw = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now; if (this.state !== 'load') { this.tick(raw); this.stage.render(); this.overlay.draw(this.state === 'menu' ? null : this.game, this.ctl, raw, this.tut?.at); this.adapt(raw); }
  },
  // baja la resolución interna si el equipo no llega, y la recupera cuando sobra
  adapt(dt) { this.ft = (this.ft ?? 0.016) * 0.96 + dt * 0.04; this.ac = (this.ac || 0) + dt; if (this.ac < 2.5 || document.hidden) return; this.ac = 0; const s = this.stage, k = s.scale || 1; if (this.ft > 0.03 && k > 0.5) { s.scale = Math.max(0.5, k * 0.84); s.resize(); } else if (this.ft > 0.036 && s.q !== 'low') { this.save.quality = s.q === 'high' ? 'mid' : 'low'; this.store(); s.setQuality(this.save.quality); } else if (this.ft < 0.0175 && k < 1) { s.scale = Math.min(1, k * 1.08); s.resize(); } },
};
async function boot() {
  const bar = $('#loadbar'); app.audio = new Sound(); await Promise.all([loadAll((k) => { bar.style.transform = `scaleX(${k})`; }), document.fonts?.load('600 14px "Barlow Condensed"')]);
  app.stage = new Stage($('#gl'), app.save.quality); app.overlay = new Overlay($('#ov'), app.stage); app.ctl = new Control($('#ov'), app.stage, app.overlay); app.hud = new Hud(app); app.ctl.on = { pause: () => app.pause(), recruit: (i) => app.recruit(i), select() {}, mode() {} };
  addEventListener('resize', () => { app.stage.resize(); app.overlay.resize(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { app.pause(); app.audio.suspend(true); } else app.audio.suspend(false); });
  app.toMenu(); $('#load').remove(); const loop = (t) => { if (!app.manual) app.frame(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); window.ready = true;
}
boot().catch((e) => { console.error(e); $('#load p').textContent = 'No se pudo iniciar el juego: ' + e.message + '. Prueba a recargar la página o con otro navegador.'; });
