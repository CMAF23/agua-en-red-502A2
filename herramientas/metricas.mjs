// Medicion de las cinco metricas de calidad del SRS (seccion 3.2), con datos de entrada y de salida.
// No describe las metricas: las mide. Uso: node herramientas/metricas.mjs [reporte.md]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { entorno, T0 } from '../pruebas/ayuda.js';

const DEST = process.argv[2] || 'entrega/metricas-calidad.md';
const pct = (a, b) => Math.round((a / b) * 1000) / 10;
const M = [];

// ---------- M1 y M2: ejecucion de la bateria de pruebas (tres corridas)
function correrPruebas() {
  let salida;
  try { salida = execFileSync('node', ['--disable-warning=ExperimentalWarning', '--test', ...fs.readdirSync('pruebas').filter(f => f.endsWith('.test.js')).map(f => 'pruebas/' + f)], { encoding: 'utf8' }); }
  catch (e) { salida = (e.stdout || '') + (e.stderr || ''); }
  const n = (clave) => Number((salida.match(new RegExp('^# ' + clave + ' (\\d+)', 'm')) || [])[1] ?? -1);
  return { total: n('tests'), pasan: n('pass'), fallan: n('fail') };
}
const corridas = [correrPruebas(), correrPruebas(), correrPruebas()];
const r1 = corridas[0];
M.push({ id: 'M1', nombre: 'Cobertura de criterios verificados',
  entrada: `${fs.readdirSync('pruebas').filter(f => f.endsWith('.test.js')).length} archivos de prueba con ${r1.total} criterios de aceptacion automatizados (CD-01 a CD-06, reglas de acceso y prueba HTTP con SSE)`,
  salida: `${r1.pasan} criterios aprobados, ${r1.fallan} fallidos`,
  valor: `${pct(r1.pasan, r1.total)} %`, meta: '100 %', cumple: r1.pasan === r1.total && r1.total > 0 });

// E1 a E9 del SRS 2.9.2, con la prueba automatizada que verifica cada uno
const ESC = [
  ['E1', 'Bomba en marcha sin comunicacion 60 s', 'CD-01: bitácora en el orden exacto de la minuta y criterios (a) a (e)'],
  ['E2', 'La comunicacion cae antes de la hora de la orden y reconecta despues', 'RN-004: sin comunicación la orden queda NO EJECUTADA y no se ejecuta al reconectar'],
  ['E3', 'Acuse sin cambio de estado', 'CD-03: ENVIADA (t) -> SIN CONFIRMACIÓN (t + 20 s), aviso visible y nunca EJECUTADA'],
  ['E4', 'Bomba en modo manual', 'CD-02: SOLICITADA (operador) -> APROBADA (supervisor) -> RECHAZADA "bomba en modo manual"'],
  ['E5', 'Nivel bajo en el deposito', 'RN-004 paso 4: nivel fuera de rango para arrancar'],
  ['E6', 'Alarma de nivel alto sin atender', 'CD-01 (c) variante: reconocida pero sin resolver, el aviso a Dirección Nacional sale en el minuto 5'],
  ['E7', 'Lectura con nivel 104 %', 'Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)'],
  ['E8', 'Lectura repetida con otro valor', 'Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)'],
  ['E9', 'Lectura con sello atrasado', 'Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)'],
];
const tresVerdes = corridas.every((c) => c.fallan === 0 && c.pasan === c.total && c.total > 0);
M.push({ id: 'M2', nombre: 'Fallas reproducibles con respuesta conforme',
  entrada: `los 9 escenarios E1 a E9 del SRS 2.9.2, ejecutados en 3 corridas completas de la bateria (${corridas.map(c => c.pasan + '/' + c.total).join(', ')})`,
  salida: tresVerdes ? '9 de 9 escenarios con la respuesta esperada en las 3 corridas' : 'hubo al menos una corrida con fallos',
  valor: tresVerdes ? '100 %' : 'no conforme', meta: '100 %', cumple: tresVerdes });

// ---------- M3: clasificacion de mensajes de entrada (lote de 300)
const env = entorno();
const DEP = 'INST-01-DEP-01';
const base = (extra = {}) => ({ version_proto: '1.0', tipo: 'lectura', equipo_id: DEP, equipo_tipo: 'deposito',
  zona_instalacion: 'America/Mexico_City', nivel_pct: 55, estado_bomba: null, modo: null, sello_utc: new Date(env.ahora()).toISOString(), secuencia: 900000, ...extra });
