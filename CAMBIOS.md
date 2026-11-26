# Registro de cambios respecto al alcance

Base: SRS inicial (3 nov 2026) y minuta de aceptación (26 nov 2026). Cuando difieren, manda la minuta.

## Implementado según la minuta
- PEN-001: arranque y detención programada nacen PENDIENTE DE APROBACIÓN (RN-A1).
- PEN-002 y PEN-007 (supuesto): aprueba el supervisor (orden de operador), Dirección Nacional (orden de supervisor) u otra persona de Dirección Nacional (orden de DN). Nadie aprueba lo suyo; el intento queda en la bitácora.
- PEN-003: pérdida de comunicación como evento aparte; la alarma sigue abierta y "sin verificar".
- PEN-004: aviso interno a Dirección Nacional a los 2 min sin reconocer o 5 min sin resolver tras el escalamiento, con destinatario y hora.
- PEN-005: copia de la lectura de cierre guardada con la alarma; se conserva un año aunque se depuren las lecturas de 30 días.
- PEN-006: el supervisor propone límites, Dirección Nacional los aprueba; sin aprobar no generan alarmas.
- PEN-008 (supuesto): el supervisor regional atiende la orden SIN CONFIRMACIÓN: reintenta una vez o cancela.

## Decisiones que cambian el SRS
- La alarma se cierra sola con la primera lectura válida dentro del límite (minuta, CD-01 e). "Solicitar cierre" solo explica por qué aún no se puede. El estado final se llama CERRADA (el SRS decía RESUELTA).
- Bomba en modo manual: la orden queda RECHAZADA con motivo "bomba en modo manual" (minuta CD-02), no NO EJECUTADA.
- La detención inmediata también pide aprobación (lectura estricta de PEN-001).
- SIN CONFIRMACIÓN es un estado de la orden (el SRS lo tenía como bandera). Una confirmación tardía se registra aparte y no cambia el estado.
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
