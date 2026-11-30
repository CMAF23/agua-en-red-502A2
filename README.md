# Agua en Red

**Equipo 502_A_2** · Ingeniería de Software · Universidad Tecnológica de la Mixteca

Integrantes: Carlos Manuel Acevedo Flores (líder), Samantha Noyola Contreras, Jonathan David Mendoza Vázquez.

Etapa 1 (simulación) del sistema para supervisar depósitos y bombas de instalaciones de abastecimiento de agua: alarmas con responsable, escalamiento y cierre verificado; órdenes a bombas con aprobación y resultado explicado; límites propuestos y aprobados; bitácora consultable. El alcance es el que aceptó la cliente en la minuta del 26 nov 2026: 3 instalaciones simuladas, cada una con 2 depósitos y 2 bombas, lecturas cada 10 s y fallas que se pueden provocar durante la demostración.

## Requisitos

- Node.js 22.5 o posterior (usa `node:sqlite`, `node:http` y `node:test`, que vienen con Node). No hay dependencias que instalar.

## Cómo correrla

```bash
npm start            # tiempos reales de la minuta: lecturas 10 s, escalamiento 2 y 5 min, sin confirmación 20 s
npm run demo:rapida  # misma app con tiempos cortos para la exposición (ver tabla)
npm test             # pruebas automatizadas (CD-01 a CD-06 y reglas)
```

Abrir http://localhost:4380. El puerto se cambia con `PORT`. La base vive en memoria y se reinicia en cada arranque; para conservarla, `DB_ARCHIVO=datos/agua.db npm start`.

`npm run demo:rapida` usa la sintaxis `VAR=valor` de Linux y macOS. En Windows, definir las variables antes con `set` (cmd) o `$env:` (PowerShell) y correr `npm start`.

### Tiempos configurables (milisegundos)

| Variable | Por omisión | demo:rapida | Qué controla |
|---|---|---|---|
| `TICK_MS` | 10000 | 2000 | Lectura del simulador por equipo |
| `COM_PERDIDA_MS` | 30000 | 6000 | Sin lectura válida = sin comunicación |
| `ESC_SUP_RECONOCER_MS` | 120000 | 20000 | Escalar al supervisor si no se reconoce |
| `ESC_SUP_RESOLVER_MS` | 300000 | 50000 | Escalar al supervisor si no se resuelve |
| `ESC_DN_RECONOCER_MS` | 120000 | 20000 | Aviso a Dirección Nacional tras el escalamiento, sin reconocer |
| `ESC_DN_RESOLVER_MS` | 300000 | 50000 | Aviso a Dirección Nacional tras el escalamiento, sin resolver |
| `SIN_CONFIRMACION_MS` | 20000 | 20000 | Orden enviada sin confirmación |
| `SIM_RESPUESTA_MS` | 1500 | 1500 | Retraso con que el simulador contesta una orden |
| `REVISAR_MS` | 1000 | 1000 | Ciclo de vigilancia |
| `SELLO_ATRASO_MS`, `SELLO_ADELANTO_MS` | 30000, 5000 | igual | Validación del sello de las lecturas |

## Usuarios de prueba

Se eligen en el selector "Usuario" (arriba a la derecha). No hay contraseña en esta etapa; el servidor valida rol, región y "nadie aprueba lo suyo" en cada acción.

| Id | Nombre | Rol | Ve |
|---|---|---|---|
| oper1 | Ana López | Operador | INST-01 Huajuapan |
| oper2 | Luis Martínez | Operador | INST-02 Tlaxiaco |
| oper3 | Rosa Jiménez | Operador | INST-03 Pinotepa |
| sup1 | Jorge Ramírez | Supervisor regional | Región Mixteca (INST-01 y INST-02) |
| sup2 | Elena Cruz | Supervisor regional | Región Costa (INST-03) |
| dn1 | Marta Sánchez | Dirección Nacional | Todas |
| dn2 | Raúl Torres | Dirección Nacional | Todas |

Un enlace puede fijar el usuario: `http://localhost:4380/?u=sup1#alarmas`.

Equipos: `INST-0n-DEP-01/02` (depósitos de 10 000 L) e `INST-0n-BOM-01/02` (bombas). La bomba B1 toma agua del depósito D1 y la B2 del D2 (para la regla de nivel al arrancar). Todos los depósitos inician con el límite de la tabla 2.10 aprobado (alarma con menos de 20 % o más de 90 %; arranque entre 25 % y 90 %), salvo **INST-03-DEP-02**, el "depósito nuevo" del caso CD-05, que inicia sin límite.

## Pantallas

| Pestaña | Para qué |
|---|---|
| Instalaciones | Nivel, estado y modo de cada equipo, última lectura válida (hora local y UTC) y banderas. |
| Alarmas | Lista, detalle, reconocer, solicitar cierre y la bitácora de la alarma. |
| Órdenes | Solicitar, aprobar o rechazar, reintentar o cancelar una orden SIN CONFIRMACIÓN, y su bitácora. |
| Límites | Proponer (supervisor) y aprobar o rechazar (Dirección Nacional). |
| Bitácora | Todos los eventos con fecha y hora, actor, equipo y evento; filtros por equipo y por evento. |
| Fallas (demo) | Panel para provocar las fallas acordadas y depurar lecturas. |
| Avisos | Avisos internos del usuario: alarma asignada, escalamiento, aviso a Dirección Nacional, orden sin confirmación. |

## Cómo provocar cada falla en la demo

Se recomienda `npm run demo:rapida`. Todas las acciones del panel quedan en la bitácora como FALLA PROVOCADA.

