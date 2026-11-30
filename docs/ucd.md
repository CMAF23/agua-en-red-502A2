# Agua en Red · Diseño centrado en el usuario

Equipo 502_A_2. Análisis de tareas según el tema 4.3 (UCD): usuarios, tareas, contexto y datos. Fuentes: respuestas de la cliente (P1 a P17), SRS inicial y minuta del 26 nov 2026.

## 1. ¿Quién va a usar el sistema?

| Usuario | Quién es | Qué le importa | Usuarios de prueba |
|---|---|---|---|
| Operador local | Personal que atiende una instalación (la cliente lo llama "Operación"). Es el responsable asignado de las alarmas de su instalación. | Ver sus depósitos y bombas sin llamar a nadie, enterarse rápido de una alarma, pedir arranques o detenciones. | Ana López (INST-01), Luis Martínez (INST-02), Rosa Jiménez (INST-03) |
| Supervisor regional | Responsable de varias instalaciones de una región. | Atender alarmas escaladas, aprobar las órdenes de sus operadores, proponer límites, decidir qué hacer con una orden sin confirmación. | Jorge Ramírez (Mixteca: INST-01 y 02), Elena Cruz (Costa: INST-03) |
| Dirección Nacional | Dirección de operación; ve todas las instalaciones. | Aprobar límites, aprobar órdenes de supervisores (y de otra persona de Dirección Nacional), recibir avisos de alarmas que nadie atendió, consultar la bitácora. | Marta Sánchez, Raúl Torres |

## 2. Tareas principales del proceso

El proceso principal es "detectar una condición fuera de límite y atenderla con evidencia; operar bombas con aprobación y con resultado explicado". De ahí salen cinco tareas.

### T1. Revisar el estado de las instalaciones
- Quién: los tres roles (cada uno ve solo lo suyo: instalación, región o todas).
- Dónde y cada cuándo: en la oficina o en campo, desde un navegador; al inicio del turno y cada vez que llega un aviso. Las lecturas se actualizan solas cada 10 s.
- Pasos: 1) elegir su usuario; 2) abrir **Instalaciones**; 3) leer nivel de cada depósito contra su límite aprobado y estado y modo de cada bomba; 4) revisar banderas: "Sin comunicación", "ESTADO DESCONOCIDO", "Lecturas rechazadas", "Alarma".
- Datos que necesita: nivel en %, límite aprobado, estado y modo de la bomba, hora de la última lectura válida (local y UTC) y su antigüedad.
- Captura: `capturas/01-panel-instalaciones-supervisor.png`.

### T2. Atender una alarma
- Quién: operador responsable; supervisor regional si se escaló; Dirección Nacional recibe el aviso si nadie la atiende.
- Dónde y cada cuándo: cuando aparece el aviso; la minuta exige reacción en 2 min (si no, escala).
- Pasos: 1) abrir el aviso o la pestaña **Alarmas**; 2) seleccionar la alarma; 3) leer tipo, valor, límite y banderas (Escalada, Aviso a DN, Sin verificar); 4) escribir hallazgo y acción y pulsar **Reconocer**; 5) resolver en campo; 6) la alarma se cierra sola con la primera lectura válida dentro del límite y muestra la copia de esa lectura. **Solicitar cierre** explica por qué todavía no se puede cerrar.
- Datos: valor medido, límite, hora de apertura, responsable, quién la reconoció, a quién se escaló y cuándo, bitácora de la alarma.
- Captura: `capturas/02-detalle-alarma-con-bitacora-cd01.png`, `capturas/07-avisos-direccion-nacional.png`.

### T3. Solicitar y aprobar una orden de bomba
- Quién: solicita operador, supervisor o Dirección Nacional; aprueba según el rol del solicitante (operador → supervisor regional; supervisor → Dirección Nacional; Dirección Nacional → otra persona de Dirección Nacional). Nadie aprueba lo suyo.
- Dónde y cada cuándo: cuando hay que llenar un depósito o detener una bomba; de inmediato o programada.
- Pasos: 1) en **Órdenes**, elegir bomba, acción, duración y en cuánto tiempo; 2) **Solicitar** (queda PENDIENTE DE APROBACIÓN); 3) el aprobador cambia de usuario y pulsa **Aprobar** o **Rechazar** con motivo; 4) a su hora el sistema verifica comunicación, modo y nivel, y la envía; 5) se ve EJECUTADA solo con confirmación del simulador; si no hay confirmación en 20 s queda SIN CONFIRMACIÓN y el supervisor reintenta una vez o cancela.
- Datos: bomba, modo (remoto o manual), nivel del depósito, quién solicitó, quién debe aprobar, estado y motivo.
- Captura: `capturas/03-ordenes-crear-y-aprobar.png`.

