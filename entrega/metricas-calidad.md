# Las tres métricas de calidad, medidas

Marco: el **Triángulo de Calidad del Software** visto en clase (diapositivas 13 a 16 de
"1. Introducción a la Ingeniería de Software"). Se toma una característica de cada vértice,
con la definición que da la diapositiva, y se mide con datos reales.
Medido el 30 de noviembre de 2026 con `node herramientas/metricas.mjs`.

| N.º | Vértice | Característica | Fórmula | Datos de entrada | Resultado obtenido | Valor | Meta | ¿Cumple? |
|---|---|---|---|---|---|---|---|---|
| M1 | Operación | Corrección (Correctness) | criterios de aceptación del cliente verificados por una prueba aprobada / total de criterios × 100 | 35 criterios de aceptación automatizados repartidos en 9 archivos (CD-01 a CD-06, reglas de acceso y prueba HTTP con SSE), entre ellos los 9 escenarios de falla E1 a E9 que el cliente pidió comprobar | 35 criterios aprobados y 0 fallidos; los 9 escenarios de falla responden como está especificado | **100 %** | 100 % | Sí |
| M2 | Revisión | Facilidad de prueba (Testability) | criterios que se verifican sin intervención manual / total de criterios × 100 | 46 criterios en total: 35 sobre el servicio y 11 sobre los controles en pantalla; se ejecutan con un solo comando y sin servicios externos (base en memoria y reloj controlado) | 46 se verifican solos y 0 necesitan a una persona; la batería tarda 2.8 s y las 3 corridas dieron el mismo resultado | **100 %** | 100 % | Sí |
| M3 | Transición | Portabilidad (Portability) | entornos donde la batería completa da el mismo resultado, sin cambiar código ni configuración / entornos probados × 100 | 2 entornos distintos: la máquina de desarrollo (Node v22.23.2, x64, Linux 7.0.0-44-generic) y un servidor (Node v22.23.5, x86_64, Ubuntu 24.04.5 LTS (servidor 140.84.190.34)); el mismo código, sin cambios ni dependencias nativas | los 2 entornos dan 35 de 35, 0 fallidos | **100 %** | 100 % | Sí |

## La definición de cada característica, tal como la da la diapositiva

- **M1 · Corrección (Correctness)** (Operación): «El software debe cumplir todas las especificaciones que el cliente estableció.»
- **M2 · Facilidad de prueba (Testability)** (Revisión): «Probar el software debe ser fácil.»
- **M3 · Portabilidad (Portability)** (Transición): «Capacidad de cumplir las mismas funciones en todos los entornos y plataformas.»

## Escenarios de falla que entran en M1

| Escenario | Falla | Prueba automatizada que lo verifica |
|---|---|---|
| E1 | Bomba en marcha sin comunicacion 60 s | CD-01: bitácora en el orden exacto de la minuta y criterios (a) a (e) |
| E2 | La comunicacion cae antes de la hora de la orden y reconecta despues | RN-004: sin comunicación la orden queda NO EJECUTADA y no se ejecuta al reconectar |
| E3 | Acuse sin cambio de estado | CD-03: ENVIADA (t) -> SIN CONFIRMACIÓN (t + 20 s), aviso visible y nunca EJECUTADA |
| E4 | Bomba en modo manual | CD-02: SOLICITADA (operador) -> APROBADA (supervisor) -> RECHAZADA "bomba en modo manual" |
| E5 | Nivel bajo en el deposito | RN-004 paso 4: nivel fuera de rango para arrancar |
| E6 | Alarma de nivel alto sin atender | CD-01 (c) variante: el aviso a Dirección Nacional sale en el minuto 5 |
| E7 | Lectura con nivel 104 % | Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011) |
| E8 | Lectura repetida con otro valor | Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011) |
| E9 | Lectura con sello atrasado | Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011) |