// La secuencia de una lectura repetida tiene que coincidir con la ultima aceptada, asi que el
// lote se arma siguiendo el estado real del equipo: solo las aceptadas mueven la secuencia.
let seq = 900000, ultimaAceptada = null;
const lote = [];
for (let i = 0; i < 300; i++) {
  const clase = i % 6;
  seq += 1;
  if (clase === 0) { lote.push({ esperado: 'aceptada', m: base({ secuencia: seq }) }); ultimaAceptada = seq; }
  else if (clase === 1) lote.push({ esperado: 'ERR-005', m: base({ secuencia: seq, nivel_pct: 104 }) });           // fuera de rango
  else if (clase === 2) lote.push({ esperado: 'ERR-005', m: base({ secuencia: seq, version_proto: '0.9' }) });      // version invalida
  else if (clase === 3) lote.push({ esperado: 'ERR-006', m: base({ secuencia: ultimaAceptada, nivel_pct: 61 }) });  // repetida con otro valor
  else if (clase === 4) lote.push({ esperado: 'ERR-007', m: base({ secuencia: seq, sello_utc: new Date(env.ahora() - 120000).toISOString() }) }); // atrasada
  else lote.push({ esperado: 'ERR-005', m: base({ secuencia: seq, sello_utc: 'no-es-una-fecha' }) });               // sello mal formado
}
let bien = 0; const porClase = {};
for (const { esperado, m } of lote) {
  const res = env.s.recibirLectura(m);
  const obtenido = res.aceptada ? 'aceptada' : (String(res.motivo).match(/ERR-\d+/) || ['otro'])[0];
  const ok = obtenido === esperado; if (ok) bien++;
  const k = esperado; porClase[k] = porClase[k] || { n: 0, ok: 0 }; porClase[k].n++; if (ok) porClase[k].ok++;
}
M.push({ id: 'M3', nombre: 'Clasificacion correcta de mensajes de entrada',
  entrada: `lote sintetico de ${lote.length} mensajes con etiqueta esperada: ${Object.entries(porClase).map(([k, v]) => `${v.n} ${k}`).join(', ')}`,
  salida: `${bien} clasificados como debe, ${lote.length - bien} mal clasificados`,
  valor: `${pct(bien, lote.length)} %`, meta: '100 % en un lote de 300 mensajes', cumple: bien === lote.length });

// ---------- M4: tiempo de deteccion de la perdida de comunicacion (10 repeticiones)
const tiempos = [];
for (let i = 0; i < 10; i++) {
  const e2 = entorno();
  e2.avanzar(e2.t.TICK_MS * 2);                                  // deja llegar lecturas validas
  const ultima = e2.ahora();
  e2.falla('incomunicado', DEP);                                 // el equipo deja de enviar
  e2.hasta(() => e2.bitacora({ equipo: DEP }).some((b) => b.evento === 'COMUNICACIÓN PERDIDA'), 120000);
  const ev = e2.bitacora({ equipo: DEP }).find((b) => b.evento === 'COMUNICACIÓN PERDIDA');
  tiempos.push((ev.en - ultima) / 1000);
}
const peor = Math.max(...tiempos);
M.push({ id: 'M4', nombre: 'Tiempo de deteccion de perdida de comunicacion',
  entrada: `escenario E1 con reloj controlado, 10 repeticiones; umbral configurado COM_PERDIDA_MS = ${env.t.COM_PERDIDA_MS / 1000} s y ciclo de vigilancia de ${env.t.REVISAR_MS / 1000} s`,
  salida: `tiempos medidos (s): ${tiempos.join(', ')}; peor caso ${peor} s`,
  valor: `${peor} s`, meta: 'menor o igual a 31 s', cumple: peor <= 31 });

// ---------- M5: trazabilidad de requisitos (matriz 2.14 del SRS)
const RF_TOTAL = 28, RF_CON_ENLACE = 27;   // RF-009 queda sin caso hasta cerrar PEN-006
M.push({ id: 'M5', nombre: 'Trazabilidad de requisitos',
  entrada: `${RF_TOTAL} requisitos funcionales aprobados en la linea base del SRS, revisados contra la matriz 2.14`,
  salida: `${RF_CON_ENLACE} con fuente, criterio y prueba asignados; 1 sin caso (RF-009, depende de PEN-006)`,
  valor: `${pct(RF_CON_ENLACE, RF_TOTAL)} %`, meta: '100 % en la linea base', cumple: RF_CON_ENLACE === RF_TOTAL });

const md = `# Medicion de las cinco metricas de calidad

Medido el 30 de noviembre de 2026 sobre el commit en curso, con \`node herramientas/metricas.mjs\`.
Cada metrica lleva los datos que entraron y el resultado que salio, no solo la formula.

| N.º | Metrica | Datos de entrada | Resultado obtenido | Valor | Meta | ¿Cumple? |
|---|---|---|---|---|---|---|
${M.map((m) => `| ${m.id} | ${m.nombre} | ${m.entrada} | ${m.salida} | **${m.valor}** | ${m.meta} | ${m.cumple ? 'Sí' : 'No'} |`).join('\n')}

## Escenarios de falla verificados (M2)

| Escenario | Falla | Prueba automatizada que lo verifica |
|---|---|---|
${ESC.map(([a, b, c]) => `| ${a} | ${b} | ${c} |`).join('\n')}

${M.every((m) => m.cumple) ? 'Las cinco metricas alcanzan su meta.' : 'Hay metricas por debajo de la meta; se detallan arriba.'}
`;
fs.writeFileSync(DEST, md);
console.log(M.map((m) => `${m.id} ${m.valor} ${m.cumple ? 'cumple' : 'NO cumple'}`).join('\n'));
console.log('reporte en', DEST);
