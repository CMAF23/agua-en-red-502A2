// CD-06 · Conservación de la lectura de cierre
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, flujoCD01 } from './ayuda.js';

const cuenta = (s) => s.base.uno('SELECT COUNT(*) n FROM lecturas').n;

test('CD-06: la depuración de 30 días borra lecturas ordinarias pero la alarma conserva su lectura de cierre', () => {
  const env = entorno();
  const { s } = env;
  const { id, cerrada } = flujoCD01(env);
  const copia = cerrada.copiaCierre;
  assert.ok(cuenta(s) > 100);

  const r = s.depurar('dn1', 31);
  assert.equal(cuenta(s), 0, 'las lecturas ordinarias se eliminan');
  assert.ok(r.lecturas > 100);
  assert.deepEqual(env.alarma(id).copiaCierre, copia, 'la copia (equipo, valor, fecha y hora) sigue con la alarma');
  assert.deepEqual(s.estado('oper1').alarmas.find((a) => a.id === id).copia_cierre, copia, 'y se puede consultar en pantalla');
  assert.ok(env.bitacora({}).some((b) => b.evento === 'DEPURACIÓN DE LECTURAS'));
});

test('CD-06: la copia se conserva hasta cumplir un año', () => {
  const env = entorno();
  const { s } = env;
  const { id } = flujoCD01(env);
  s.depurar('dn1', 364);
  assert.ok(env.alarma(id).copiaCierre, 'a los 364 días sigue');
  s.depurar('dn1', 366);
  assert.throws(() => env.alarma(id), /no existe/, 'pasado el año ya no se conserva');
});
