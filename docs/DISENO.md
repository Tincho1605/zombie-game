# ZONA MUERTA — Documento de diseño

## 1. Análisis del video de referencia

El video (26 s, 720×720) muestra un **RTS táctico en tiempo real** de estilo realista
(tipo *Defilade*, early access). Elementos observados fotograma a fotograma:

| # | Observación en el video | Mecánica identificada |
|---|---|---|
| 1 | Cámara alta en perspectiva, ángulo ~55°, que se desplaza y hace zoom sobre un pueblo desértico | Cámara RTS libre: paneo, zoom, (rotación) |
| 2 | Cada unidad lleva encima una **placa con icono** (camión lanzacohetes, escuadra de fusileros, vehículo ligero, ambulancia) y contadores ("AMMO 12", "5") | Unidades seleccionables con identificador, salud y munición visibles |
| 3 | Cursor, anillo naranja en el suelo bajo la unidad seleccionada y en el destino | Selección con clic + órdenes de movimiento con marcador |
| 4 | Trincheras, posiciones con sacos terreros y una línea de frente roja discontinua | Posiciones defensivas / frontera de zona |
| 5 | Texto **"SHEAF 20 m · 1 ROCKETS"**, arco de trayectoria naranja y círculo de dispersión | Habilidad de artillería con apuntado de área (dispersión + nº de cohetes) |
| 6 | El camión lanzacohetes dispara: humo de lanzamiento, el cohete vuela en parábola | Fuego indirecto de largo alcance con tiempo de vuelo |
| 7 | Impactos dejan **cráteres persistentes** en la arena y humo | Destrucción del terreno, decals permanentes |
| 8 | Hospital de campaña (tienda con cruz verde) y vehículo médico que se mueve por el mapa | Unidad de soporte que cura |
| 9 | Icono de unidad enemiga detectada en el campo | Detección de enemigos |
| 10 | Bombardeo final: destello blanco, columna de humo enorme | Grandes explosiones con flash, columna de humo, sacudida de cámara |

**Ritmo:** posicionamiento táctico → detección → fuego de apoyo de área → consecuencias
destructivas visibles. El jugador no controla un personaje: **dirige un grupo pequeño de
unidades especializadas** con órdenes de ratón.

## 2. Adaptación al universo zombie

| Referencia (bélico) | Zona Muerta (zombie) |
|---|---|
| Soldados / escuadras | Supervivientes (fusilero, escopetero, francotirador, médico) |
| Vehículo ligero armado | Pick-up artillada ("Técnica") |
| Camión lanzacohetes (SHEAF) | Lanzacohetes improvisado — misma interfaz de dispersión + nº de cohetes |
| Ambulancia / hospital de campaña | Médico de campo (cura en área) + Enfermería del refugio |
| Enemigos militares | Zombies: común, corredor, tanque, tóxico, mutante |
| Base militar | Refugio con edificios mejorables y defensas |
| Misiones de combate | Misiones de supervivencia: saqueo, rescate, demolición, defensa, extracción |
| Munición/suministros | Chatarra, comida, agua, medicinas, munición |
| Línea de frente | Zona de extracción y límite del mapa |
| Cráteres / destrucción | Cráteres, coches y bidones que explotan, muros y barricadas destruibles |

**Giro de diseño coherente con el género:** el **ruido**. Cada disparo y explosión emite
un radio de sonido; los zombies cercanos lo oyen y acuden, y el medidor de **AMENAZA**
aumenta la llegada de hordas. La artillería es la herramienta más poderosa, igual que en
la referencia, pero en este universo tiene un coste táctico: atrae a la horda.

## 3. Bucle de juego

1. **Refugio (hub):** gestionar recursos, mejorar edificios, fabricar en el taller,
   reclutar/curar supervivientes, gastar puntos de habilidad, elegir zona.
2. **Despliegue:** elegir escuadra (límite por Barracones) y objetos del taller.
3. **Misión RTS:** cumplir objetivos, saquear cajas, gestionar ruido y munición.
4. **Extracción:** llevar a los supervivientes a la zona de evacuación.
5. **Resultado:** botín, experiencia, heridos. Pasa un día: se consume comida y agua.

## 4. Controles

| Acción | Control |
|---|---|
| Seleccionar | Clic izquierdo / arrastrar caja · `Shift` añade · doble clic = mismo tipo |
| Mover / atacar | Clic derecho en suelo / sobre zombie |
| Desplazar cámara | `WASD` / flechas / borde de pantalla / arrastrar con botón central |
| Zoom / rotar | Rueda / `Q` `E` |
| Habilidad de unidad | `F` (artillería: clic = disparar; rueda+`Shift` = dispersión; `R` = nº cohetes) |
| Objetos | `1`–`5` |
| Seleccionar todo | `Ctrl+A` · `Tab` = siguiente unidad |
| Pausa táctica | `Espacio` |
| Detener | `X` · `H` = mantener posición |

## 5. Arquitectura

```
src/
  main.js              Arranque, máquina de estados (hub ↔ misión)
  core/config.js       Datos: unidades, zombies, zonas, mejoras, recetas, habilidades
  core/save.js         Progresión persistente (localStorage)
  core/audio.js        Sonido procedural WebAudio (sin assets)
  engine/renderer.js   Escena, luces cinematográficas, sombras, niebla, tone mapping
  engine/camera.js     Cámara RTS
  engine/textures.js   Texturas procedurales (canvas)
  world/nav.js         Rejilla de navegación, A*, campos de flujo (Dijkstra), línea de visión
  world/mapgen.js      Generación procedural por bioma (ciudad, carretera, hospital, bosque, base, refugio)
  game/crowd.js        Render instanciado de humanoides animados (cientos en pocas draw calls)
  game/fx.js           Partículas, trazadoras, luces de explosión, decals pintados en el suelo
  game/entities.js     Supervivientes, vehículos, torretas, zombies y su IA
  game/combat.js       Disparos, cohetes, explosiones, daño, destrucción
  game/mission.js      Objetivos, hordas, amenaza, extracción, resultado
  game/input.js        Selección, órdenes, apuntado de habilidades
  ui/hud.js            HUD de misión (placas, tarjetas, minimapa, objetivos)
  ui/hub.js            Pantallas del refugio
```

Rendimiento: humanoides con `InstancedMesh` por parte del cuerpo, partículas en un solo
`Points` con shader propio, decals pintados en la textura del suelo, IA de zombies con
campo de flujo compartido (un Dijkstra para toda la horda) y rejilla espacial.
