# Agua en Red · Diseño de la etapa 1

Equipo 502_A_2. Este documento sigue los tres niveles de diseño del tema 4 (Diseño e Implementación): arquitectura, alto nivel y diseño detallado. Las fuentes son el SRS inicial (3 nov 2026) y la minuta de aceptación del 26 nov 2026, que manda sobre el SRS cuando hay diferencias.

## 1. Diseño de arquitectura

El sistema se ve como cuatro componentes que se comunican entre sí. No hay equipos reales: el simulador ocupa su lugar y habla con la aplicación usando los mensajes INT-001 (lectura), INT-002 (orden) e INT-003 (confirmación) definidos en el SRS.

```mermaid
flowchart LR
  subgraph Navegador
    UI["Interfaz web<br/>HTML + CSS + JS<br/>(INT-004)"]
  end
  subgraph Servidor["Servidor Node.js 22"]
    HTTP["Servidor HTTP<br/>API JSON + SSE"]
    APP["Núcleo de la aplicación<br/>(fachada Sistema)"]
    SIM["Simulador de campo<br/>3 instalaciones, 12 equipos"]
    DB[("SQLite<br/>node:sqlite")]
  end
  UI -- "peticiones con x-usuario" --> HTTP
  HTTP -- "evento 'cambio' (SSE)" --> UI
  HTTP --> APP
  APP --> DB
  SIM -- "INT-001 lectura cada 10 s" --> APP
  APP -- "INT-002 orden" --> SIM
  SIM -- "INT-003 confirmación" --> APP
  UI -. "panel de fallas" .-> HTTP -. "provocar falla" .-> SIM
```

Decisiones de arquitectura:

| Decisión | Motivo |
|---|---|
| Un solo proceso Node.js sin dependencias externas | La laptop del equipo tiene poca memoria y la demo debe arrancar con un comando. `node:http`, `node:sqlite` y `node:test` vienen con Node 22. |
| SQLite (en memoria por omisión, archivo con `DB_ARCHIVO`) | Guarda alarmas, órdenes, límites y bitácora con reglas de integridad (la bitácora tiene disparadores que impiden editarla o borrarla, RF-022). |
| Server-Sent Events | El navegador solo necesita saber que algo cambió; SSE es más simple que WebSocket y funciona con `node:http`. |
| Simulador dentro del mismo proceso, conectado por mensajes | Permite provocar fallas en la demo y en las pruebas sin red; los mensajes tienen la forma de INT-001 a INT-003 para cambiarlo después por equipos reales. |
| Autorización en el servidor | El selector de usuario manda el encabezado `x-usuario`; cada acción vuelve a validar rol, región y "nadie aprueba lo suyo" en el servidor (PER, RN-A2). |
| Tiempos por variables de entorno | Los 10 s, 30 s, 2 min, 5 min y 20 s de la minuta son los valores por omisión; las pruebas y la demo rápida los acortan. |

## 2. Diseño de alto nivel (módulos)

```mermaid
flowchart TB
  subgraph web["public/ (interfaz)"]
    index["index.html"] --- appjs["app.js<br/>vistas: Instalaciones, Alarmas, Órdenes,<br/>Límites, Bitácora, Fallas"]
  end
  subgraph src["src/"]
    servidor["servidor.js<br/>rutas, SSE, archivos estáticos"]
    sistema["Sistema.js<br/>fachada y ciclo de vigilancia"]
    simulador["Simulador.js"]
    config["config.js<br/>tiempos"]
    db["db.js<br/>esquema, datos de prueba, BaseDatos"]
    subgraph servicios["servicios/"]
      catalogo["Catalogo<br/>(repositorio)"]
      bit["Bitacora y Avisos"]
      receptor["ReceptorLecturas"]
      alarmas["GestorAlarmas"]
      escalador["Escalador"]
      ordenes["GestorOrdenes"]
      limites["GestorLimites"]
    end
    subgraph dominio["dominio/"]
      d["Usuario · Instalacion · Equipo/Deposito/Bomba<br/>Lectura · Limite · Alarma · Orden"]
    end
  end
  appjs -->|fetch y EventSource| servidor
  servidor --> sistema
  sistema --> servicios
  simulador <--> sistema
  servicios --> dominio
  catalogo --> db
  config --> sistema
```

