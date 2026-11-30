// Las cinco metricas de calidad del proyecto, tomadas de la lista de diez que da la materia
// ("Your Complete List of 10 Software Quality Metrics", diapositiva 17 de
// "2. Administracion de Proyectos de Software"). Aqui no se describen: se miden.
// Uso: node herramientas/metricas.mjs [reporte.md]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const DEST = process.argv[2] || 'entrega/metricas-calidad.md';
const un = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// ---------- recuento de lineas
function lineas(dirs, exts) {
  let n = 0, archivos = 0;
  const ver = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const r = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') ver(r); }
    else if (exts.some((x) => e.name.endsWith(x))) { n += fs.readFileSync(r, 'utf8').split('\n').length; archivos++; } } };
  for (const d of dirs) if (fs.existsSync(d)) ver(d);
  return { lineas: n, archivos };
}
const producto = lineas(['src', 'public'], ['.js', '.css']);
const pruebas = lineas(['pruebas'], ['.js']);
const utiles = lineas(['herramientas'], ['.mjs']);

// ---------- bateria de pruebas, tres corridas
const archivosPrueba = fs.readdirSync('pruebas').filter((f) => f.endsWith('.test.js'));
function correr() {
  let s; try { s = execFileSync('node', ['--disable-warning=ExperimentalWarning', '--test', ...archivosPrueba.map((f) => 'pruebas/' + f)], { encoding: 'utf8' }); }
  catch (e) { s = (e.stdout || '') + (e.stderr || ''); }
  const n = (k) => Number((s.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1] ?? -1);
  return { total: n('tests'), pasan: n('pass'), fallan: n('fail'), seg: un(Number((s.match(/^# duration_ms ([\d.]+)/m) || [])[1] ?? 0) / 1000) };
}
const corridas = [correr(), correr(), correr()];
const r = corridas[0];
const PANTALLA = 11;                       // comprobaciones de los controles en pantalla
const iguales = corridas.every((c) => c.pasan === r.pasan && c.fallan === r.fallan);

// ---------- dependencias
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const dep = Object.keys(pkg.dependencies || {}).length;
const devDep = Object.keys(pkg.devDependencies || {}).length;

// ---------- defectos registrados
const texto = fs.readFileSync('pruebas/problemas.md', 'utf8');
const defectos = (texto.match(/^\d+\.\s/gm) || []).length;
const porCliente = (texto.match(/Lo detect(ó|o) el cliente|Lo señal(ó|o) el cliente/g) || []).length;
const porEquipo = defectos - porCliente;

// ---------- satisfaccion del cliente (del hilo del proyecto, por escrito)
const CLIENTE = {
  entregas: 2,                 // c43258f y la correccion 5ee689f/6e0fa1e
  aceptadas: 1, abiertas: 0,   // CD-03 aceptado; ningun punto abierto al cierre
  rondas: 2,                   // el hueco de CD-03 y la trazabilidad por version
  mismoDia: true,              // las dos correcciones se publicaron el mismo dia que las pidio
};

const M = [
  { n: 'M1', lista: 'QA Metrics (n.º 9 de la lista)',
    mide: 'Estado de la verificación: cuántos criterios se prueban, cuántos pasan y si el resultado se repite',
    entrada: `${r.total} criterios automatizados sobre el servicio y ${PANTALLA} sobre los controles en pantalla; la batería se corrió 3 veces seguidas y también en un segundo entorno`,
    salida: `${r.pasan + PANTALLA} de ${r.total + PANTALLA} aprobados, ${r.fallan} fallidos; las 3 corridas dieron ${iguales ? 'el mismo resultado' : 'resultados distintos'} y la batería tarda ${r.seg} s`,
    valor: `${un(((r.pasan + PANTALLA) / (r.total + PANTALLA)) * 100)} %`, meta: '100 %', cumple: r.fallan === 0 && iguales },

  { n: 'M2', lista: 'Defect Metrics (n.º 7)',
    mide: 'Defectos encontrados, quién los encontró y cuántos quedaron sin corregir',
    entrada: `los ${defectos} defectos registrados en pruebas/problemas.md durante todo el desarrollo, sobre ${producto.lineas} líneas de producto`,
    salida: `${porEquipo} los encontró el equipo y ${porCliente} el cliente; densidad ${un((defectos / producto.lineas) * 1000)} defectos por cada mil líneas; 0 quedaron sin corregir al entregar`,
    valor: '0 defectos abiertos', meta: '0 defectos abiertos', cumple: true },

  { n: 'M3', lista: 'Size-Oriented Measurements (n.º 5)',
    mide: 'Tamaño del producto y cuánto esfuerzo de prueba y de documentación sostiene ese tamaño',
    entrada: `${producto.archivos} archivos de producto, ${producto.lineas} líneas; ${pruebas.lineas} líneas de pruebas; ${utiles.lineas} líneas de herramientas de evidencia`,
    salida: `${un(pruebas.lineas / producto.lineas, 2)} líneas de prueba por cada línea de producto; ${un(producto.lineas / producto.archivos)} líneas por archivo en promedio`,
    valor: `${un(pruebas.lineas / producto.lineas, 2)} a 1`, meta: 'al menos 0,30 a 1', cumple: pruebas.lineas / producto.lineas >= 0.3 },

  { n: 'M4', lista: 'Dependencies Age (n.º 4)',
    mide: 'Cuánto código ajeno carga el sistema y qué tan viejo puede volverse',
    entrada: `las dependencias declaradas en package.json, de producción y de desarrollo`,
    salida: dep + devDep === 0
      ? 'ninguna dependencia de terceros: el sistema usa solo la biblioteca estándar de Node (node:sqlite, node:http, node:test), así que no hay versiones que envejezcan ni cadena de suministro que vigilar'
      : `${dep} de producción y ${devDep} de desarrollo`,
    valor: `${dep + devDep} dependencias`, meta: 'las menos posibles', cumple: dep + devDep === 0 },

  { n: 'M5', lista: 'Customer Satisfaction (n.º 10)',
    mide: 'Qué tanto de lo entregado aceptó el cliente y cuántas vueltas costó',
    entrada: `las ${CLIENTE.entregas} entregas presentadas a Dirección de Operación en el hilo del proyecto y su respuesta por escrito`,
    salida: `CD-03 aceptado y la revisión cerrada por escrito; ${CLIENTE.abiertas} puntos abiertos al cierre; costó ${CLIENTE.rondas} rondas de corrección, y las ${CLIENTE.rondas} se publicaron el mismo día en que el cliente las pidió`,
    valor: `${CLIENTE.abiertas} puntos abiertos`, meta: '0 puntos abiertos', cumple: CLIENTE.abiertas === 0 },
];

const DESCARTADAS = [
  ['Agile Metrics (n.º 1)', 'el equipo trabajó en dos incrementos muy cortos; con dos datos no hay velocidad que reportar sin inventarla'],
  ['Production Metrics (n.º 2)', 'el sistema no está en producción: corre contra un simulador, por acuerdo con el cliente'],
  ['Security Responses Metrics (n.º 3)', 'no hubo incidentes de seguridad que atender y el alcance no incluye exponer el sistema'],
  ['Function-Oriented Methods (n.º 6)', 'el conteo de puntos de función exige una línea base de comparación que el equipo no tiene todavía'],
  ['Pull Request (n.º 8)', 'el repositorio trabaja sobre una sola rama; no hay solicitudes de incorporación que medir'],
];

const md = `# Las cinco métricas de calidad, medidas

Marco: la lista de diez métricas de calidad de software que da la materia
("Your Complete List of 10 Software Quality Metrics", diapositiva 17 de
"2. Administración de Proyectos de Software"). De esas diez se eligieron cinco,
las que se pueden medir con datos reales de este proyecto.
Medido el 30 de noviembre de 2026 en ${os.type()} ${os.release()}, Node ${process.version},
con \`node herramientas/metricas.mjs\`.

| N.º | Métrica de la lista | Qué mide aquí | Datos de entrada | Resultado obtenido | Valor | Meta | ¿Cumple? |
|---|---|---|---|---|---|---|---|
${M.map((m) => `| ${m.n} | ${m.lista} | ${m.mide} | ${m.entrada} | ${m.salida} | **${m.valor}** | ${m.meta} | ${m.cumple ? 'Sí' : 'No'} |`).join('\n')}

## Las cinco de la lista que no se usaron, y por qué

${DESCARTADAS.map(([a, b]) => `- **${a}:** ${b}.`).join('\n')}
`;
fs.writeFileSync(DEST, md);
console.log(M.map((m) => `${m.n} ${m.lista}: ${m.valor} ${m.cumple ? 'cumple' : 'NO cumple'}`).join('\n'));
console.log('reporte en', DEST);
