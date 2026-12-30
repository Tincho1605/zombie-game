# Diseño de Horda Cero

## Qué se toma del vídeo de referencia

Cámara isométrica fija, pueblo de arena muy detallado, placas de unidad con icono, barra y número, retículas con dispersión y «demasiado cerca», lanzador que levanta el misil, humo blanco, sombra del avión que cruza el suelo antes del impacto, hongo con sombra larga, cráteres y ruinas que permanecen. Nombre, mapa, modelos e interfaz son propios.

## Bucle

1. **Primer minuto**: el helicóptero, el camión o el barco deja a cinco personas en un solar y ellas plantan el puesto de mando. Con «base montada», un misil listo y una avenida llena.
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

## La plaga que aprende

- Cada muerte de un infectado que ataca deja tres datos: **causa** (explosión, obstáculo, disparo lejano, muro), **lugar** (mapa de calor de 8 m) y **culpable** (tipo de escuadra).
- Al empezar la horda siguiente esos datos se convierten en puntuaciones para nueve rasgos de tres niveles. Sube como mucho dos y el nivel máximo depende de la horda, para que el cambio se note y dé tiempo a responder.
- No se tocan la vida ni el daño: subir números castiga sin enseñar. Los rasgos cambian rutas, separación, ángulos, presas y paciencia, y cada uno tiene una respuesta escrita en la ficha.
- El mapa de calor suma coste al campo de flujo compartido, así que la horda rodea la zona de muerte sin calcular rutas por individuo. Se va borrando un 38 % por horda.
- Lo que no se usa contra ella se olvida en dos hordas. Los nidos son su memoria y los aulladores, sus mensajeros: matarlos tiene valor táctico.

## Destrucción por partes

- Cada edificio se genera con piezas propias (paneles de fachada, forjados, pilares, tabiques) y un grafo de apoyos. La explosión quita lo que alcanza según la distancia y lo que tapa cada pieza.
- Después se busca qué queda unido al suelo. Lo que no, cae como un bloque o se parte, empuja a quien tenga debajo y deja escombros. El resultado depende del punto de impacto, no de una animación.

## Huellas

- Un mapa de deformación alrededor de la cámara guarda hundimiento y tipo de marca; el suelo lo lee para hundir, aclarar u oscurecer. La nieve se rellena despacio, la arena más deprisa y el asfalto solo se ensucia.
- Las trincheras son otra máscara que quita el suelo y deja ver la pieza excavada.

## Desembarco y obras

La fase sigue el orden real de una posición nueva: seguridad del punto de llegada, mando, alojamiento y medios, y después mejora continua de la defensa. El trabajo se mide en segundos de una persona, y la obra sube por partes según avanza.

## Posición y logística

| En el juego | De dónde viene |
|---|---|
| Trinchera en zigzag, a la altura del pecho y con parapeto | Posiciones de supervivencia (FM 5-103, FM 5-15) |
| Alambre delante de la trinchera, cubierto por fuego | Obstáculos protectores (FM 90-7): un obstáculo sin fuego encima solo retrasa |
| Sectores de tiro, fuego cruzado y fuego rasante | Empleo de ametralladoras: líneas finales de protección y fuegos entrelazados |
| Munición y combustible por separado, camión que empuja hasta la escuadra | Clases de abastecimiento III y V; reparto en el punto de la unidad |
| Líneas de suministro que se cortan | Protección de las rutas principales de abastecimiento |

Un cargador gastado descuenta munición, no cada bala: la cuenta es legible y casi gratis de calcular. El camión decide solo a quién atender porque mandar cajas a mano no es divertido.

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

Una orden del jugador siempre anula el automático de esa escuadra, y también el rescate de heridos. Antes, cada soldado que caía atraía a otro: en las batallas de prueba contra 60 bandidos, hasta un 45 % de las bajas eran de quien iba a por un herido, y en una retirada entre infectados llegaba a su sitio cerca de un 20 % de las escuadras. Ahora solo va uno, mira antes quién hay alrededor, no repite donde otro acaba de caer y, al retirarse, la escuadra corre en vez de avanzar por saltos. En las mismas pruebas llega en torno a un 65 % entre infectados y un 80 % bajo fuego de bandidos.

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

Con el inicio desde cero, las fortificaciones y la plaga que aprende (mando automático, 16–18 minutos simulados por partida, sin nadie al ratón):

| Dificultad | Horda alcanzada | Base | Sectores propios de media | Soldados perdidos |
|---|---|---|---|---|
| Comandante, helicóptero | 9 | en pie, ningún edificio dañado a la mitad | 4,2 de 8 | 49 |
| Comandante, barco | 9 | en pie, ningún edificio dañado a la mitad | 3,4 de 8 | 54 |
| Zona cero, camión | 9 | en pie, tres edificios por debajo de la mitad y hasta 40 infectados dentro | 0,8 de 8 | 66 |

La primera medición, con las hordas de antes, dejaba la base intacta en las dos dificultades: trincheras, alambre y fuego cruzado pesan mucho. Por eso las hordas de la guerra abierta crecen más desde la tercera y Zona cero sube de 1,32 a 1,45. Las doce misiones no cambian y se ganan todas con el modo automático (once con tres estrellas y una con dos).

El mando automático acudía entero a cada alarma y perdía los sectores; ahora solo lo hace si la guarnición no basta.

## Mundo abierto

- **Niebla**: todo empieza oculto salvo la base, el cuartel y las carreteras de los convoyes. Se despeja al pasar.
- **Reservas**: bajan de 100 a 0 en unos 4 minutos. Por debajo del 45 % el cuartel envía un convoy; con V se puede adelantar. A cero hay un tercio de los ingresos, reclutas a mitad de ritmo y la base deja de curar.
- **Convoy**: tres camiones y una escolta (dos con el Puesto de control). Cada camión repone un 34 % y 130 suministros. Uno destruido deja parte de su carga en cajas.
- **Bandidos**: tres campamentos con torres. Emboscan convoyes, asaltan la base cada 2–3 minutos y también luchan contra los zombis. Eliminar a los defensores y quedarse 5 segundos dentro arrasa el campamento para siempre.