| Módulo | Responsabilidad | Requisitos que cubre |
|---|---|---|
| `dominio/` | Entidades con sus reglas puras, sin acceso a datos: quién ve qué, quién aprueba, cuándo se escala, qué nivel provoca alarma. | PER-001 a PER-011, RN-001, RN-002, RN-A2, RN-A4, RN-A6, RN-011 |
| `servicios/Catalogo` | Lee de SQLite y entrega objetos del dominio. | DAT-001 a DAT-006 |
| `servicios/Bitacora` | Registra cada evento con fecha y hora, actor, equipo y evento; consulta con filtros. `Avisos` guarda los avisos internos. | RF-022, DAT-007, PEN-004 |
| `servicios/ReceptorLecturas` | Valida INT-001, actualiza la última lectura válida, detecta pérdida y regreso de comunicación. | RF-003, RF-019, RF-020, RN-007, RN-011 |
| `servicios/GestorAlarmas` | Abre, marca "sin verificar", reconoce y cierra con copia de la lectura de cierre. | RF-004 a RF-008, RN-A5, RN-A7, PEN-005 |
| `servicios/Escalador` | Escalamiento al supervisor (2 min sin reconocer o 5 min sin resolver) y aviso a Dirección Nacional (2 o 5 min tras escalar). | RN-002, RN-A6 |
| `servicios/GestorOrdenes` | Solicitud, aprobación por rol, verificación al llegar la hora, envío, confirmación, SIN CONFIRMACIÓN, **comprobación previa con el simulador**, reintento condicionado, cierre de seguimiento y cancelación. | RF-010 a RF-018, RF-021, RN-A1 a RN-A4, PEN-007, PEN-008, CD-03 |
| `servicios/GestorLimites` | Propuesta del supervisor y aprobación de Dirección Nacional. | RF-009, PEN-006, RN-A7 |
| `Sistema` | Fachada: une los servicios, ejecuta el ciclo de vigilancia cada segundo y depura lecturas. | DAT-003, DAT-005 |
| `Simulador` | Genera lecturas sin números aleatorios, contesta órdenes y permite provocar fallas. | RF-026, RF-027 |
| `servidor.js` | API JSON, SSE y archivos de la interfaz. | INT-004 |

## 3. Diseño detallado

### 3.1 Diagrama de clases

