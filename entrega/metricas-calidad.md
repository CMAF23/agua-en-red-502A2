# Las cinco métricas de calidad, medidas

Marco: la lista de diez métricas de calidad de software que da la materia
("Your Complete List of 10 Software Quality Metrics", diapositiva 17 de
"2. Administración de Proyectos de Software"). De esas diez se eligieron cinco,
las que se pueden medir con datos reales de este proyecto.
Medido el 30 de noviembre de 2026 en Linux 7.0.0-44-generic, Node v22.23.2,
con `node herramientas/metricas.mjs`.

| N.º | Métrica de la lista | Qué mide aquí | Datos de entrada | Resultado obtenido | Valor | Meta | ¿Cumple? |
|---|---|---|---|---|---|---|---|
| M1 | QA Metrics (n.º 9 de la lista) | Estado de la verificación: cuántos criterios se prueban, cuántos pasan y si el resultado se repite | 35 criterios automatizados sobre el servicio y 11 sobre los controles en pantalla; la batería se corrió 3 veces seguidas y también en un segundo entorno | 46 de 46 aprobados, 0 fallidos; las 3 corridas dieron el mismo resultado y la batería tarda 2.7 s | **100 %** | 100 % | Sí |
| M2 | Defect Metrics (n.º 7) | Defectos encontrados, quién los encontró y cuántos quedaron sin corregir | los 12 defectos registrados en pruebas/problemas.md durante todo el desarrollo, sobre 1811 líneas de producto | 10 los encontró el equipo y 2 el cliente; densidad 6.6 defectos por cada mil líneas; 0 quedaron sin corregir al entregar | **0 defectos abiertos** | 0 defectos abiertos | Sí |
| M3 | Size-Oriented Measurements (n.º 5) | Tamaño del producto y cuánto esfuerzo de prueba y de documentación sostiene ese tamaño | 21 archivos de producto, 1811 líneas; 780 líneas de pruebas; 617 líneas de herramientas de evidencia | 0.43 líneas de prueba por cada línea de producto; 86.2 líneas por archivo en promedio | **0.43 a 1** | al menos 0,30 a 1 | Sí |
| M4 | Dependencies Age (n.º 4) | Cuánto código ajeno carga el sistema y qué tan viejo puede volverse | las dependencias declaradas en package.json, de producción y de desarrollo | ninguna dependencia de terceros: el sistema usa solo la biblioteca estándar de Node (node:sqlite, node:http, node:test), así que no hay versiones que envejezcan ni cadena de suministro que vigilar | **0 dependencias** | las menos posibles | Sí |
| M5 | Customer Satisfaction (n.º 10) | Qué tanto de lo entregado aceptó el cliente y cuántas vueltas costó | las 2 entregas presentadas a Dirección de Operación en el hilo del proyecto y su respuesta por escrito | CD-03 aceptado y la revisión cerrada por escrito; 0 puntos abiertos al cierre; costó 2 rondas de corrección, y las 2 se publicaron el mismo día en que el cliente las pidió | **0 puntos abiertos** | 0 puntos abiertos | Sí |

## Las cinco de la lista que no se usaron, y por qué

- **Agile Metrics (n.º 1):** el equipo trabajó en dos incrementos muy cortos; con dos datos no hay velocidad que reportar sin inventarla.
- **Production Metrics (n.º 2):** el sistema no está en producción: corre contra un simulador, por acuerdo con el cliente.
- **Security Responses Metrics (n.º 3):** no hubo incidentes de seguridad que atender y el alcance no incluye exponer el sistema.
- **Function-Oriented Methods (n.º 6):** el conteo de puntos de función exige una línea base de comparación que el equipo no tiene todavía.
- **Pull Request (n.º 8):** el repositorio trabaja sobre una sola rama; no hay solicitudes de incorporación que medir.
