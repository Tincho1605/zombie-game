# Horda Cero

Juego de zombis para ordenador con cámara isométrica: una partida rápida de diez minutos, tu propia ciudad con sus calles reales, una historia de doce misiones, un viaje en tren blindado por catorce estaciones, batallas a tu medida y una guerra contra hordas que aprenden de ti. Esta última se juega también en cooperativo, de 2 a 8 jugadores que comparten tropas. Un mundo abierto de 3 × 2,9 km con cinco biomas (nieve, selva, desierto, valle y ciudad) que envejece y se derrumba con el tiempo. Todos los modelos, animaciones y explosiones están hechos con Blender.

## Descargar

Las versiones para Windows, Mac y Linux están en [Descargas](https://github.com/tincho1605/zombie-game/releases/latest).

## Jugar desde el código

```bash
npm install
```

```bash
npm start
```

`npm start` abre la aplicación de escritorio. Para verlo en el navegador, `npm run web` y http://localhost:8080.

## Modos de juego

- **Partida rápida**: para jugar sin leer. La base ya está montada, solo hay dinero, seis tropas, tres ataques y una bomba nuclear, y todo se hace con el ratón. Diez hordas; entre una y otra eliges una de tres cartas. Cada victoria abre un nivel más difícil. En solitario.
- **Reto semanal**: una Partida rápida con dos reglas que cambian cada lunes, las mismas para todos, y un marcador. Solo se publica tu marca si escribes un apodo. El marcador vive en la memoria de la sala de encuentro: si se reinicia, se rehace con las marcas que cada jugador guarda en su ordenador.
- **Tu ciudad**: escribes un lugar del mundo y lo defiendes con las reglas de Partida rápida. Sus calles, casas, parques y ríos salen de [OpenStreetMap](https://www.openstreetmap.org/copyright). Catorce ciudades vienen listas y se juegan sin conexión; lo que busques se envía a OpenStreetMap y queda guardado en tu ordenador.
- **Montevideo**: una campaña por los 62 barrios reales de la ciudad. En cada uno hay que destruir los nidos; al liberarlo se abren los vecinos, y la plaga vuelve a por los que dejes sin guardia. La tropa y las mejoras pasan de un barrio a otro. Plantas, alturas, calles, árboles y farolas salen de los [datos abiertos de la Intendencia de Montevideo](https://ckan.montevideo.gub.uy). Sin conexión y en solitario.
- **Historia**: un prólogo narrado cuenta cómo empezó la plaga y cinco campañas llevan de la caída de la ciudad al lanzamiento del Aurora: *Zona Cero*, *Ciudad muerta*, *Bajo tierra*, *Hielo negro* y *Aurora*. Cada misión da hasta tres estrellas (objetivos, bajas y tiempo) y medallas para las mejoras permanentes. En solitario.
- **Modo tren**: un tren blindado recorre catorce estaciones por los cinco biomas. Se pelea en marcha y en cada parada, se resuelven averías a bordo y fuera, y con la chatarra ganada el tren crece hasta 22 vagones. En solitario. Más abajo, en [Modo tren](#modo-tren).
- **Batalla libre**: eliges soldados, ametralladoras, tanques o helicópteros contra infectados, corredores, brutos o bandidos, el sitio y la hora, y miras quién gana. Trae seis retos preparados.
- **Horda**: todo un ejército, tu base y el proyecto Aurora. En solitario o en cooperativo.

En cualquiera de ellos, **F2** abre el modo película, que también está en el menú.

Cada modo guarda su partida por separado, y las de cooperativo aparte de las tuyas. Partida rápida y Tu ciudad se guardan antes de cada horda, e Historia en cada objetivo. Si pierdes, ves los últimos segundos, por dónde entraron y por qué, y puedes reintentar desde esa misma horda.

La primera vez sale un tutorial de imágenes: seis escenas del propio juego en bucle, con el gesto del ratón y dos o tres palabras. Se salta cuando quieras y se repasa desde **Cómo se juega**, en el menú. Dentro de la partida, una flecha señala dónde pulsar.

## Idiomas

Español e inglés, en la portada o en **Ajustes > Idioma**. El juego se escribe en español y `src/ui/idioma.js` lo traduce al vuelo con el diccionario `assets/en.json`, donde `§` es un hueco para un número o un nombre. Las voces están solo en español; en inglés salen con subtítulos y se callan las instrucciones habladas.

## Modo tren

- **En marcha**, la tropa y las torretas disparan solas. Las hordas cortan la vía, los bandidos persiguen el tren y algunos infectados trepan. Tú eliges entre **Parar**, **Lento** y **Rápido**: más deprisa llegan menos, pero se gasta más combustible y los obstáculos se te echan encima.
- **En cada estación** hay un trabajo: tomarla, aguantar en ella, rescatar a los vecinos, destruir un nido o echar a los bandidos. Al liberarla ganas chatarra, comida y combustible, y se abre el taller.
- **Problemas**: 53 distintos, unos a bordo (motor, frenos, fuego, bombas, enfermos, polizones) y otros fuera (vía rota, minas, coches cruzados, barricadas, un avión caído). Se resuelven yendo a por la pieza, reparando, despejando, defendiendo el sitio, rescatando o decidiendo. Con sus causas, lugares, piezas y complicaciones salen más de 36.000 combinaciones. **Enviar equipo** manda a la escuadra que esté mejor situada; también puedes mandarla tú.
- **Taller**: 23 tipos de vagón con tres niveles cada uno (torretas, cocina, laboratorio de comida, taller, hospital, armería, grúa, mando, lanzallamas, drones, antiaéreo, cohetes…), cinco niveles de locomotora y diez blindajes, de la chapa vieja al titanio. Cuanto más pesa el tren, más locomotora necesita.
- Si cae la locomotora se acaba el viaje, pero puedes volver a la última estación. Con las catorce libres empieza otra vuelta, más difícil.

## Modo película

Rueda solo. Desde el menú se elige una escena (Zona Cero, Ciudad tomada, Noche en la base, Asalto, Frente del hielo, La selva o La huida) y con **F2** se rueda la partida que tengas en marcha. Un director busca lo más interesante, elige el plano y corta. Hay tres botones: **Otra cámara**, **Grabar** y **Salir**. Lo grabado se guarda como vídeo en tu ordenador.

## Cooperativo

- **Por internet**: quien crea la partida recibe un código de cinco letras y los demás entran con él. La primera conexión del día puede tardar hasta un minuto, mientras despierta la sala de encuentro.
- **En red local**: desde la aplicación de escritorio, sin internet. Los demás escriben la dirección que ve el anfitrión.
- La base, el dinero, las mejoras y las tropas son de todos: cualquiera puede mover cualquier escuadra. Lo que tiene elegido cada compañero se ve rodeado de su color. Las hordas crecen con cada jugador.
- Se puede entrar con la partida empezada. La partida se guarda en el ordenador del anfitrión.
- Intro abre el chat y Alt + clic señala un punto del mapa a los demás.

Todos necesitan la misma versión del juego.

## Empezar desde cero

La guerra abierta arranca sin base. Un **helicóptero**, un **camión** o un **barco** deja a tres fusileros, un minero y un técnico de laboratorio (también se puede elegir la base ya montada, que es lo que sale la primera vez, con las bandejas abriéndose horda a horda). Ellos mismos la levantan: cuantas más manos hay en una obra, antes acaba.

| Obra | Para qué |
|---|---|
| Puesto de mando | Lo primero y gratis; releva a la tienda provisional |
| Barracones, Taller, Helipuerto | Reclutar infantería, vehículos y aeronaves |
| Laboratorio, Fundición | Fabricar equipo y convertir mena en acero |
| Refugio, Puesto médico | Alojar civiles y curar |
| Polvorín, Depósito de combustible | Reponer munición y combustible; si los destruyen, estallan |
| Torre de vigilancia, Plataforma Aurora | Ver y disparar más lejos; montar el cohete |

## Objetivo de la guerra abierta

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
| Ciudad (este) | Edificios de varias plantas para apostar tropa y tiradores | Infectados y tiradores dentro de los edificios; calles estrechas |
| Valle (sur) | Más supervivientes y doble suministro por baja | Hordas un 40 % mayores |

## Arsenal

| Grupo | Qué hay |
|---|---|
| Infantería | Fusileros, ametralladora, médicos, zapadores, granaderos (M32), tiradores, lanzallamas, Javelin y operadores |
| Vehículos | Humvee, Stryker, Bradley (25 mm y TOW), Abrams (120 mm), HIMARS, Paladin (155 mm) y Dark Eagle |
| Aire | Black Hawk (lleva dos escuadras) y Apache (30 mm y cohetes Hydra) |
| Apoyo | Morteros, B-52, A-10, AC-130 y dron Reaper con misiles Hellfire |
| Defensas | Torreta de 12,7 mm, C-RAM (derriba cohetes y escombros en vuelo), Claymore y muralla |

Cada sector que capturas desbloquea parte de la lista.

### El misil

El Dark Eagle levanta el contenedor, un golpe de gas expulsa el misil, la tapa y la cofia caen, y el motor prende en el aire. La cámara lo sigue hasta el impacto y después vuelve a donde estabas:

- **Esc o clic**: volver enseguida. **WASD, rueda o minimapa**: quedarte donde estás.
- En **Pausa** se puede desactivar la cámara del misil y elegir destellos suaves.

## En el frente

- **Piloto derribado**: a veces un avión amigo cae cerca y el piloto salta en paracaídas. Enciende una bengala de humo naranja y los infectados van a por él. Si una escuadra o un vehículo lo recoge y llega vivo a la base, todos los apoyos aéreos quedan listos.
- **Derribos**: los aparatos dejan doble estela de humo, su sombra se cierra sobre el punto donde van a caer y revientan por fases. De un helicóptero puede salir alguien con vida.
- **Conducir tú**: elige un Humvee, un Stryker, un Bradley, un Abrams u otro vehículo de tierra y pulsa Intro. La cámara baja a su espalda.
- **Comandante en la escotilla**: asoma cuando hay calma y se mete dentro en cuanto hay jaleo.
- **Trincheras enemigas**: cada campamento tiene la suya. Al señalarla, una escuadra entra con humo y granada y la limpia tramo a tramo mientras las demás cubren desde fuera; si cae, otra la releva. Los infectados también las usan para llegar a cubierto.
- **Excavadora blindada**: cava trincheras, fosos y nidos como diez hombres a pala, y rellena los socavones que frenan a tus vehículos. Va desarmada.
- **Pasada de caza**: un reactor a ras de suelo que no tira nada, pero tumba a los que tiene debajo y se lleva detrás a los demás.
- **Música**: crece por capas con el peligro y se calla justo antes de la horda.

## Tácticas

Las unidades son de dos a cuatro personas y cada soldado decide por sí mismo cuándo y adónde moverse: la escuadra solo marca la intención. Se cansan al correr, se asustan y cojean si están heridos. Caminan, trotan o corren según la prisa que lleven, con el fusil sujeto siempre con las dos manos. El arma da retroceso, el cuerpo lo absorbe y se agachan, recargan y se desploman con movimientos distintos en cada uno. Cada soldado tiene nombre, vida, arma y munición propias, y actúa según su especialidad:

| Quién | Qué hace por su cuenta |
|---|---|
| Fusileros | Se cubren, recargan por turnos, avanzan por saltos mientras la otra mitad dispara, lanzan granadas y humo |
| Ametralladora | Busca un punto con campo de tiro y fija al enemigo mientras otros rodean |
| Operadores | Asaltan edificios planta por planta: puerta, granada, dentro |
| Tiradores | Uno observa y otro dispara; primero los blancos peligrosos |
| Todos | A un herido grave lo llevan entre dos en camilla hasta la base, un puesto médico o un sanitario, y los demás los cubren disparando |
| Médicos | Llegan al herido con humo, cortan la hemorragia y lo arrastran a cubierto |
| Todos | Cumplen la orden antes que nada. Solo va uno a por un herido, y nadie si hay enemigos encima o si otro acaba de caer en el intento |
| Zapadores | Detectan y desactivan explosivos, levantan parapetos y hunden túneles |
| Blindados | Dan el frente a los lanzacohetes, donde el blindaje aguanta más, y reculan si van tocados |

- **Posturas** (O): *libre*, *firme* o *sigilo*.
- **Automático por escuadra** (J): se agrupa, elige objetivo, coloca una base de fuego, rodea, asalta, asegura y se repliega si sufre.
- **Mando automático** (K): un estado mayor dirige a todo el ejército con una doctrina defensiva, equilibrada u ofensiva. Tus órdenes siempre mandan.
- **Pausa táctica** (Espacio): el tiempo se detiene y puedes seguir dando órdenes. + y − cambian la velocidad.

### Fortificar

En la pestaña **Fortificar** se traza arrastrando. Trabajan quienes estén cerca y los zapadores van más deprisa.

| Obra | Efecto |
|---|---|
| Trinchera | Rompe el suelo de verdad: la tropa se mete dentro, se cubre y dispara a ras. Los infectados caen dentro y tardan en salir |
| Nido de ametralladora | Pozo con sacos y 12,7 mm para una escuadra |
| Alambre de púas | Enreda y hiere; los brutos lo aplastan |
| Sacos y gaviones | Cobertura ligera y muro grueso |
| Erizos | Paran vehículos |
| Foso con estacas | Trampa tapada: cae el primero que la pisa y cabe un número limitado |
| Bengala trampa | Avisa e ilumina de noche |

### Logística y posición

- Cada escuadra gasta **munición** y cada vehículo, **combustible**. Sin munición se dispara a un tercio del ritmo; sin combustible se va a rastras.
- Se repone cerca de la base, del polvorín, del depósito y de los sectores propios. El **Camión logístico** reparte solo a quien ande corto y vuelve a cargar.
- Cada sector está unido a la base por una **línea de suministro**, visible en el mapa. Un nido, un campamento o una horda en el camino la corta: ese sector deja de abastecer y rinde menos.
- **Sector de tiro** (Y): la escuadra vigila una franja y acierta más en ella.
- **Fuego cruzado**: dos escuadras que disparan al mismo blanco desde ángulos separados más de 60° hacen más daño. **Fuego rasante**: la ametralladora barre también a los que vienen detrás. Disparar desde arriba da ventaja.

### La guerrilla

Los bandidos se cubren, flanquean y se retiran; colocan explosivos caseros en las rutas, usan drones, morteros improvisados y coches bomba, y se mueven por cinco redes de túneles. Clic derecho en una boca para bajar: dentro hay salas, trampas y poca luz. Una red despejada queda como atajo.

## Los infectados

- Se mueven como cuerpos con peso: cada uno tiene su manera de andar, cojear o correr, y el paso va a la velocidad a la que avanza de verdad. Los pies no resbalan y se inclinan al girar y al frenar.
- El impacto los dobla por donde entra. Caen hacia donde los empuja el disparo o la explosión y se levantan desde la postura en la que quedaron.
- Pierden brazos, piernas y cabeza según el arma. Sin una pierna siguen adelante a rastras.
- Desde la segunda horda una parte llega **bajo tierra**: el suelo tiembla unos segundos y salen dentro de tus líneas. La artillería puede sepultarlos antes.
- Los brutos arrancan escombros y los lanzan contra vehículos, torretas y edificios ocupados.

### Mordiscos y caídos

Los infectados agarran a los soldados. Quien no se suelta acaba mordido y tiene poco más de un minuto para llegar a un médico o a la base. Quien muere a manos de ellos se levanta al cabo de unos segundos con su ropa puesta, salvo que un compañero se quede junto al cuerpo sin enemigos encima o que el cuerpo arda.

### El contagio

En Tu ciudad y en Horda hay casas y escondites con gente. Si los infectados llegan a la puerta, entran, y al cabo de unos segundos salen todos convertidos y la mitad va a por la casa siguiente. Un aro rojo y un aviso señalan dónde. Llevar tropa a la puerta lo frena.

### La plaga aprende

Entre horda y horda, la plaga saca conclusiones de cómo, dónde y a manos de quién murieron los suyos. Cambia de táctica:

| Si tú… | Ella… |
|---|---|
| defiendes siempre el mismo sitio | rodea la zona de muerte, flanquea y acaba haciendo fintas |
| abusas de la artillería | se dispersa y llega en grupos sueltos |
| llenas todo de alambre y fosos | los esquiva; los corredores acaban saltando el alambre |
| dependes de una escuadra | va a por ella |
| matas desde lejos | carga a la carrera |
| te encierras tras la muralla | busca el tramo dañado o cava por debajo |

Además, cada grupo de la horda es un plan (de qué lado viene y cómo ataca) y se le pone nota según el daño que hace y lo cerca que llega. Unas redes neuronales pequeñas, que se cruzan y mutan de una horda a otra ([NEAT](https://en.wikipedia.org/wiki/Neuroevolution_of_augmenting_topologies)), eligen los planes siguientes. Las tres primeras hordas solo tantean. Si las rechazas con facilidad sube la presión: primero vienen más y, cuando ya no caben más, aguantan y pegan más. `tools/mente/` entrena la población de partida.

Lo que dejas de usar, lo olvida. Destruir un nido le borra parte de la memoria y, si los aulladores mueren sin gritar, aprende la mitad. Haz clic en **Plaga**, arriba a la izquierda, para ver qué sabe y cómo responder.

## Un entorno que reacciona

- **Edificios que se rompen por donde les das**: cada uno está hecho de paneles, forjados y pilares propios. La bomba arranca lo que alcanza y lo que se queda sin apoyo cae. No hay dos derrumbes iguales y las ruinas quedan en el suelo.
- **Huellas**: la nieve, la arena, el barro y la hierba guardan las pisadas, los surcos de ruedas y cadenas y los cráteres. La nieve se va cerrando con el tiempo.
- Los vehículos tumban árboles, vallas y farolas, levantan polvo y aplastan la maleza. En el frío se ve el aliento.
- **Erosión**: con los años las fachadas se manchan y se agrietan, el asfalto se abre y le crece hierba. Los edificios viejos sueltan cornisas y, al final, crujen y se derrumban. La selva y la nieve los gastan antes; el desierto los conserva.

## Controles

### Historia y Horda

| Acción | Control |
|---|---|
| Seleccionar | Clic o recuadro; doble clic, todas las del mismo tipo |
| Mover, atacar nido o campamento, guarnecer edificio | Clic derecho |
| Disparar artillería | Seleccionarla y clic |
| Cámara | WASD, flechas, borde de la pantalla, botón central |
| Zoom | Rueda, o los botones + y −: de la cara de un soldado a la ciudad entera |
| Conducir un vehículo a mano | Elegirlo y pulsar Intro: WASD conduce, el ratón apunta, el clic dispara, la rueda aleja la cámara; Intro o Esc lo sueltan |
| Asaltar una trinchera | Clic derecho sobre ella con infantería |
| Recoger a un piloto derribado | Clic derecho sobre él |
| Modo película | F2 |
| Reclutar, poner una defensa o pedir un avión | 1 – 9; Tab cambia de pestaña: infantería, vehículos, aire y defensas |
| Embarcar en un Black Hawk | Seleccionar infantería y clic derecho sobre él, o seleccionar el helicóptero y pulsar G |
| Desembarcar | Clic derecho en el destino, o G para bajar a la tropa donde esté |
| Rearmar y reparar un helicóptero | Clic derecho en un helipuerto |
| Morteros, bombardeo, torreta, muralla | Z, X, C, B (la muralla se arrastra) |
| Trincheras, alambre y sacos | Pestaña Fortificar y arrastrar; R gira, Supr cancela |
| Asignar un sector de tiro hacia el cursor | Y |
| Industria: mineros, laboratorio, investigación, cohete, plaga | N |
| Enviar mineros | Clic en un yacimiento |
| Apostar escuadras en la muralla | Clic derecho sobre ella |
| Los reclutas salen en la avanzada que mires | R |
| Pedir un convoy o ir al que está en camino | V |
| Mapa grande | M |
| Todas las tropas, base, última alerta | E, H, Q |
| Pausa táctica, velocidad | Espacio, + y − |
| Automático de la selección, mando general | J, K |
| Alto, postura, humo, parapeto o hundir un túnel | L, O, I, T |
| Cámara de superficie o de túnel | U |

### Modo tren

| Acción | Control |
|---|---|
| Parar, lento, rápido | X, C, V |
| Elegir escuadra | 1 – 9, o clic en ella |
| Mandarla a un sitio | Clic derecho (con el tren parado) |
| Todos a bordo | R |
| Taller, en una estación libre | T |
| Volver a la locomotora | H |

### Modo película

| Acción | Control |
|---|---|
| Otra cámara | Espacio |
| Grabar y parar | R |
| Salir | Escape o F2 |

### Mando

Basta con tocarlo: aparece un cursor propio y desaparece al volver a mover el ratón. La guía está en Ajustes › Controles.

| Mando | Qué hace |
|---|---|
| Stick izquierdo | Mover la cámara · conducir |
| Stick derecho | Mover el cursor |
| A | Elegir o pulsar; mantenido, marcar un recuadro |
| X | Dar la orden en el cursor |
| B | Soltar, cancelar o volver |
| Y | Toda la tropa |
| Gatillos | Acercar y alejar · disparar al conducir |
| LB · RB | Bandeja anterior y siguiente |
| Cruceta | Saltar de botón en botón |
| Menú · Vista | Pausa · mapa grande |
| Pulsar stick izquierdo | Pausa táctica |
| Pulsar stick derecho | Conducir tú un vehículo |

### Cambiar teclas y colores

En Ajustes › Controles se cambia cualquier tecla: se pulsa la acción y después la tecla nueva. Si ya estaba ocupada, se intercambian. En Ajustes también se eligen los colores para quien no distingue bien el rojo y el verde o el azul y el amarillo.

## Logros

Hay 26. Se ven en el botón «Logros» del menú y valen en cualquier versión; en la de Steam también se marcan en la cuenta. Están en `src/game/logros.js`.

## Estructura

- `tools/blender/`: genera modelos, atlas, mallas de los personajes, cráteres y suelo. Requiere `pip install bpy numpy pillow`.
- `tools/blender/pbr.py`: hornea lo físico de cada atlas (relieve, rugosidad, metal y luz propia) en `assets/pbr/`. `python tools/blender/pbr.py` los hace todos; `python tools/blender/pbr.py vehicles.py light`, solo uno. Hay que repetirlo si cambia la malla de un modelo.
- `tools/blender/caras.py`: las 29 caras. Parte de la malla y las pieles libres de [MakeHuman](https://static.makehumancommunity.org/about/license.html) (CC0): crea a cada persona, le pinta piel, barba, cejas, pelo o heridas y escribe `assets/caras.bin` y `assets/caras/`. `MAKEHUMAN=carpeta python tools/blender/caras.py todo` lo rehace en dos minutos; qué hay que descargar está explicado en `mh.py`. `characters.py` usa esas mismas cabezas, simplificadas, para la malla ligera.
- `tools/blender/ropa.py`: los cuerpos vestidos. Monta a los 32 personajes (y 9 variantes de infectado) con su ropa, su equipo y su arma, y escribe la versión de cerca en `assets/ropa/` y la ligera en `assets/*.bin`. `cuerpos.py` lleva a cada persona de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT) a la postura del juego; `telas.py` pinta camuflaje, desgaste, roturas, sangre y mugre; `armas.py` coloca las armas. Se lanza por familias: `MAKEHUMAN=… ROCKETBOX=… ARMAS=… python tools/blender/ropa.py tropa` (también `refugio`, `vivos`, `bandidos`, `zhombre`, `zhombre2`, `zmujer` y `zraros`). Si cambian el esqueleto o los agarres hay que repetir después `python tools/movimiento/anima.py`. Requiere `scipy` y `opencv-python-headless`.
- `tools/blender/monstruos.py`: las criaturas que no son personas. De momento, el bruto. Hay otras seis terminadas y guardadas en [`reserva/monstruos/`](reserva/monstruos/LEEME.md), que no entran en el juego.
- `tools/movimiento/`: los movimientos de los personajes, con captura de [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu/) (andares, golpes y lanzamientos) y de [100STYLE](https://ianxmason.github.io/100style/) (Ian Mason, Sebastian Starke y Taku Komura, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [descarga](https://zenodo.org/record/8127870); recortada, en bucle y llevada al esqueleto del juego), y caídas simuladas. `python tools/movimiento/anima.py` los rehace en minuto y medio. Requiere `numpy scipy mujoco`.
- `tools/fluidos/`: simulador de humo propio (`humo.py`) y recetas de las explosiones (`efectos.py`). Requiere `numpy scipy numba pillow`. `python efectos.py big sim` calcula, `python efectos.py big draw` dibuja y `python efectos.py pack` monta los atlas y `src/engine/fx_table.js`.
- `tools/tutorial/`: graba las escenas del tutorial jugándolas de verdad. `node tools/tutorial/graba.cjs elige carpeta` deja `elige.mp4`; después se pasa a `assets/tuto/` con `ffmpeg`. Las escenas están en `escenas.cjs`, `escenas2.cjs` y `escenas3.cjs`.
- `tools/lod.cjs`: prepara las versiones ligeras de los modelos y las guarda en `assets/lod.json`. Hay que repetirlo si cambia algún modelo.
- `tools/fotos_rapida.cjs`: hace los dibujos de los botones y cartas de Partida rápida con los modelos del juego.
- `tools/audio/synth.py`: sintetiza los efectos básicos. Requiere `numpy scipy lameenc`.
- `tools/audio/golpes.py`: la caja que cae, la tropa que se despliega y los martillazos, mezclados con grabaciones libres del propio juego.
- `tools/audio/musica.py`: la música. Toca una partitura propia con las muestras de [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE): `VSCO=carpeta python tools/audio/musica.py salida`. Requiere `numpy scipy soundfile` y `ffmpeg`.
- `tools/audio/armas.py`: hace los disparos con grabaciones reales de armas (varias tomas de cerca y de lejos por arma). Requiere `numpy scipy`, `ffmpeg` y [la biblioteca](https://opengameart.org/content/the-free-firearm-sound-library) descomprimida.
- `tools/audio/{ambiente,efectos,pasos,iguala}.py`: fondos, efectos y pisadas a partir de las grabaciones de [`docs/SONIDOS.md`](docs/SONIDOS.md), y su volumen.
- `tools/voces/`: voces de la tropa (`tropa.py`, `reparto.json`) y acabado común de todas (`acaba.py`).
- `tools/fluidos/fogonazo.py`: simula los fogonazos y monta `assets/fx_boca.webp` y `src/engine/boca_table.js`. Requiere `numpy scipy numba pillow`.
- `tools/video/sonido.cjs`: pasa a WAV la pista de una escena grabada con el motor de sonido del juego.
- `tools/video/escena.cjs`: graba una escena fotograma a fotograma con su sonido real, calculado al mismo paso, para que lo que se oye caiga siempre en la imagen que toca.
- `assets/`: resultado de lo anterior, listo para el juego.
- `src/engine/`: render, multitudes, efectos, suelo y sonido. `relief.js` añade relieve y brillo a los materiales; `synth.js` calcula al arrancar los rebotes y el eco de cada sitio; `ambiente.js` lleva el fondo de cada zona; `contacto.js` mide cuándo toca cada movimiento y `tacto.js` lo hace sonar; `canal.js` es la radio; `aves.js`, las bandadas; `disparo.js` dibuja fogonazos, balas, impactos y casquillos.
- `src/game/`: mapa, navegación, datos y simulación. `frontier.js` contiene exploración, reservas, convoyes y bandidos; `industry.js`, mineros, laboratorio, supervivientes, clima y cohete; `biomes.js`, los biomas; `derribo.js`, los edificios por piezas; `rastro.js`, las huellas; `desembarco.js` y `obras.js`, la llegada y la base; `campo.js`, trincheras y obstáculos; `logistica.js`, munición, combustible y fuego cruzado; `plaga.js`, lo que aprende la horda; `savegame.js`, el guardado; `night.js`, el día y la noche, las luces y los puestos de la muralla; `misil.js`, el misil balístico; `arsenal.js`, helicópteros, misiles, cañones, minas y aviones de apoyo; `gentio.js`, los vecinos infectados de la ciudad; `cuerpos.js`, que nadie se meta dentro de nadie; `gore.js`, heridas, desmembramiento y madrigueras; `ciudad.js`, la ciudad y las autopistas; `tactics.js`, el comportamiento de cada soldado; `mando.js`, el modo automático; `guerrilla.js` y `tunel.js`, los bandidos y el subsuelo; `historia.js`, el motor de misiones, y `misiones.js`, las campañas y el guion del prólogo.
- `src/game/osm.js`, `barrio.js` y `tuciudad.js`: convierten un mapa de OpenStreetMap en un barrio jugable. `contagio.js`, las casas con gente; `memoria.js`, la causa de la derrota, su repetición y las copias para reintentar; `batalla.js`, la Batalla libre.
- `assets/barrios/`: las catorce ciudades preparadas.
- `src/engine/caras.js`: los rostros de cerca, con su piel, su peinado, el parpadeo, la mirada y la boca al hablar.
- `src/engine/cuerpos.js`: los cuerpos vestidos de cerca. Baja cada familia de ropa cuando hace falta y sustituye la malla ligera por la detallada en quien está junto a la cámara.
- `src/engine/mueve.js`: cómo se dibuja cada cuerpo en marcha: paso, fundidos, inclinaciones e impactos.
- `src/net/`: el cooperativo. `red.js`, los turnos y la sala; `canal.js`, la conexión; `orden.js`, las órdenes de cada jugador; `huella.js`, la comprobación de que todos simulan lo mismo.
- `servidor/sala.cjs`: la sala de encuentro. Solo reúne a los jugadores y pasa mensajes; no guarda nada.
- `desktop/`: la aplicación de escritorio. `.github/workflows/instaladores.yml` la compila para Windows, Mac y Linux.
- `src/ui/`: interfaz, controles y tutorial. `menu.js`, los menús y las campañas; `escuadra.js`, el panel de la selección, el mando y el tiempo; `prologo.js`, el prólogo; `charlas.js` y `radio.js`, las conversaciones por radio.
- `src/ui/peli/`: el modo película. `cine.js`, el director; `planos.js`, las cámaras; `escenas.js`, las escenas; `rodaje.js`, la grabación.
- `src/engine/fisica.js`: los cuerpos, miembros, cascotes, barriles, coches y torretas con peso. Usa [Jolt Physics](https://github.com/jrouwe/JoltPhysics), copiado en `vendor/jolt/`. Solo afecta a lo que se ve: la partida se decide sin ella, y por eso en cooperativo todos calculan lo mismo.
- `src/engine/grano.js`: el relieve y el poro de cerca de paredes, chapa, roca, tela y suelo. Las doce fotografías salen de [Poly Haven](https://polyhaven.com) (CC0) y las prepara `tools/texturas/detalle.py`.
- `docs/CREDITOS.md`: autores y licencias de lo que no es nuestro. El juego lo enseña en **Ajustes > Créditos**.
- `docs/DISENO.md`: decisiones de diseño y fuentes.

## Copia en Unreal Engine

La carpeta [`unreal`](unreal/LEEME.md) tiene una versión reducida para Unreal Engine 5: diez oleadas defendiendo el puesto de mando, con los mismos modelos, movimientos y sonidos. Se abre con `unreal/Abrir.bat`; los pasos están en su guía. Los archivos de `unreal/Arte` salen del juego con `python tools/unreal/exporta.py`.

## Pruebas

Con `node build.mjs --dev` y `node serve.mjs` en marcha (necesitan Playwright):

```bash
for q in piloto aire volante trinchera zanja obra musica; do node tests/frente.cjs $q; done  # novedades del frente
node tests/auditoria.cjs
```

`auditoria.cjs` vigila que no vuelvan los fallos arreglados en la 3.7.

```bash
node tests/caidos.cjs
```

`caidos.cjs` comprueba el agarre, el mordisco y su cura, los caídos que se levantan, la camilla y la horda final.

```bash
node tests/reto.cjs
```

`reto.cjs` juega el reto semanal con una sala de verdad en este ordenador; `marcas.cjs` pone a prueba el marcador.

```bash
node tests/idioma.cjs
```

`idioma.cjs` recorre el juego en inglés y enseña lo que siga en español.

```bash
node tests/barrio.cjs
```

```bash
node tests/contagio.cjs
```

```bash
node tests/guardar.cjs
```

```bash
node tests/batalla.cjs
```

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
node tests/radio.cjs
```

```bash
node tests/sentidos.cjs
```

`voces.cjs` comprueba que está grabado todo lo que se dice y suena; `radio.cjs`, las conversaciones, la señal y los cortes; `sentidos.cjs`, que cada sonido cae con su imagen (pisadas, golpes, bocas, rayos) y las instrucciones habladas.

```bash
node tests/armas.cjs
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
node tests/tacticas.cjs a
```

Las partes son `a` (escuadra), `b` (edificios y túneles), `c` (guerrilla y blindados) y `d` (mando automático y guardado).

```bash
node tests/desembarco.cjs a
```

`a` (llegada y obras), `b` (camión y barco), `c` (colocar, cancelar, fortificar y guardar) y `d` (el mando automático levanta la base).

```bash
node tests/campo.cjs a
```

`a` (trincheras y nidos), `b` (alambre, fosos, erizos y bengalas), `c` (trazo, guardado y reparación) y `d` (mando automático).

```bash
node tests/logistica.cjs a
```

`a` (munición, combustible, camión y líneas de suministro), `b` (fuego cruzado, rasante y sectores) y `c` (mando automático).

```bash
node tests/plaga.cjs a
```

`a` (qué aprende y qué olvida), `b` (qué cambia en la horda) y `c` (partida acelerada).

```bash
node tests/derribo.cjs
```

```bash
node tests/huellas.cjs
```

```bash
node tests/interfaz.cjs
```

```bash
node tests/rapida.cjs
```

```bash
node tests/tutorial.cjs
```

```bash
node tests/historia.cjs prologo
```

`historia.cjs` también juega cualquier misión con el modo automático: `barricada`, `ruta`, `base`, `azoteas`, `renacer`, `cuarentena`, `cuervos`, `minada`, `matadero`, `ultimaluz`, `madre` o `aurora`.

```bash
node tests/erosion.cjs
```

```bash
node tests/conduce.cjs
```

`conduce.cjs` lleva vehículos entre edificios, solos y en grupo: que no den vueltas, no se metan en las paredes y no se queden atascados.

```bash
node tests/ritmo.cjs
```

`ritmo.cjs` comprueba la fluidez: qué se dibuja, qué versión ligera se usa y cómo se ajusta la calidad automática.

```bash
node tests/mueve.cjs
node tests/caras.cjs
```

`caras.cjs` comprueba los rostros de cerca: que se carguen, que cada cual conserve el suyo y que nunca haya demasiados. Se le puede decir la calidad: `high`, `mid` o `low`.

```bash
node tests/ropa.cjs
```

`ropa.cjs` comprueba la ropa de cerca: que se baje, que haya variedad, que no pase del tope con una multitud encima y que se dibujen los 32 personajes. También admite `high`, `mid` o `low`.

`mueve.cjs` mide que los pies apoyados no resbalen, que las caídas acaben en el suelo y cuánto cuesta dibujar mil infectados: `infectados`, `caidas`, `tropa`, `coste` o todo si no se le dice nada.

```bash
node tests/igual.cjs tropa
```

`igual.cjs` comprueba que dos ordenadores con pantalla, calidad y cámara distintas simulan exactamente lo mismo: `tropa`, `base`, `noche`, `mapa` o `carga`. Con `LUPA=0,4` delante dice cuál es el primer dato que difiere.

```bash
node tests/coop.cjs horda
```

`coop.cjs` abre una sala y varias ventanas y juega de verdad: `horda`, `entra` (alguien llega tarde), `p2p` (conexión directa), `desvio`, `sigue` (guardar y continuar), `mejora`, `lejos` (conexión lenta y mensajes perdidos) u `ocho` (ocho jugadores).

```bash
node tests/sala.cjs wss://horda-cero-sala.onrender.com
```

```bash
node tests/solapes.cjs guerra
```

`solapes.cjs` recorre las pantallas en tres tamaños buscando textos que se pisen, se corten o se salgan. Los casos son `menu`, `guerra`, `rapida`, `historia` y `peli`; con `FOTO=carpeta` guarda capturas.

```bash
node tests/cuerpos.cjs batalla
```

`cuerpos.cjs` mide quién se mete dentro de quién en una marcha, una batalla o la ciudad (`marcha`, `batalla`, `ciudad`).

```bash
node tests/fisica.cjs
```

`fisica.cjs` comprueba los cuerpos y objetos con peso: que caigan, que se queden quietos en el suelo, que nadie se estire ni se hunda y que una explosión los mueva.

```bash
node tests/peli.cjs
```

`sala.cjs` comprueba que la sala de encuentro crea una partida y pasa mensajes. Sin dirección, prueba una en tu equipo. GitHub la ejecuta contra la sala pública cada vez que compila los instaladores.

```bash
npx electron-builder --linux dir && xvfb-run -a node tests/escritorio.cjs
```

`escritorio.cjs` abre dos copias de la aplicación ya empaquetada, crea una partida en red local con una, entra con la otra y las hace hablar, todo con clics.

```bash
node tests/partida.cjs normal 1500 prueba 5 100
```

La última juega una partida completa con un jugador automático que decide cada 5 segundos, durante 100 segundos reales como mucho, e imprime el resultado.

## Steam

La guía para publicarlo, los textos de la tienda, las imágenes y la compilación están en [`docs/STEAM.md`](docs/STEAM.md).

## Publicar una versión

1. Cambia `version` en `package.json` y las novedades en `docs/VERSION.md`.
2. Sube el cambio. GitHub compila los instaladores y los deja en Descargas. Las versiones con guion, como `3.1.0-prueba.1`, solo se comprueban.

La sala de encuentro está en Render (plan gratuito) y se actualiza sola cuando cambia `servidor/`. Para usar otra, cambia `PUBLICA` en `src/ui/modo_red.js`.

## Audio

Todo lo que se oye sale de grabaciones o de voces, no de pitidos:

- **Ambiente, pisadas, radio y efectos**: grabaciones reales CC0 o de dominio público. La lista, con autores y enlaces, está en [`docs/SONIDOS.md`](docs/SONIDOS.md). Los guiones de `tools/audio/` las recortan, mezclan e igualan: `ambiente.py` (fondos por zona y hora), `efectos.py`, `pasos.py` (pisadas) e `iguala.py` (volumen).
- **Música**: compuesta para el juego en `tools/audio/musica.py` y tocada con las muestras de orquesta de [VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) (CC0, uso comercial permitido). Son cinco capas que suenan a la vez y se suman con el peligro.
- **Voces de todos los personajes, el narrador y las instrucciones**: hechas con [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) (Apache 2.0), un modelo libre que permite uso comercial. Son voces inventadas a partir de una descripción; ninguna imita a una persona real.

Las conversaciones por radio, los gritos y los personajes de las misiones son 586 frases en `assets/radio/`. Los avisos sueltos están en `assets/sfx/v_*.mp3` y su texto, en `src/ui/avisos.js`. Las instrucciones habladas están en `assets/guia/`.

Cada archivo se llama como su frase, así que para mejorar una voz basta con poner otra grabación con el mismo nombre. Para ver la lista:

```bash
node tools/voces/lista.mjs > frases.json
```

Para volver a generar las de la tropa y dejarlas listas para la radio:

```bash
python tools/voces/tropa.py voces voces
```

```bash
python tools/voces/tropa.py frases voces salida
```

```bash
python tools/voces/acaba.py radio assets/radio salida
```

Los disparos salen de [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library), grabada por Ben Jaszczak, Brian Nelson, Kevin Heras y Matthew Nanney y cedida al dominio público (CC0). No hay grabaciones libres de la ametralladora de 12,7 mm, los cañones ni los rotativos: están hechos por capas con esas mismas tomas.