```mermaid
classDiagram
  direction LR
  class Sistema {
    +t: tiempos
    +ahora(): ms
    +catalogo: Catalogo
    +bitacora: Bitacora
    +recibirLectura(m)
    +recibirConfirmacion(m)
    +revisar()
    +solicitarOrden(uid, datos)
    +aprobarOrden(uid, id)
    +reconocerAlarma(uid, id, datos)
    +proponerLimite(uid, datos)
    +aprobarLimite(uid, id)
    +depurar(uid, dias)
    +estado(uid)
  }
  class Usuario {
    +id
    +nombre
    +rol
    +region
    +puedeVer(inst) bool
    +puedeAtenderAlarma(inst) bool
    +puedeSolicitarOrden(inst) bool
    +puedeProponerLimite(inst) bool
    +puedeAtenderSinConfirmacion(inst) bool
  }
  class Instalacion {
    +id
    +nombre
    +region
    +zona
    +operador
    +sinComunicacion(equipos) bool
  }
  class Equipo {
    +id
    +tipo
    +ultima_valida_en
    +sin_com
    +perdioComunicacion(ahora, t) bool
    +comunicacionReciente(ahora, t) bool
  }
  class Deposito {
    +nivel
    +bombaPareada
  }
  class Bomba {
    +estado_bomba
    +modo
    +enManual bool
    +estadoMostrado
    +depositoPareado
  }
  class Lectura {
    +equipoId
    +nivel
    +sello
    +motivoRechazo(equipo, ahora, t)
  }
  class Limite {
    +bajo
    +alto
    +arranque_min
    +arranque_max
    +estado
    +clasificar(nivel)
    +permiteArranque(nivel) bool
    +validarValores(v)$
  }
  class Alarma {
    +tipo
    +valor
    +estado
    +sin_verificar
    +escalada_en
    +aviso_dn_en
    +motivoEscalarSupervisor(ahora, t)
    +motivoAvisarDireccion(ahora, t)
    +copiaCierre
  }
  class Orden {
    +id
    +bomba
    +accion
    +estado
    +solicitante
    +rol_solicitante
    +intento
    +motivoNoAprobador(u, inst)
    +vencioConfirmacion(ahora, t) bool
    +puedeReintentar bool
    +comando(ahora) INT002
  }
  class Bitacora {
    +registrar(actor, equipo, evento, detalle, ref)
    +consultar(filtros)
  }
  class Avisos {
    +crear(para, texto, ref)
    +cerrar(campo, valor, quien)
  }
  class Catalogo {
    +usuario(id) Usuario
    +equipo(id, tipo) Equipo
    +limiteVigente(dep) Limite
    +alarma(id) Alarma
    +orden(id) Orden
  }
  class ReceptorLecturas {
    +recibir(mensaje)
    +revisarComunicacion(ahora)
  }
  class GestorAlarmas {
    +evaluarNivel(dep, nivel, sello)
    +marcarSinVerificar(equipoId)
    +reconocer(u, id, datos)
    +solicitarCierre(u, id)
  }
  class Escalador {
    +revisar(ahora)
    +escalarSupervisor(a, motivo, ahora)
    +avisarDireccion(a, motivo, ahora)
  }
  class GestorOrdenes {
    +solicitar(u, datos)
    +aprobar(u, id)
    +rechazar(u, id, motivo)
    +revisar(ahora)
    +recibirConfirmacion(m)
    +reintentar(u, id)
    +cancelar(u, id)
  }
  class GestorLimites {
    +proponer(u, datos)
    +aprobar(u, id)
    +rechazar(u, id, motivo)
  }
  class Simulador {
    +tick()
    +recibirOrden(cmd)
    +confirmarTarde(ordenId)
    +falla(tipo, equipo, valor, activo)
  }
  Equipo <|-- Deposito
  Equipo <|-- Bomba
  Sistema *-- Catalogo
  Sistema *-- Bitacora
  Sistema *-- Avisos
  Sistema *-- ReceptorLecturas
  Sistema *-- GestorAlarmas
  Sistema *-- Escalador
  Sistema *-- GestorOrdenes
  Sistema *-- GestorLimites
  Sistema --> Simulador : INT-002
  Simulador --> Sistema : INT-001, INT-003
  Instalacion "1" o-- "4" Equipo
  Deposito "1" -- "0..*" Limite
  Deposito "1" -- "0..*" Alarma
  Bomba "1" -- "0..*" Orden
  ReceptorLecturas ..> Lectura
  GestorAlarmas ..> Alarma
  GestorOrdenes ..> Orden
  GestorLimites ..> Limite
  Catalogo ..> Usuario
```

### 3.2 Estados de la alarma

