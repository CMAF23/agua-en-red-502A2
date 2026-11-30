# Medicion de las cinco metricas de calidad

Medido el 30 de noviembre de 2026 sobre el commit en curso, con `node herramientas/metricas.mjs`.
Cada metrica lleva los datos que entraron y el resultado que salio, no solo la formula.

| N.º | Metrica | Datos de entrada | Resultado obtenido | Valor | Meta | ¿Cumple? |
|---|---|---|---|---|---|---|
| M1 | Cobertura de criterios verificados | 9 archivos de prueba con 35 criterios de aceptacion automatizados (CD-01 a CD-06, reglas de acceso y prueba HTTP con SSE) | 35 criterios aprobados, 0 fallidos | **100 %** | 100 % | Sí |
| M2 | Fallas reproducibles con respuesta conforme | los 9 escenarios E1 a E9 del SRS 2.9.2, ejecutados en 3 corridas completas de la bateria (35/35, 35/35, 35/35) | 9 de 9 escenarios con la respuesta esperada en las 3 corridas | **100 %** | 100 % | Sí |
| M3 | Clasificacion correcta de mensajes de entrada | lote sintetico de 300 mensajes con etiqueta esperada: 50 aceptada, 150 ERR-005, 50 ERR-006, 50 ERR-007 | 300 clasificados como debe, 0 mal clasificados | **100 %** | 100 % en un lote de 300 mensajes | Sí |
| M4 | Tiempo de deteccion de perdida de comunicacion | escenario E1 con reloj controlado, 10 repeticiones; umbral configurado COM_PERDIDA_MS = 30 s y ciclo de vigilancia de 1 s | tiempos medidos (s): 31, 31, 31, 31, 31, 31, 31, 31, 31, 31; peor caso 31 s | **31 s** | menor o igual a 31 s | Sí |
| M5 | Trazabilidad de requisitos | 28 requisitos funcionales aprobados en la linea base del SRS, revisados contra la matriz 2.14 | 27 con fuente, criterio y prueba asignados; 1 sin caso (RF-009, depende de PEN-006) | **96.4 %** | 100 % en la linea base | No |

## Escenarios de falla verificados (M2)

| Escenario | Falla | Prueba automatizada que lo verifica |
|---|---|---|
| E1 | Bomba en marcha sin comunicacion 60 s | CD-01: bitácora en el orden exacto de la minuta y criterios (a) a (e) |
| E2 | La comunicacion cae antes de la hora de la orden y reconecta despues | RN-004: sin comunicación la orden queda NO EJECUTADA y no se ejecuta al reconectar |
| E3 | Acuse sin cambio de estado | CD-03: ENVIADA (t) -> SIN CONFIRMACIÓN (t + 20 s), aviso visible y nunca EJECUTADA |
| E4 | Bomba en modo manual | CD-02: SOLICITADA (operador) -> APROBADA (supervisor) -> RECHAZADA "bomba en modo manual" |
| E5 | Nivel bajo en el deposito | RN-004 paso 4: nivel fuera de rango para arrancar |
| E6 | Alarma de nivel alto sin atender | CD-01 (c) variante: reconocida pero sin resolver, el aviso a Dirección Nacional sale en el minuto 5 |
| E7 | Lectura con nivel 104 % | Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011) |
| E8 | Lectura repetida con otro valor | Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011) |
| E9 | Lectura con sello atrasado | Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011) |

Hay metricas por debajo de la meta; se detallan arriba.
