# Diseño de Horda Cero

## Qué se toma del vídeo de referencia

Cámara isométrica fija, pueblo de arena muy detallado, placas de unidad con icono, barra y número, retículas con dispersión y «demasiado cerca», lanzador que levanta el misil, humo blanco, sombra del avión que cruza el suelo antes del impacto, hongo con sombra larga, cráteres y ruinas que permanecen. Nombre, mapa, modelos e interfaz son propios.

## Bucle

1. **Primer minuto**: un misil listo y una avenida llena. El jugador obtiene la mayor recompensa visual antes de aprender nada más.
2. **Expansión**: ocho sectores, cada uno con ingresos y un desbloqueo.
3. **Presión**: hordas cada 90–110 s, cada vez mayores, desde los nidos más cercanos. La mitad busca a tus tropas y la otra mitad va directa a la base, así que no basta con un solo ejército.
4. **Crecimiento**: las bajas suben de nivel y dan a elegir una de tres cartas.
5. **Clímax**: lanzar el Aurora atrae a todos los infectados contra la plataforma durante 150 segundos. Si cae, se pierde la cápsula y se puede repetir.
6. **Abastecimiento**: la base gasta reservas y solo las repone un convoy; los bandidos lo emboscan, así que hay que salir de casa.
7. **Entre partidas**: medallas para mejoras permanentes, también al perder.

El ruido despierta a los zombis: disparar cerca de un grupo dormido lo activa.

## Industria y objetivo largo

La cadena sigue ideas de Factorio (minar, fundir, automatizar, investigar y lanzar un cohete), llevadas a un juego de escuadras:

- **Mineros**: tres supervivientes por mina y un volquete que lleva la mena a la fundición. Mina, volquete y mineros pueden morir.
- **Fundición**: hierro y carbón dan acero; hierro y cobre, circuitos. Trabaja sola.
- **Laboratorio**: los científicos marcan el ritmo de fabricación e investigación (12 tecnologías). El equipo se reparte solo a la tropa que está en la base o en una avanzada, y a los reclutas.
- **Supervivientes**: grupos escondidos que hay que ir a buscar; son la mano de obra y dan 1 de mando por cada 5.
- **Contaminación**: la industria hace crecer la «Plaga»: zombis más duros, hordas mayores y ataques directos a las minas.
- **Proyecto Aurora**: cada pieza pide el material raro de un bioma y la muestra de su nido madre, así que hay que pasar por los cuatro.

## Noche y muralla

Tomado del segundo vídeo de referencia (RESTAND, un prototipo de estrategia con zombis): día tranquilo, crepúsculo, asalto nocturno con focos y mañana entre cadáveres.

- **Ciclo**: 5 minutos por día. De noche, hordas un 25 % mayores, zombis un 12 % más rápidos y hasta un 18 % menos de alcance para la infantería sin luz.
- **Luces**: focos de la base, minas y sectores, faros, linternas, hogueras y fogonazos se suman en una textura pequeña que multiplica la imagen; el sol baja hasta quedar en luz de luna.
- **Muralla**: hormigón con pasarela, concertina y un foco cada cuatro tramos. Cabe una escuadra por tramo, con un 35 % más de alcance. Los zombis se amontonan contra ella; si cae un tramo hay brecha y quien estaba encima resulta herido. Se repara sola cuando no hay enemigos cerca.
- **Cadáveres**: permanecen dos minutos y medio, hasta 650 a la vez en calidad alta.

## Arsenal

Los modelos toman como referencia el ejército de Estados Unidos: M1151, Stryker, M2A3, M1A2, M109, HIMARS, Dark Eagle, AH-64, UH-60, A-10, AC-130, MQ-9, B-52 y Phalanx.

- **Cada arma tiene un hueco**: los granaderos limpian grupos, el Javelin y el TOW son para brutos y camionetas, el Abrams abre camino, el Paladin castiga de lejos con mucha precisión, el HIMARS cubre un área.
- **Helicópteros**: los zombis no los alcanzan, así que se limitan con munición, precio y el tiempo de volver a rearmarse. Los bandidos sí pueden derribarlos con cohetes.
- **Black Hawk**: la forma rápida de llegar a otro bioma, rescatar supervivientes o reforzar un sector.
- **C-RAM**: además de disparar a la horda, intercepta cohetes y escombros.

## El misil

La mayor recompensa del juego dura unos 20 segundos y se cuenta como una escena:

1. **Preparación** (2 s): el contenedor sube y suena la alarma.
2. **Expulsión en frío** (1 s): un golpe de vapor saca el misil con el motor apagado; caen la tapa y la cofia. La pausa antes del encendido crea la tensión.
3. **Encendido** a unos 25 m: fogonazo, polvo en anillo y rugido.
4. **Vuelo**: de 5 a 10 s según la distancia. El contador del objetivo es exacto.
5. **Silencio**: algo más de un segundo antes del impacto se apagan el ambiente y la música; solo queda el silbido.
6. **Impacto**: destello, cúpula blanca, onda de choque, chorros de tierra, hongo y sombra. El estruendo llega con retardo, según lo lejos que esté la cámara.
7. **Segunda detonación** a los 3,5 s, cuando parece que ya ha terminado.

La cámara acompaña, pero nunca manda: cualquier tecla, clic o movimiento de rueda la suelta. Se puede desactivar, igual que los destellos fuertes.

## Los infectados

- **Esqueleto en la GPU**: cada personaje guarda la matriz de 16 huesos por fotograma, y cada individuo tiene una máscara de huesos cortados. Un miembro arrancado es la misma malla dibujada solo con esos huesos, así que el desmembramiento no añade modelos ni llamadas de dibujo.
- **Causa y efecto**: el tirador revienta la cabeza, los calibres pesados arrancan miembros, las explosiones despedazan cerca y derriban lejos, los vehículos parten en dos.
- **Sin patinar**: cada clip lleva los metros que avanza y su ritmo se ajusta a la velocidad real.
- **Madrigueras**: rompen la idea de que basta con una muralla. Siempre avisan con un temblor y nunca salen pegadas al cuartel.

## Biomas

Cada bioma cambia una regla de combate y tiene un antídoto en la investigación: ropa térmica, equipo de jungla o visores de tormenta. Cada uno tiene una avanzada que cura, da calor y sirve de punto de salida a los reclutas (R).

Las guarniciones lejanas se crean al acercarse, para que un mapa cuatro veces mayor no cueste cuatro veces más.

## Tácticas y mando automático

Cada comportamiento sale de una práctica real, simplificada para que se lea desde arriba:

| En el juego | De dónde viene |
|---|---|
| La mitad dispara y la otra avanza por saltos | Fuego y movimiento de la escuadra (ATP 3-21.8) |
| Fases del automático: reunir, aproximación, base de fuego, flanqueo, asalto, consolidación y repliegue | Ejercicios de combate del pelotón: atacar, romper el contacto y reaccionar a una emboscada |
| Sectores de vigilancia en círculo cuando no pasa nada | Seguridad en 360° de los altos |
| Médicos: primero suprimir, después torniquete y arrastre a cubierto | Atención en combate (TCCC): bajo fuego, en campo y evacuación |
| Puerta, granada, entrada y limpieza por plantas | Combate urbano (FM 3-06.11) |
| Los blindados dan el frente y reculan cuando van tocados | Empleo del Bradley con infantería (FM 3-21.71) |
| Doctrina defensiva, equilibrada u ofensiva | Reparto entre reserva, defensa y esfuerzo principal |

Una orden del jugador siempre anula el automático de esa escuadra.

Los explosivos caseros de la guerrilla son solo una mecánica: se ven, se detectan y estallan, y ni el juego ni sus textos explican cómo se hacen.

## Modo historia

Una perforación polar libera la Raíz; de ella sale Renacer, un medicamento que funciona hasta que los tratados mueren y se levantan en una sola noche. El ejército se retira y deja atrás a la escuadra del sargento Dávila, que acaba siendo el Cuervo, jefe de los bandidos. El jugador llega con la doctora Vera Salas, que propone fabricar un antígeno con cuatro nidos madre y dispersarlo con un cohete. Al final, la gente de Dávila cruza la muralla para ayudar.

- Doce misiones en cinco campañas, sobre el mismo mapa de la guerra abierta. Cada una enseña una mecánica: barricadas, convoy, base, edificios, cuarentena, campamentos, explosivos, túneles, frío, nido madre y cuenta atrás.
- La intensidad de las hordas se ajusta por misión (`heat` en `misiones.js`), jugándolas con el modo automático.

## Equilibrio

Medido con un jugador automático (`src/dev-bot.js`) en Comandante:

- 6 de 7 partidas superan los primeros 10 minutos; una cayó en la tercera horda.
- Tiene las cuatro muestras hacia los minutos 19–24 y las primeras piezas entre los minutos 17 y 22.
- Con la tropa junto a la plataforma, el lanzamiento sale bien desde el minuto 12; si la tropa se queda lejos, la plataforma cae.

En Zona cero (2 partidas) y Recluta (1) la base seguía en pie a los 19–21 minutos, sin llegar aún al cohete en el tiempo de la prueba. El jugador automático apunta mejor que una persona, de modo que una partida real debería durar más.

Con el arsenal, las madrigueras y el desmembramiento (Comandante, 4 partidas de 13–14 minutos): la base aguanta en las cuatro, con 17–20 madrigueras por partida y entre 31 y 51 escuadras perdidas. En una versión anterior, con más zombis bajo tierra al principio, una de tres partidas caía en la tercera horda; por eso las primeras madrigueras son pequeñas y salen más lejos del cuartel.

