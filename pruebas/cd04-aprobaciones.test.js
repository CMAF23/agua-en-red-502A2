// CD-04 · Aprobación de órdenes y nadie aprueba lo suyo
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, error } from './ayuda.js';

const PROGRAMADA_ANTES_DE_APROBAR = (bit) => {
  const ap = bit.findIndex((b) => b.evento === 'ORDEN APROBADA');
  const env = bit.findIndex((b) => b.evento === 'ORDEN ENVIADA');
  return env !== -1 && (ap === -1 || env < ap);
};

test('CD-04 (1): solo el supervisor regional aprueba la orden del operador', () => {
  const env = entorno();
  const o = env.s.solicitarOrden('oper1', { bomba: 'INST-01-BOM-01', accion: 'arrancar', duracion_s: 600, en_s: 600 });
  assert.equal(o.estado, 'PENDIENTE DE APROBACIÓN');
  for (const quien of ['oper1', 'oper2', 'dn1', 'dn2', 'sup2']) {
    assert.equal(error(() => env.s.aprobarOrden(quien, o.id)).status, 403, `${quien} no debe aprobar`);
    assert.equal(env.orden(o.id).estado, 'PENDIENTE DE APROBACIÓN');
  }
  env.s.aprobarOrden('sup1', o.id);
  assert.equal(env.orden(o.id).estado, 'PROGRAMADA');
  assert.equal(env.orden(o.id).aprobador, 'sup1');
});

test('CD-04 (2): solo Dirección Nacional aprueba la detención programada del supervisor regional', () => {
  const env = entorno();
  const o = env.s.solicitarOrden('sup1', { bomba: 'INST-02-BOM-02', accion: 'detener', en_s: 900 });
  assert.equal(o.estado, 'PENDIENTE DE APROBACIÓN', 'la detención programada también requiere aprobación (PEN-001)');
  for (const quien of ['sup1', 'sup2', 'oper2']) assert.equal(error(() => env.s.aprobarOrden(quien, o.id)).status, 403);
  env.s.aprobarOrden('dn1', o.id);
  assert.equal(env.orden(o.id).estado, 'PROGRAMADA');
});

test('CD-04 (3): el intento de aprobar lo propio se rechaza con mensaje y queda en la bitácora', () => {
  const env = entorno();
  const o = env.s.solicitarOrden('sup1', { bomba: 'INST-01-BOM-02', accion: 'detener', en_s: 900 });
  const e = error(() => env.s.aprobarOrden('sup1', o.id));
  assert.equal(e.message, 'No puede aprobar su propia solicitud (ERR-010)');
  const neg = env.bitacora({ orden: o.id }).find((b) => b.evento === 'APROBACIÓN DENEGADA');
  assert.ok(neg, 'el intento debe quedar en la bitácora');
  assert.equal(neg.actor_id, 'sup1');
  assert.match(neg.detalle, /propia solicitud/);
  assert.equal(env.orden(o.id).estado, 'PENDIENTE DE APROBACIÓN');
});

test('CD-04 (4): ninguna orden aparece como PROGRAMADA antes de estar APROBADA', () => {
  const env = entorno();
  const vistos = [];
  const a = env.s.solicitarOrden('oper1', { bomba: 'INST-01-BOM-01', accion: 'arrancar', duracion_s: 60 });
  const b = env.s.solicitarOrden('sup1', { bomba: 'INST-01-BOM-02', accion: 'detener' });
  for (let i = 0; i < 5; i++) { env.avanzar(10_000); vistos.push(env.orden(a.id).estado, env.orden(b.id).estado); }
  assert.ok(vistos.every((e) => e === 'PENDIENTE DE APROBACIÓN'), 'sin aprobación no avanza aunque llegue su hora');
  env.s.aprobarOrden('sup1', a.id);
  env.s.aprobarOrden('dn2', b.id);
  for (const id of [a.id, b.id]) {
    const bit = env.bitacora({ orden: id });
    assert.equal(PROGRAMADA_ANTES_DE_APROBAR(bit), false);
    assert.equal(env.orden(id).estado, 'EJECUTADA');
    assert.ok(env.orden(id).aprobada_en <= env.orden(id).enviada_en);
  }
});

test('PEN-007 (supuesto): la orden de Dirección Nacional la aprueba otra persona de Dirección Nacional', () => {
  const env = entorno();
  const o = env.s.solicitarOrden('dn1', { bomba: 'INST-03-BOM-01', accion: 'arrancar', duracion_s: 60, en_s: 300 });
  assert.match(error(() => env.s.aprobarOrden('dn1', o.id)).message, /propia/);
  assert.equal(error(() => env.s.aprobarOrden('sup2', o.id)).status, 403);
  env.s.aprobarOrden('dn2', o.id);
  assert.equal(env.orden(o.id).estado, 'PROGRAMADA');
});
