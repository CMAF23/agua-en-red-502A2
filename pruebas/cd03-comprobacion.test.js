// CD-03 · Comprobación previa al reintento
//
// Acuerdo con Dirección de Operación (Patricia Ríos, 29 nov 2026): antes de reintentar una orden
// que quedó SIN CONFIRMACIÓN, el supervisor comprueba con el simulador qué pasó con la original.
// Esa comprobación queda en la bitácora con la orden, la hora, el usuario y el resultado,
// y manda sobre lo que se puede hacer después. Son tres casos:
//
//   Caso A  la orden SÍ se ejecutó      -> reintento BLOQUEADO; se registran la hora de ejecución
//                                          y, por separado, la hora en que llegó la confirmación.
//                                          Si la bomba no sabe la hora, se deja constancia de eso.
//   Caso B  la orden NO se ejecutó      -> se habilita UN reintento, solo si la bomba admite remoto.
//   Caso C  el resultado es desconocido -> el supervisor cierra el seguimiento con un motivo;
//                                          la orden conserva SIN CONFIRMACIÓN.
//
// En los tres casos la orden nunca queda EJECUTADA por un reintento a ciegas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, error } from './ayuda.js';

const B2 = 'INST-01-BOM-02';

// Deja una orden en SIN CONFIRMACIÓN con la falla que se pida, y devuelve su id.
function ordenSinConfirmar(env, falla = 'no_confirma') {
  env.falla(falla, B2);
  const o = env.s.solicitarOrden('oper1', { bomba: B2, accion: 'arrancar', duracion_s: 600 });
  env.s.aprobarOrden('sup1', o.id);
  env.avanzar(20_000);
  assert.equal(env.orden(o.id).estado, 'SIN CONFIRMACIÓN');
  return o.id;
}

const evento = (env, id, nombre) => env.bitacora({ orden: id }).find((b) => b.evento === nombre);

test('CD-03 · sin comprobar NO se puede reintentar', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  const e = error(() => env.s.reintentarOrden('sup1', id));
  assert.equal(e.status, 409);
  assert.match(e.message, /comprobar con el simulador/);
  assert.equal(env.orden(id).estado, 'SIN CONFIRMACIÓN');
  assert.equal(env.orden(id).intento, 1, 'no se mandó ningún intento nuevo');
});

test('CD-03 · la comprobación queda en bitácora con orden, hora, usuario y resultado', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  const antes = env.ahora();
  const { comprobacion } = env.s.comprobarOrden('sup1', id);

  const b = evento(env, id, 'COMPROBACIÓN CON EL SIMULADOR');
  assert.ok(b, 'la comprobación se registró');
  assert.equal(b.orden, id, 'trae la orden');
  assert.ok(b.en >= antes, 'trae la hora');
  assert.equal(b.actor_id, 'sup1', 'trae el usuario');
  assert.match(b.detalle, new RegExp(comprobacion.resultado), 'trae el resultado');
  assert.equal(env.orden(id).comprobacion_por, 'sup1');
});

test('CD-03 · CASO A: la orden SÍ se ejecutó; reintento bloqueado y dos horas distintas', () => {
  const env = entorno();
  // la bomba ejecuta de verdad pero nunca avisa: el sistema la da por no confirmada
  const id = ordenSinConfirmar(env, 'ejecuta_sin_avisar');
  const horaReal = env.orden(id).enviada_en;
  const avisoSinConf = evento(env, id, 'SIN CONFIRMACIÓN');
  assert.ok(avisoSinConf, 'el aviso de los 20 s está en la bitácora');

  env.avanzar(60_000);
  const horaEnQueSeSupo = env.ahora();
  const { comprobacion } = env.s.comprobarOrden('sup1', id);
  assert.equal(comprobacion.resultado, 'ejecutada');

  const o = env.orden(id);
  assert.equal(o.estado, 'EJECUTADA');
  assert.equal(o.ejecutada_en, horaReal, 'queda la hora REAL en que la bomba ejecutó');
  assert.equal(o.confirmacion_tardia_en, horaEnQueSeSupo, 'y por separado, cuándo se supo');
  assert.notEqual(o.ejecutada_en, o.confirmacion_tardia_en, 'son dos momentos distintos');
  assert.equal(o.ejecucion_hora_desconocida, 0);

  // el reintento queda bloqueado: la orden ya no está SIN CONFIRMACIÓN, está EJECUTADA
  const e = error(() => env.s.reintentarOrden('sup1', id));
  assert.equal(e.status, 409);
  assert.match(e.message, /EJECUTADA/);
  assert.equal(env.orden(id).intento, 1, 'no se mandó ningún intento nuevo');

  // el aviso de los 20 s sigue en la bitácora, intacto
  assert.deepEqual(evento(env, id, 'SIN CONFIRMACIÓN'), avisoSinConf);
  const ej = evento(env, id, 'ORDEN EJECUTADA');
  assert.match(ej.detalle, /ejecutó la orden a las/);
  assert.match(ej.detalle, /la confirmación llegó a las/);
});

