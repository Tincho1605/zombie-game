# ZONA MUERTA

RTS táctico 3D de supervivencia zombie, en el navegador (Three.js, sin assets externos).

Toma la estructura del video de referencia (un RTS táctico en tiempo real con cámara
cenital, unidades con placas de icono, órdenes con el ratón, camión lanzacohetes con
dispersión de área, cráteres persistentes y grandes explosiones) y la lleva a un
apocalipsis zombie: supervivientes en lugar de soldados, refugio en lugar de base,
misiones de supervivencia y recursos en lugar de suministros militares.

El análisis del video, la tabla de adaptación y la arquitectura están en
[`docs/DISENO.md`](docs/DISENO.md).

## Jugar

```bash
npm install
```

```bash
npm start
```

Abre `http://localhost:8080`. `npm run build` genera `dist/index.html`, un único archivo
autocontenido que se puede abrir o alojar en cualquier sitio.

## Qué hay en esta versión

- **6 zonas** generadas proceduralmente en cada partida: ciudad abandonada, carretera
  bloqueada, hospital infestado, bosque oscuro (de noche, con linternas), instalación
  militar destruida y asedio al refugio.
- **Objetivos**: recuperar alijos, rescatar supervivientes, volar una barricada, defender un
  enlace de radio, resistir un asedio y evacuar a la escuadra.
- **6 tipos de unidad**: fusilero, escopetero, francotirador, médico, pick-up artillada y
  lanzacohetes (artillería con dispersión y número de cohetes, como en la referencia).
  Cada una tiene una habilidad (`F`).
- **5 tipos de zombie**: común, corredor, tanque (derriba barricadas), tóxico (nubes de gas)
  y mutante (salta sobre sus presas y grita para atraer a la horda).
- **Sonido como mecánica**: cada disparo y explosión se oye; los zombies acuden al ruido y
  el medidor de **AMENAZA** hace que lleguen hordas mayores. Los señuelos y la bocina de la
  pick-up sirven para desviarlos.
- **Destrucción**: cráteres, sangre y quemaduras pintados en el suelo; muros, barricadas,
  coches, bidones y cisternas destruibles con explosiones en cadena.
- **Progresión** (guardada en el navegador): 7 edificios del refugio, taller con 5
  herramientas, 4 niveles de armas por clase, vehículos, reclutamiento, heridos que
  necesitan medicinas, 8 habilidades, experiencia, días con consumo de comida y agua.

## Controles

| Acción | Control |
|---|---|
| Seleccionar | Clic izquierdo, arrastrar caja · `Shift` añade · doble clic = mismo tipo |
| Mover / atacar | Clic derecho (sobre un zombie = atacarlo) |
| Cámara | `WASD` / flechas / bordes de pantalla / botón central · rueda = zoom · `Q` `E` = rotar |
| Habilidad | `F` |
| Artillería | Clic = disparar · `Shift`+rueda = dispersión · `R` = nº de cohetes · `Shift`+clic = seguir apuntando |
| Objetos | `1` botiquín · `2` molotov · `3` señuelo · `4` mina · `5` barricada |
| Pausa táctica | `Espacio` (se pueden dar órdenes en pausa) |
| Otros | `Tab` siguiente unidad · `C` centrar · `Ctrl+A` todo · `X` detener · `M` silenciar · `Esc` menú |

## Estructura

```
src/core      datos de juego, guardado, audio procedural
src/engine    renderizado, cámara RTS, texturas procedurales
src/world     navegación (A*, campos de flujo, línea de visión) y generación de mapas
src/game      unidades, zombies, combate, efectos, misiones, controles
src/ui        HUD de misión y pantallas del refugio
```
