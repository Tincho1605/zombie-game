// Pictogramas SVG de las unidades (placas sobre las unidades, como en la referencia).
const wrap = (inner) => `<svg viewBox="0 0 40 24" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

export const ICONS = {
  rifle: wrap('<path d="M4 13h22l3-2h7v3h-6l-2 2H16l-2 4h-4l1-4H4z" fill="currentColor"/>'),
  shotgun: wrap('<path d="M3 12h26v3H14l-3 5H7l2-5H3z M29 11h8v2h-8z" fill="currentColor"/>'),
  sniper: wrap('<path d="M2 13h30v2H18l-3 4h-4l2-4H2z M14 9h8v3h-8z M32 12.5h6v1h-6z" fill="currentColor"/>'),
  medic: wrap('<rect x="15" y="3" width="10" height="18" fill="currentColor"/><rect x="11" y="7" width="18" height="10" fill="currentColor"/>'),
  technical: wrap('<path d="M3 15h34v4H3z M5 11h10l2-4h8v8H5z M26 10h7v2h-7z" fill="currentColor"/><circle cx="10" cy="20" r="2.5" fill="#111"/><circle cx="30" cy="20" r="2.5" fill="#111"/>'),
  rocket: wrap('<path d="M3 15h34v4H3z M27 8h9v7h-9z M5 9l17-5 2 4-17 5z" fill="currentColor"/><circle cx="9" cy="20" r="2.5" fill="#111"/><circle cx="31" cy="20" r="2.5" fill="#111"/>'),
  turret: wrap('<path d="M12 16h16v5H12z M18 10h4v6h-4z M20 11h16v2H20z" fill="currentColor"/>'),
  zombie: wrap('<circle cx="20" cy="7" r="4" fill="currentColor"/><path d="M14 12h12l6 2v2l-6-1v8h-4v-5h-4v5h-4z" fill="currentColor"/>'),
  medkit: wrap('<rect x="8" y="5" width="24" height="16" rx="2" fill="currentColor"/><path d="M18 8h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#a22"/>'),
  molotov: wrap('<path d="M17 9h6v12h-6z M18 4h4v5h-4z" fill="currentColor"/><path d="M20 0c3 2 2 4 0 5-2-1-3-3 0-5z" fill="#f80"/>'),
  decoy: wrap('<rect x="12" y="9" width="16" height="12" rx="2" fill="currentColor"/><path d="M6 6c-3 4-3 10 0 14M34 6c3 4 3 10 0 14" stroke="currentColor" stroke-width="2" fill="none"/>'),
  mine: wrap('<ellipse cx="20" cy="16" rx="12" ry="5" fill="currentColor"/><rect x="17" y="8" width="6" height="5" fill="currentColor"/>'),
  barricade: wrap('<path d="M4 18h32v3H4z M7 8h3v10H7z M30 8h3v10h-3z M4 10l32 4v3L4 13z" fill="currentColor"/>'),
};

export function icon(name) { return ICONS[name] || ICONS.rifle; }
