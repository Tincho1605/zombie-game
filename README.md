# Horda Cero

Estrategia en tiempo real con cámara isométrica: artillería, escuadras y edificios contra hordas de zombis en un pueblo del desierto. Todos los modelos, animaciones y explosiones están hechos con Blender.

## Jugar en local

```bash
npm install
npm start
```

Después abre http://localhost:8080.

## Objetivo

Captura sectores para financiarte y desbloquear unidades, destruye los tres nidos y aguanta la Marea final. Pierdes si cae tu base.

| Acción | Ratón y teclado | Táctil |
|---|---|---|
| Seleccionar | Clic o recuadro | Tocar; «Zona» para recuadro |
| Mover, atacar nido, guarnecer edificio | Clic derecho | Tocar el destino |
| Disparar artillería | Seleccionarla y clic | Seleccionarla y tocar |
| Cámara | WASD, flechas, botón central, rueda | Arrastrar y pellizcar |
| Reclutar | 1 – 9 | Barra inferior |
| Morteros, bombardeo, torreta | Z, X, C | Barra inferior |

## Estructura

- `tools/blender/`: genera modelos, atlas, personajes animados, explosiones y suelo. Requiere `pip install bpy numpy pillow`.
- `tools/audio/synth.py`: sintetiza los efectos básicos. Requiere `numpy scipy lameenc`.
- `tools/audio/importar.py`: recorta y trata las voces, efectos y música generados con ElevenLabs. Requiere `numpy scipy` y `ffmpeg`.
- `assets/`: resultado de lo anterior, listo para el juego.
- `src/engine/`: render, multitudes, efectos, suelo y sonido.
- `src/game/`: mapa, navegación, datos y simulación.
- `src/ui/`: interfaz, controles y tutorial.
- `docs/DISENO.md`: decisiones de diseño y fuentes.

## Pruebas

Con `node build.mjs --dev` y `node serve.mjs` en marcha (necesitan Playwright):

```bash
node tests/controles.cjs
```

```bash
node tests/controles.cjs t
```

```bash
node tests/voces.cjs
```

```bash
node tests/partida.cjs normal 1500 prueba 5
```

La última juega una partida completa con un jugador automático que decide cada 5 segundos e imprime el resultado.

## Audio

Las voces (67 frases), la música, los ambientes, las armas, las explosiones y los zombis están generados con [ElevenLabs](https://elevenlabs.io). Los sonidos de interfaz y los impactos pequeños son sintetizados. Se generaron con un plan gratuito de ElevenLabs: revisa sus condiciones de atribución y uso comercial antes de vender o monetizar el juego.
