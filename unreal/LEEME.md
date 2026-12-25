# Horda Cero en Unreal Engine (copia reducida)

Una partida corta del juego, hecha para **Unreal Engine 5**: defiendes el puesto de mando de una ciudad durante diez oleadas.
Usa los mismos soldados, infectados, bruto, tanque, edificios, movimientos y sonidos que el juego principal.

![Los mismos modelos de esta copia, colocados por sus propias reglas](montaje.jpg)

*Montaje hecho en Blender con los archivos de `Arte` y una partida real de la simulación. No es una captura de Unreal.*

## Cómo abrirla (Windows)

### La forma fácil

Descarga **[`Instalar.bat`](https://github.com/tincho1605/zombie-game/raw/claude/serene-dijkstra-6zyndx/unreal/Instalar.bat)** (clic derecho → *Guardar como*) y haz doble clic. Comprueba tu PC, instala Visual Studio y Epic Games Launcher desde sus webs oficiales, baja el juego a `C:\Horda`, lo compila y lo abre.
Solo tienes que iniciar sesión en Epic y pulsar *Instalar* en Unreal 5.8. Puedes cerrarlo y volver a abrirlo: sigue por donde iba y baja la última versión del juego.

### Paso a paso

1. Instala **Epic Games Launcher** y, dentro de él, **Unreal Engine 5.8** (pestaña *Unreal Engine* → *Biblioteca* → **+**). Es gratis para empezar y ocupa bastante: deja unos 100 GB libres.
2. Instala **Visual Studio 2022 Community** y marca **«Desarrollo de juegos con C++»**. Hace falta para compilar.
3. Descarga este repositorio (*Code* → *Download ZIP*) y descomprímelo en una ruta corta, por ejemplo `C:\Horda`.
4. Entra en la carpeta `unreal` y haz doble clic en **`Abrir.bat`**. Compila el juego y abre el editor.
5. La primera vez el editor importa los modelos él solo y avisa al acabar. Después pulsa el botón verde **Reproducir** (Alt+P).

Para tener un `.exe` que se pueda compartir, cierra el editor y haz doble clic en **`Empaquetar.bat`**. Sale en `Paquete\Windows`.

## Controles

| Acción | Tecla |
| --- | --- |
| Elegir tropa | clic, o arrastrar un recuadro (Mayús suma; doble clic, todas las del mismo tipo; **F**, todas) |
| Mandarla a un sitio | clic derecho |
| Comprar fusileros, ametralladora, tirador o tanque | **1**, **2**, **3**, **4** |
| Mortero y misil | **Q** y **E**, y clic en el objetivo |
| Que llegue ya la oleada (paga extra) | **Espacio** |
| Mover la cámara, acercar y girar | **WASD** o borde de la pantalla, rueda, **Z**/**X** o botón central |
| Volver a la base, velocidad ×2, pausa, ayuda | **B**, **Tab**, **P**, **H** |
| Jugar otra vez al terminar | **R** |

## Qué trae y qué no

**Trae:** 10 oleadas, 4 tipos de tropa, 4 tipos de infectado (algunos salen de la tierra), búsqueda de camino por la ciudad, línea de visión, mortero, misil, dinero, curación junto a la base, explosiones, fogonazos, trazadoras, cráteres, luces, cielo y niebla del motor.

**No trae** (sigue solo en el juego principal): historia, supervivencia, cooperativo, construcción, edificios que se rompen, helicópteros, guardado, voces y mezcla suave entre movimientos.

## Si algo falla

- **No compila:** mira `compila.log`. Casi siempre falta «Desarrollo de juegos con C++» en Visual Studio. `Instalar.bat` deja los errores copiados para pegarlos en el chat.
- **Se ven bloques grises o falta gente:** el detalle está en `Saved\Horda_importacion.txt`. Para repetir la importación, borra `Content\Horda` y vuelve a abrir `Abrir.bat`.
- **La imagen se ve muy clara u oscura:** cambia `AutoExposureMinBrightness` y `AutoExposureMaxBrightness` en `Source/HordaUE/HordaMundo.cpp` (más alto, más oscuro).

## Cómo está hecha

| Carpeta | Qué hay |
| --- | --- |
| `Arte` | Los modelos, movimientos, imágenes y sonidos exportados del juego con `tools/unreal/exporta.py` |
| `Source/HordaUE/Simulacion.*` | Las reglas del juego en C++ corriente, sin nada de Unreal |
| `Source/HordaUE/Horda*.cpp` | La parte de Unreal: mundo, cámara, ratón, interfaz y efectos |
| `Content/Python` | La importación automática y la creación de los materiales |
| `Pruebas` | Juega partidas enteras sin abrir Unreal para comprobar las reglas |

Las reglas se prueban solas, con seis partidas completas incluidas:

```bash
g++ -std=c++20 -O2 -I Source/HordaUE Pruebas/prueba.cpp Source/HordaUE/Simulacion.cpp -o prueba && ./prueba
```

**Estado:** las reglas, los modelos exportados y la importación están comprobados fuera del motor. La parte de Unreal se ha revisado contra la documentación de Epic, pero **todavía no se ha compilado en un equipo con Unreal**: la primera vez puede pedir algún ajuste.

## Créditos

Los modelos, movimientos y sonidos vienen de las mismas bibliotecas libres que el juego: están todas, con su autor y su licencia, en [`docs/CREDITOS.md`](../docs/CREDITOS.md).
Unreal Engine es de Epic Games y tiene su propia licencia.