## Técnica

- El suelo se pinta por zonas de 128 m alrededor de la cámara; las lejanas usan una textura general. El decorado solo se envía a la GPU cerca de la vista.
- El campo de flujo se calcula repartido entre fotogramas y los enemigos fuera de cámara se simulan a saltos.
- Los materiales de Blender se hornean (color, suciedad y oclusión) en un atlas por grupo; la luz del sol y las sombras son en tiempo real.
- Los personajes se exportan con esqueleto en textura: cientos de zombis en una llamada de dibujo por tipo. El movimiento se explica en [su propia sección](#movimiento).
- Oclusión ambiental a media resolución calculada con la profundidad, relieve del suelo a partir de su textura, brillo en metal, cristal, nieve y sangre, sombras de nubes y un filtro de nitidez con límite. El humo sube el canal alfa por encima de 1 para que ni la oclusión ni los reflejos se vean a través de él. En calidad baja se desactiva la oclusión.
- Las explosiones salen de una simulación de fluidos propia (`tools/fluidos`): empuje del aire caliente, remolinos y chorros de tierra balísticos. Cada fotograma guarda cuánta luz de cielo y de sol recibe el humo, su temperatura y su movimiento, no un color fijo. El juego lo ilumina con el sol de ese momento y ese bioma, así que el mismo hongo sirve de día, de noche, en la nieve y en la arena.
- Entre dos fotogramas la imagen se deforma siguiendo la velocidad del humo. Con 48 fotogramas se cubren 15 segundos sin saltos.
- La sombra del hongo en el suelo es la que calcula la simulación, con su forma y su altura en cada instante.
- La onda de choque es una media esfera en pantalla que desvía lo que hay detrás y condensa vapor en el borde.
- Las estelas de misiles y cohetes son cintas continuas, no nubes sueltas.
- La horda se mueve con un campo de flujo compartido; las escuadras, con A*.

## Rendimiento

El coste estaba en dibujar lo que no se ve y en hacer trabajo de golpe. Cuatro ideas:

- **Dibujar solo lo que cabe.** La cámara isométrica ve un rectángulo del suelo; cada edificio, mata, coche, soldado e infectado se comprueba contra ese rectángulo, contando su altura y la sombra que entra desde fuera (`Stage.cabe`). El suelo también se pinta por zonas visibles.
- **Mallas ligeras.** `tools/lod.cjs` prepara dos versiones simplificadas de cada modelo. Se elige según lo que ocupa en pantalla, y las sombras usan siempre una ligera.
- **Repartir el trabajo.** Las texturas y los sombreadores se preparan durante la carga. Los mapas de camino no se rehacen si nada ha cambiado, y una orden a un sitio cerrado tiene un tope de búsqueda.
- **Calidad automática.** `src/engine/ritmo.js` mide cada dos segundos y sube o baja un peldaño de siete. Si bajar no ayuda, lo deshace: el límite es el procesador, no la tarjeta. Tras una bajada espera cada vez más antes de volver a subir, para no estar cambiando.

Medido contra la 3.8 en la misma escena:

| | Antes | Ahora |
| --- | --- | --- |
| Triángulos por fotograma, base | 6,2 M | 1,0 M |
| Triángulos por fotograma, ciudad | 13,5 M | 0,9 M |
| Procesador por fotograma, horda | 10,4 ms | 6,8 ms |
| Peor tirón al empezar | 382 ms | 81 ms |
| Peor tirón con la horda | 725 ms | 117 ms |

`tests/ritmo.cjs` comprueba el recorte, los peldaños y que la calidad no oscile.

## Movimiento

Antes, andar era una suma de ondas: todos los infectados compartían el mismo vaivén y los pies patinaban. Ahora el movimiento sale de personas reales y de física.

- **Captura de movimiento**: los ciclos de andar, trotar, correr, girarse y levantarse parten de tomas de la base de datos de la Universidad Carnegie Mellon, llevadas al esqueleto del juego. A los infectados se les cambia el estilo: brazos caídos o tendidos, un hombro hundido, una pierna que se arrastra.
- **Caídas con física**: cada muerte y cada derribo es un cuerpo articulado que cae en una simulación, empujado por delante, por detrás, de lado o por una explosión. El juego elige la que corresponde a la dirección del impacto.
- **Gestos propios**: apuntar, disparar, recargar, lanzar, curar o arrastrar a un herido se describen con posturas clave unidas por muelles, y las manos van siempre al arma.
- **Pies en el suelo**: el paso avanza con los metros que recorre el personaje, no con el reloj, y la marcha se elige por la velocidad real. Si alguien frena, primero pasa del trote al paso.
- **Peso**: al girar y al acelerar el cuerpo se inclina, el tronco gira antes que las piernas, un impacto dobla el torso por donde entra y el retroceso sube por el brazo. Se calcula en la tarjeta gráfica: mil infectados cuestan algo más de un milisegundo de procesador.
- **Variedad**: hay varias versiones de cada movimiento y cada individuo tiene la suya, con su ritmo.
- **Cooperativo**: la simulación solo sabe qué hace cada uno y cuánto falta para que acabe. Todo lo anterior es dibujo, así que no puede descuadrar una partida.

Los movimientos se rehacen sin Blender:

```bash
pip install numpy scipy mujoco
```

```bash
python tools/movimiento/anima.py
```

| Archivo de `tools/movimiento` | Qué hace |
|---|---|
| `huesos.py` | Esqueleto, cinemática y formato de `assets/*.bin` |
| `extrae.py`, `cmu.npz` | Tramos elegidos de la captura, ya recortados |
| `captura.py`, `estilo.py` | Llevarlos al esqueleto, cerrar el ciclo, fijar los pies y darles carácter |
| `caidas.py` | Caídas y muertes con física |
| `clips.py`, `tropa.py` | Lista de movimientos de infectados, tropa, trabajadores y supervivientes |
| `anima.py` | Los calcula y los guarda en cada personaje |

`tools/blender/ropa.py` solo hace el cuerpo vestido. Si cambian sus huesos o dónde agarra el arma, después hay que ejecutar `anima.py` con ese personaje; si no, conserva los movimientos que tenía. En el juego lo dibuja `src/engine/mueve.js`.

## Caras

- **Personas, no muñecos**: 29 cabezas (15 de humanos, 14 de infectados) generadas con `tools/blender/caras.py`. Cambian edad, rasgos, nariz, mandíbula, barba, canas, ojos y peinado. Los infectados tienen además pómulos hundidos, heridas, venas, sangre seca, ojos velados y la boca abierta.
- **Siempre la misma**: la cara sale de la semilla de cada individuo, así que un soldado conserva la suya toda la partida y en el cooperativo todos ven la misma.
- **Dos cabezas**: la malla del cuerpo lleva una sencilla con el color pintado en los vértices, que basta de lejos y es la que hace sombra. Cuando ocupa más de unos 22 píxeles la sustituye la buena, con su lámina de piel y el pelo en mechones.
- **Un tope**: como mucho 40 rostros buenos a la vez en calidad alta, 20 en media y 8 en baja. Si hay más, se exige que estén más cerca.
- **Cráneo común**: todas comparten la forma del cráneo y el arranque del cuello. Por eso sirven los mismos cascos y peinados, y los pañuelos y las gafas se cortan sobre el contorno mayor.
- **Vida**: parpadean, los ojos saltan de un punto a otro, aprietan los párpados al disparar y mueven la boca cuando hablan por radio. La luz tiñe de rojo el borde de la sombra, como en la piel de verdad.

## Cuerpos y ropa

- **Dos cuerpos por persona**: uno ligero, de unos 2.500 triángulos con el color pintado en los vértices, para la multitud, y otro de hasta 12.000 con su lámina de tela para quien está cerca de la cámara. Comparten huesos y movimientos, así que el cambio no se nota.
- **Ocho familias**: tropa, refugio, supervivientes, bandidos y cuatro de infectados. Cada familia comparte una sola lámina, que se baja la primera vez que hace falta.
- **Un tope**: 90 cuerpos detallados a la vez en calidad alta, 36 en media y 8 en baja. Si hay más, se exige que estén más cerca.
- **Variedad sin gastar más**: el infectado común tiene seis atuendos y la infectada cuatro. Lo decide la semilla de cada uno, igual que el rostro, y se mantiene al morir o al perder un brazo.
- **La ropa cuenta algo**: roturas en codos y rodillas, barro que sube desde las botas, sangre que cae desde la boca. La mugre y las manchas cambian además en cada individuo, sin gastar láminas nuevas.
- **La misma piel**: manos, cuello y brazos toman el tono de la cara que le ha tocado a cada uno.
- **El arma manda sobre las manos**: cada modelo dice dónde se agarra y qué grosor tiene, y de ahí salen los dedos y la postura al apuntar.

## Armas

Lo que hace creíble un disparo es que no haya dos iguales y que todo salga del mismo sitio en el mismo instante.

**Sonido** (`audio.js`, `tiro()`):

- Cada arma tiene de 2 a 4 tomas de cerca y hasta 3 de lejos. Se elige una al azar sin repetir la anterior y se varía el tono un 4,5 %.
- La mezcla entre las dos capas depende de la distancia a la cámara, contando también la altura. Por encima, un filtro quita agudos: 21 kHz a 20 m, unos 9 kHz a 60 m.
- El sonido llega a 343 m/s. Un tanque a 200 m se ve antes de oírse.
- Dos ecos por convolución, calculados al arrancar: campo (tarda y es difuso) y calle (rebotes a partir de 18 ms). Cada bioma los mezcla a su manera; nieve y selva casi no devuelven nada.
- Nueve disparos a la vez por tipo de arma y 80 voces en total. Al pasarse, se callan los más viejos, y cada disparo nuevo baja la cola de los anteriores para que una batalla no suene a ruido continuo.
- Las tomas a media distancia traen dos golpes: primero el chasquido supersónico y después la detonación. Solo lo conservan los tiradores, las escopetas y la pistola; en ráfaga, el doble golpe ensucia.

**Fogonazo** (`tools/fluidos/fogonazo.py`): simula el chorro de gas que sale de la boca y suma la luz de toda la exposición, que es lo que recoge una cámara. Por eso se ven lenguas y vetas y no una bola. Hay cinco salidas: apagallamas, boca libre, pesada, freno de boca y cañón.

**Balas** (`disparo.js`): solo dibujo. La partida decide el resultado antes y el cooperativo no se entera. La punta del cañón se busca en la malla del soldado y en la torreta. El polvo, las chispas y la probabilidad de rebote dependen de lo que toca la bala.

## Partida rápida

Para quien quiere disparar sin aprender nada antes. Usa el mismo mundo, los mismos modelos y las mismas explosiones que Horda, y le quita todo lo demás: ni obras, ni minas, ni laboratorio, ni convoyes, ni munición, ni niebla, ni noche. Las reglas están en `src/game/rapida.js` y se ponen encima de la partida solo en este modo; los otros no pasan por ahí.

- **Una moneda**: dinero. Entra solo, por infectado abatido y al acabar cada horda.
- **Seis tropas, tres ataques y una bomba nuclear** en botones grandes con dibujo. El Humvee se abre en la horda 3, la bomba en la 4, el tanque en la 5 y el helicóptero en la 7.
- **La tropa se coloca sola** en arco, de cara al lado por el que llega la horda, que se anuncia con galones rojos y una calavera. Quien quiera moverla lo hace con dos clics, y su orden vale hasta la horda siguiente.
- **Los ataques propios no hieren a los tuyos** ni tiran sus muros. La bomba nuclear, sí.
- **Una de tres cartas** entre horda y horda: dibujo, número y dos o tres palabras.
- **Diez hordas en unos diez minutos**: de 172 a más de 1.300 infectados en el nivel 1. Desde la tercera llegan por dos lados y desde la séptima, por tres. Está hecho para perder la primera vez: los bots que ganaban siempre con la 5.0 ahora caen entre la sexta y la décima. Se puede adelantar la siguiente y cobrar por ello.
- **Dificultad que se ajusta sola**: cada victoria abre un nivel con más infectados y más duros; cada derrota afloja un 10 % el intento siguiente, hasta un 20 %.

## Tu ciudad

Lo que más cuentan quienes juegan a esto es que defendieron su calle. El mapa es de [OpenStreetMap](https://www.openstreetmap.org/copyright): `osm.js` pide 400 metros alrededor del punto y se queda con calles, edificios, parques y agua; `barrio.js` los levanta con nuestras piezas, girados como estén. No se copian fachadas ni nombres de negocios. Las reglas son las de Partida rápida, así que no hay nada nuevo que aprender.

Solo se pregunta fuera cuando alguien pulsa Buscar, y la pantalla lo dice antes. Lo encontrado se guarda y no se vuelve a pedir.

## Montevideo

Una ciudad entera no cabe en una partida: ni la memoria la aguanta ni nadie la defiende a la vez. Por eso se juega por barrios, que además es como la gente piensa su ciudad. El mapa son los 62 barrios oficiales. Cada uno se juega en un cuadrado de 1,2 km de lado, el más edificado y con más sitios notables del barrio, y más allá del límite la ciudad sigue en penumbra.

- **Atacar en lugar de aguantar**: el objetivo son los nidos, de los que salen las hordas. Cada nido que cae cierra el camino por el que llegaban, así que ir ganando se nota.
- **La plaga responde**: cada pocos días señala un barrio tuyo y da tres de margen. Se puede defender en persona o pagar una guardia, que cuesta fondos pero no un día.
- **Lo ganado se queda**: tropa veterana, siete mejoras y los premios de los barrios con estrella. Perder un barrio no borra nada de eso.
- **El tiempo depende del día y del barrio**, y se ve antes de entrar: se puede dejar un barrio para otro día o entrar de noche a propósito.

Los edificios se levantan con la planta y la altura reales y fachadas propias según altura, época y uso; las azoteas llevan la foto aérea. Doce edificios emblemáticos están modelados aparte. Los datos se preparan con `tools/ciudad` y viajan con el juego: no se consulta nada fuera. Las fuentes y sus licencias están en [`CREDITOS.md`](CREDITOS.md).

## Modo tren

Código en `src/game/tren.js` (viaje, estaciones y combate), `eventos_tren.js` (problemas), `vagones.js` (catálogo), `via.js` (trazado) y `src/ui/modo_tren.js` (pantalla). Modelos en `tools/blender/tren.py`, miniaturas con `tools/fotos_tren.cjs`.

- **La vía es una curva cerrada** que pasa por los cinco biomas. Todo lo que va en el tren guarda solo su distancia a lo largo de ella; la posición y el giro salen de ahí, así que el tren no puede descarrilar ni estorbarse con la navegación.
- **Cada vagón es una escuadra más** para el resto del juego: recibe mordiscos, balas y explosiones con las mismas reglas que un vehículo. La tropa a bordo es una guarnición.
- **El campo de flujo de los infectados sale de los vagones** y de la gente que esté fuera, no de una base.
- **Un problema es una lista de pasos** (traer, reparar, despejar, aguantar, rescatar, decidir…) con su causa, su lugar, su pieza y a veces una complicación. Son 53, y las combinaciones pasan de 36.000. No se repite uno reciente, y solo salen los que tienen sentido: no hay plaga en los cultivos sin laboratorio de comida ni hielo en el desierto.
- **Nadie va solo a pelear.** Al enviar un equipo a un nido, una banda o un sitio que defender, lo acompaña la mitad de la tropa libre. Sin eso, una escuadra sola podía pasar minutos sin acabar con un nido.
- **Se guarda en el andén**, al salir de una estación. Cargar en plena marcha obligaría a guardar infectados trepando y problemas a medias; volver a la última parada es más simple y nunca deja una partida perdida.
- **La locomotora va delante y sola**: en difícil llegan más infectados y además muerden más fuerte, y las dos cosas juntas la tumbaban en medio minuto. Ahora ese segundo aumento es menor para ella y el maquinista avisa cuando le queda un tercio.
- **Equilibrio**: `tests/tren_bot.js` conduce, compra y resuelve problemas tardando ocho segundos en reaccionar. `node tests/tren.cjs` repasa el modo entero y `node tests/tren_sucesos.cjs` cada problema.

## En el frente

Código en `src/game/piloto.js` (derribos, piloto y pasada de caza), `volante.js` y `src/ui/volante.js` (conducir), `escotilla.js`, `trinchera.js` y `excava.js`. Pruebas en `tests/frente.cjs`.

- **El piloto es una escuadra de una persona** que no obedece hasta que alguien llega. Hace ruido y suelta oleadas pequeñas hacia él, así que el reloj lo ponen los infectados, no un contador.
- **El volante solo cambia quién decide la velocidad y el giro**: la física, la munición y los atropellos son los de siempre. En cooperativo viajan las teclas y el punto al que se apunta, como cualquier otra orden.
- **La trinchera enemiga es una lista de celdas en orden.** El asalto avanza un número por ella; un tramo está limpio cuando no queda nadie cerca de ese número. Si algo la frena más de tres segundos y medio, sigue igualmente, y si la escuadra cae entra otra de las que cubrían.
- **Los infectados la recorren** porque andar por dentro les sale más barato que cruzar a campo abierto bajo el fuego.

## Música por capas

`tools/audio/musica.py` escribe una partitura de 24 compases en re menor y la toca con muestras de orquesta CC0. Salen cinco archivos de la misma duración exacta que arrancan a la vez: base (cuerda grave y piano), tema (trompa y arpa), pulso (chelos y un latido), asalto (tambores y violines) y metales. `audio.js` solo mueve cinco volúmenes según el peligro, así que nunca hay un corte ni un cambio de pista.

- **Calla del todo** en los siete segundos antes de que asome la horda y mientras una escuadra se acerca a una trinchera. Al romperse el silencio entra un golpe de tambores.
- **El tema solo suena** en el menú y, en calma, una vuelta de cada tres.
- Cada archivo repite el final delante y el principio detrás: el bucle se corta por dentro y el relleno que añade el MP3 no se oye.

## Contagio

Una casa que cae hace más grande el problema, y por eso el aviso es largo: quince segundos en Tu ciudad y veintiséis en Horda, donde las distancias son mayores. Con guardia en la puerta el tiempo vuelve atrás. La mitad de los convertidos va a la casa habitada más cercana; el resto, a por la base. Los brutos no entran.

## Derrota explicada

Perder sin saber por qué es lo que hace dejar un juego de hordas. `memoria.js` graba las posiciones diez veces por segundo cuando la base baja del 60 %, y al caer se ven los últimos segundos con el camino por el que entraron. Después, una sola causa y un solo consejo. Se reintenta desde la misma horda con la base al 60 % como poco; si se pierde dos veces en el mismo sitio, la copia retrocede una horda.

## Batalla libre

Sin base, dinero ni órdenes: solo mirar. Los retos están medidos para que no gane siempre el mismo bando, y al acabar se puede doblar al que ha perdido.

## Tutorial de imágenes

Escenas de cinco segundos, grabadas del propio juego con ratón y teclas de verdad. Debajo, el gesto (el botón del ratón encendido o la tecla) y como mucho cuatro palabras, que también se dicen en voz alta. No hay párrafos.

- **Al estrenar el juego** salen seis: elegir, mover, capturar, pedir refuerzos, lanzar el misil y aguantar la horda. Cooperativo tiene las suyas la primera vez que se entra.
- **«Cómo se juega»**, en el menú, las reúne todas en nueve temas (`src/ui/tutorial.js`): una tarjeta con imagen por tema, y una marca verde en los ya vistos. Son 39 escenas.
- **En plena partida**, la primera vez que se puede hacer algo, una tarjeta pequeña lo enseña en vídeo (`src/ui/leccion.js`). Cada lección tiene su condición: abrir la pestaña Fortificar, ver una boca de túnel, quedarse sin reservas, tener una herida abierta. Sale una cada vez, dura trece segundos, espera otros cuarenta hasta la siguiente, no para la partida y no se repite. Lo ya visto en el menú no vuelve a salir.

Dentro de la partida, cada paso de la guía (`src/ui/guia.js`) es un dibujo, dos a cuatro palabras y una flecha sobre el sitio o el botón exacto. Se cumple jugando, no pulsando «siguiente».

## Modo película

La cámara del juego es ortográfica; la de cine es una de perspectiva aparte (`src/engine/libre.js`) que comparte escena. Cada plano es una función que, con un protagonista y un tiempo, dice dónde está la cámara, a dónde mira y con qué objetivo. El director mira lo que ocurre (disparos, choques, explosiones, huidas), elige protagonista y plano, comprueba que nada tape la vista y corta.

La versión anterior tenía veinte planos a mano, visores y mesa de montaje. Nadie necesitaba tantos botones: ahora rueda solo y quedan tres.

## Física

Se investigó qué usa *Death Stranding*. Su motor, [Decima](https://en.wikipedia.org/wiki/Decima_(game_engine)), es de Guerrilla y no es público. Lo que sí es libre (MIT) es [Jolt Physics](https://github.com/jrouwe/JoltPhysics), el motor de física que, según su autor, usan *Horizon Forbidden West* y *Death Stranding 2*. Es el que lleva el juego.

- **Cuerpos**: al morir, cada personaje pasa de su animación a trece piezas articuladas con el impulso que traía. Chocan con casas, muros, coches y entre sí, y se duermen al quedar quietos. Hay un tope según la calidad; al pasarlo, los más viejos se quedan como están.
- **Objetos**: miembros, cascotes, barriles, cajas, coches y torretas salen despedidos con su peso.
- **Vehículos**: la suspensión cabecea al frenar, se inclina al girar y acusa el cañonazo.
- **Solo es imagen**: quién muere, cuándo y qué queda bloqueado lo decide la simulación, igual en todos los ordenadores. La física no le devuelve nada.

## Materia de cerca

Los atlas dan el dibujo de cada modelo, pero de cerca se quedan borrosos. `grano.js` añade encima doce materias fotografiadas (yeso, hormigón, pintura, óxido, roca, tela, arena, nieve, bosque, asfalto, corteza y madera), con relieve, tono y brillo, proyectadas por los tres lados para que no se estiren. Se desvanecen cuando un píxel abarca más de unos centímetros, así que de lejos no cuestan. En calidad baja no se usan.

## Luz física

- **De qué está hecho cada punto.** `tools/blender/pbr.py` vuelve a montar cada modelo y hornea, sobre el mismo atlas, relieve, rugosidad y materia (pintura, metal o algo que da luz). Son cuatro láminas en gris por archivo, en `assets/pbr/`. Se bajan con el menú ya abierto; en calidad media, a la mitad.
- **Un solo sombreado.** `relief.js` amplía el material de three con brillo GGX, reflejo de Fresnel y conservación aproximada de la energía. Los materiales antiguos, que solo decían «brillo» y «concentración», se traducen a rugosidad.
- **El cielo es el espejo.** `luz.js` guarda en un sitio el color del horizonte, del cenit y del sol; todo lo que refleja lo calcula con la misma función, con las nubes incluidas.
- **Humedad.** Llover empapa en medio minuto y secarse cuesta un par. Con la humedad se oscurece lo poroso, brilla lo mojado y se llenan charcos cuyo sitio sale de una mancha fija del mundo. En la nieve y el desierto no hay.
- **Reflejos de la escena.** El alfa de la imagen dice cuánto refleja cada punto (la calle deja casi cero, que significa «mira tú si aquí hay charco»). `post.js` lanza un rayo por la profundidad y suma la diferencia con el cielo que el material ya había puesto. Vista desde arriba el agua reflejaría muy poco, así que se exagera a propósito.
- **Brillo.** La imagen se reduce hasta seis veces y se amplía sumando. Las bombillas son puntos con halo en el sitio de la lámpara, y se tapan si hay algo delante.
- **Luz en el aire.** Se avanza por el aire preguntando al mapa de sombras del sol y, de noche, al de luces. Con la cámara normal solo se enseña la diferencia entre aire al sol y aire en sombra, para que la imagen no pierda contraste.
- **Color.** Curva de película ACES y, encima, una gradación por bioma que se mezcla con la de la noche y la del ocaso. El jugador elige cuánto se nota.

## Conversaciones por radio

Quien habla y de qué depende de lo que pasa: una charla empieza por un hecho (una baja, un nido, la noche, un silencio largo) y las réplicas las dan unidades que existen en ese momento. Lo urgente interrumpe. En calma hay una cada 16 a 50 segundos, para que acompañe sin agobiar. Una transmisión (`src/engine/canal.js`) funciona como una de verdad:

- **Se pulsa, se habla y se suelta.** El pulsador, el siseo y las ráfagas son grabaciones de radios reales. No hay pitidos de relleno.
- **Cada aparato suena distinto**: el puesto de mando, el casco del piloto, la cabina de un camión, el walkie de la tropa o la emisora robada de los bandidos cambian los graves, los agudos y la saturación.
- **Se oye dónde está quien habla**: rotores detrás del piloto, el motor en la cabina, viento o eco de túnel. Los disparos y gruñidos que tenga cerca entran por su micrófono.
- **La señal cuenta.** Empeora con la distancia a la base, la tormenta, la aurora y los túneles, y mejora al tomar la Antena de radio. Con mala señal la voz se hunde en el ruido y se pierden sílabas.
- **Un estallido o un rayo cerca tapan la voz un instante.** Si cae quien está hablando, su frase se corta a medias.
- **Se ve.** El recuadro dibuja la onda de la voz real y enciende las palabras a su ritmo. En el campo, quien habla se lleva la mano a la radio y mueve la boca con su voz, y se marca su sitio en el terreno y en el minimapa.

## Sonido y movimiento van juntos

- Los instantes salen de las propias animaciones (`src/engine/contacto.js`): cuándo pisa cada pie, cuándo llega el cuerpo al suelo, cuándo da el pico en la roca y cuándo entra el cargador. Se miden al cargar, sin marcas a mano.
- Las pisadas (`tacto.js`) cambian con el terreno, la lluvia, el paso y el peso. Con la cámara lejos no se oyen.
- **El zarpazo hace daño cuando la mano alcanza**, entre 0,2 y 0,7 segundos después de empezar. Antes restaba vida al iniciar el gesto. Ese instante es igual en todos los ordenadores, así que el cooperativo no se desajusta.
- Primero se ve el rayo y luego llega el trueno; si se oyen cuervos, cruza una bandada; el gruñido abre la boca de quien gruñe.

## Ambiente

Cada zona tiene un fondo de día y otro de noche, grabados al aire libre, que se funden al cambiar de sitio o de hora (`ambiente.js`). Encima suenan detalles sueltos cada pocos segundos: un molino, lobos, una chapa, una sirena a lo lejos. La lluvia, la ventisca, el fuego y la horda son capas aparte. Todo se aparta un poco cuando alguien habla por radio.

## Instrucciones habladas

El tutorial, la guía, los modos y las tarjetas de «lo nuevo» dicen en voz alta la misma frase corta que enseñan. Solo suena la última que toca, nunca pisan un aviso importante de la radio y se apagan en Ajustes.

## Vecinos infectados

La ciudad tiene más de diez mil vecinos, muchos más de los que se pueden simular. Cada uno es una fórmula: su sitio en un momento dado sale de su número y del reloj, así que solo cuesta dibujarlo. Cuando alguien se acerca o hace ruido se convierten en infectados de verdad, y si los pierden de vista vuelven a su ronda. De lejos se dibujan con mallas mucho más ligeras.

## Bomba nuclear y zonas contaminadas

El hongo es una simulación de humo en tres dimensiones (`tools/fluidos/efectos.py nuke`): una bola de fuego que sube, un anillo de aire que gira alrededor del sombrero y lo abre, y un tallo que chupa el polvo del suelo. Se dibujan 36 momentos de los primeros ocho segundos y el juego los pasa a cámara lenta, inventando los intermedios. Solo se descarga cuando alguien prepara la bomba.

La onda no es un dibujo: `src/game/nuclear.js` lleva su radio y cada cosa recibe el golpe cuando la alcanza. A menos de 40 m no queda nada; hasta 122 m tumba infectados, hiere tropa y daña edificios. Los derrumbes se reparten en el tiempo para no atascar el ordenador.

| Zona | Tropa | Infectado que la cruza |
| --- | --- | --- |
| Radiactiva | 15 de vida por segundo | 45 % más de vida |
| Tóxica | 8 de vida por segundo | 25 % más de vida |

Para la tropa, cruzar una zona cuesta mucho más que rodearla, así que la esquiva sin que se lo digan. Las tóxicas crecen un metro por horda y nunca llegan a la base.

## Calles llenas

Los vecinos infectados siguen recorriendo su calle. Son miles y cuestan muy poco, porque su sitio es una función del reloj (`src/game/gentio.js`): solo se vuelven infectados de verdad, con vida y hambre, cuando hay alguien cerca o les cae algo encima. En un barrio real se reparten según lo ancha que es cada calle, con corrillos en los cruces, y hay el triple alrededor de la base, que es donde se mira.

## Cuerpos que ocupan sitio

Cada vehículo tiene un casco (medio ancho, cola y morro). Dos cascos que se tocan se separan; el que llega frena y se abre a su derecha. La tropa sale por el costado más cercano. Antes de esto, en una marcha con doce unidades el 18 % de los soldados estaba dentro de un vehículo y el 30 % de los vehículos, encajado con otro; ahora, en torno al 1 % y ninguno.

## Conducción

Un vehículo ve su ruta entera, no solo el siguiente punto (`src/game/conduce.js`). Frena antes de la curva, la toma con el radio que dan sus ruedas (con cadenas se gira en el sitio) y, si no cabe, da marcha atrás y maniobra. El casco completo se comprueba contra las paredes en cada paso. La ruta de los vehículos se busca con más margen que la de la tropa, y si el destino está pegado a un edificio, paran al lado.

En una marcha larga por la ciudad, comparado con la 3.8: de 101 vueltas enteras de más a 7; del 16 % del tiempo rozando un edificio al 2 %; y dentro de una pared, del 8,9 % al 1,4 %. `tests/conduce.cjs` lo repite.

## Modos

Partida rápida, Historia y Horda comparten mundo, motor e infectados, pero no reglas ni partida guardada. Partida rápida es de diez minutos y sin lectura; Horda es de ejército y base; Historia lleva guion. Separarlos en el menú evita que quien quiere una cosa tenga que aprender las otras.

## Erosión

Cada edificio tiene su edad, que sale de la del mundo, del bioma y de un poco de azar propio. Primero cambia la piel (manchas, grietas, hierba), después suelta piezas y al final avisa: cruje, echa polvo y unos segundos más tarde cae con el mismo sistema de derrumbe que usan las bombas. El aviso es obligado: perder un refugio tiene que poder evitarse. Lo que alguien cuida (tu base, los sectores tomados, una casa tapiada) no se cae solo.

## Cooperativo

- **Simulación idéntica**: todos los ordenadores calculan la partida entera, paso a paso, con la misma semilla. Por la red solo viajan las órdenes. Con mil infectados en pantalla, enviar posiciones no cabría en una conexión doméstica; las órdenes ocupan casi nada.
- **Turnos**: el anfitrión reúne lo que pide cada uno en turnos de 1/15 s y los reparte. Si alguien se retrasa, los demás frenan un poco antes que cortar.
- **Que dé lo mismo en todos**: seno, coseno y compañía varían entre navegadores, así que el juego lleva los suyos (`src/engine/mates.js`). Los sorteos de la simulación y los del dibujo van por separado, y nada de la simulación mira la cámara, la calidad ni el reloj.
- **Red de seguridad**: cada 4 segundos se comparan huellas de la partida. Si una no cuadra, todos recargan la copia del anfitrión.
- **Suavidad**: el dibujo se interpola entre pasos.
- **Todo es de todos**: base, dinero y tropas. Cualquiera puede dar órdenes a cualquier escuadra; manda la última orden y el color de cada jugador rodea lo que tiene elegido, para no quitárselo sin querer. Cada jugador de más suma un 35 % de horda y un 30 % de ingresos.
- **Sin pausa**: las mejoras se ofrecen sin parar el juego y vale la primera que elija alguien.

## Fuentes consultadas

- Física: [Jolt Physics](https://github.com/jrouwe/JoltPhysics) (MIT) y su versión para navegador, [JoltPhysics.js](https://jrouwe.github.io/JoltPhysics.js/); la [charla de Guerrilla](https://www.guerrilla-games.com/read/architecting-jolt-physics-for-horizon-forbidden-west) sobre cómo lo montaron; el motor de *Death Stranding*, [Decima](https://en.wikipedia.org/wiki/Decima_(game_engine)), no es público.
- Tela: [cómo se hizo la de *Alan Wake*](https://www.gamedeveloper.com/programming/the-secrets-of-cloth-simulation-in-i-alan-wake-i-) y [un repaso de las soluciones actuales](https://80.lv/articles/cloth-simulation-for-games-difficulties-and-current-solutions).
- Materia de cerca: [proyección por tres lados con relieve](https://80.lv/articles/ue5-triplanar-deep-dive-from-worldalignedtexture-to-high-quality-normals-part-1) y [cómo mezclar bien las tres](https://medium.com/@jasonbooth_86226/improved-triplanar-projections-b990a49637f9); [materiales escaneados del natural](https://80.lv/articles/photogrammetry-in-environment-design) para edificios, con manchas y desperfectos encima.
- Movimiento: los datos de este proyecto proceden de [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu/). La base de datos se creó con fondos de la NSF (EIA-0196217). Según [dm_control](https://github.com/google-deepmind/dm_control), de donde sale la versión usada aquí, se puede copiar, modificar y redistribuir sin pedir permiso ([condiciones originales](http://mocap.cs.cmu.edu/faqs.php)). Las caídas se simulan con [MuJoCo](https://mujoco.org/).
- Caras: malla, formas, pieles, ojos, dientes y peinados de partida de [MakeHuman](https://static.makehumancommunity.org/about/license.html) y su [paquete de recursos](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), con licencia CC0. Del complemento [MPFB](https://extensions.blender.org/add-ons/mpfb/) se usan solo esos datos, no su código.
- Cuerpos, uniformes y ropa: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), con licencia MIT. De ahí salen las personas vestidas; el camuflaje, el equipo, el desgaste y las heridas se añaden en `tools/blender/ropa.py` y `telas.py`.
- Armas y herramientas de mano: dieciséis modelos de [Sketchfab](https://sketchfab.com/) con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). La lista, con cada autor y su enlace, está en `docs/CREDITOS.md`.
- El bruto: [GORETHAX // The Chainbound Devourer](https://sketchfab.com/3d-models/none-eb3b33890c1a49e48518ff5728de2c39), de "6" (Atahan3D), con licencia CC BY 4.0. Lo prepara `tools/blender/monstruos.py`: simplifica la malla, cuece sus texturas y le reparte los huesos del juego. Otras seis criaturas esperan terminadas en `reserva/monstruos/`.
- Movimiento de lado, hacia atrás, agachado y andares de infectado: [100STYLE](https://ianxmason.github.io/100style/), de Ian Mason, Sebastian Starke y Taku Komura, con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). De sus tomas salen los bucles de `tools/movimiento/estilos.npz`.
- Posiciones y trincheras: [Rethinking Survivability](https://home.army.mil/wood/contact/publications/engr_mag/Rethinking-Survivability), FM 5-103 capítulos [3](https://www.globalsecurity.org/military/library/policy/army/fm/5-103/CH3.HTM) y [5](https://www.globalsecurity.org/military/library/policy/army/fm/5-103/CH5.HTM), [AFH 10-222 v14](https://www.wbdg.org/FFC/AF/AFH/afh10_222_v14.pdf), [TC 3-21.75](https://irp.fas.org/doddir/army/tc3-21-75.pdf), [curso EN0065](https://www.globalsecurity.org/military/library/policy/army/accp/en0065/le2.htm), [posición de combate defensiva](https://en.wikipedia.org/wiki/Defensive_fighting_position) y [manual de trincheras de 1917](https://gutenberg.org/files/61330/old/61330-h/61330-h.htm).
- Ametralladoras: [curso IN0201](https://www.globalsecurity.org/military/library/policy/army/accp/in0201/ch2e.htm), [dirección principal de fuego](https://engineeringtraining.tpub.com/14235/Machine-Gun-Principal-Direction-Of-Fire-61.html), [empleo de ametralladoras, USMC](https://www.trngcmd.marines.mil/Portals/207/Docs/TBS/B3N4478%20Machine%20Gun%20Employment.pdf) y [fuego final de protección](https://en.wikipedia.org/wiki/Final_protective_fire).
- Alambradas: FM 90-7 [apéndice sobre obstáculos](https://www.globalsecurity.org/military/library/policy/army/fm/90-7/f907_10.htm) y [capítulo 9](https://www.globalsecurity.org/military/library/policy/army/fm/90-7/f907_9.htm), [construcción de concertina](https://armystudyguide.com/content/SMCT_CTT_Tasks/Skill_Levels_2_4/0521953066-sl3-direct-con.shtml), [valla normalizada](https://engineeringtraining.tpub.com/14234/Standard-Concertina-Fence-191.html), [consideraciones básicas](https://engineeringtraining.tpub.com/14234/Basic-Considerations-198.html) y [cargas de clase IV](https://www.army.mil/article/283084/the_defensive_lynchpin_unveiling_vital_role_of_class_iv_combat_configured_loads_in_large_scale_combat_operations).
- Llegada y base: FM 90-4 [apéndice E](https://www.globalsecurity.org/military/library/policy/army/fm/90-4/appe.htm) y [capítulo 4](https://www.globalsecurity.org/military/library/policy/army/fm/90-4/chap4.htm), [acciones al tomar tierra](https://unitedtaskforce.net/handbook/block/1003/ground-action-upon-landing), [procedimientos tácticos](https://www.shu.edu/documents/Pirate-BN-ROTC-Tactical-Standing-Operating-Procedures.pdf), [ingenieros levantan un puesto avanzado](https://www.dvidshub.net/news/519839/engineers-establish-combat-outpost-southern-afghanistan) y [prioridades de trabajo](https://boisestate.edu/sps-militaryscience/wp-content/uploads/sites/123/2014/04/work.pdf).
- Logística: [FM 34-35, capítulo 5](https://irp.fas.org/doddir/army/fm34-35/Ch5.htm), [FM 4-0, capítulo 6](https://www.globalsecurity.org/military/library/policy/army/fm/4-0/chap6.htm), [FM 71-1, capítulo 7](https://www.globalsecurity.org/military/library/policy/army/fm/71-1/711-ch7f.htm) y [clases de abastecimiento](https://en.wikipedia.org/wiki/Classes_of_supply).
- Destrucción: [integridad estructural y colapso](https://app.studyraid.com/en/read/100671/4507948/implementing-structural-integrity-and-collapse), [demolición por vóxeles](https://80.lv/articles/this-real-time-voxel-building-demolition-is-so-satisfying/) y [física destructible](https://discussions.unity.com/t/want-to-recreate-teardown-destructable-voxel-physics/828648).
- Huellas: [nieve deformable en Batman: Arkham Origins](https://www.slideshare.net/colinbb/gdc2014-deformable-snow-rendering-in-batman-arkham-origins), [rastros en la nieve](https://www.kodeco.com/5760-creating-snow-trails-in-unreal-engine-4) y [nieve, arena y barro](https://forums.unrealengine.com/t/mythforge-games-snow-sand-mud-trails/2883614.md).
- Enemigos que se adaptan: [HP](https://www.hp.com/us-en/shop/tech-takes/adaptive-ai-in-games-explained), [Acer](https://blog.acer.com/en/discussion/1594/dynamic-difficulty-exploring-adaptive-ai-in-video-games) y [Computerworld](https://www.computerworld.com/article/1403541/game-developers-employ-ai-for-more-adaptive-play.html).
- Tácticas: [ATP 3-21.8](https://tamucc.edu/education/departments/rotc/files/atp_3-21.8.pdf), [ejercicios de combate](https://taskandpurpose.com/military-life/us-army-battle-drills/), [atención en combate](https://www.ncbi.nlm.nih.gov/books/NBK441967/), [combate urbano, FM 3-06.11](https://www.globalsecurity.org/military/library/policy/army/fm/3-06-11/ch3.htm) y [blindados con infantería, FM 3-21.71](https://www.globalsecurity.org/military/library/policy/army/fm/3-21-71/ch6.htm).
- Armas: [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) (CC0), [fogonazo](https://en.wikipedia.org/wiki/Muzzle_flash), [fogonazo primario, intermedio y secundario](https://navweaps.com/index_tech/tech-090.php) y [chasquido y detonación](https://arxiv.org/pdf/1410.6025).
- Interfaz: [resumen de la de Company of Heroes 3](https://community.companyofheroes.com/coh-franchise-home/company-of-heroes-3/forums/1-general-discussion/threads/1698-company-of-heroes-3-ux-ui-overview) y [consejos para interfaces de estrategia](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts).
- Wiki de Factorio: [contaminación](https://wiki.factorio.com/Pollution), [evolución](https://wiki.factorio.com/Evolution) y [enemigos](https://wiki.factorio.com/Enemies).
- [Análisis de Defilade en acceso anticipado](https://tryhardguides.com/defilade-early-access-review/) y [su avance](https://gamefo.cz/en/2026/12/06/defilade-rts-preview/): mando a distancia, artillería y sonido.
- [Vice sobre They Are Billions](https://www.vice.com/en/article/they-are-billions-isnt-about-zombies-its-about-wishful-thinking/): tensión de la horda.
- [Estudio sobre «juiciness»](https://arxiv.org/pdf/2011.09201) y [guía práctica](https://medium.com/@dvdfu/practical-juicing-for-game-devs-efe9b06c246b): respuesta exagerada a cada acción.
- [Foro de three.js sobre multitudes instanciadas](https://discourse.threejs.org/t/animated-instanced-skinned-meshes-gltf/41958) y [complemento VAT de Blender](https://extensions.blender.org/add-ons/vat/).
