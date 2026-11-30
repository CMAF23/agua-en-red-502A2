# Resolución de CD-03 · Aceptada por el cliente

**Fecha:** 29 de noviembre de 2026
**Cliente:** Patricia Ríos, Dirección de Operación · Agua en Red
**Equipo:** 502_A_2
**Canal:** hilo del proyecto (Slack, canal `general`)

## Resolución

Dirección de Operación **acepta CD-03** y **da por cerrada la verificación de PEN-008** para el
piloto simulado de Agua en Red, con base en los resultados y registros reportados para el commit
`5ee689f`. El informe de referencia queda en `b69f7d0`.

La evidencia cubre los tres resultados que el cliente pidió comprobar:

1. **La orden sí se ejecutó.** El reintento queda bloqueado. La bitácora conserva el aviso de los
   20 segundos y distingue la hora de ejecución de la hora de confirmación. Si la hora de ejecución
   se desconoce, queda asentado.
2. **La orden no se ejecutó.** El supervisor regional puede reintentar una sola vez, después de
   comprobar el resultado y siempre que la bomba admita órdenes remotas.
3. **El resultado sigue siendo desconocido.** El supervisor cierra el seguimiento con un motivo, la
   orden conserva el estado «Sin confirmación» y el reintento queda bloqueado.

## Trazabilidad

| Elemento | Referencia |
|---|---|
| Caso de prueba | CD-03 · Comprobación previa al reintento |
| Commit de implementación | `5ee689f` |
| Commit del informe | `b69f7d0` |
| Repositorio | https://github.com/CMAF23/agua-en-red-502A2 |
| Informe de pruebas | 35 de 35 aprobadas (`npm test`) |
| Evidencia de bitácora | `entrega/cd03-evidencia-bitacora.md` |
| Capturas de la interfaz | `evidencias/cd03/` |
| Aceptación del cliente | `evidencias/aceptacion/patricia-acepta-cd03.png` |
| Reporte entregado | `entrega/CD03.pdf` |

## Estado de los puntos

| Punto | Estado |
|---|---|
| **CD-03** | **Caso aceptado** por el cliente |
| **PEN-007** | **Decisión acordada** con Dirección de Operación (no supuesto del equipo) |
| **PEN-008** | **Decisión acordada**; verificación cerrada por el cliente |

## Cita textual del cliente

> «Acepto CD-03 y doy por cerrada la verificación de PEN-008 para el piloto simulado de Agua en Red,
> con base en los resultados y registros que reportan para el commit 5ee689f. El informe de
> referencia queda en b69f7d0. [...] Registren esta resolución en la minuta y el SRS. Vinculen CD-03
> con el commit de implementación, el informe de las 35 pruebas reportadas como aprobadas y el
> archivo entrega/cd03-evidencia-bitacora.md. Dejen PEN-007 y PEN-008 como decisiones acordadas y
> CD-03 como caso aceptado. Con eso queda cerrada mi revisión de este punto por escrito.»
>
> — Patricia Ríos, Dirección de Operación · Agua en Red, 29 de noviembre de 2026

## Confirmación de cierre y trazabilidad por versión (29 nov 2026, 23:05)

Dirección de Operación confirmó el cierre y fijó cómo debe entregarse la trazabilidad:

> «CD-03 queda aceptado para el piloto simulado, conforme a mi resolución de las 21:24 sobre la
> implementación 5ee689f. Tomen esa resolución como referencia para el cierre en la minuta y el SRS.
> PEN-007 y PEN-008 quedan registrados como decisiones acordadas. Fue acertado detectar que la
> comprobación previa existía en el servicio, pero el supervisor todavía no podía hacerla desde su
> pantalla. Para la entrega, dejen claro que 5ee689f corresponde a la implementación sobre la que
> emití mi resolución y 6e0fa1e corresponde a la interfaz posterior y a sus capturas. Asocien a cada
> versión su evidencia de pruebas. En la ficha de 6e0fa1e, señalen dónde se ve que el supervisor
> puede consultar el resultado de la orden original antes de reintentar, cerrar el seguimiento con
> motivo si el resultado sigue siendo desconocido y distinguir la hora de ejecución de la hora de
> confirmación. Si las 35 pruebas se ejecutaron sobre el servicio, indiquen por separado cómo
> comprobaron esos controles en pantalla.»
>
> — Patricia Ríos, Dirección de Operación · Agua en Red, 29 de noviembre de 2026

### Lo que el equipo dejó asentado en respuesta

| Lo pedido | Dónde queda |
|---|---|
| Separar qué es `5ee689f` y qué es `6e0fa1e` | `entrega/cd03-fichas-version.md` |
| Evidencia de pruebas por versión | ficha de cada versión: 35 de 35 sobre el servicio en ambas, ejecutadas sobre cada commit |
| Dónde se ve cada control en la pantalla de `6e0fa1e` | tabla de la ficha de `6e0fa1e`, con captura y código |
| Cómo se comprobaron los controles en pantalla, por separado | `entrega/cd03-verificacion-pantalla.md`, 11 de 11 comprobaciones, con clics reales en el navegador y capturas en `evidencias/cd03-pantalla/` |

La resolución de referencia para el cierre sigue siendo la de las **21:24 sobre `5ee689f`**.

## Cierre de la revisión (30 nov 2026, 00:06)

Dirección de Operación dio por cerrada la revisión de CD-03, incluida la interfaz del supervisor:

> «Doy por cerrada la revisión de CD-03, incluida la interfaz del supervisor, para el piloto simulado
> de Agua en Red. El informe distingue correctamente la evidencia de cada versión. 5ee689f
> corresponde al servicio que acepté en mi resolución de las 21:24. 6e0fa1e incorpora los controles
> del supervisor y documenta 11 de 11 comprobaciones en navegador, por separado de las 35 pruebas del
> servicio que reportan como aprobadas en cada versión. La verificación en pantalla cubre lo que
> pedí: el supervisor debe comprobar el resultado de la orden original antes de poder reintentar,
> puede cerrar el seguimiento con un motivo si el resultado sigue siendo desconocido y puede
> distinguir la hora de ejecución de la hora de confirmación. La documentación de cierre en c5b4511
> deja trazable mi decisión. Pueden dar por concluida esta revisión en la minuta y el SRS, con CD-03
> aceptado y PEN-007 y PEN-008 como decisiones acordadas.»
>
> — Patricia Ríos, Dirección de Operación · Agua en Red, 30 de noviembre de 2026

**Estado final: CD-03 aceptado y revisión cerrada.** No queda ningún punto abierto de esta revisión.