```mermaid
stateDiagram-v2
  [*] --> ABIERTA: lectura válida fuera del límite APROBADO
  ABIERTA --> RECONOCIDA: operador o supervisor registra hallazgo y acción
  ABIERTA --> CERRADA: lectura válida dentro del límite
  RECONOCIDA --> CERRADA: lectura válida dentro del límite
  CERRADA --> [*]
  note right of ABIERTA
    Banderas: Escalada (2 min sin reconocer o 5 min sin resolver) y
    Aviso a Dirección Nacional (2 o 5 min tras escalar).
    Sin comunicación del sensor: la alarma sigue abierta y se marca
    SIN VERIFICAR; la pérdida de comunicación es un evento aparte.
    La siguiente lectura válida quita la marca; solo una lectura
    dentro del límite cierra la alarma y deja copia de esa lectura.
  end note
```

### 3.3 Estados de la orden

```mermaid
stateDiagram-v2
  [*] --> PENDIENTE: solicitud (arranque o detención programada)
  PENDIENTE --> PROGRAMADA: aprueba quien corresponde (nunca el solicitante)
  PENDIENTE --> RECHAZADA: el aprobador la rechaza con motivo
  PROGRAMADA --> NO_EJECUTADA: a la hora, sin comunicación o nivel fuera de rango
  PROGRAMADA --> RECHAZADA: a la hora, bomba en modo manual
  PROGRAMADA --> ENVIADA: verificaciones correctas, se manda INT-002
  ENVIADA --> RECIBIDA: acuse del simulador
  ENVIADA --> EJECUTADA: estado_confirmado
  RECIBIDA --> EJECUTADA: estado_confirmado
  ENVIADA --> RECHAZADA: simulador responde modo_manual
  ENVIADA --> SIN_CONFIRMACION: 20 s sin confirmación
  RECIBIDA --> SIN_CONFIRMACION: 20 s sin confirmación
  SIN_CONFIRMACION --> ENVIADA: supervisor reintenta (una sola vez, mismo orden_id)
  SIN_CONFIRMACION --> CANCELADA: supervisor cancela
  EJECUTADA --> [*]
  RECHAZADA --> [*]
  NO_EJECUTADA --> [*]
  CANCELADA --> [*]
  note right of SIN_CONFIRMACION
    Una confirmación tardía se registra como evento aparte
    (CONFIRMACIÓN TARDÍA) y no reescribe lo anterior.
  end note
```

### 3.4 Secuencia del caso CD-01

```mermaid
sequenceDiagram
  participant SIM as Simulador
  participant R as ReceptorLecturas
  participant GA as GestorAlarmas
  participant E as Escalador
  participant B as Bitacora
  SIM->>R: INT-001 D1 nivel 95 %
  R->>GA: evaluarNivel
  GA->>B: ALARMA ABIERTA
  Note over E: 2 min sin reconocer
  E->>B: ESCALAMIENTO A SUPERVISOR REGIONAL
  Note over SIM: sensor incomunicado
  R->>B: COMUNICACIÓN PERDIDA (evento aparte)
  R->>GA: marcarSinVerificar
  GA->>B: CONDICIÓN SIN VERIFICAR
  Note over E: 2 min tras el escalamiento
  E->>B: AVISO A DIRECCIÓN NACIONAL (destinatario y hora)
  SIM->>R: INT-001 D1 95 % (vuelve la comunicación)
  R->>B: COMUNICACIÓN RESTABLECIDA
  GA->>B: CONDICIÓN VERIFICADA: SIGUE FUERA DE LÍMITE
  SIM->>R: INT-001 D1 56 %
  GA->>B: LECTURA VÁLIDA DENTRO DEL LÍMITE
  GA->>B: ALARMA CERRADA (copia de la lectura)
```

### 3.5 Datos

Tablas de SQLite (ver `src/db.js`): `usuarios`, `instalaciones`, `equipos`, `lecturas` (se depuran a los 30 días), `limites`, `alarmas` (incluye la copia de la lectura de cierre: `cierre_equipo`, `cierre_valor`, `cierre_sello`; se conservan un año), `ordenes`, `avisos` y `bitacora` (solo inserción; dos disparadores rechazan `UPDATE` y `DELETE`).
