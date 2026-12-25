# Criaturas en reserva

Seis monstruos terminados que de momento **no salen en el juego**. Están guardados aquí para una versión futura: con su malla de lejos, la de cerca, sus texturas y sus movimientos.

![Las seis criaturas, dentro del juego](muestra.jpg)

De izquierda a derecha:

| Criatura | Fichero | A quién sustituiría | Modelo original | Autor |
| --- | --- | --- | --- | --- |
| Mole | `z_brute~1` | Otro bruto | [Horror_Game_ Charchter](https://sketchfab.com/3d-models/none-2cff5b1c8fe84699ad2db021a4f978ee) | Moon Moon |
| Insecto | `z_bloat` | El hinchado | [Disgusting Fat Insect Monster Creature](https://sketchfab.com/3d-models/none-dd3555f3e90a489e87a68e6922f7846a) | Pigcraft |
| Furia | `z_scream` | El que grita | [Raging Horror Creature](https://sketchfab.com/3d-models/none-d419b1213e9149f7aea1a9cd37cb696d) | Purple.Point |
| Clavos | `z_scream~1` | Otro que grita | [Horror Humanoid Creature](https://sketchfab.com/3d-models/none-b5874b20f8c34b919a52eb3cb7dad94c) | Purple.Point |
| Pinchos | `z_runner` | El corredor | [Bloodspike Horror Creature](https://sketchfab.com/3d-models/none-efdc13de41904163aed0319b74c3d305) | Purple.Point |
| Manos | `z_runner~1` | Otro corredor | [Crimson Eyehand Abomination](https://sketchfab.com/3d-models/none-c27de05f75094cd681525a048613ba78) | Purple.Point |

Todos con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se han simplificado, repintado en parte y animado para el juego.

## Cómo activarlas

1. Copia los ficheros de la criatura de `reserva/monstruos/assets/` a `assets/` y los de `reserva/monstruos/assets/ropa/` a `assets/ropa/`. Las texturas van juntas: `zgrandes` lleva la mole y el insecto; `zagiles`, las otras cuatro.
2. Los nombres que acaban en `~1` son variantes: comparten esqueleto y movimientos con el principal del mismo nombre, así que la mole y las manos solo funcionan junto al `z_brute` y al `z_runner` con los que se hicieron. La mole va con el bruto que ya está en el juego.
3. Vuelve a construir con `node build.mjs`. El juego reconoce que son criaturas (`bicho`) y no les pone rostro humano.
4. Añade sus autores a `docs/CREDITOS.md` y a la pantalla de créditos.

Para rehacerlas desde los modelos originales: `tools/blender/monstruos.py` y las familias `reserva1` y `reserva2` de `tools/blender/ropa.py`.

## Por pulir

- El cadáver del insecto queda un poco por encima del suelo.
