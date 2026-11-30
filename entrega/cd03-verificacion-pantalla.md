# CD-03 · Verificación de los controles en pantalla

Direccion de Operacion pidio el 29 de noviembre de 2026 que, si las 35 pruebas automatizadas
corren sobre el servicio, se indicara **por separado** como se comprobaron los controles en la
pantalla del supervisor. Esta es esa verificacion.

- **Version verificada:** `6e0fa1e` (la interfaz y sus capturas).
- **Como se hizo:** un navegador real abre el panel como **supervisor regional (sup1)**, acciona
  cada control **con un clic en la pantalla** (no por la API) y se afirma lo que queda visible en
  la fila de la orden y en su panel de detalle. El escenario de partida si se monta por la API:
  lo que se verifica es la pantalla, no el montaje.
- **Herramienta:** `herramientas/verificacion-pantalla-cd03.mjs`
- **Capturas:** `evidencias/cd03-pantalla/`
- **Resultado:** 11 de 11 comprobaciones pasan.

| Clave | Control en pantalla | Lo que se afirma | Resultado | Lo que se leyó en pantalla | Captura |
|---|---|---|---|---|---|
| P-01 | Antes de comprobar, la pantalla no ofrece reintentar | la fila muestra «Comprobar con el simulador» y NO muestra «Reintentar» | Pasa | botones en pantalla: ["Comprobar con el simulador","Cancelar"] | `pantalla-1-sin-comprobar.png` |
| P-02 | La pantalla dice al supervisor que debe comprobar primero | el detalle contiene «comprobar primero con el simulador» | Pasa | texto del panel de detalle | `pantalla-1-sin-comprobar.png` |
| P-03 | Consultar en pantalla el resultado de la orden original antes de reintentar | tras el clic, el detalle muestra «Comprobación con el simulador: ejecutada» | Pasa | Orden 2bb58052 EJECUTADA Comprobación con el simulador: ejecutada · la bomba confirma la ejecución y su hora (sup1, 29/11/26, 11:22:26 p.m.) Ejecutó: 29/11/26, 11:22:17 p.m. · se s | `pantalla-2-caso-a-dos-horas.png` |
| P-04 | La pantalla distingue la hora de ejecución de la hora de confirmación | el detalle muestra «Ejecutó: …» y «se supo: …» con fecha y hora, y son distintas | Pasa | horas leídas en pantalla: 29/11/26, 11:22:17 p.m. y 29/11/26, 11:22:26 p.m. | `pantalla-2-caso-a-dos-horas.png` |
| P-05 | Si la orden sí se ejecutó, la pantalla no ofrece reintentar | la fila NO muestra «Reintentar» | Pasa | botones en pantalla: [] | `pantalla-2-caso-a-dos-horas.png` |
| P-06 | Si la orden no se ejecutó, la pantalla habilita un reintento | tras el clic, la fila muestra «Reintentar (una vez)» | Pasa | botones en pantalla: ["Reintentar (una vez)","Cancelar"] | `pantalla-3-caso-b-reintento.png` |
| P-07 | Si el resultado sigue desconocido, la pantalla ofrece cerrar el seguimiento y no reintentar | la fila muestra «Cerrar seguimiento» y NO muestra «Reintentar» | Pasa | botones en pantalla: ["Cerrar seguimiento","Cancelar"] | `pantalla-4-caso-c-desconocido.png` |
| P-08 | El cierre de seguimiento pide el motivo en pantalla | al pulsar «Cerrar seguimiento» la pantalla pide el motivo | Pasa | la pantalla preguntó: «Motivo del cierre de seguimiento (queda en la bitácora)» | `pantalla-5-caso-c-cerrado.png` |
| P-09 | El motivo queda visible en el detalle de la orden | el detalle muestra «Seguimiento cerrado:» con el motivo escrito | Pasa | Orden b10654e5 SIN CONFIRMACIÓN Sin confirmación. No se marca como ejecutada. Último estado conocido: RECIBIDA (29/11/26, 11:22:42 p.m.). Comprobación con el simulador: desconocido | `pantalla-5-caso-c-cerrado.png` |
| P-10 | Tras cerrar el seguimiento la orden sigue «Sin confirmación» y sin reintento | el detalle conserva SIN CONFIRMACIÓN y la fila NO muestra «Reintentar» | Pasa | botones en pantalla: ["Cancelar"] | `pantalla-5-caso-c-cerrado.png` |
| P-11 | La comprobación y el cierre quedan en la bitácora que se ve en pantalla | la bitácora muestra los eventos de comprobación y de cierre de seguimiento | Pasa | texto de la pantalla de bitácora | `pantalla-6-bitacora.png` |

## Correspondencia con lo que pidio Direccion de Operacion

| Lo pedido en el hilo | Donde se ve | Comprobaciones |
|---|---|---|
| El supervisor puede consultar el resultado de la orden original antes de reintentar | boton «Comprobar con el simulador» en la fila; resultado en el panel de detalle | P-01, P-02, P-03, P-06 |
| Cerrar el seguimiento con motivo si el resultado sigue desconocido | boton «Cerrar seguimiento», que pide el motivo | P-07, P-08, P-09, P-10 |
| Distinguir la hora de ejecucion de la hora de confirmacion | «Ejecutó: …» y «se supo: …» en el panel de detalle | P-04, P-05 |
| Que todo quede en la bitacora | pantalla de bitacora | P-11 |
