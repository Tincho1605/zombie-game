# Diseño de Horda Cero

## Qué se toma del vídeo de referencia

Cámara isométrica fija, pueblo de arena muy detallado, placas de unidad con icono, barra y número, retículas con dispersión y «demasiado cerca», lanzador que levanta el misil, humo blanco, sombra del avión que cruza el suelo antes del impacto, hongo con sombra larga, cráteres y ruinas que permanecen. Nombre, mapa, modelos e interfaz son propios.

## Bucle

1. **Primer minuto**: un misil listo y una avenida llena. El jugador obtiene la mayor recompensa visual antes de aprender nada más.
2. **Expansión**: ocho sectores, cada uno con ingresos y un desbloqueo.
3. **Presión**: hordas cada 80–105 s, cada vez mayores. La mitad busca a tus tropas y la otra mitad va directa a la base, así que no basta con un solo ejército.
4. **Crecimiento**: las bajas suben de nivel y dan a elegir una de tres cartas.
5. **Clímax**: el último nido desata la Marea, 95 segundos con todo.
6. **Abastecimiento**: la base gasta reservas y solo las repone un convoy; los bandidos lo emboscan, así que hay que salir de casa.
7. **Entre partidas**: medallas para mejoras permanentes, también al perder.

El ruido despierta a los zombis: disparar cerca de un grupo dormido lo activa.

## Equilibrio

Medido con un jugador automático (`src/dev-bot.js`):

- Sin hacer nada tras el primer misil, en Comandante la base cae hacia el minuto 10.
- En Comandante gana en 12–15 minutos (3 de 3 partidas).
- En Zona cero gana aproximadamente la mitad (2 de 4 partidas), en 12–17 minutos.
- Un convoy emboscado sin ayuda pierde uno o dos camiones de tres en la primera horda; con una técnica y dos ametralladoras cerca, llega casi siempre entero.

El jugador automático apunta mejor que una persona, de modo que una partida real debería durar más.

## Mundo abierto

- **Niebla**: todo empieza oculto salvo la base, el cuartel y las carreteras de los convoyes. Se despeja al pasar.
- **Reservas**: bajan de 100 a 0 en unos 4 minutos. Por debajo del 45 % el cuartel envía un convoy; con V se puede adelantar. A cero hay un tercio de los ingresos, reclutas a mitad de ritmo y la base deja de curar.
- **Convoy**: tres camiones y una escolta (dos con el Puesto de control). Cada camión repone un 34 % y 130 suministros. Uno destruido deja parte de su carga en cajas.
- **Bandidos**: tres campamentos con torres. Emboscan convoyes, asaltan la base cada 2–3 minutos y también luchan contra los zombis. Eliminar a los defensores y quedarse 5 segundos dentro arrasa el campamento para siempre.

## Técnica

- El suelo se pinta por zonas de 128 m alrededor de la cámara; las lejanas usan una textura general. El decorado solo se envía a la GPU cerca de la vista.
- El campo de flujo se calcula repartido entre fotogramas y los enemigos fuera de cámara se simulan a saltos.
- Los materiales de Blender se hornean (color, suciedad y oclusión) en un atlas por grupo; la luz del sol y las sombras son en tiempo real.
- Los personajes se exportan como texturas de animación por vértice: cientos de zombis en una llamada de dibujo por tipo.
- Las explosiones se renderizan en Cycles desde el mismo ángulo que la cámara y se reproducen como secuencia; la sombra de la columna se proyecta con su propio canal alfa.
- La horda se mueve con un campo de flujo compartido; las escuadras, con A*.

## Fuentes consultadas

- [Análisis de Defilade en acceso anticipado](https://tryhardguides.com/defilade-early-access-review/) y [su avance](https://gamefo.cz/en/2026/12/06/defilade-rts-preview/): mando a distancia, artillería y sonido.
- [Vice sobre They Are Billions](https://www.vice.com/en/article/they-are-billions-isnt-about-zombies-its-about-wishful-thinking/): tensión de la horda.
- [Estudio sobre «juiciness»](https://arxiv.org/pdf/2011.09201) y [guía práctica](https://medium.com/@dvdfu/practical-juicing-for-game-devs-efe9b06c246b): respuesta exagerada a cada acción.
- [Foro de three.js sobre multitudes instanciadas](https://discourse.threejs.org/t/animated-instanced-skinned-meshes-gltf/41958) y [complemento VAT de Blender](https://extensions.blender.org/add-ons/vat/).
