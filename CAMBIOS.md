# Registro de cambios respecto al alcance

Base: SRS inicial (3 nov 2026), minuta de aceptación (26 nov 2026) y el acuerdo por escrito con
Dirección de Operación del 29 de noviembre de 2026. Cuando difieren, manda lo más reciente.

## Implementado según la minuta
- PEN-001: arranque y detención programada nacen PENDIENTE DE APROBACIÓN (RN-A1).
- PEN-002 y PEN-007 (**decisión acordada con Dirección de Operación**, no supuesto del equipo): aprueba el supervisor (orden de operador), Dirección Nacional (orden de supervisor) u otra persona de Dirección Nacional (orden de DN). Nadie aprueba lo suyo; el intento queda en la bitácora.
- PEN-003: pérdida de comunicación como evento aparte; la alarma sigue abierta y "sin verificar".
- PEN-004: aviso interno a Dirección Nacional a los 2 min sin reconocer o 5 min sin resolver tras el escalamiento, con destinatario y hora.
- PEN-005: copia de la lectura de cierre guardada con la alarma; se conserva un año aunque se depuren las lecturas de 30 días.
- PEN-006: el supervisor propone límites, Dirección Nacional los aprueba; sin aprobar no generan alarmas.
- PEN-008 (**decisión acordada con Dirección de Operación**, no supuesto del equipo): el supervisor regional atiende la orden SIN CONFIRMACIÓN. Desde el acuerdo del 29 nov 2026, antes de reintentar **tiene que comprobar con el simulador** qué pasó con la orden original (ver abajo).

## CD-03 · ACEPTADO y REVISIÓN CERRADA por el cliente (29 y 30 nov 2026)

Dirección de Operación aceptó CD-03 por escrito el 29 de noviembre de 2026 y dio por cerrada la
verificación de PEN-008, con base en el commit `5ee689f` y el informe `b69f7d0`. **CD-03 queda como
caso aceptado**, y **PEN-007 y PEN-008 como decisiones acordadas**, no como supuestos del equipo.
El 30 de noviembre de 2026 el cliente dio además por **cerrada la revisión**, incluida la interfaz
del supervisor, y autorizó concluirla en la minuta y el SRS. Resolución completa, cierre y
trazabilidad en `minuta/resolucion-cd03-29nov.md`; aceptación en
`evidencias/aceptacion/`. Repositorio: https://github.com/CMAF23/agua-en-red-502A2

**Dos versiones en la entrega, a petición del cliente.** `5ee689f` es la implementación en el
servicio, la versión sobre la que Dirección de Operación emitió su resolución. `6e0fa1e` es la
interfaz posterior del supervisor y sus capturas: expone en pantalla lo que `5ee689f` ya hacía en
el servicio. Cada versión con su evidencia de pruebas en `entrega/cd03-fichas-version.md`.
Las 35 pruebas automatizadas corren sobre el servicio en ambas versiones; los controles de la
pantalla se comprobaron aparte, con el navegador, en `entrega/cd03-verificacion-pantalla.md`
(11 de 11), con capturas en `evidencias/cd03-pantalla/`.

## CD-03 · Comprobación previa al reintento (acuerdo del 29 nov 2026)

Dirección de Operación señaló que el supervisor podía reintentar sin comprobar antes qué había
pasado con la orden original. Se corrigió: **sin comprobación no hay reintento**. La comprobación
queda en la bitácora con la orden, la hora, el usuario y el resultado, y de ese resultado dependen
tres caminos:

| Resultado de la comprobación | Qué pasa con la orden | Reintento |
|---|---|---|
| **Sí se ejecutó** | Queda EJECUTADA con la **hora real** en que la bomba ejecutó. La hora en que llegó la confirmación se guarda **por separado**. Si la bomba no sabe la hora, se deja constancia de que se desconoce. El aviso de los 20 s se conserva. | Bloqueado |
| **No se ejecutó** | Sigue SIN CONFIRMACIÓN. | Se habilita **uno**, y solo si la bomba admite órdenes remotas |
| **Desconocido** | El supervisor cierra el seguimiento **con un motivo**; la orden conserva SIN CONFIRMACIÓN y nunca se marca EJECUTADA. | Bloqueado |

Evidencia de bitácora de los tres casos: `entrega/cd03-evidencia-bitacora.md`, reproducible con
`node herramientas/evidencia-cd03.mjs`. Pruebas: `pruebas/cd03-comprobacion.test.js`.

## Decisiones que cambian el SRS
- La alarma se cierra sola con la primera lectura válida dentro del límite (minuta, CD-01 e). "Solicitar cierre" solo explica por qué aún no se puede. El estado final se llama CERRADA (el SRS decía RESUELTA).
- Bomba en modo manual: la orden queda RECHAZADA con motivo "bomba en modo manual" (minuta CD-02), no NO EJECUTADA.
- La detención inmediata también pide aprobación (lectura estricta de PEN-001).
- SIN CONFIRMACIÓN es un estado de la orden (el SRS lo tenía como bandera). Una confirmación tardía se registra aparte y no cambia el estado por sí sola: solo la comprobación con el simulador puede llevar la orden a EJECUTADA, y entonces se guardan las dos horas.
- Dirección Nacional puede solicitar órdenes (necesario para PEN-007; el SRS decía que no).
- El primer escalamiento al supervisor ocurre una vez; no se repite la notificación al supervisor a los 5 min.

## Fuera de esta entrega (pendiente)
- RF-013 (editar una orden aprobada) y RF-015 (órdenes incompatibles en la misma bomba).
- RF-025 reportes consolidados: solo bitácora con filtros.
- Inicio de sesión real: se usa un selector de usuario (CAL-004 sigue pendiente).
- Severidad crítica (LIM-01 y LIM-06) no se distingue de la alerta media.
- El simulador no apaga la bomba al terminar la duración del arranque.
- Base en memoria por omisión (archivo opcional con DB_ARCHIVO).

## Diseño
- Código orientado a objetos (dominio y servicios separados) según el tema 4. Ver docs/arquitectura.md y docs/ucd.md.

## Uso de IA
Se usó Claude, de Anthropic, como asistente de programación para escribir código, pruebas y borradores de documentación. El equipo revisó el resultado, lo contrastó con la minuta y el SRS y es responsable de su contenido.
