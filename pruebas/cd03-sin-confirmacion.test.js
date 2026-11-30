// CD-03 · Orden sin confirmación a los 20 segundos
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, soloEventos, error } from './ayuda.js';

const B2 = 'INST-01-BOM-02';

function ordenSinConfirmar(env) {
  env.falla('no_confirma', B2);
  const o = env.s.solicitarOrden('oper1', { bomba: B2, accion: 'arrancar', duracion_s: 600 });
  env.s.aprobarOrden('sup1', o.id);
  return o.id;
}

test('CD-03: ENVIADA (t) -> SIN CONFIRMACIÓN (t + 20 s), aviso visible y nunca EJECUTADA', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  const t = env.orden(id).enviada_en;
  assert.equal(env.orden(id).estado, 'RECIBIDA'); // hubo acuse, pero no confirmación del estado

  env.avanzar(19_000);
  assert.equal(env.orden(id).estado, 'RECIBIDA');
  env.avanzar(1_000);
  const o = env.orden(id);
  assert.equal(o.estado, 'SIN CONFIRMACIÓN');
  assert.equal(o.sin_conf_en - t, 20_000);

  const bit = env.bitacora({ orden: id });
  const enviada = bit.find((b) => b.evento === 'ORDEN ENVIADA');
  const sinConf = bit.find((b) => b.evento === 'SIN CONFIRMACIÓN');
  assert.equal(enviada.en, t);
  assert.equal(sinConf.en, t + 20_000);
  assert.deepEqual(soloEventos(bit, ['ORDEN ENVIADA', 'SIN CONFIRMACIÓN']), ['ORDEN ENVIADA', 'SIN CONFIRMACIÓN']);

  // el aviso sigue visible hasta que alguien lo atiende
  env.avanzar(120_000);
  const avisos = env.s.avisos.de(env.s.usuario('sup1')).filter((a) => a.orden === id);
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].atendido_en, null);
  assert.equal(env.orden(id).estado, 'SIN CONFIRMACIÓN');

  // confirmación tardía: evento aparte, sin reescribir lo anterior
  const previo = env.bitacora({ orden: id });
  env.s.confirmarTarde('sup1', id);
  const despues = env.bitacora({ orden: id });
  assert.deepEqual(despues.slice(0, previo.length), previo);
  assert.equal(despues.at(-1).evento, 'CONFIRMACIÓN TARDÍA');
  assert.equal(env.orden(id).estado, 'SIN CONFIRMACIÓN');
  assert.ok(env.orden(id).confirmacion_tardia_en);
  assert.ok(!despues.some((b) => b.evento === 'ORDEN EJECUTADA'));

  // la bitácora no se puede reescribir ni borrar
  assert.throws(() => env.s.base.ej("UPDATE bitacora SET evento='ORDEN EJECUTADA' WHERE orden=?", id), /no se modifica/);
  assert.throws(() => env.s.base.ej('DELETE FROM bitacora WHERE orden=?', id), /no se borra/);
});

test('CD-03 / PEN-008: el supervisor reintenta una sola vez o cancela; la orden nunca queda EJECUTADA', () => {
  const env = entorno();
  const id = ordenSinConfirmar(env);
  env.avanzar(20_000);
  assert.equal(error(() => env.s.reintentarOrden('oper1', id)).status, 403);
  assert.equal(error(() => env.s.atenderAviso('sup1', env.s.avisos.de(env.s.usuario('sup1')).find((a) => a.orden === id).id)).status, 409);

  // Acuerdo del 29 nov 2026: antes de reintentar hay que comprobar con el simulador.
  // El detalle de los tres resultados posibles se prueba en cd03-comprobacion.test.js.
  assert.match(error(() => env.s.reintentarOrden('sup1', id)).message, /comprobar con el simulador/);
  env.s.comprobarOrden('sup1', id);

  const r = env.s.reintentarOrden('sup1', id);
  assert.equal(r.intento, 2);
  assert.equal(r.id, id, 'el reintento conserva el orden_id');
  env.avanzar(20_000);
  assert.equal(env.orden(id).estado, 'SIN CONFIRMACIÓN');
  assert.match(error(() => env.s.reintentarOrden('sup1', id)).message, /un reintento|ya se comprobó/);

  env.s.cancelarOrden('sup1', id);
  assert.equal(env.orden(id).estado, 'CANCELADA');
  const eventos = env.bitacora({ orden: id }).map((b) => b.evento);
  assert.ok(eventos.includes('ORDEN REINTENTADA') && eventos.includes('ORDEN CANCELADA'));
  assert.ok(!eventos.includes('ORDEN EJECUTADA'));
});

test('CD-03 contraste: sin la falla, la orden se confirma y queda EJECUTADA', () => {
  const env = entorno();
  const o = env.s.solicitarOrden('oper1', { bomba: B2, accion: 'arrancar', duracion_s: 600 });
  env.s.aprobarOrden('sup1', o.id);
  assert.equal(env.orden(o.id).estado, 'EJECUTADA');
});