test('CD-03 · CASO A sin hora: se deja constancia de que la hora exacta se desconoce', () => {
  const env = entorno();
  env.falla('sin_reloj', B2); // la bomba sabe que ejecutó, pero no a qué hora
  const id = ordenSinConfirmar(env, 'ejecuta_sin_avisar');
  env.avanzar(30_000);
  const { comprobacion } = env.s.comprobarOrden('sup1', id);

  assert.equal(comprobacion.resultado, 'ejecutada');
  assert.equal(comprobacion.hora_ejecucion, null);
  const o = env.orden(id);
  assert.equal(o.estado, 'EJECUTADA');
  assert.equal(o.ejecutada_en, null);
  assert.equal(o.ejecucion_hora_desconocida, 1);
  assert.ok(o.confirmacion_tardia_en, 'sí se sabe cuándo se supo');
  assert.match(evento(env, id, 'ORDEN EJECUTADA').detalle, /la hora exacta se desconoce/);
  assert.equal(error(() => env.s.reintentarOrden('sup1', id)).status, 409);
});

test('CD-03 · CASO B: la orden NO se ejecutó; se habilita un reintento, uno solo', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env); // no_confirma: la bomba recibe y no ejecuta
  const { comprobacion } = env.s.comprobarOrden('sup1', id);
  assert.equal(comprobacion.resultado, 'no_ejecutada');
  assert.equal(comprobacion.admite_remoto, true);
  assert.equal(env.orden(id).reintento_habilitado, 1);
  assert.ok(evento(env, id, 'REINTENTO HABILITADO'));

  const r = env.s.reintentarOrden('sup1', id);
  assert.equal(r.intento, 2);
  assert.equal(r.id, id, 'el reintento conserva el orden_id');

  env.avanzar(20_000);
  assert.equal(env.orden(id).estado, 'SIN CONFIRMACIÓN');
  // el segundo reintento ya no se permite
  assert.match(error(() => env.s.reintentarOrden('sup1', id)).message, /un reintento|ya se comprobó/);
  assert.ok(!env.bitacora({ orden: id }).some((b) => b.evento === 'ORDEN EJECUTADA'));
});

test('CD-03 · CASO B: si la bomba no admite órdenes remotas, el reintento NO se habilita', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  env.falla('manual', B2); // la bomba pasa a modo manual: ya no acepta remoto
  const { comprobacion } = env.s.comprobarOrden('sup1', id);

  assert.equal(comprobacion.resultado, 'no_ejecutada');
  assert.equal(comprobacion.admite_remoto, false);
  assert.equal(env.orden(id).reintento_habilitado, 0);
  assert.ok(evento(env, id, 'REINTENTO BLOQUEADO'));
  assert.match(error(() => env.s.reintentarOrden('sup1', id)).message, /no admite órdenes remotas/);
});

test('CD-03 · CASO C: resultado desconocido; el supervisor cierra el seguimiento con un motivo', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  env.falla('incomunicado', B2); // la bomba deja de contestar: no se puede saber qué pasó
  const { comprobacion } = env.s.comprobarOrden('sup1', id);
  assert.equal(comprobacion.resultado, 'desconocido');

  // sin cerrar, tampoco se reintenta
  assert.match(error(() => env.s.reintentarOrden('sup1', id)).message, /no pudo determinar el resultado/);
  // y el cierre necesita motivo
  assert.match(error(() => env.s.cerrarSeguimiento('sup1', id, '  ')).message, /necesita un motivo/);

  const motivo = 'se revisó en sitio y se dejó la bomba bajo vigilancia del operador';
  const o = env.s.cerrarSeguimiento('sup1', id, motivo);
  assert.equal(o.estado, 'SIN CONFIRMACIÓN', 'la orden conserva Sin confirmación');
  assert.equal(o.seguimiento_motivo, motivo);
  assert.ok(o.seguimiento_cerrado_en);

  const b = evento(env, id, 'SEGUIMIENTO CERRADO');
  assert.equal(b.actor_id, 'sup1');
  assert.match(b.detalle, /se revisó en sitio/);

  // después de cerrar, el reintento sigue bloqueado y nunca hay ORDEN EJECUTADA
  assert.match(error(() => env.s.reintentarOrden('sup1', id)).message, /seguimiento ya se cerró/);
  assert.ok(!env.bitacora({ orden: id }).some((b2) => b2.evento === 'ORDEN EJECUTADA'));
  assert.equal(env.s.avisos.de(env.s.usuario('sup1')).filter((a) => a.orden === id && !a.atendido_en).length, 0,
    'el aviso queda atendido');
});

test('CD-03 · solo el supervisor regional comprueba y cierra; queda constancia', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  assert.equal(error(() => env.s.comprobarOrden('oper1', id)).status, 403);
  assert.equal(error(() => env.s.cerrarSeguimiento('oper1', id, 'motivo')).status, 403);
  env.s.comprobarOrden('sup1', id);
  assert.equal(error(() => env.s.comprobarOrden('sup1', id)).status, 409, 'no se comprueba dos veces');
});