## Mundo abierto

- **Niebla**: todo empieza oculto salvo la base, el cuartel y las carreteras de los convoyes. Se despeja al pasar.
- **Reservas**: bajan de 100 a 0 en unos 4 minutos. Por debajo del 45 % el cuartel envía un convoy; con V se puede adelantar. A cero hay un tercio de los ingresos, reclutas a mitad de ritmo y la base deja de curar.
- **Convoy**: tres camiones y una escolta (dos con el Puesto de control). Cada camión repone un 34 % y 130 suministros. Uno destruido deja parte de su carga en cajas.
- **Bandidos**: tres campamentos con torres. Emboscan convoyes, asaltan la base cada 2–3 minutos y también luchan contra los zombis. Eliminar a los defensores y quedarse 5 segundos dentro arrasa el campamento para siempre.

## Técnica

- El suelo se pinta por zonas de 128 m alrededor de la cámara; las lejanas usan una textura general. El decorado solo se envía a la GPU cerca de la vista.
- El campo de flujo se calcula repartido entre fotogramas y los enemigos fuera de cámara se simulan a saltos.
- Los materiales de Blender se hornean (color, suciedad y oclusión) en un atlas por grupo; la luz del sol y las sombras son en tiempo real.
- Los personajes se exportan con esqueleto en textura: cientos de zombis en una llamada de dibujo por tipo.
- Oclusión ambiental a media resolución calculada con la profundidad, relieve del suelo a partir de su textura, brillo en metal, cristal, nieve y sangre, sombras de nubes y un filtro de nitidez con límite. El humo rebaja el canal alfa para que la oclusión no se vea a través de él. En calidad baja se desactiva la oclusión.
- Las explosiones salen de una simulación de fluidos propia (`tools/fluidos`): empuje del aire caliente, remolinos y chorros de tierra balísticos. Cada fotograma guarda cuánta luz de cielo y de sol recibe el humo, su temperatura y su movimiento, no un color fijo. El juego lo ilumina con el sol de ese momento y ese bioma, así que el mismo hongo sirve de día, de noche, en la nieve y en la arena.
- Entre dos fotogramas la imagen se deforma siguiendo la velocidad del humo. Con 48 fotogramas se cubren 15 segundos sin saltos.
- La sombra del hongo en el suelo es la que calcula la simulación, con su forma y su altura en cada instante.
- La onda de choque es una media esfera en pantalla que desvía lo que hay detrás y condensa vapor en el borde.
- Las estelas de misiles y cohetes son cintas continuas, no nubes sueltas.
- La horda se mueve con un campo de flujo compartido; las escuadras, con A*.

## Fuentes consultadas

- Tácticas: [ATP 3-21.8](https://tamucc.edu/education/departments/rotc/files/atp_3-21.8.pdf), [ejercicios de combate](https://taskandpurpose.com/military-life/us-army-battle-drills/), [atención en combate](https://www.ncbi.nlm.nih.gov/books/NBK441967/), [combate urbano, FM 3-06.11](https://www.globalsecurity.org/military/library/policy/army/fm/3-06-11/ch3.htm) y [blindados con infantería, FM 3-21.71](https://www.globalsecurity.org/military/library/policy/army/fm/3-21-71/ch6.htm).
- Interfaz: [resumen de la de Company of Heroes 3](https://community.companyofheroes.com/coh-franchise-home/company-of-heroes-3/forums/1-general-discussion/threads/1698-company-of-heroes-3-ux-ui-overview) y [consejos para interfaces de estrategia](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts).
- Wiki de Factorio: [contaminación](https://wiki.factorio.com/Pollution), [evolución](https://wiki.factorio.com/Evolution) y [enemigos](https://wiki.factorio.com/Enemies).
- [Análisis de Defilade en acceso anticipado](https://tryhardguides.com/defilade-early-access-review/) y [su avance](https://gamefo.cz/en/2026/12/06/defilade-rts-preview/): mando a distancia, artillería y sonido.
- [Vice sobre They Are Billions](https://www.vice.com/en/article/they-are-billions-isnt-about-zombies-its-about-wishful-thinking/): tensión de la horda.
- [Estudio sobre «juiciness»](https://arxiv.org/pdf/2011.09201) y [guía práctica](https://medium.com/@dvdfu/practical-juicing-for-game-devs-efe9b06c246b): respuesta exagerada a cada acción.
- [Foro de three.js sobre multitudes instanciadas](https://discourse.threejs.org/t/animated-instanced-skinned-meshes-gltf/41958) y [complemento VAT de Blender](https://extensions.blender.org/add-ons/vat/).
