// Dibujos de «qué hacer con la mano»: el ratón con el botón que toca encendido, la rueda y las teclas.
/** b: izq, der, rueda, arrastra o mueve (solo mover el ratón). */
export const raton = (b = 'izq') => `<svg class="raton ra-${b}" viewBox="0 0 64 80" aria-hidden="true"><path class="rc" d="M32 5c13 0 21 9 21 22v23c0 14-8 24-21 24S11 64 11 50V27C11 14 19 5 32 5z"/><path class="rb izq" d="M30.500 7.500C19.500 8.200 13.500 16 13.500 27v6h17z"/><path class="rb der" d="M33.500 7.500C44.500 8.200 50.500 16 50.500 27v6h-17z"/><rect class="rr" x="28.500" y="15" width="7" height="13" rx="3.500"/></svg>`;
export const tecla = (k) => `<kbd class="tecla${k.length > 1 ? ' larga' : ''}">${k}</kbd>`;
/** «izq», «der», «rueda», «arrastra» o una lista de teclas separadas por espacios precedida de «:». */
export const gesto = (g) => (g ? g.split('+').map((q) => (q[0] === ':' ? `<span class="teclas">${q.slice(1).split(' ').map(tecla).join('')}</span>` : raton(q))).join('') : '');
