# CD-03 · Evidencia de bitácora de los tres casos

Generada con `node herramientas/evidencia-cd03.mjs`. El reloj del entorno de prueba arranca en
una hora fija, por eso las horas son reproducibles: al volver a correrlo sale exactamente lo mismo.

En los tres casos la orden **nunca queda EJECUTADA por un reintento a ciegas**, y la comprobación
previa queda registrada con la orden, la hora, el usuario y el resultado.

## Caso A · La orden original SÍ se ejecutó

La bomba ejecutó la orden pero no avisó, así que el sistema la dio por no confirmada a los 20 s.
Al comprobar, el simulador reporta la ejecución y su hora.

- Estado final: **EJECUTADA**
- Intentos enviados: 1
- Comprobación: ejecutada por sup1 a las 2026-11-30 16:01:20 UTC
- Hora real de ejecución: 2026-11-30 16:00:00 UTC
- Hora en que llegó la confirmación: 2026-11-30 16:01:20 UTC
- Reintento habilitado: no
- Al intentar reintentar: `La orden no está SIN CONFIRMACIÓN (está EJECUTADA)`

| Hora (UTC) | Actor | Evento | Detalle |
|---|---|---|---|
| 2026-11-30 16:00:00 UTC | Ana López (operador) | **ORDEN SOLICITADA** | arrancar INST-01-BOM-02 por 600 s, hora 2026-11-30T16:00:00.000Z; la aprueba el supervisor regional |
| 2026-11-30 16:00:00 UTC | Jorge Ramírez (supervisor regional) | **ORDEN APROBADA** | queda PROGRAMADA para 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | proceso de órdenes | **ORDEN ENVIADA** | INT-002 intento 1 a las 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | simulador | **ACUSE RECIBIDO** | la bomba recibió la orden; falta confirmar el estado |
| 2026-11-30 16:00:20 UTC | proceso de órdenes | **SIN CONFIRMACIÓN** | 20 s sin confirmación; último estado conocido RECIBIDA (2026-11-30T16:00:00.000Z); aviso a Jorge Ramírez |
| 2026-11-30 16:01:20 UTC | Jorge Ramírez (supervisor regional) | **COMPROBACIÓN CON EL SIMULADOR** | resultado ejecutada: la bomba confirma la ejecución y su hora; la bomba sí admite órdenes remotas |
| 2026-11-30 16:01:20 UTC | Jorge Ramírez (supervisor regional) | **ORDEN EJECUTADA** | la bomba ejecutó la orden a las 2026-11-30T16:00:00.000Z (estado encendida); la confirmación llegó a las 2026-11-30T16:01:20.000Z |

## Caso A (variante) · Se ejecutó, pero se desconoce la hora exacta

- Estado final: **EJECUTADA**
- Intentos enviados: 1
- Comprobación: ejecutada por sup1 a las 2026-11-30 16:00:50 UTC
- Hora real de ejecución: **se desconoce** (la bomba no la sabe)
- Hora en que llegó la confirmación: 2026-11-30 16:00:50 UTC
- Reintento habilitado: no

| Hora (UTC) | Actor | Evento | Detalle |
|---|---|---|---|
| 2026-11-30 16:00:00 UTC | Ana López (operador) | **ORDEN SOLICITADA** | arrancar INST-01-BOM-02 por 600 s, hora 2026-11-30T16:00:00.000Z; la aprueba el supervisor regional |
| 2026-11-30 16:00:00 UTC | Jorge Ramírez (supervisor regional) | **ORDEN APROBADA** | queda PROGRAMADA para 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | proceso de órdenes | **ORDEN ENVIADA** | INT-002 intento 1 a las 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | simulador | **ACUSE RECIBIDO** | la bomba recibió la orden; falta confirmar el estado |
| 2026-11-30 16:00:20 UTC | proceso de órdenes | **SIN CONFIRMACIÓN** | 20 s sin confirmación; último estado conocido RECIBIDA (2026-11-30T16:00:00.000Z); aviso a Jorge Ramírez |
| 2026-11-30 16:00:50 UTC | Jorge Ramírez (supervisor regional) | **COMPROBACIÓN CON EL SIMULADOR** | resultado ejecutada: la bomba confirma que ejecutó, pero no sabe a qué hora; la bomba sí admite órdenes remotas |
| 2026-11-30 16:00:50 UTC | Jorge Ramírez (supervisor regional) | **ORDEN EJECUTADA** | la bomba ejecutó la orden (estado encendida); la hora exacta se desconoce. Se supo a las 2026-11-30T16:00:50.000Z |

## Caso B · La orden original NO se ejecutó

El simulador confirma que la bomba recibió la orden y no la ejecutó, y que admite órdenes remotas:
se habilita **un** reintento.

