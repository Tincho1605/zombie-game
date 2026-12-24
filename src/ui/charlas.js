// Guion de la radio. Cada renglón es una conversación: quién habla, qué dice y, tras una barra, quién le contesta.
// «@m» es un acuse de recibo cualquiera de esa voz. El nombre del audio sale del texto (idVoz), así que cambiar una frase pide grabarla otra vez.
export const VOZ = { m: 'Mando', a: 'Lobo', b: 'Oso', c: 'Convoy', d: 'Bandidos', h: 'Halcón', u: 'Búho', t: 'Topo', s: 'Cruz', p: 'Mina', V: 'Dra. Salas', I: 'Coronel Ibarra', R: 'Sargento Rivas', D: 'Dávila' };
export const OK = {
  m: ['Recibido.', 'Copiado. Mando fuera.', 'Entendido, corto.'], a: ['Recibido, Mando.', 'Copiado.', 'Oído, vamos.'], b: ['Copiado.', 'Oso recibe.', 'Entendido.'], c: ['Recibido, seguimos.', 'Copiado, base.'],
  h: ['Copiado, abajo.', 'Halcón recibe.'], u: ['Copiado.', 'Te oigo.'], t: ['Oído.', 'Topo recibe.'], s: ['Copiado, voy.', 'Recibido.'], p: ['Oído, jefe.', 'Entendido, arriba.'],
};
const G = (s) => s.trim().split('\n').map((l) => l.trim()).filter(Boolean);
export const CHARLAS = {
  // ---------- llegada, base y tropa ----------
  bajan: G(`
    a Lobo en tierra. Perímetro montado. | m Recibido, Lobo. Ya no estáis solos ahí abajo.
    h Halcón sobre la zona. Treinta segundos para bajar. | a Te vemos, Halcón. Zona caliente, no te entretengas.
    b Oso en tierra. Huele a muerto. | a Huele a trabajo, Oso.
    h Carga fuera. Me vuelvo antes de que me cojan cariño. | m Copiado, Halcón. Buen vuelo.
    a ¡Fuera, fuera, fuera! Dos a la izquierda, dos a la derecha.
    t Topo en tierra. ¿Dónde queréis los agujeros? | m Donde no se caiga nadie dentro, Topo.
    b Botas en el suelo. Contad cabezas. | a Estamos todos. | b Pues que siga así.`),
  nuevo: G(`
    a Escuadra nueva en la línea. Son jóvenes. | b Todos lo éramos. Que se peguen a mí.
    m Refuerzos en la base, listos para salir. | @a
    b Llegan caras nuevas. | a No te aprendas los nombres todavía. | b Eso no tiene gracia, Lobo.
    a Fusileros listos. Cargadores llenos y café frío. | m Es todo lo que hay, Lobo.
    m Personal nuevo incorporado. Asignadle un sitio en la línea. | @b`),
  blindado: G(`
    b Motor en marcha. Que alguien quite ese coche del medio. | t Písalo, Oso, que para eso pesa lo que pesa.
    m Blindado listo en la base. | b Por fin algo más grande que ellos.
    a Me encanta el ruido que hace ese trasto. | b A ellos también. Vienen todos a verlo.`),
  obra: G(`
    t Obra terminada. No la miréis muy fuerte. | m Buen trabajo, Topo.
    t Último clavo puesto. Siguiente. | @m
    t Ya está en pie. Si se cae, yo no he sido. | b Tranquilizador, Topo.
    t Esto aguanta. Lo he hecho yo. | a Por eso preguntaba.
    m Topo, ¿cuánto queda? | t Terminado hace un minuto. Estaba admirándolo.`),
  zanja: G(`
    t Trinchera lista. Agachad la cabeza y ya es casa. | @a
    t Alambre tendido. No os colguéis la ropa. | a Muy gracioso, Topo.
    b Pásame otro saco. | t Coge dos, que esta noche los vas a querer.`),
  mina: G(`
    p Aquí la mina. Ya sale mineral, base. | m Recibido, mina. Lo necesitamos todo.
    p Hay algo arañando al otro lado de la galería. | m Salid de ahí. Ahora. | p No hace falta que me lo diga dos veces.
    p Cuarenta años picando piedra y nunca había tenido escolta. | b Pues acostúmbrate, abuelo.
    p Primer volquete cargado. Que nadie me lo raye. | @c
    p Los chicos preguntan si hoy también se cobra. | m Hoy se cena, mina. Es lo que hay.`),
  minamal: G(`
    p ¡Nos están entrando en la mina! ¡Que venga alguien! | a Lobo va para allá. Aguantad.
    p ¡Están en el cargadero! | m Ayuda en camino, mina. Encerraos.`),
  lab: G(`
    V Aquí el laboratorio. Lo tenemos. Y nadie ha perdido un dedo. | m Buen trabajo, doctora.
    V Terminado. Trátenlo con cariño, solo hay uno. | t Eso le digo yo al martillo.
    V Necesito muestras frescas, base. | b ¿Cómo de frescas, doctora? | V Que no muerdan.
    V El tejido sigue vivo tres días después. No lo entiendo. | m Descanse, doctora. | V Cuando lo entienda.`),
  rescate: G(`
    a Tenemos civiles. Vivos. Repito: vivos. | m Traedlos, Lobo. Hay sitio y hay sopa.
    s Están débiles, pero ninguno tiene mordeduras. | m Es la mejor noticia del día, Cruz.
    b Una niña pregunta si aquí hay luz. | m Dile que sí, Oso. Y que la dejamos encendida.
    a Llevaban nueve días en un sótano. | b Y yo quejándome de las raciones.`),
  rango: G(`
    m Buen trabajo ahí fuera. Queda anotado. | a ¿Anotado se come, Mando?
    b Estos ya no son novatos. | a Los novatos de verdad no llegan a hoy.`),
  edificio: G(`
    a Edificio limpio. De abajo arriba. | m Recibido, Lobo. Quedaos con las alturas.
    a Tercera planta despejada. Hay fotos en la nevera. | b No las mires, Lobo.
    b Puerta reventada, dentro limpio. | @m
    a Todo despejado. Alguien dejó la mesa puesta. | b Pues ya no van a volver a cenar.`),
  sector: G(`
    a Bandera arriba. El sector es nuestro. | m Recibido. Ahora hay que conservarlo.
    b Sector asegurado. Ya pueden venir. | a No lo digas dos veces.
    m Un punto más en el mapa. Seguid así. | @b
    u Desde aquí se ve el sector entero. Bonito, si no te fijas. | a Pues no te fijes, Búho.`),
  sectorp: G(`
    a Hemos perdido el sector. Eran demasiados. | m Reagrupaos, Lobo. Lo recuperaremos.
    b Nos retiramos del sector. Lo siento, Mando. | m Salís vivos, Oso. Eso me vale.`),
  // ---------- hordas ----------
  antes: G(`
    u Veo polvo en la carretera. Mucho polvo. | m ¿Cuántos, Búho? | u Pregúntame cuántos no.
    m Todos a sus puestos. Vienen. | a Lobo en posición. | b Oso en posición.
    a ¿Lo oís? | b No oigo nada. | a Eso. Se han callado los pájaros.
    m Última comprobación. Munición, agua y radio. | b Munición sí. Agua no. Radio, por desgracia.
    u Se están juntando detrás de las casas. | m No dispares todavía, Búho. Déjalos venir.
    b Contad las balas y no los contéis a ellos. | @a
    a Si salimos de esta, invito yo. | b Eso dijiste la última vez, Lobo.
    m Dos minutos de calma, como mucho. Aprovechadlos. | @t
    t Las trampas están puestas. Que nadie salga a mear. | b Gracias por avisar tan pronto.
    s Tengo vendas para doce. Que no seáis trece. | @a`),
  oleada: G(`
    a ¡Contacto! ¡Al frente, al frente! | b ¡Los veo! ¡Fuego a discreción!
    u Primera fila a doscientos metros. Empiezo. | m Todo tuyo, Búho.
    b Ya están aquí. A trabajar. | a ¡Que no pasen de los sacos!
    m Horda encima. Que nadie afloje. | @b
    a ¡Son cientos! | b ¡Pues dispara cientos de veces!
    u Corren. Esta vez vienen corriendo. | m A todas las unidades, corredores al frente.
    b ¡Vienen por los dos lados! | a ¡Yo cojo la izquierda!`),
  combate: G(`
    a ¡Cambio cargador! | b ¡Te cubro!
    b ¡No dejan de salir! | a ¡Pues no dejes de tirar!
    a ¡A la cabeza, a la cabeza! | b ¡Ya lo sé, Lobo!
    u Uno menos. Otro. Otro. | m Sigue así, Búho.
    b ¡Se me calienta el cañón! | a ¡Ráfagas cortas, Oso!
    s ¡Necesito que alguien me cubra! | a ¡Voy contigo, Cruz!
    a ¡Han llegado a la alambrada! | t ¡Para eso la puse! ¡Dadles ahí!
    m ¿Cómo va la línea? | b ¡Aguanta! ¡Pregunta dentro de un minuto!
    u Hay uno grande entre la gente. Lo tengo en la mira. | b Pues no lo sueltes.
    a ¡Cuidado con los del suelo, que muerden! | b ¡Me he dado cuenta!
    b ¡El de la derecha es mío! | a ¡Son todos tuyos si quieres!
    m Mantened la calma y la línea. En ese orden. | @a`),
  agobio: G(`
    a ¡Mando, no podemos con todos! | m ¡Atrás, Lobo! ¡A la segunda línea!
    b ¡Me quedan dos cargadores! | a ¡Toma uno mío!
    s ¡Tengo tres heridos y dos manos! | m Resiste, Cruz. Te mando gente.
    b ¡Los tengo encima! | a ¡Agáchate! ¡Agáchate!
    u Están en la puerta de la base. En la puerta. | m Todos dentro. Cerrad filas.
    a ¡Que alguien pida apoyo aéreo! | h Halcón en camino. No os muráis todavía.`),
  limpio: G(`
    a Último abatido. Creo que ya está. | m Buen trabajo a todos. Respirad.
    b ¿Ya? | a Ya. | b No me lo creo, pero vale.
    m Informe de bajas. | a Estamos todos, Mando. | m Repítelo, que suena bien.
    u No se mueve nada. Os podéis levantar. | @b
    s Cruz para todos. El que sangre, que levante la mano. | b ¿Y si no puedo levantarla?
    t La alambrada está hecha un asco. Empiezo a remendar. | m Gracias, Topo. Tienes poco tiempo.
    a Me zumban los oídos. | b ¿Qué? | a ¡Que me zumban los oídos!
    b Recoged los casquillos. Hoy no sobra nada. | @a
    m Horda superada. Bebed agua y recargad. | a A la orden. En ese orden.
    a He contado cuarenta. | b Yo dejé de contar cuando empezaron a trepar.`),
  aprende: G(`
    u Mando, no vienen por donde siempre. Nos están rodeando. | m ¿Me estás diciendo que piensan? | u Te digo lo que veo.
    V Esa cosa aprende. Lo que mata a uno se lo cuenta a todos. | m Entonces cambiaremos de truco, doctora.
    a Se han separado antes de que cayera el misil. | b Eso no lo hacían ayer.
    b Han ido a por la ametralladora. Directos. | m Movedla después de cada horda. Que no la encuentren.`),
  tierra: G(`
    a ¡El suelo! ¡Salen del suelo! | b ¡Atrás, atrás!
    t Noto temblores. Y no soy yo. | m Todos fuera de la calle. ¡Ya!
    b ¿Desde cuándo cavan los muertos? | t Desde que nadie los deja entrar.`),
  bruto: G(`
    a ¡Grande! ¡Viene uno grande! | b ¡Todos a ese! ¡A las piernas!
    u Tiene el tamaño de un camión. | b Pues que alguien le ponga freno.
    b ¡Las balas le rebotan! | a ¡Dispárale a la cara!`),
  // ---------- bajas ----------
  baja: G(`
    b Hemos perdido una escuadra. | m Lo sé. Los recordaremos cuando se pueda.
    a No contestan. Mando, no contestan. | m Déjalo, Lobo. Vuelve a la línea.
    a ¿Quién se lo dice a su familia? | b Aquí ya nadie tiene familia. Solo nosotros.
    m Lobo, ¿me recibes? | a Te recibo. Es que no tengo nada que decir.`),
  herido: G(`
    a ¡Sanitario! ¡Aquí! | s ¡Ya voy, no lo muevas!
    s Presión en la herida y mírame a mí. | b No me mires así, doctora. | s Sargento. Y cállate.
    s Vivirá. Se quejará, pero vivirá. | b Entonces está como siempre.`),
  // ---------- apoyo ----------
  misil: G(`
    m Misil en el aire. Todos a cubierto. | b Me encanta esta parte.
    u Impacto. No queda nada en pie. | a Ni nadie, espero.
    a ¿Habéis notado eso? | b Me ha movido hasta los empastes.
    m Impacto confirmado. | u Confirmado del todo, Mando. Hay un agujero donde había calle.`),
  aire: G(`
    h Halcón entrando. Agachad la cabeza. | @a
    h Los veo desde arriba. Parecen hormigas. | a Desde aquí abajo parecen dientes.
    h Pase limpio. ¿Otro? | b Siempre otro.
    h Voy justa de combustible. | m Vuelve cuando quieras, Halcón. Pero vuelve.
    a Qué bien suena ese rotor. | h Díselo a mi espalda, Lobo.`),
  derribo: G(`
    h ¡Me han dado! ¡Voy al suelo! | m ¡Halcón, contesta! ¡Halcón!
    a Ha caído un pájaro. Veo el humo. | m Buscad supervivientes, Lobo. Rápido.`),
  municion: G(`
    b Oso casi seco. ¿Hay camión? | m Va para allá. Raciona.
    a Contando balas, Mando. Y no me gusta el resultado. | m Acércate a la base y llena, Lobo.
    c Lleváis más plomo gastado que yo kilómetros. | b Pues tráenos más, Convoy.`),
  convoy: G(`
    c Convoy a base. Carretera despejada, de momento. | m No digas «de momento», Convoy.
    c Veo coches cruzados más adelante. No me gusta. | a Te cubrimos. No pares por nada.
    c Llevo munición, medicinas y tres cajas de latas sin etiqueta. | b La cena sorpresa.
    c Mi abuelo repartía pan por aquí. | a ¿Y tú qué repartes? | c Plomo. Pero caliente también.
    c Kilómetro cuarenta. Nadie. Ni un perro. | m Mejor nadie que alguien, Convoy.
    c Si pincho aquí, me bajo y me hago zombi. | b No te cogerían.`),
  // ---------- bandidos y túneles ----------
  bandidos: G(`
    d Los soldaditos tienen comida. Esta noche, nosotros también. | m Os oímos, idiotas. Estáis en nuestra frecuencia.
    d ¡Eh, base! ¡Bonitos muros! ¡Lástima! | b Acércate y te los enseño.
    d Dejad los camiones y nadie sale herido. | c Eso ya me lo dijo otro. Ahora es un bache.
    d Vigilad la carretera. Pasarán por aquí, siempre pasan. | a Lo has oído, ¿no? | m Lo he oído, Lobo.`),
  tunel: G(`
    t Trampilla aquí. Y la tierra está fresca. | m No bajéis solos.
    a ¿Quién vive ahí abajo? | t Alguien que no quiere visitas.
    b Odio los túneles. | t A mí me relajan. | b Por eso te llaman Topo.`),
  bomba: G(`
    t Quietos. Nadie mueve un pie. | a ¿Cuánto rato? | t Hasta que yo diga o hasta el ruido.
    t Desactivada. Era de las feas. | b ¿Las hay guapas? | t Las que no encuentro.`),
  dron: G(`
    u ¡Dron! ¡Viene hacia vosotros! | a ¡A cubierto! ¡Tiradle!
    b Malditos mosquitos con dinamita. | u Lo oigo, pero no lo veo.`),
  campamento: G(`
    u Humo de hoguera. Los muertos no cocinan. | m Bandidos. Marca la posición, Búho.
    a Campamento a la vista. Hay gente armada. | m Por las malas, entonces.`),
  nido: G(`
    a El nido ha caído. Se han quedado tontos de golpe. | V Han perdido a quien les hablaba.
    b Un nido menos. Qué peste, por favor. | s No respires por la boca, Oso.
    m Nido destruido. Esta noche dormirá más gente. | @a`),
  cohete: G(`
    V Otra pieza del Aurora en su sitio. | t Encaja a la primera. Me asusta.
    V Cuando despegue, habrá merecido la pena. | m Cuando despegue, doctora, quiero verlo sentada.`),
  derrumbe: G(`
    t ¡Ese edificio se viene abajo! ¡Fuera todos! | a ¡Corred, corred!
    a Medio bloque al suelo. | t Llevaba años pidiéndolo.
    b Ya no hay edificio. | u Ni sombra. Me gustaba esa sombra.`),
  // ---------- el día, la noche y el tiempo ----------
  noche: G(`
    m Anochece. Luces bajas y bocas cerradas. | @b
    u Cambio a visión nocturna. Buenas noches a todos. | b Buenas noches, Búho. No parpadees.
    a De noche corren más. | b De noche corremos todos más.`),
  dia: G(`
    m Amanece. Quien pueda oírme, buenos días. | a Buenos días, Mando. Otro más.
    a Sale el sol. | b Y yo sin dormir. | a Nadie ha dormido, Oso.
    u Primera luz. Los que quedan se arrastran a la sombra. | @m`),
  vela: G(`
    a ¿Quién está despierto? | b Yo. | u Yo. | s Yo también. | a Pues vaya cuatro.
    u Hay luces en la ciudad. Tres. | m ¿Supervivientes? | u O alguien que olvidó apagarlas.
    b ¿Tú rezas, Lobo? | a Solo cuando recargo.
    s Llevo tres días oyendo la misma gotera. | b Es Topo roncando.
    u Uno solo, en medio de la calle. Está quieto, mirando hacia aquí. | m No le quites ojo, Búho.
    a Antes odiaba el turno de noche. | b ¿Y ahora? | a Ahora al menos hay compañía.
    m Informe cada hora. Aunque no pase nada. | u No pasa nada, Mando. Todavía.`),
  tormenta: G(`
    a No veo a tres metros. | b Yo no veo a tres soldados.
    h Con este viento no vuelo ni loca. | @m
    u Tormenta encima. Voy a ciegas. | m Pues escucha, Búho.`),
  // ---------- calma ----------
  calma: G(`
    a Mando, aquí Lobo. Todo tranquilo. | m Recibido. Que dure.
    m Mando a todas las unidades. Informe de situación. | a Lobo, sin novedad. | b Oso, sin novedad y sin café.
    b ¿Alguien tiene tabaco? | s Fumar mata, Oso. | b Ponte a la cola.
    a ¿Qué es lo primero que harás cuando acabe esto? | b Dormir. ¿Y tú? | a Buscar una pizzería abierta.
    s Recordatorio: el agua se hierve. Siempre. | b Sí, mamá.
    t ¿Quién se ha llevado mi martillo? | a Yo no. | b Yo tampoco. | t Pues alguien está clavando algo.
    m Lobo, te oigo masticar por la radio. | a No soy yo, Mando. Es Oso.
    u Un perro. Vivo. Moviendo la cola. | a Tráelo. | u Ya se ha ido. Listo él.
    b Echo de menos los atascos. | a Nadie echa de menos los atascos. | b Yo sí. Había gente.
    a Prueba de radio. Uno, dos. | m Alto y claro, Lobo. | a Es por oír a alguien.
    s Ayer cumplí años. | a ¿Y no dijiste nada? | s Lo digo ahora. | b Felicidades, Cruz.
    t Dadme veinte sacos y paro un tren. | b Hace meses que no pasa un tren. | t Por algo será.
    u Se ve el mar desde aquí. | b Desde ahí no se ve el mar. | u Déjame, Oso.
    a Me he encontrado una guitarra. | b No. | a Le faltan dos cuerdas. | b Mejor.
    m Os queda comida para seis días. | a ¿Y buena? | m Para seis días, Lobo.
    b ¿Cuántos quedaremos? En el mundo, digo. | u Desde aquí cuento veintitrés.
    s Lobo, ven a cambiarte ese vendaje. | a Está bien así. | s No te lo he preguntado.
    a Mi hermana vivía en esa calle. | b ¿Quieres que vayamos? | a No. Ya no vive ahí.
    h Halcón en tierra. Estiro las piernas y me voy. | t Te he dejado el depósito limpio. | h Eres un cielo, Topo.
    b Oye, Mando, ¿tú cómo te llamas? | m Mando. | b Vale, vale.
    u Dos cuervos en la torre. | a ¿Eso es malo? | u Son los únicos que engordan.
    t He arreglado la ducha. | a ¿Agua caliente? | t He dicho que la he arreglado, no milagros.`),
  base: G(`
    m Empezad por el puesto de mando. Sin mando no hay base. | @t
    t Dadme madera, clavos y silencio. | b Madera hay.
    a Aquí no hay nada. | t Por eso se llama empezar.
    m Todo lo que se levante hoy nos salva mañana. | @a`),
  nieve: G(`
    a No siento los pies. | s Muévelos. Si dejas de quejarte, me preocupo.
    b Menos quince grados. | a ¿Y ellos no se congelan? | b Se congelan. Y luego se levantan.
    u La nieve lo tapa todo, menos las huellas. | m ¿De los nuestros? | u De los nuestros no hay tantas.`),
  selva: G(`
    a Aquí se mueve todo. | b Es el viento. | a No hay viento, Oso.
    b Me ha picado algo del tamaño de un dron. | s Si se hincha, me avisas. Si habla, también.
    u Con tantas hojas no veo nada. | a Bienvenido a mi vida.`),
  desierto: G(`
    b Tengo arena donde no debería haber arena. | a No necesito esa información.
    u El aire tiembla. No sé si son ellos o el calor. | m Dispara al calor, Búho. Por si acaso.
    a Agua. Mataría por agua fría. | s Bebe a sorbos y no mates a nadie.`),
  ciudad: G(`
    a Demasiadas ventanas. | b Cuéntalas. | a Prefiero no saberlo.
    b Yo aparcaba en esta calle. | a ¿Y te multaban? | b Siempre.
    u Los semáforos siguen cambiando en la avenida. | b Pues que nadie cruce en rojo.
    a Pasad pegados a la pared y sin pisar cristales. | @b`),
  valle: G(`
    s Hay flores en la cuneta. | b No toques nada. | s Son flores, Oso.
    a Qué verde está todo. Casi se me olvida. | u No te olvides. Hay seis en ese trigal.
    b Aquí se podría vivir. | a Aquí se vivía.`),
  // ---------- voces lejanas: otras emisoras que se cuelan ----------
  mundo: G(`
    c ¿Hay alguien? Somos once en el faro. Tenemos pescado y nos sobra uno para hablar. | m Faro, aquí Mando. Os oímos. No os mováis de ahí.
    s Si alguien escucha: la escuela sigue abierta. Repito, la escuela sigue abierta.
    p Aquí la presa. El agua baja limpia. Alguien tenía que decirlo.
    V Diario de laboratorio, día ciento doce. Sigo aquí. Sigo escribiendo.
    h Vuelo seis cero dos, pidiendo pista a quien sea. A quien sea. | m Seis cero dos, tiene pista en Base Cero.
    t Llevamos un tren. Va despacio, pero va. Pasaremos el jueves.
    u Cuatro. Nueve. Nueve. Dos. Cuatro. Nueve. Nueve. Dos.
    p Hoy ha llovido en el norte. Para el que se acuerde del norte.
    c Cambio dos gallinas por un médico. Las gallinas son buenas. | s ¿Cómo de buenas? | c Ponen todos los días.
    s Mamá, si oyes esto, estamos bien. Seguimos la carretera de la costa.
    b Radio Libre desde la azotea del cine. Esta noche, la misma película de siempre.
    I A cualquier unidad del ejército: el batallón ya no existe. Hagan lo que crean correcto.`),
  // ---------- partida rápida y remate ----------
  penultima: G(`
    m Queda la última. Todo lo que tengáis, ahora. | b Pues tengo hambre y mala leche.
    a Una más. Solo una más. | b Siempre es una más, Lobo.`),
  aurora: G(`
    m A todas las unidades: hay que aguantar hasta el despegue. | a Lobo aguanta. | b Oso aguanta. | u Búho aguanta.
    V Encendido en marcha. No dejen que se acerquen. | t Por aquí no pasa ni el aire, doctora.`),
};
/** Frases que la tropa grita sobre el terreno: ya salían escritas sobre sus cabezas y ahora también se oyen. */
export const GRITOS = {
  a: ['¡Contacto!', '¡A cubierto!', '¡Por el flanco!', '¡Atrás, cubriendo!', '¡Granada!', '¡Humo!', '¡Recargando!', '¡Cúbreme, recargo!', '¡Adentro!', '¡Brecha!', '¡Edificio despejado!', '¡Asalto, asalto!', 'Estabilizado', '¡Quietos! Cable en el suelo', '¡Dron abajo!'],
  b: ['¡Tiradores al frente!', '¡Mortero! ¡Dispersaos!', '¡Repliegue por mitades!', '¡Nos echan encima!', '¡Granada!', '¡Cargador!', '¡Recargando!', '¡Entrando!', 'Azotea asegurada', '¡Limpio!', 'Listos para entrar', 'Vuelve a la línea', '¡Alto! Artefacto', '¡Bomba en la ruta!', '¡Fuego en el agujero!', '¡Fuego en el hoyo!', '¡Alto! Explosivo en el suelo'],
};
/** Nombre del audio de una frase: la voz y una huella del texto. */
export function idVoz(q, t) { let h = 0x811c9dc5; for (const c of new TextEncoder().encode(t)) { h ^= c; h = Math.imul(h, 0x01000193) >>> 0; } return `r_${q}_${h.toString(36)}`; }
/** «a Hola | @m» → [['a', 'Hola'], ['m', null]] */
export const lee = (s) => s.split(' | ').map((l) => (l[0] === '@' ? [l[1], null] : [l[0], l.slice(2)]));
/** Todas las frases que necesitan audio, sin repetir. */
export function frases(extra = []) {
  const o = new Map(), pon = (q, t) => o.set(idVoz(q, t), [q, t]);
  for (const [q, L] of Object.entries(OK)) for (const t of L) pon(q, t); for (const [q, L] of Object.entries(GRITOS)) for (const t of L) pon(q, t); for (const L of Object.values(CHARLAS)) for (const s of L) for (const [q, t] of lee(s)) if (t) pon(q, t); for (const [q, t] of extra) pon(q, t); return o;
}
