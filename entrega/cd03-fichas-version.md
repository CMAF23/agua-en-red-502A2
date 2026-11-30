# CD-03 · Ficha de las dos versiones que se entregan

Dirección de Operación pidió el 29 de noviembre de 2026 que quedara claro qué corresponde a cada
versión y que cada una llevara su evidencia de pruebas. Esta es esa separación.

| Versión | Qué es | Papel en el cierre de CD-03 |
|---|---|---|
| `5ee689f` | Implementación en el servicio | **Es la versión sobre la que Dirección de Operación emitió su resolución** del 29 nov, 21:24. |
| `6e0fa1e` | Interfaz del supervisor y sus capturas | Versión posterior. Expone en pantalla lo que `5ee689f` ya hacía en el servicio. |

---

## Ficha de `5ee689f` · implementación en el servicio

**Qué contiene.** La comprobación con el simulador antes del reintento, el cierre de seguimiento con
motivo, el registro por separado de la hora de ejecución y la hora de confirmación, y el bloqueo del
reintento sin comprobación previa. Todo ello en el dominio y los servicios:
`src/Simulador.js`, `src/servicios/GestorOrdenes.js`, `src/dominio/Orden.js`, `src/db.js`.

**Lo que esta versión todavía no tenía.** Las rutas HTTP y los controles en la pantalla del
supervisor. La capacidad existía en el servicio, pero el supervisor no podía accionarla desde su
panel. Dirección de Operación lo señaló y se corrigió en `6e0fa1e`.

**Evidencia de pruebas de esta versión.**

| Evidencia | Dónde | Resultado |
|---|---|---|
| Pruebas automatizadas sobre el servicio (`npm test`) | `pruebas/*.test.js` | **35 de 35 pasan, 0 fallan** |
| Pruebas específicas de CD-03 | `pruebas/cd03-comprobacion.test.js` (8 pruebas) | pasan |
| Registros de bitácora de los cuatro escenarios | `entrega/cd03-evidencia-bitacora.md` | reproducible con `node herramientas/evidencia-cd03.mjs` |
| Informe de referencia | commit `b69f7d0` | — |

Las 35 pruebas se ejecutaron sobre esta versión exacta, en una copia del repositorio situada en
`5ee689f`, el 29 de noviembre de 2026.

---

## Ficha de `6e0fa1e` · interfaz del supervisor

**Qué contiene.** Las rutas HTTP `POST /api/ordenes/:id/comprobar` y
`POST /api/ordenes/:id/cerrar-seguimiento` (`src/servidor.js:22-23`) y los controles en el panel
del supervisor (`public/app.js`).

**Dónde se ve cada cosa que pidió Dirección de Operación.**

| Lo pedido | Dónde se ve en la pantalla | Código | Captura | Comprobación |
|---|---|---|---|---|
| El supervisor **consulta el resultado de la orden original antes de reintentar** | Botón **«Comprobar con el simulador»** en la fila de la orden. Mientras no se pulsa, la fila no ofrece «Reintentar» y el detalle avisa: «El supervisor regional debe comprobar primero con el simulador…». Tras pulsarlo, el detalle muestra «Comprobación con el simulador: ejecutada / no ejecutada / desconocido» con quién la pidió y a qué hora. | `public/app.js:150`, `public/app.js:159-160` | `pantalla-1-sin-comprobar.png`, `pantalla-2-caso-a-dos-horas.png` | P-01, P-02, P-03, P-06 |
| **Cerrar el seguimiento con motivo** si el resultado sigue siendo desconocido | Botón **«Cerrar seguimiento»**, que pide el motivo antes de enviarlo. El motivo queda visible en el detalle como «Seguimiento cerrado: …» y la orden conserva «Sin confirmación», sin botón de reintento. | `public/app.js:151`, `public/app.js:160`, manejador del motivo en `public/app.js:259-265` | `pantalla-4-caso-c-desconocido.png`, `pantalla-5-caso-c-cerrado.png` | P-07, P-08, P-09, P-10 |
| **Distinguir la hora de ejecución de la hora de confirmación** | En el detalle de la orden: «**Ejecutó:** 29/11/26, 11:22:17 p.m. · **se supo:** 29/11/26, 11:22:26 p.m.». Si la bomba no da la hora, en su lugar se lee «hora desconocida». | `public/app.js:160` | `pantalla-2-caso-a-dos-horas.png` | P-04, P-05 |
| Que todo quede en la **bitácora** | Pantalla de Bitácora, con la comprobación y el cierre de seguimiento como eventos propios. | — | `pantalla-6-bitacora.png` | P-11 |

**Evidencia de pruebas de esta versión.**

| Evidencia | Dónde | Resultado |
|---|---|---|
| Pruebas automatizadas sobre el servicio (`npm test`) | `pruebas/*.test.js` | **35 de 35 pasan, 0 fallan** |
| Verificación de los controles **en pantalla** | `entrega/cd03-verificacion-pantalla.md` | **11 de 11 comprobaciones pasan** |
| Capturas de la verificación en pantalla | `evidencias/cd03-pantalla/` (6 imágenes) | — |
| Capturas de los tres casos para el reporte | `evidencias/cd03/` (6 imágenes) | — |

**Nota honesta sobre las 35 pruebas.** Son el mismo conjunto en las dos versiones: `6e0fa1e` no
agregó pruebas automatizadas, porque cambió la interfaz y no la lógica. Por eso la comprobación de
los controles en pantalla se hizo aparte, con el navegador, y se reporta por separado en
`entrega/cd03-verificacion-pantalla.md`.