- Estado final: **SIN CONFIRMACIÓN**
- Intentos enviados: 2
- Comprobación: no_ejecutada por sup1 a las 2026-11-30 16:00:20 UTC
- Hora real de ejecución: (sin hora)
- Hora en que llegó la confirmación: (sin hora)
- Reintento habilitado: sí
- Al pedir un segundo reintento: `No se puede reintentar: solo se permite un reintento`

| Hora (UTC) | Actor | Evento | Detalle |
|---|---|---|---|
| 2026-11-30 16:00:00 UTC | Ana López (operador) | **ORDEN SOLICITADA** | arrancar INST-01-BOM-02 por 600 s, hora 2026-11-30T16:00:00.000Z; la aprueba el supervisor regional |
| 2026-11-30 16:00:00 UTC | Jorge Ramírez (supervisor regional) | **ORDEN APROBADA** | queda PROGRAMADA para 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | proceso de órdenes | **ORDEN ENVIADA** | INT-002 intento 1 a las 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | simulador | **ACUSE RECIBIDO** | la bomba recibió la orden; falta confirmar el estado |
| 2026-11-30 16:00:20 UTC | proceso de órdenes | **SIN CONFIRMACIÓN** | 20 s sin confirmación; último estado conocido RECIBIDA (2026-11-30T16:00:00.000Z); aviso a Jorge Ramírez |
| 2026-11-30 16:00:20 UTC | Jorge Ramírez (supervisor regional) | **COMPROBACIÓN CON EL SIMULADOR** | resultado no_ejecutada: la bomba recibió la orden y no la ejecutó; la bomba sí admite órdenes remotas |
| 2026-11-30 16:00:20 UTC | Jorge Ramírez (supervisor regional) | **REINTENTO HABILITADO** | la orden no se ejecutó y la bomba admite órdenes remotas: se permite un reintento |
| 2026-11-30 16:00:20 UTC | Jorge Ramírez (supervisor regional) | **ORDEN REINTENTADA** | intento 2 con el mismo orden_id |
| 2026-11-30 16:00:20 UTC | proceso de órdenes | **ORDEN ENVIADA** | INT-002 intento 2 a las 2026-11-30T16:00:20.000Z |
| 2026-11-30 16:00:20 UTC | simulador | **ACUSE RECIBIDO** | la bomba recibió la orden; falta confirmar el estado |
| 2026-11-30 16:00:40 UTC | proceso de órdenes | **SIN CONFIRMACIÓN** | 20 s sin confirmación; último estado conocido RECIBIDA (2026-11-30T16:00:20.000Z); aviso a Jorge Ramírez |

## Caso C · El resultado sigue siendo desconocido

La bomba dejó de contestar, así que la comprobación no puede determinar qué pasó. El supervisor
cierra el seguimiento con un motivo y la orden **conserva SIN CONFIRMACIÓN**.

- Estado final: **SIN CONFIRMACIÓN**
- Intentos enviados: 1
- Comprobación: desconocido por sup1 a las 2026-11-30 16:00:20 UTC
- Hora real de ejecución: (sin hora)
- Hora en que llegó la confirmación: (sin hora)
- Reintento habilitado: no
- Seguimiento cerrado a las 2026-11-30 16:00:20 UTC; motivo: se revisó en sitio y se dejó la bomba bajo vigilancia del operador
- Al intentar reintentar después del cierre: `No se puede reintentar: el seguimiento ya se cerró sin confirmación`

| Hora (UTC) | Actor | Evento | Detalle |
|---|---|---|---|
| 2026-11-30 16:00:00 UTC | Ana López (operador) | **ORDEN SOLICITADA** | arrancar INST-01-BOM-02 por 600 s, hora 2026-11-30T16:00:00.000Z; la aprueba el supervisor regional |
| 2026-11-30 16:00:00 UTC | Jorge Ramírez (supervisor regional) | **ORDEN APROBADA** | queda PROGRAMADA para 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | proceso de órdenes | **ORDEN ENVIADA** | INT-002 intento 1 a las 2026-11-30T16:00:00.000Z |
| 2026-11-30 16:00:00 UTC | simulador | **ACUSE RECIBIDO** | la bomba recibió la orden; falta confirmar el estado |
| 2026-11-30 16:00:20 UTC | proceso de órdenes | **SIN CONFIRMACIÓN** | 20 s sin confirmación; último estado conocido RECIBIDA (2026-11-30T16:00:00.000Z); aviso a Jorge Ramírez |
| 2026-11-30 16:00:20 UTC | Jorge Ramírez (supervisor regional) | **COMPROBACIÓN CON EL SIMULADOR** | resultado desconocido: la bomba no contesta la consulta; la bomba no admite órdenes remotas |
| 2026-11-30 16:00:20 UTC | Jorge Ramírez (supervisor regional) | **SEGUIMIENTO CERRADO** | motivo: se revisó en sitio y se dejó la bomba bajo vigilancia del operador; la orden conserva SIN CONFIRMACIÓN y no se reintenta |
