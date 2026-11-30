# CD-03 · Reporte de corrección

**Para:** Patricia Ríos, Dirección de Operación · Agua en Red
**De:** Equipo 502_A_2
**Fecha:** 29 de noviembre de 2026

Buenas tardes, Patricia. Publicamos la corrección de CD-03 con lo que nos pidió. Abajo va el commit,
el resultado de las pruebas sobre esa versión, qué prueba verifica cada uno de los tres casos y
dónde están los registros de bitácora.

## 1. Versión y pruebas

| | |
|---|---|
| Commit | `<pendiente de publicar>` |
| Pruebas ejecutadas sobre esa versión | **35 de 35 pasan**, 0 fallan |
| Cómo reproducirlo | `npm test` dentro de `app/` |

Las 27 pruebas de `c43258f` que mencionó correspondían al avance anterior. Esta versión trae 35:
las anteriores más ocho nuevas de CD-03.

## 2. Qué cambió

Tenía razón en el señalamiento: el supervisor podía reintentar sin comprobar antes qué había pasado
con la orden original. Ya no se puede. **Sin comprobación previa no hay reintento**, y el sistema lo
rechaza con ese motivo explícito.

La comprobación consulta al simulador y queda registrada en la bitácora con **la orden, la hora, el
usuario y el resultado**, como pidió. De ese resultado dependen los tres caminos.

## 3. Los tres casos, con la prueba que verifica cada uno

### Caso 1 · La orden original sí se ejecutó

El reintento queda **bloqueado**. La orden pasa a EJECUTADA con la **hora real** en que la bomba
ejecutó, y la hora en que llegó la confirmación se guarda **por separado**. El aviso de los 20
segundos se conserva en la bitácora, intacto.

| Prueba | Resultado |
|---|---|
| `CD-03 · CASO A: la orden SÍ se ejecutó; reintento bloqueado y dos horas distintas` | pasa |
| `CD-03 · CASO A sin hora: se deja constancia de que la hora exacta se desconoce` | pasa |

En el ejemplo de la evidencia, la bomba ejecutó a las **16:00:00** y se supo a las **16:01:20**: son
dos momentos distintos y los dos quedan registrados. Cuando la bomba **no sabe** a qué hora ejecutó,
la orden queda EJECUTADA y la bitácora dice que *la hora exacta se desconoce*, tal como lo pidió.

### Caso 2 · La orden original no se ejecutó

El reintento se habilita **una sola vez**, y únicamente después de que el simulador confirme el
resultado **y** se compruebe que la bomba admite órdenes remotas. Si la bomba está en modo manual,
el reintento **no** se habilita y la bitácora deja el motivo.

| Prueba | Resultado |
|---|---|
| `CD-03 · CASO B: la orden NO se ejecutó; se habilita un reintento, uno solo` | pasa |
| `CD-03 · CASO B: si la bomba no admite órdenes remotas, el reintento NO se habilita` | pasa |

### Caso 3 · El resultado sigue siendo desconocido

El supervisor puede cerrar el seguimiento **con un motivo**, que es obligatorio. La orden conserva
el resultado **Sin confirmación** y el reintento queda bloqueado.

| Prueba | Resultado |
|---|---|
| `CD-03 · CASO C: resultado desconocido; el supervisor cierra el seguimiento con un motivo` | pasa |

### Pruebas de respaldo de los tres casos

| Prueba | Qué asegura | Resultado |
|---|---|---|
| `CD-03 · sin comprobar NO se puede reintentar` | la comprobación previa es obligatoria | pasa |
| `CD-03 · la comprobación queda en bitácora con orden, hora, usuario y resultado` | el registro trae los cuatro datos que pidió | pasa |
| `CD-03 · solo el supervisor regional comprueba y cierra; queda constancia` | nadie más puede hacerlo | pasa |
| `CD-03: ENVIADA (t) -> SIN CONFIRMACIÓN (t + 20 s), aviso visible y nunca EJECUTADA` | el comportamiento de los 20 s no se rompió | pasa |
| `CD-03 / PEN-008: el supervisor reintenta una sola vez o cancela` | actualizada al acuerdo nuevo | pasa |
| `CD-03 contraste: sin la falla, la orden se confirma y queda EJECUTADA` | el caso normal sigue funcionando | pasa |

En ninguno de los tres casos la orden queda EJECUTADA por un reintento a ciegas.

## 4. Registros de bitácora

Van completos en **`entrega/cd03-evidencia-bitacora.md`**, con los cuatro escenarios renglón por
renglón: hora, actor, evento y detalle. Se regeneran con `node herramientas/evidencia-cd03.mjs`, y
como el reloj de pruebas arranca en una hora fija, el resultado es idéntico cada vez que se corre.

La bitácora sigue sin poder editarse ni borrarse: la base de datos lo impide y hay pruebas que lo
verifican.

## 5. Documentación

Actualizamos el registro de cambios, el documento de casos de uso y el de arquitectura. **PEN-007 y
PEN-008 aparecen ahora como decisiones acordadas con Dirección de Operación**, no como supuestos del
equipo, y se agregó la tabla de los tres caminos de CD-03 con su evidencia.

Quedamos atentos a su resolución por escrito sobre CD-03.

Equipo 502_A_2
