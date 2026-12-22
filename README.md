# Horda Cero

Estrategia en tiempo real con cámara isométrica: minas, laboratorio de armas, artillería y escuadras contra hordas de zombis y bandidos en un mundo abierto de 1152 × 1152 m con cuatro biomas: nieve, selva, desierto y valle. Para ordenador, con ratón y teclado. Todos los modelos, animaciones y explosiones están hechos con Blender.

## Jugar en local

```bash
npm install
npm start
```

Después abre http://localhost:8080.

## Objetivo

El **Proyecto Aurora**, un cohete que dispersará un antígeno contra la plaga:

1. Levanta la industria: abre tres minas, funde acero y fabrica equipo para la tropa.
2. Consigue una muestra del nido madre de cada bioma.
3. Fabrica las cuatro piezas del cohete con titanio, resina, uranio y litio.
4. Lánzalo y defiende la plataforma durante la cuenta atrás.

El día dura unos tres minutos y la noche, dos: de noche las hordas son mayores y más rápidas, y lejos de la luz tu tropa alcanza menos.

Pierdes si cae tu base. La partida se guarda sola cada 30 segundos y al salir al menú.

| Bioma | A favor | En contra |
|---|---|---|
| Nieve (norte) | Zombis un 32 % más lentos y menos numerosos | La infantería se congela lejos del calor |
| Selva (oeste) | Minas un 50 % más ricas; la tropa se cura y se cubre | −28 % de alcance, más corredores y tóxicos |
| Desierto (centro y este) | +8 % de alcance y vehículos más rápidos | Bandidos y tormentas de arena |
| Valle (sur) | Más supervivientes y doble suministro por baja | Hordas un 40 % mayores |

| Acción | Control |
|---|---|
| Seleccionar | Clic o recuadro; doble clic, todas las del mismo tipo |
| Mover, atacar nido o campamento, guarnecer edificio | Clic derecho |
| Disparar artillería | Seleccionarla y clic |
| Cámara | WASD, flechas, borde de la pantalla, botón central, rueda |
| Reclutar | 1 – 9 |
| Morteros, bombardeo, torreta, muralla | Z, X, C, B (la muralla se arrastra) |
| Industria: mineros, laboratorio, investigación, cohete | N |
| Enviar mineros | Clic en un yacimiento |
| Apostar escuadras en la muralla | Clic derecho sobre ella |
| Los reclutas salen en la avanzada que mires | R |
| Pedir un convoy o ir al que está en camino | V |
| Mapa grande | M |
| Todas las tropas, base, última alerta | E, H, Espacio |

## Estructura

- `tools/blender/`: genera modelos, atlas, personajes animados, explosiones y suelo. Requiere `pip install bpy numpy pillow`.
- `tools/audio/synth.py`: sintetiza los efectos básicos. Requiere `numpy scipy lameenc`.
- `tools/audio/importar.py`: recorta y trata las voces, efectos y música generados con ElevenLabs. Requiere `numpy scipy` y `ffmpeg`.
- `assets/`: resultado de lo anterior, listo para el juego.
- `src/engine/`: render, multitudes, efectos, suelo y sonido.
- `src/game/`: mapa, navegación, datos y simulación. `frontier.js` contiene exploración, reservas, convoyes y bandidos; `industry.js`, mineros, laboratorio, supervivientes, clima y cohete; `biomes.js`, los biomas; `savegame.js`, el guardado; `night.js`, el día y la noche, las luces y los puestos de la muralla.
- `src/ui/`: interfaz, controles y tutorial.
- `docs/DISENO.md`: decisiones de diseño y fuentes.

## Pruebas

Con `node build.mjs --dev` y `node serve.mjs` en marcha (necesitan Playwright):

```bash
node tests/controles.cjs
```

```bash
node tests/convoy.cjs a
```

```bash
node tests/convoy.cjs b
```

```bash
node tests/voces.cjs
```

```bash
node tests/industria.cjs a
```

El último admite las partes `a` (industria), `b` (biomas), `c` (cohete y guardado), `d` (defensa) y `e` (noche y muralla).

```bash
node tests/partida.cjs normal 1500 prueba 5 100
```

La última juega una partida completa con un jugador automático que decide cada 5 segundos, durante 100 segundos reales como mucho, e imprime el resultado.

## Audio

Las voces (94 frases), la música, los ambientes, las armas, las explosiones y los zombis están generados con [ElevenLabs](https://elevenlabs.io). Los sonidos de interfaz y los impactos pequeños son sintetizados. Se generaron con un plan gratuito de ElevenLabs: revisa sus condiciones de atribución y uso comercial antes de vender o monetizar el juego.
