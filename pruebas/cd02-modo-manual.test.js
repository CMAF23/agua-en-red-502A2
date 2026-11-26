// CD-02 · Bomba en modo manual bloquea la orden remota
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, soloEventos } from './ayuda.js';

const B1 = 'INST-01-BOM-01';

test('CD-02: SOLICITADA (operador) -> APROBADA (supervisor) -> RECHAZADA "bomba en modo manual"', () => {
  const env = entorno();
  env.falla('manual', B1);
  env.avanzar(10_000); // la siguiente lectura informa el modo manual
  assert.equal(env.s.catalogo.equipo(B1).modo, 'manual');
  const antes = env.s.catalogo.equipo(B1).estado_bomba;

  const o = env.s.solicitarOrden('oper1', { bomba: B1, accion: 'arrancar', duracion_s: 600 });
  env.s.aprobarOrden('sup1', o.id);
  env.avanzar(60_000);

  const fin = env.orden(o.id);
  assert.equal(fin.estado, 'RECHAZADA');
  assert.equal(fin.motivo, 'bomba en modo manual');
  // visible en la orden que ve el operador
  assert.equal(env.s.estado('oper1').ordenes.find((x) => x.id === o.id).motivo, 'bomba en modo manual');
  // la bomba no cambia de estado
  assert.equal(env.s.catalogo.equipo(B1).estado_bomba, antes);
  assert.equal(env.sim.equipos.get(B1).estado, 'apagada');

  const bit = env.bitacora({ orden: o.id });
  assert.deepEqual(soloEventos(bit, ['ORDEN SOLICITADA', 'ORDEN APROBADA', 'ORDEN RECHAZADA', 'ORDEN ENVIADA', 'ORDEN EJECUTADA']),
    ['ORDEN SOLICITADA', 'ORDEN APROBADA', 'ORDEN RECHAZADA']);
  assert.equal(bit[0].actor_id, 'oper1');
  assert.equal(bit[1].actor_id, 'sup1');
  assert.match(bit[2].detalle, /bomba en modo manual/);
});

test('CD-02 variante: si la bomba pasa a manual cuando la orden ya va en camino, el simulador la rechaza igual', () => {
  const env = entorno();
  env.falla('manual', B1); // sin lectura nueva: la aplicación aún la cree en remoto
  const o = env.s.solicitarOrden('oper1', { bomba: B1, accion: 'detener' });
  env.s.aprobarOrden('sup1', o.id);
  const fin = env.orden(o.id);
  assert.equal(fin.estado, 'RECHAZADA');
  assert.equal(fin.motivo, 'bomba en modo manual');
  assert.ok(!env.bitacora({ orden: o.id }).some((b) => b.evento === 'ORDEN EJECUTADA'));
});
