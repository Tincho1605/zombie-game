// La pantalla de logros, el aviso al conseguir uno y el paso a Steam si se juega desde allí.
import { LOGROS, Logros } from '../game/logros.js'; import { svg } from './icons.js';
export const ModoLogros = {
  initLogros() {
    const e = document.createElement('div'); e.id = 'logro'; document.body.append(e); const cola = []; let on = false, S = null; const sale = () => { const f = cola.shift(); if (!f) { on = false; return; } on = true; e.innerHTML = `${svg(f[1])}<span><small>Logro</small><b>${f[2]}</b><em>${f[3]}</em></span>`; e.classList.add('on'); this.audio.play?.('garrison', undefined, undefined, { v: 0.4 }); setTimeout(() => { e.classList.remove('on'); setTimeout(sale, 500); }, 5200); };
    this.logros = new Logros(this, (id, f) => { S?.logro(id); cola.push(f); if (!on) sale(); }); this.steam = null;
    window.escritorio?.steam?.().then((q) => { if (!q) return; S = window.escritorio; this.steam = q; if (!this.save.idioma && q.idioma && !/spanish|latam/.test(q.idioma)) return this.habla('en'); if (!this.save.nick && q.nombre) { this.save.nick = q.nombre.slice(0, 16); this.store(); } for (const id in this.logros.s.si) S.logro(id); setInterval(() => { if (this.salaS && !this.red) { this.salaS = null; S.invita(null); } }, 2000); S.alInvitar((cod) => this.invitan(cod)); if (q.sala) this.invitan(q.sala); });
  },
  /** Un amigo invita desde Steam: se guarda lo que haya y se entra en su sala. */
  invitan(cod) { if (!/^[A-Z0-9]{5}$/i.test(cod || '') || this.red) return; if (this.state !== 'menu') { this.keep(); this.toMenu(); } this.entraSala(cod, () => this.hud.menu()); },
  /** Botón de la sala: abre la lista de amigos de Steam. La sala de Steam se crea sola con la nuestra. */
  salaSteam(cod, abre) { if (!this.steam || !cod || cod === 'LOCAL') return; if (abre || this.salaS !== cod) { this.salaS = cod; window.escritorio.invita(cod, !!abre).catch(() => {}); } },
  menuLogros(atras = () => this.hud.menu()) {
    const s = this.logros.s, n = LOGROS.filter((l) => s.si[l[0]]).length, m = this.hud.screen(`<div class="panel wide"><header><button data-a="back" aria-label="Volver">‹</button><h2>Logros</h2><p class="dim">${n} de ${LOGROS.length}</p></header><div class="logros">${LOGROS.map(([id, i, t, d, k]) => `<div class="${s.si[id] ? 'si' : ''}">${svg(i)}<span><b>${t}</b><em>${d}</em>${k && !s.si[id] ? `<u><i style="width:${Math.min(100, (s.n[id] || 0) / k * 100)}%"></i></u>` : ''}</span></div>`).join('')}</div></div>`); m.className = 'dim'; m.oninput = null; m.onclick = (e) => { if (e.target.closest('button')) { this.audio.play('click'); atras(); } };
  },
};
