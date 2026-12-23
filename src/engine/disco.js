// Dónde se guardan las partidas: en la carpeta del usuario si es la aplicación de escritorio, en el navegador si no.
const E = globalThis.escritorio, L = globalThis.localStorage;
export const disco = {
  lee(k) { try { const t = E ? E.lee(k) ?? L?.getItem(k) : L.getItem(k); return t ? JSON.parse(t) : null; } catch { return null; } },
  pon(k, v) { try { const t = JSON.stringify(v); if (E) E.guarda(k, t); else L.setItem(k, t); return true; } catch { return false; } },
  quita(k) { try { if (E) E.borra(k); L?.removeItem(k); } catch { /* nada que borrar */ } },
};