### CD-01 · Alarma que escala con el sensor incomunicado y cierre con lectura válida
1. Usuario **sup1**. En **Fallas (demo)**, fila `INST-01-DEP-01`, escribir `95` y pulsar **Fijar**.
2. En la siguiente lectura aparece la alarma NIVEL ALTO en **Alarmas** (aviso para Ana López).
3. No reconocerla. A los 2 min (20 s en demo rápida) se marca **Escalada** y llega un aviso a sup1.
4. En **Fallas (demo)**, misma fila, pulsar **Incomunicar**. A los 30 s (6 s) el depósito queda "Sin comunicación" y la alarma muestra **Sin verificar**; la pérdida de comunicación aparece en la bitácora como evento propio.
5. A los 2 min del escalamiento (20 s) aparece **Aviso a DN** con hora y destinatarios. Cambiar a **dn1** y abrir **Avisos** para verlo.
6. Pulsar **Restablecer**: vuelve la comunicación con el nivel todavía en 95 %. La alarma sigue ABIERTA (CONDICIÓN VERIFICADA: SIGUE FUERA DE LÍMITE).
7. Pulsar **Normal** en el nivel. La primera lectura dentro del límite cierra la alarma y se ve la **copia de la lectura de cierre**.
8. En **Alarmas**, la columna derecha muestra la secuencia completa de la bitácora.

### CD-02 · Bomba en modo manual
1. **Fallas (demo)**, fila `INST-01-BOM-01`, **Pasar a manual**. En **Instalaciones** la bomba muestra "Modo manual" tras la siguiente lectura.
2. Usuario **oper1**, **Órdenes**: bomba `INST-01-BOM-01`, Arrancar, **Solicitar**.
3. Usuario **sup1**: **Aprobar**. La orden queda RECHAZADA con motivo "bomba en modo manual" y la bomba no cambia.

### CD-03 · Orden sin confirmación a los 20 s
1. **Fallas (demo)**, fila `INST-01-BOM-02`, **No confirmar órdenes**.
2. **oper1** solicita arrancar `INST-01-BOM-02`; **sup1** la aprueba. Pasa a ENVIADA y RECIBIDA (acuse).
3. A los 20 s pasa a **SIN CONFIRMACIÓN** con el último estado conocido; sup1 recibe un aviso que no se puede descartar sin decidir.
4. Opcional: en **Fallas (demo)** aparece **Confirmación tardía**: se registra como evento aparte y la orden no se reescribe.
5. **sup1** pulsa **Reintentar** (una sola vez, mismo orden_id) o **Cancelar**.

### CD-04 · Aprobaciones y nadie aprueba lo suyo
1. **oper1** solicita una orden. Con **oper1**, **dn1** o **sup2** pulsar **Aprobar**: se rechaza con mensaje y queda APROBACIÓN DENEGADA en la bitácora. Con **sup1** sí se aprueba.
2. **sup1** solicita una detención programada (por ejemplo "Programar dentro de" 600 s). **sup1** no puede aprobarla; **dn1** sí.
3. **dn1** solicita una orden: solo **dn2** la aprueba (supuesto PEN-007).

### CD-05 · Límites propuestos y aprobados
1. **Fallas (demo)**, fila `INST-03-DEP-02`, fijar `93`. No se abre alarma: el depósito no tiene límite.
2. Usuario **sup2**, **Límites**: depósito `INST-03-DEP-02`, valores 20 / 25 / 88 / 88, **Proponer**. Sigue sin alarma.
3. Usuario **dn1**: **Aprobar**. En la siguiente lectura se abre la alarma NIVEL ALTO.

### CD-06 · Conservación de la lectura de cierre
1. Con la alarma cerrada de CD-01, en **Fallas (demo)**, sección "Depuración", dejar 31 días y pulsar **Depurar**.
2. El contador de lecturas guardadas baja a casi cero, pero la alarma sigue mostrando su copia de la lectura de cierre. Con 366 días la alarma ya no se conserva (un año).

### Otras fallas de apoyo
- **Lectura inválida**: envía una lectura con nivel 104 %; se rechaza (ERR-005) y sube el contador "Lecturas rechazadas".
- **Incomunicar una bomba encendida**: aparece en ESTADO DESCONOCIDO, no como apagada.
- Ojo al combinar fallas: si se fuerza un nivel bajo en `INST-0n-DEP-02`, los arranques de `INST-0n-BOM-02` quedan NO EJECUTADA por "nivel fuera de rango para arrancar".

## Estructura

```
src/
  config.js            tiempos y variables de entorno
  db.js                esquema SQLite, datos de prueba y clase BaseDatos
  Sistema.js           fachada y ciclo de vigilancia
  Simulador.js         simulador de campo y panel de fallas
  servidor.js          API JSON, SSE y archivos de la interfaz
  dominio/             Usuario, Instalacion, Equipo (Deposito, Bomba), Lectura, Limite, Alarma, Orden
  servicios/           Catalogo, Bitacora y Avisos, ReceptorLecturas, GestorAlarmas, Escalador, GestorOrdenes, GestorLimites
public/                interfaz (index.html, app.js, estilo.css)
pruebas/               node:test, un archivo por caso de la minuta, resultados.txt y problemas.md
docs/                  arquitectura.md (diseño) y ucd.md (diseño centrado en el usuario)
capturas/              pantallas 1440x900 de las tareas principales
herramientas/          capturas.mjs: prepara la demo por la API y toma las capturas
```

## Documentos

- [CAMBIOS.md](CAMBIOS.md): cambios respecto al alcance y uso de IA.
- [docs/arquitectura.md](docs/arquitectura.md): arquitectura, módulos, clases y estados.
- [docs/ucd.md](docs/ucd.md): usuarios, tareas y fallas.
- [pruebas/resultados.txt](pruebas/resultados.txt) y [pruebas/problemas.md](pruebas/problemas.md).
