# Horda Cero en Steam

Guía para publicar el juego. Está dividida en lo que solo puede hacer la persona titular de la cuenta y lo que ya está preparado en este repositorio.

## Lo que solo puedes hacer tú

1. **Crear la cuenta de socio** en [Steamworks](https://partner.steamgames.com/). Usa tu nombre legal (como persona) o el de tu empresa: tiene que coincidir con el titular de la cuenta bancaria.
2. **Firmar los acuerdos** y rellenar banco e impuestos. La comprobación fiscal puede tardar hasta 30 días ([requisitos](https://partner.steamgames.com/doc/gettingstarted/onboarding)).
3. **Pagar los 100 $** del juego. No se devuelven, pero se recuperan cuando el juego pasa de 1.000 $ de ingresos ajustados ([tarifa](https://partner.steamgames.com/doc/gettingstarted/appfee)).
4. **Apuntar el número de aplicación** (App ID) que te den. Es público, no es un secreto: con él se compila la versión de verdad.

No compartas la contraseña de Steam, los códigos de Steam Guard ni los datos del banco con nadie, tampoco en un chat.

### Plazos que conviene contar

| Paso | Plazo |
|---|---|
| Desde el pago hasta poder publicar | 21 días como mínimo |
| Revisión de la página de la tienda | de 1 a 5 días laborables; se envía al menos 7 días antes |
| Página visible como «Próximamente» | 2 semanas como mínimo; cuanto antes salga, más deseados junta |
| Revisión del juego | de 1 a 5 días |

Fuentes: [publicar en Steam](https://partner.steamgames.com/doc/store/releasing) y [proceso de revisión](https://partner.steamgames.com/doc/store/review_process).

## Lo que ya está hecho

| Qué | Dónde |
|---|---|
| Textos de la tienda en español e inglés, etiquetas y requisitos | [`docs/steam/tienda.md`](steam/tienda.md) |
| Respuestas para el cuestionario de contenido y la declaración de IA | [`docs/steam/contenido.md`](steam/contenido.md) |
| Imágenes de la tienda y de la biblioteca | `docs/steam/imagenes/` |
| Tráiler de 45 s en español e inglés (vídeo entregado aparte, por su peso) y su miniatura | `tools/steam/trailer.cjs`, `tools/steam/monta.py` y `docs/steam/imagenes/trailer_miniatura.jpg` |
| Logros: nombres, descripciones e iconos en los dos idiomas | [`docs/steam/logros.md`](steam/logros.md) y `docs/steam/logros/` |
| Conexión con Steam (logros, invitaciones, nombre, idioma) | `desktop/steam.cjs` |

## Compilar la versión de Steam

Es el mismo juego sin instalador ni actualizador propio, porque de actualizar se encarga Steam. `HORDA_APP` es tu número de aplicación; sin él se usa el 480, el de pruebas de Valve.

```bash
npm install --no-save steamworks.js@0.4.0
```

```bash
node build.mjs && HORDA_APP=480 npx electron-builder --config desktop/steam-build.cjs --linux dir
```

En Windows se cambia `--linux` por `--win`. El resultado queda en `steam/completo/win-unpacked` o `steam/completo/linux-unpacked` (`steam/demo/…` la demo), y esa carpeta es la que se sube con SteamPipe.

Si Steam no está abierto o falla, el juego arranca igual y simplemente no hay logros de cuenta ni invitaciones.

## Ajustes en Steamworks

### Opciones de lanzamiento

- Windows: `Horda Cero.exe`
- Linux y Steam Deck: `horda-cero`

### Guardado en la nube

No hace falta código: Steam copia la carpeta de partidas. En **Aplicación > Steam Cloud**, 100 MB y 60 archivos por usuario, y esta ruta con raíz de sistema **[Cross-Platform]**:

| Raíz | Subcarpeta | Patrón |
|---|---|---|
| `WinAppDataRoaming` | `Horda Cero/partidas` | `*.json` |

Con dos excepciones: en Linux la raíz pasa a `LinuxHome` y la ruta a `.config/Horda Cero/partidas`; en Mac la raíz pasa a `MacAppSupport`.

### Logros

Se crean con los nombres de `docs/steam/logros.md`, que tienen que coincidir letra por letra.

### Invitaciones

El cooperativo usa salas de Steam solo para pasar el código de cinco letras. No hay que configurar nada más que permitir **Rich Presence**.

### Etiquetas de la página

Un jugador, cooperativo en línea, cooperativo en red local, logros de Steam, Steam Cloud y **compatibilidad parcial con mando**.

## Antes de publicar

- [ ] Probar en un Windows de verdad la versión compilada con tu App ID.
- [ ] Probar una invitación entre dos cuentas de Steam.
- [ ] Probar el mismo guardado en dos ordenadores.
- [ ] Pasar la sala del cooperativo a un alojamiento que no se duerma. Hoy tarda hasta un minuto en despertar.
- [ ] Contratar o montar un servicio de mapas para «Tu ciudad». Los públicos de OpenStreetMap son para uso moderado; se cambia con las variables `MAPAS_BUSCA`, `MAPAS_ZONA` y `MAPAS_AGENTE` del servidor, sin tocar el juego.
- [ ] Decidir si el código sigue siendo público.
