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

## Arsenal

| Grupo | Qué hay |
|---|---|
| Infantería | Fusileros, ametralladora, médicos, granaderos (M32), tiradores, lanzallamas y Javelin |
| Vehículos | Humvee, Stryker, Bradley (25 mm y TOW), Abrams (120 mm), HIMARS, Paladin (155 mm) y Dark Eagle |
| Aire | Black Hawk (lleva dos escuadras) y Apache (30 mm y cohetes Hydra) |
| Apoyo | Morteros, B-52, A-10, AC-130 y dron Reaper con misiles Hellfire |
| Defensas | Torreta de 12,7 mm, C-RAM (derriba cohetes y escombros en vuelo), Claymore y muralla |

Cada sector que capturas desbloquea parte de la lista.

### El misil

El Dark Eagle levanta el contenedor, un golpe de gas expulsa el misil, la tapa y la cofia caen, y el motor prende en el aire. La cámara lo sigue hasta el impacto y después vuelve a donde estabas:

- **Esc o clic**: volver enseguida. **WASD, rueda o minimapa**: quedarte donde estás.
- En **Pausa** se puede desactivar la cámara del misil y elegir destellos suaves.

## Los infectados

- Andan, cojean o corren según el individuo; tropiezan con los impactos, se levantan si los tira una explosión y muerden cuando llegan.
- Pierden brazos, piernas y cabeza según el arma. Sin una pierna siguen adelante a rastras.
- Desde la segunda horda una parte llega **bajo tierra**: el suelo tiembla unos segundos y salen dentro de tus líneas. La artillería puede sepultarlos antes.
- Los brutos arrancan escombros y los lanzan contra vehículos, torretas y edificios ocupados.

| Acción | Control |
|---|---|
| Seleccionar | Clic o recuadro; doble clic, todas las del mismo tipo |
| Mover, atacar nido o campamento, guarnecer edificio | Clic derecho |
| Disparar artillería | Seleccionarla y clic |
| Cámara | WASD, flechas, borde de la pantalla, botón central, rueda |
| Reclutar, poner una defensa o pedir un avión | 1 – 7; Tab cambia de pestaña: infantería, vehículos, aire y defensas |
| Embarcar en un Black Hawk | Seleccionar infantería y clic derecho sobre él, o seleccionar el helicóptero y pulsar G |
| Desembarcar | Clic derecho en el destino, o G para bajar a la tropa donde esté |
| Rearmar y reparar un helicóptero | Clic derecho en un helipuerto |
| Morteros, bombardeo, torreta, muralla | Z, X, C, B (la muralla se arrastra) |
| Industria: mineros, laboratorio, investigación, cohete | N |
| Enviar mineros | Clic en un yacimiento |
| Apostar escuadras en la muralla | Clic derecho sobre ella |
| Los reclutas salen en la avanzada que mires | R |
| Pedir un convoy o ir al que está en camino | V |
| Mapa grande | M |
| Todas las tropas, base, última alerta | E, H, Espacio |

## Estructura

- `tools/blender/`: genera modelos, atlas, personajes animados, cráteres y suelo. Requiere `pip install bpy numpy pillow`.
- `tools/fluidos/`: simulador de humo propio (`humo.py`) y recetas de las explosiones (`efectos.py`). Requiere `numpy scipy numba pillow`. `python efectos.py big sim` calcula, `python efectos.py big draw` dibuja y `python efectos.py pack` monta los atlas y `src/engine/fx_table.js`.
- `tools/audio/synth.py`: sintetiza los efectos básicos. Requiere `numpy scipy lameenc`.
- `tools/audio/importar.py`: recorta y trata las voces, efectos y música generados con ElevenLabs. Requiere `numpy scipy` y `ffmpeg`.
- `assets/`: resultado de lo anterior, listo para el juego.
- `src/engine/`: render, multitudes, efectos, suelo y sonido. `relief.js` añade relieve y brillo a los materiales; `synth.js` calcula al arrancar los sonidos de rotores, cañones y tierra.
- `src/game/`: mapa, navegación, datos y simulación. `frontier.js` contiene exploración, reservas, convoyes y bandidos; `industry.js`, mineros, laboratorio, supervivientes, clima y cohete; `biomes.js`, los biomas; `savegame.js`, el guardado; `night.js`, el día y la noche, las luces y los puestos de la muralla; `misil.js`, el misil balístico; `arsenal.js`, helicópteros, misiles, cañones, minas y aviones de apoyo; `gore.js`, heridas, desmembramiento y madrigueras.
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
node tests/misil.cjs a
```

`misil.cjs` admite `a` (lanzamiento e impacto), `b` (cámara y opciones) y `c` (cabeza múltiple, cohetes y sonido).

```bash
node tests/industria.cjs a
```

`industria.cjs` admite las partes `a` (industria), `b` (biomas), `c` (cohete y guardado), `d` (defensa) y `e` (noche y muralla).

```bash
node tests/arsenal.cjs a
```

Las partes son `a` (helicópteros), `b` (blindados), `c` (apoyo aéreo y defensas), `d` (madrigueras y desmembramiento) y `e` (interfaz y guardado).

```bash
node tests/partida.cjs normal 1500 prueba 5 100
```

La última juega una partida completa con un jugador automático que decide cada 5 segundos, durante 100 segundos reales como mucho, e imprime el resultado.

## Audio

Las voces (94 frases), la música, los ambientes, las armas, las explosiones y los zombis están generados con [ElevenLabs](https://elevenlabs.io). Los sonidos de interfaz y los impactos pequeños son sintetizados. Se generaron con un plan gratuito de ElevenLabs: revisa sus condiciones de atribución y uso comercial antes de vender o monetizar el juego.