### T4. Proponer y aprobar límites
- Quién: propone el supervisor regional de la región; aprueba Dirección Nacional.
- Dónde y cada cuándo: al dar de alta un depósito o al ajustar la operación; poco frecuente.
- Pasos: 1) en **Límites**, elegir depósito y escribir alarma baja, arranque mínimo y máximo y alarma alta; 2) **Proponer**; 3) Dirección Nacional pulsa **Aprobar** o **Rechazar**; 4) desde la aprobación, las lecturas fuera del límite abren alarma.
- Datos: valores en % y en litros (capacidad supuesta de 10 000 L), valor anterior, quién propuso y quién aprobó.
- Captura: `capturas/04-limites-propuesto-por-aprobar.png`.

### T5. Seguir lo que pasó en la bitácora
- Quién: los tres roles (cada uno ve los eventos de sus instalaciones).
- Dónde y cada cuándo: al revisar un caso, al final del turno o en una auditoría.
- Pasos: 1) abrir **Bitácora**; 2) filtrar por equipo o por evento; o abrir una alarma u orden para ver solo su secuencia.
- Datos: fecha y hora local y UTC, actor (usuario o proceso), equipo, evento y detalle.
- Captura: `capturas/06-bitacora-consultable.png`.

## 3. Herramientas y comunicación entre usuarios

- Hoy se comunican por teléfono y mensajes ("ya quedó", "operación exitosa"). En esta etapa la comunicación dentro del sistema son los **avisos internos** (botón "Avisos" arriba a la derecha): alarma asignada al operador, escalamiento al supervisor, aviso a Dirección Nacional y orden sin confirmación. Correo, SMS o WhatsApp quedan fuera de la etapa 1.
- El navegador es la única herramienta necesaria; la interfaz funciona en pantalla de escritorio (capturas a 1440x900) y se acomoda a pantalla angosta.

## 4. Qué pasa cuando todo sale mal (fallas de la demo)

Se provocan desde la pestaña **Fallas (demo)** (`capturas/05-panel-de-fallas-demo.png`).

| Falla | Qué ve el usuario | Qué permite y qué no | Evidencia |
|---|---|---|---|
| Nivel fuera de límite (CD-01, CD-05) | Barra roja, alarma ABIERTA con valor y límite; aviso al operador. | Reconocer; el cierre manual se rechaza con "condición activa". | ALARMA ABIERTA, ESCALAMIENTO, AVISO A DIRECCIÓN NACIONAL. |
| Sensor incomunicado y su regreso (CD-01) | Equipo "Sin comunicación"; la alarma sigue ABIERTA con "Sin verificar"; una bomba encendida aparece en ESTADO DESCONOCIDO, nunca como apagada. | No se envían órdenes a un equipo sin comunicación (NO EJECUTADA, "falta de comunicación"). Al volver, una lectura fuera de límite no cierra la alarma. | COMUNICACIÓN PERDIDA y COMUNICACIÓN RESTABLECIDA como eventos propios. |
| Bomba en modo manual (CD-02) | Chip "Modo manual" en la bomba; la orden aparece RECHAZADA con motivo "bomba en modo manual". | Ninguna orden remota, ni siquiera la detención. | ORDEN SOLICITADA, ORDEN APROBADA, ORDEN RECHAZADA con motivo. |
| Simulador que no confirma (CD-03) | La orden pasa a RECIBIDA y a los 20 s a SIN CONFIRMACIÓN, con el último estado conocido; aviso al supervisor que no desaparece. | Nunca se marca EJECUTADA sin confirmación. El supervisor **comprueba primero con el simulador**; según el resultado: se ejecutó (queda EJECUTADA con su hora real, reintento bloqueado), no se ejecutó (un reintento), o desconocido (cierra el seguimiento con motivo). | ORDEN ENVIADA (t), SIN CONFIRMACIÓN (t + 20 s), COMPROBACIÓN CON EL SIMULADOR, y después ORDEN EJECUTADA / REINTENTO HABILITADO / REINTENTO BLOQUEADO / SEGUIMIENTO CERRADO. |
| Lectura inválida (apoyo) | Contador "Lecturas rechazadas" en el equipo; el valor visible no cambia. | Se descarta; no abre alarma. | LECTURA RECHAZADA con código ERR-005, 006 o 007. |
| Aprobar lo propio (CD-04) | Mensaje "No puede aprobar su propia solicitud (ERR-010)". | La orden sigue PENDIENTE DE APROBACIÓN. | APROBACIÓN DENEGADA con el usuario que lo intentó. |
