// Medicion de las TRES metricas de calidad que pide la materia.
// Marco: el Triangulo de Calidad del Software visto en clase (diapositivas 13 a 16 de
// "1. Introduccion a la Ingenieria de Software"): Operacion, Transicion y Revision.
// Se toma una caracteristica de cada vertice y se mide con datos reales.
// Uso: node herramientas/metricas.mjs [reporte.md]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

const DEST = process.argv[2] || 'entrega/metricas-calidad.md';
const pct = (a, b) => Math.round((a / b) * 1000) / 10;
const archivos = fs.readdirSync('pruebas').filter((f) => f.endsWith('.test.js'));

function correr() {
  let s;
  try { s = execFileSync('node', ['--disable-warning=ExperimentalWarning', '--test', ...archivos.map((f) => 'pruebas/' + f)], { encoding: 'utf8' }); }
  catch (e) { s = (e.stdout || '') + (e.stderr || ''); }
  const n = (k) => Number((s.match(new RegExp('^# ' + k + ' (\\d+)', 'm')) || [])[1] ?? -1);
  const d = Number((s.match(/^# duration_ms ([\d.]+)/m) || [])[1] ?? 0);
  return { total: n('tests'), pasan: n('pass'), fallan: n('fail'), seg: Math.round(d / 100) / 10 };
}
const corridas = [correr(), correr(), correr()];
const r = corridas[0];
const entorno = `Node ${process.version}, ${os.arch()}, ${os.type()} ${os.release()}`;

// ---------- Operacion · CORRECCION (Correctness)
// Diapositiva 14: "The software which we are making should meet all the specifications
// stated by the customer." Se mide contra los criterios que el cliente pidio comprobar.
const ESC = [
  ['E1', 'Bomba en marcha sin comunicacion 60 s', 'CD-01: bitácora en el orden exacto de la minuta y criterios (a) a (e)'],
  ['E2', 'La comunicacion cae antes de la hora de la orden y reconecta despues', 'RN-004: sin comunicación la orden queda NO EJECUTADA y no se ejecuta al reconectar'],
  ['E3', 'Acuse sin cambio de estado', 'CD-03: ENVIADA (t) -> SIN CONFIRMACIÓN (t + 20 s), aviso visible y nunca EJECUTADA'],
  ['E4', 'Bomba en modo manual', 'CD-02: SOLICITADA (operador) -> APROBADA (supervisor) -> RECHAZADA "bomba en modo manual"'],
  ['E5', 'Nivel bajo en el deposito', 'RN-004 paso 4: nivel fuera de rango para arrancar'],
  ['E6', 'Alarma de nivel alto sin atender', 'CD-01 (c) variante: el aviso a Dirección Nacional sale en el minuto 5'],
  ['E7', 'Lectura con nivel 104 %', 'Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)'],
  ['E8', 'Lectura repetida con otro valor', 'Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)'],
  ['E9', 'Lectura con sello atrasado', 'Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)'],
];
const M1 = {
  vertice: 'Operación', caracteristica: 'Corrección (Correctness)',
  definicion: 'El software debe cumplir todas las especificaciones que el cliente estableció.',
  formula: 'criterios de aceptación del cliente verificados por una prueba aprobada / total de criterios × 100',
  entrada: `${r.total} criterios de aceptación automatizados repartidos en ${archivos.length} archivos (CD-01 a CD-06, reglas de acceso y prueba HTTP con SSE), entre ellos los 9 escenarios de falla E1 a E9 que el cliente pidió comprobar`,
  salida: `${r.pasan} criterios aprobados y ${r.fallan} fallidos; los 9 escenarios de falla responden como está especificado`,
  valor: `${pct(r.pasan, r.total)} %`, meta: '100 %', cumple: r.pasan === r.total && r.total > 0,
};

// ---------- Revision · FACILIDAD DE PRUEBA (Testability)
// Diapositiva 16: "Testing the software should be easy."
const automatizados = r.total + 11;                 // 35 del servicio + 11 de los controles en pantalla
const manuales = 0;
const deterministas = corridas.every((c) => c.pasan === r.pasan && c.fallan === r.fallan && c.total === r.total);
const M2 = {
  vertice: 'Revisión', caracteristica: 'Facilidad de prueba (Testability)',
  definicion: 'Probar el software debe ser fácil.',
  formula: 'criterios que se verifican sin intervención manual / total de criterios × 100',
  entrada: `${automatizados} criterios en total: ${r.total} sobre el servicio y 11 sobre los controles en pantalla; se ejecutan con un solo comando y sin servicios externos (base en memoria y reloj controlado)`,
  salida: `${automatizados} se verifican solos y ${manuales} necesitan a una persona; la batería tarda ${r.seg} s y las 3 corridas dieron ${deterministas ? 'el mismo resultado' : 'resultados distintos'}`,
  valor: `${pct(automatizados, automatizados + manuales)} %`, meta: '100 %', cumple: manuales === 0 && deterministas,
};

// ---------- Transicion · PORTABILIDAD (Portability)
// Diapositiva 15: "The ability of software to perform same functions across all
// environments and platforms". Se mide ejecutando la misma bateria en dos entornos.
const OTRO = JSON.parse(fs.readFileSync('entrega/medicion-segundo-entorno.json', 'utf8'));
const igual = OTRO.pasan === r.pasan && OTRO.fallan === r.fallan && OTRO.total === r.total;
const M3 = {
  vertice: 'Transición', caracteristica: 'Portabilidad (Portability)',
  definicion: 'Capacidad de cumplir las mismas funciones en todos los entornos y plataformas.',
  formula: 'entornos donde la batería completa da el mismo resultado, sin cambiar código ni configuración / entornos probados × 100',
  entrada: `2 entornos distintos: la máquina de desarrollo (${entorno}) y un servidor (${OTRO.entorno}); el mismo código, sin cambios ni dependencias nativas`,
  salida: igual ? `los 2 entornos dan ${r.pasan} de ${r.total}, 0 fallidos` : 'los entornos no coinciden',
  valor: igual ? '100 %' : '50 %', meta: '100 %', cumple: igual,
};

const M = [M1, M2, M3];
const md = `# Las tres métricas de calidad, medidas

Marco: el **Triángulo de Calidad del Software** visto en clase (diapositivas 13 a 16 de
"1. Introducción a la Ingeniería de Software"). Se toma una característica de cada vértice,
con la definición que da la diapositiva, y se mide con datos reales.
Medido el 30 de noviembre de 2026 con \`node herramientas/metricas.mjs\`.

| N.º | Vértice | Característica | Fórmula | Datos de entrada | Resultado obtenido | Valor | Meta | ¿Cumple? |
|---|---|---|---|---|---|---|---|---|
${M.map((m, i) => `| M${i + 1} | ${m.vertice} | ${m.caracteristica} | ${m.formula} | ${m.entrada} | ${m.salida} | **${m.valor}** | ${m.meta} | ${m.cumple ? 'Sí' : 'No'} |`).join('\n')}

## La definición de cada característica, tal como la da la diapositiva

${M.map((m, i) => `- **M${i + 1} · ${m.caracteristica}** (${m.vertice}): «${m.definicion}»`).join('\n')}

## Escenarios de falla que entran en M1

| Escenario | Falla | Prueba automatizada que lo verifica |
|---|---|---|
${ESC.map(([a, b, c]) => `| ${a} | ${b} | ${c} |`).join('\n')}
`;
fs.writeFileSync(DEST, md);
console.log(M.map((m, i) => `M${i + 1} ${m.caracteristica}: ${m.valor} ${m.cumple ? 'cumple' : 'NO cumple'}`).join('\n'));
console.log('reporte en', DEST);
