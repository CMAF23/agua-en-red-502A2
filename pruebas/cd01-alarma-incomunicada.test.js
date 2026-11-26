// CD-01 · Alarma que escala mientras el sensor está incomunicado y cierre con lectura válida
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, flujoCD01, soloEventos, D1 } from './ayuda.js';

const SECUENCIA = ['ALARMA ABIERTA', 'ESCALAMIENTO A SUPERVISOR REGIONAL', 'COMUNICACIÓN PERDIDA', 'CONDICIÓN SIN VERIFICAR',
  'AVISO A DIRECCIÓN NACIONAL', 'COMUNICACIÓN RESTABLECIDA', 'LECTURA VÁLIDA DENTRO DEL LÍMITE', 'ALARMA CERRADA'];

test('CD-01: bitácora en el orden exacto de la minuta y criterios (a) a (e)', () => {
  const env = entorno();
  const r = flujoCD01(env);

  // (a) durante la incomunicación la alarma sigue ABIERTA y "sin verificar"
  assert.equal(r.enIncomunicacion.estado, 'ABIERTA');
  assert.equal(r.enIncomunicacion.sin_verificar, 1);

  // (b) la pérdida de comunicación es un evento propio, distinto de la alarma
  const bit = env.bitacora({ equipo: D1 });
  const perdida = bit.find((b) => b.evento === 'COMUNICACIÓN PERDIDA');
  assert.ok(perdida, 'falta el evento de pérdida de comunicación');
  assert.equal(perdida.alarma, null, 'la pérdida de comunicación no debe ser un evento de la alarma');

  // (c) aviso a Dirección Nacional en el minuto 2 tras el escalamiento, con destinatario y hora
  assert.equal(r.conAviso.aviso_dn_en - r.conAviso.escalada_en, 120_000);
  assert.match(r.conAviso.aviso_dn_a, /dn1/);
  assert.match(r.conAviso.aviso_dn_a, /dn2/);
  const aviso = bit.find((b) => b.evento === 'AVISO A DIRECCIÓN NACIONAL');
  assert.match(aviso.detalle, /destinatario: Dirección Nacional/);
  assert.match(aviso.detalle, new RegExp(new Date(r.conAviso.aviso_dn_en).toISOString()));
  assert.equal(aviso.en, r.conAviso.aviso_dn_en);
  assert.ok(env.s.avisos.de(env.s.usuario('dn2')).some((a) => a.alarma === r.id), 'el aviso interno llega a Dirección Nacional');

  // (d) al volver la comunicación, una lectura todavía fuera de límite NO cierra la alarma
  assert.equal(r.trasRegreso.estado, 'ABIERTA');
  assert.equal(r.trasRegreso.sin_verificar, 0);
  assert.ok(bit.some((b) => b.evento === 'CONDICIÓN VERIFICADA: SIGUE FUERA DE LÍMITE'));

  // (e) la primera lectura válida dentro del límite la cierra y guarda su copia
  const c = r.cerrada;
  assert.equal(c.estado, 'CERRADA');
  const lectura = env.s.base.uno("SELECT * FROM lecturas WHERE equipo=? AND resultado='aceptada' AND nivel<=90 AND recibido_en>? ORDER BY id LIMIT 1", D1, r.trasRegreso.escalada_en);
  assert.deepEqual(c.copiaCierre, { equipo: D1, valor: lectura.nivel, sello_utc: lectura.sello_utc });

  // Bitácora esperada, en el orden exacto
  assert.deepEqual(soloEventos(bit, SECUENCIA), SECUENCIA);
  assert.ok(bit.every((b) => b.en && b.actor && b.equipo === D1 && b.evento), 'cada entrada lleva fecha y hora, actor, equipo y evento');
});

test('CD-01 (c) variante: reconocida pero sin resolver, el aviso a Dirección Nacional sale en el minuto 5', () => {
  const env = entorno();
  env.falla('nivel', D1, { valor: 95 });
  env.hasta(() => env.s.catalogo.alarmaAbierta(D1));
  const id = env.s.catalogo.alarmaAbierta(D1).id;
  env.hasta(() => env.alarma(id).escalada_en);
  env.s.reconocerAlarma('sup1', id, { hallazgo: 'nivel alto', accion: 'se revisa válvula' });
  env.avanzar(240_000);
  assert.equal(env.alarma(id).aviso_dn_en, null, 'reconocida: no debe avisar en el minuto 2');
  env.hasta(() => env.alarma(id).aviso_dn_en);
  const a = env.alarma(id);
  assert.equal(a.aviso_dn_en - a.escalada_en, 300_000);
  assert.match(a.aviso_dn_motivo, /sin resolver/);
  assert.equal(a.estado, 'RECONOCIDA');
});

test('CD-01 regla: la alarma no se cierra a mano mientras la condición sigue activa', () => {
  const env = entorno();
  env.falla('nivel', D1, { valor: 95 });
  env.hasta(() => env.s.catalogo.alarmaAbierta(D1));
  const id = env.s.catalogo.alarmaAbierta(D1).id;
  assert.throws(() => env.s.solicitarCierre('oper1', id), /condición activa/);
  assert.equal(env.alarma(id).estado, 'ABIERTA');
  assert.ok(env.bitacora({ alarma: id }).some((b) => b.evento === 'CIERRE RECHAZADO'));
});
