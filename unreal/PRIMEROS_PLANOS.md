# Unreal: qué hacer al llegar a la PC y cómo mejorar lo que se ve de cerca

Información consultada el 31 de diciembre de 2026. Hasta que no estemos en la PC no se cambia nada.

## 1. Cómo está la copia

| Qué | Estado |
| --- | --- |
| Reglas de la partida (C++ sin Unreal) | Compiladas y probadas: todas las comprobaciones pasan |
| Parte de Unreal (mundo, cámara, interfaz) | **Sin compilar nunca**: aquí no hay Unreal. El primer intento será en la PC y pueden salir errores |
| `Instalar.bat` | Probado en Windows con un Unreal simulado |
| Modelos de `Arte` | Al día: los 10 personajes tienen los mismos polígonos que los del juego (el bruto, casi) |

## 2. Al llegar a la PC

1. Mirar la gráfica, la memoria y el espacio libre. Epic [recomienda](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine?lang=es-ES)
   Windows 11, 32 GB de memoria y 8 GB de memoria gráfica. Hacen falta unos 100 GB libres.
2. Descargar `Instalar.bat` y abrirlo (ver [LEEME.md](LEEME.md)).
3. En Epic Games Launcher elegir **Unreal 5.8**. El 10 de diciembre salió la [5.9](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-9-release-notes),
   pero el código está escrito para la 5.8. Primero que funcione; después se prueba la 5.9.
4. Si no compila, copiar lo que salga en la ventana y pegarlo en el chat.

## 3. La prueba para decidir

La misma calle con zombis en las dos versiones, con la cámara a tres distancias (alta, media y pegada a un soldado).
En cada una: una captura y los fotogramas por segundo. Con eso se decide si el cambio compensa.

## 4. Cómo mejorar los primeros planos

| Qué | Opciones | Condiciones |
| --- | --- | --- |
| Caras | [MetaHuman](https://www.metahuman.com/license) | Gratis hasta 1 millón de dólares de ingresos. Sirve también fuera de Unreal |
| Gente de la ciudad | [City Sample Crowds](https://www.fab.com/listings/903037e9-e1ac-4f41-96e8-1683c6fa7ad4) | Gratis, **solo para juegos hechos en Unreal**. Son civiles: habría que convertirlos en infectados |
| Soldados e infectados propios | Más polígonos en Blender, relieve horneado desde un modelo de alto detalle y texturas más grandes | Sin problemas de licencia. Es la opción que mantiene el estilo propio |
| Edificios y vehículos | City Sample (ciudad estadounidense, no se parece a Montevideo) o los propios con relieve | El de Epic, solo en Unreal |
| Suelos, muros y escombros | Megascans (en Fab) | Mirar precio y licencia al descargar. Los archivos originales **no** pueden ir a este repositorio, que es público: irían al privado |
| Explosiones y humo | Niagara, incluido en Unreal | Hay que rehacer los efectos actuales |

**Regla para no perder rendimiento:** el detalle alto solo para lo que está cerca de la cámara. De lejos, modelos ligeros repetidos.

## 5. Multitudes

La copia actual llega a unos 140 infectados a la vez. Para miles, Unreal tiene personajes instanciados
([MetaHuman Crowds](https://dev.epicgames.com/documentation/metahuman/metahuman-crowds-in-unreal-engine) y, en la 5.9,
los complementos *Mass*), pero **siguen siendo experimentales**. No conviene prometer miles de zombis antes de medirlo en la PC.

## 6. Lo que no sirve

La 5.9 trae exportación a navegador, pero es experimental y sin Nanite ni sombras virtuales: no sirve para este juego.
