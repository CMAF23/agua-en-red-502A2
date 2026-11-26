# Problemas encontrados y cómo se resolvieron

1. **Reorganización a mitad del trabajo.** La primera versión tenía toda la lógica en una clase `Sistema`. Para seguir el diseño orientado a objetos del tema 4 se separó en `dominio/` y `servicios/`. Al moverlo, el simulador seguía llamando `sistema.todos(...)`, que ya no existía, y la prueba de humo falló. Se cambió a `sistema.base.todos(...)`.
2. **Celdas de acciones desalineadas.** En las capturas, las columnas de Acciones de Órdenes y Límites salían corridas: el `td` tenía `display:flex` y dejaba de comportarse como celda. Se movió el flex a un `div` interno.
3. **Formularios desbordados.** El selector de bomba se salía de su columna. Se puso ancho 100 % a los campos del formulario.
4. **Botón que el servidor rechaza.** Dirección Nacional veía "Reconocer" aunque el servidor responde 403. Se ocultó para ese rol.
5. **Bitácora de la alarma fuera de pantalla.** A 1440x900 la secuencia de CD-01 quedaba debajo del borde. Se pasó a dos columnas: detalle a la izquierda y bitácora a la derecha.
6. **Redibujo en vivo borraba lo escrito.** Cada aviso SSE vuelve a pintar la vista; si alguien escribía en un campo o tenía abierto un selector, se perdía. No se redibuja mientras un campo de formulario tiene el foco.
7. **Orden de prueba que nunca quedó SIN CONFIRMACIÓN.** En el guion de capturas, la orden sobre INST-02-BOM-02 terminó NO EJECUTADA: el mismo guion había forzado su depósito pareado al 12 % y la regla de nivel para arrancar la detuvo. La app hizo lo correcto; se cambió el guion y se dejó la advertencia en el README.
8. **`pkill -f` cerró la terminal.** Para detener el servidor se usó `pkill -f "src/servidor.js"`, que también coincidía con el propio comando. Ahora se detiene por PID.
9. **Pruebas que pasaron a la primera.** Para comprobar que no eran triviales se rompió el código a propósito: contar el aviso a Dirección Nacional desde la apertura (no desde el escalamiento) hizo fallar 2 pruebas de CD-01; cerrar la alarma con cualquier lectura hizo fallar 4 (CD-01 y CD-06). Se restauró el código.
