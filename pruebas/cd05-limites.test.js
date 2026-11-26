// CD-05 · Límites propuestos y aprobados
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, soloEventos, error } from './ayuda.js';
import { DEPOSITO_SIN_LIMITE as DN } from '../src/db.js';

const VALORES = { bajo: 20, arranque_min: 25, arranque_max: 85, alto: 85 };

test('CD-05: lectura fuera de límite no abre alarma antes de la aprobación y sí después', () => {
  const env = entorno();
  const { s } = env;
  env.falla('nivel', DN, { valor: 92 });
  env.avanzar(30_000);
  assert.equal(s.catalogo.alarmas('deposito=?', DN).length, 0, 'sin límite aprobado no hay alarma');

  const lim = s.proponerLimite('sup2', { deposito: DN, ...VALORES });
  assert.equal(lim.estado, 'PROPUESTO');
  env.avanzar(30_000);
  assert.equal(s.catalogo.alarmas('deposito=?', DN).length, 0, 'un límite propuesto no genera alarmas (RN-A7)');

  s.aprobarLimite('dn1', lim.id);
  env.avanzar(10_000);
  const alarmas = s.catalogo.alarmas('deposito=?', DN);
  assert.equal(alarmas.length, 1);
  assert.equal(alarmas[0].tipo, 'NIVEL ALTO');
  assert.equal(alarmas[0].valor, 92);

  const bit = env.bitacora({ equipo: DN });
  assert.deepEqual(soloEventos(bit, ['LÍMITE PROPUESTO', 'LÍMITE APROBADO', 'ALARMA ABIERTA']), ['LÍMITE PROPUESTO', 'LÍMITE APROBADO', 'ALARMA ABIERTA']);
  const prop = bit.find((b) => b.evento === 'LÍMITE PROPUESTO');
  const apr = bit.find((b) => b.evento === 'LÍMITE APROBADO');
  assert.equal(prop.actor, 'Elena Cruz (supervisor regional)');
  assert.equal(apr.actor, 'Marta Sánchez (Dirección Nacional)');
  assert.ok(prop.en > 0 && apr.en > prop.en);
});

test('CD-05 reglas: solo el supervisor de la región propone y solo Dirección Nacional aprueba', () => {
  const env = entorno();
  const { s } = env;
  assert.equal(error(() => s.proponerLimite('oper3', { deposito: DN, ...VALORES })).status, 403);
  assert.equal(error(() => s.proponerLimite('sup1', { deposito: DN, ...VALORES })).status, 403, 'otra región');
  assert.equal(error(() => s.proponerLimite('dn1', { deposito: DN, ...VALORES })).status, 403);
  assert.equal(error(() => s.proponerLimite('sup2', { deposito: DN, bajo: 50, alto: 40, arranque_min: 45, arranque_max: 45 })).status, 400);
  const lim = s.proponerLimite('sup2', { deposito: DN, ...VALORES });
  assert.equal(error(() => s.aprobarLimite('sup2', lim.id)).status, 403);
  assert.equal(error(() => s.aprobarLimite('sup1', lim.id)).status, 403);
  s.rechazarLimite('dn2', lim.id, 'valores por revisar');
  assert.equal(s.catalogo.limite(lim.id).estado, 'RECHAZADO');
  assert.equal(s.catalogo.limiteVigente(DN), undefined);
});

test('CD-05 cambio de un límite vigente: guarda anterior y nuevo, y el nuevo manda al aprobarse', () => {
  const env = entorno();
  const { s } = env;
  const dep = 'INST-01-DEP-02';
  const previo = s.catalogo.limiteVigente(dep);
  const nuevo = s.proponerLimite('sup1', { deposito: dep, bajo: 30, arranque_min: 35, arranque_max: 80, alto: 80 });
  assert.equal(s.catalogo.limiteVigente(dep).id, previo.id, 'mientras no se aprueba, sigue el anterior');
  s.aprobarLimite('dn2', nuevo.id);
  assert.equal(s.catalogo.limiteVigente(dep).id, nuevo.id);
  assert.equal(s.catalogo.limite(previo.id).estado, 'REEMPLAZADO');
  assert.equal(s.catalogo.limite(nuevo.id).anterior, previo.id);
});
