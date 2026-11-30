// Genera la evidencia de bitácora de los tres casos de CD-03 que pidió Dirección de Operación.
//   node herramientas/evidencia-cd03.mjs            -> la imprime
//   node herramientas/evidencia-cd03.mjs archivo.md -> además la guarda
import fs from 'node:fs';
import { entorno } from '../pruebas/ayuda.js';

const B2 = 'INST-01-BOM-02';
const hora = (ms) => (ms == null ? '(sin hora)' : new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC');

function ordenSinConfirmar(env, falla) {
  env.falla(falla, B2);
  const o = env.s.solicitarOrden('oper1', { bomba: B2, accion: 'arrancar', duracion_s: 600 });
  env.s.aprobarOrden('sup1', o.id);
  env.avanzar(20_000);
  return o.id;
}

function tabla(env, id) {
  const filas = env.bitacora({ orden: id });
  const out = ['| Hora (UTC) | Actor | Evento | Detalle |', '|---|---|---|---|'];
  for (const f of filas) {
    out.push(`| ${hora(f.en)} | ${f.actor} | **${f.evento}** | ${String(f.detalle ?? '').replace(/\|/g, '/')} |`);
  }
  return out.join('\n');
}

function ficha(env, id) {
  const o = env.orden(id);
  return [
    `- Estado final: **${o.estado}**`,
    `- Intentos enviados: ${o.intento}`,
    `- Comprobación: ${o.comprobacion_resultado ?? '(no se hizo)'} por ${o.comprobacion_por ?? '-'} a las ${hora(o.comprobada_en)}`,
    `- Hora real de ejecución: ${o.ejecucion_hora_desconocida ? '**se desconoce** (la bomba no la sabe)' : hora(o.ejecutada_en)}`,
    `- Hora en que llegó la confirmación: ${hora(o.confirmacion_tardia_en)}`,
    `- Reintento habilitado: ${o.reintento_habilitado ? 'sí' : 'no'}`,
    o.seguimiento_cerrado_en ? `- Seguimiento cerrado a las ${hora(o.seguimiento_cerrado_en)}; motivo: ${o.seguimiento_motivo}` : null,
  ].filter(Boolean).join('\n');
}

const partes = [];
partes.push(`# CD-03 · Evidencia de bitácora de los tres casos

Generada con \`node herramientas/evidencia-cd03.mjs\`. El reloj del entorno de prueba arranca en
una hora fija, por eso las horas son reproducibles: al volver a correrlo sale exactamente lo mismo.

En los tres casos la orden **nunca queda EJECUTADA por un reintento a ciegas**, y la comprobación
previa queda registrada con la orden, la hora, el usuario y el resultado.`);

// ---------- Caso A: la orden sí se ejecutó
{
  const env = entorno();
  const id = ordenSinConfirmar(env, 'ejecuta_sin_avisar');
  env.avanzar(60_000);
  env.s.comprobarOrden('sup1', id);
  let bloqueo = '';
  try { env.s.reintentarOrden('sup1', id); } catch (e) { bloqueo = e.message; }
  partes.push(`## Caso A · La orden original SÍ se ejecutó

La bomba ejecutó la orden pero no avisó, así que el sistema la dio por no confirmada a los 20 s.
Al comprobar, el simulador reporta la ejecución y su hora.

${ficha(env, id)}
- Al intentar reintentar: \`${bloqueo}\`

${tabla(env, id)}`);
}

// ---------- Caso A sin hora
{
  const env = entorno();
  env.falla('sin_reloj', B2);
  const id = ordenSinConfirmar(env, 'ejecuta_sin_avisar');
  env.avanzar(30_000);
  env.s.comprobarOrden('sup1', id);
  partes.push(`## Caso A (variante) · Se ejecutó, pero se desconoce la hora exacta

${ficha(env, id)}

${tabla(env, id)}`);
}

// ---------- Caso B: no se ejecutó
{
  const env = entorno();
  const id = ordenSinConfirmar(env, 'no_confirma');
  env.s.comprobarOrden('sup1', id);
  env.s.reintentarOrden('sup1', id);
  env.avanzar(20_000);
  let segundo = '';
  try { env.s.reintentarOrden('sup1', id); } catch (e) { segundo = e.message; }
  partes.push(`## Caso B · La orden original NO se ejecutó

El simulador confirma que la bomba recibió la orden y no la ejecutó, y que admite órdenes remotas:
se habilita **un** reintento.

${ficha(env, id)}
- Al pedir un segundo reintento: \`${segundo}\`

${tabla(env, id)}`);
}

// ---------- Caso C: desconocido
{
  const env = entorno();
  const id = ordenSinConfirmar(env, 'no_confirma');
  env.falla('incomunicado', B2);
  env.s.comprobarOrden('sup1', id);
  const motivo = 'se revisó en sitio y se dejó la bomba bajo vigilancia del operador';
  env.s.cerrarSeguimiento('sup1', id, motivo);
  let bloqueo = '';
  try { env.s.reintentarOrden('sup1', id); } catch (e) { bloqueo = e.message; }
  partes.push(`## Caso C · El resultado sigue siendo desconocido

La bomba dejó de contestar, así que la comprobación no puede determinar qué pasó. El supervisor
cierra el seguimiento con un motivo y la orden **conserva SIN CONFIRMACIÓN**.

${ficha(env, id)}
- Al intentar reintentar después del cierre: \`${bloqueo}\`

${tabla(env, id)}`);
}

const texto = partes.join('\n\n');
console.log(texto);
if (process.argv[2]) {
  fs.writeFileSync(process.argv[2], texto + '\n');
  console.error(`\nGuardada en ${process.argv[2]}`);
}
