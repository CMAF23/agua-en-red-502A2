// Reglas de apoyo: permisos, aprobación, validación de lecturas y verificaciones antes de ejecutar
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, error, T0 } from './ayuda.js';
import { Orden } from '../src/dominio/Orden.js';
import { Usuario } from '../src/dominio/Usuario.js';

const inst = { region: 'Mixteca', operador: 'oper1' };
const u = (id, rol, region = 'Mixteca') => new Usuario({ id, nombre: id, rol, region });

test('Tabla de aprobación por rol (RN-A2, PEN-007) en la clase Orden', () => {
  const casos = [
    ['operador', 'oper1', u('sup1', 'supervisor'), true],
    ['operador', 'oper1', u('sup2', 'supervisor', 'Costa'), false],
    ['operador', 'oper1', u('dn1', 'direccion', null), false],
    ['supervisor', 'sup1', u('sup1', 'supervisor'), false],
    ['supervisor', 'sup1', u('dn1', 'direccion', null), true],
    ['direccion', 'dn1', u('dn1', 'direccion', null), false],
    ['direccion', 'dn1', u('dn2', 'direccion', null), true],
    ['direccion', 'dn1', u('sup1', 'supervisor'), false],
  ];
  for (const [rol, solicitante, aprobador, puede] of casos) {
    const o = new Orden({ rol_solicitante: rol, solicitante });
    assert.equal(o.motivoNoAprobador(aprobador, inst) === null, puede, `${rol} ${solicitante} aprobada por ${aprobador.id}`);
  }
});

test('Usuario inexistente: acceso no autorizado (ERR-001)', () => {
  const env = entorno();
  assert.equal(error(() => env.s.estado('intruso')).status, 401);
  assert.equal(error(() => env.s.solicitarOrden(undefined, {})).status, 401);
});

test('Cada rol solo ve sus instalaciones (PER-001)', () => {
  const env = entorno();
  assert.deepEqual(env.s.estado('oper1').instalaciones.map((i) => i.id), ['INST-01']);
  assert.deepEqual(env.s.estado('sup1').instalaciones.map((i) => i.id), ['INST-01', 'INST-02']);
  assert.deepEqual(env.s.estado('sup2').instalaciones.map((i) => i.id), ['INST-03']);
  assert.equal(env.s.estado('dn2').instalaciones.length, 3);
  assert.equal(error(() => env.s.solicitarOrden('oper1', { bomba: 'INST-02-BOM-01', accion: 'detener' })).status, 403);
});

test('Rechazar una orden exige motivo y solo la rechaza quien podría aprobarla', () => {
  const env = entorno();
  const o = env.s.solicitarOrden('oper1', { bomba: 'INST-01-BOM-01', accion: 'detener' });
  assert.equal(error(() => env.s.rechazarOrden('dn1', o.id, 'no')).status, 403);
  assert.equal(error(() => env.s.rechazarOrden('sup1', o.id, '  ')).status, 400);
  env.s.rechazarOrden('sup1', o.id, 'mantenimiento en curso');
  assert.equal(env.orden(o.id).estado, 'RECHAZADA');
  assert.equal(error(() => env.s.aprobarOrden('sup1', o.id)).status, 409);
});

test('Lecturas inválidas, repetidas o atrasadas no cambian la última lectura válida (RN-011)', () => {
  const env = entorno();
  const { s } = env;
  const dep = s.catalogo.equipo('INST-01-DEP-01');
  const base = { version_proto: '1.0', tipo: 'lectura', equipo_id: dep.id, equipo_tipo: 'deposito', zona_instalacion: 'America/Mexico_City', estado_bomba: null, modo: null };
  const sello = new Date(T0).toISOString();
  assert.match(s.recibirLectura({ ...base, secuencia: dep.ultima_secuencia + 1, sello_utc: sello, nivel_pct: 104 }).motivo, /ERR-005/);
  assert.match(s.recibirLectura({ ...base, secuencia: dep.ultima_secuencia, sello_utc: sello, nivel_pct: 40 }).motivo, /ERR-006/);
  assert.match(s.recibirLectura({ ...base, secuencia: dep.ultima_secuencia + 1, sello_utc: new Date(T0 - 120_000).toISOString(), nivel_pct: 40 }).motivo, /ERR-007/);
  assert.match(s.recibirLectura({ ...base, secuencia: dep.ultima_secuencia + 1, sello_utc: '2026-11-30 16:00', nivel_pct: 40 }).motivo, /ERR-005/);
  const despues = s.catalogo.equipo(dep.id);
  assert.equal(despues.nivel, dep.nivel);
  assert.equal(despues.rechazadas, 4);
  assert.equal(s.catalogo.alarmas('deposito=?', dep.id).length, 0, 'la lectura de 104 % no abre alarma');
});

test('RN-004: sin comunicación la orden queda NO EJECUTADA y no se ejecuta al reconectar', () => {
  const env = entorno();
  const B = 'INST-02-BOM-01';
  env.falla('incomunicado', B);
  env.avanzar(31_000);
  const o = env.s.solicitarOrden('oper2', { bomba: B, accion: 'detener' });
  env.s.aprobarOrden('sup1', o.id);
  assert.equal(env.orden(o.id).estado, 'NO EJECUTADA');
  assert.equal(env.orden(o.id).motivo, 'falta de comunicación');
  env.falla('incomunicado', B, { activo: false });
  env.avanzar(20_000);
  assert.equal(env.orden(o.id).estado, 'NO EJECUTADA');
});

test('RN-004 paso 4: nivel fuera de rango para arrancar', () => {
  const env = entorno();
  env.falla('nivel', 'INST-02-DEP-01', { valor: 22 }); // dentro del límite de alarma, debajo del mínimo de arranque
  env.avanzar(10_000);
  const o = env.s.solicitarOrden('oper2', { bomba: 'INST-02-BOM-01', accion: 'arrancar', duracion_s: 60 });
  env.s.aprobarOrden('sup1', o.id);
  assert.equal(env.orden(o.id).estado, 'NO EJECUTADA');
  assert.match(env.orden(o.id).motivo, /nivel fuera de rango para arrancar/);
});

test('Bomba encendida que pierde comunicación se muestra en ESTADO DESCONOCIDO (RF-020)', () => {
  const env = entorno();
  const B = 'INST-03-BOM-02';
  const o = env.s.solicitarOrden('oper3', { bomba: B, accion: 'arrancar', duracion_s: 600 });
  env.s.aprobarOrden('sup2', o.id);
  env.avanzar(10_000);
  env.falla('incomunicado', B);
  env.avanzar(40_000);
  const b = env.s.estado('oper3').instalaciones[0].equipos.find((e) => e.id === B);
  assert.equal(b.estado_mostrado, 'ESTADO DESCONOCIDO');
});
