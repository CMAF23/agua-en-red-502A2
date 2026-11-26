// Prueba de punta a punta: servidor real con tiempos cortos por variables de entorno
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVIDOR = fileURLToPath(new URL('../src/servidor.js', import.meta.url));
const PUERTO = 4700 + (process.pid % 200);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

test('HTTP + SSE: CD-03 con SIN_CONFIRMACION_MS corto y permisos validados en el servidor', async (t) => {
  const hijo = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', SERVIDOR], {
    env: { ...process.env, PORT: String(PUERTO), TICK_MS: '200', SIN_CONFIRMACION_MS: '1500', SIM_RESPUESTA_MS: '50' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => hijo.kill());
  await new Promise((ok) => hijo.stdout.on('data', (d) => String(d).includes('escuchando') && ok()));
  const api = async (ruta, usuario, cuerpo) => {
    const r = await fetch(`http://localhost:${PUERTO}${ruta}`, {
      method: cuerpo ? 'POST' : 'GET', headers: { 'x-usuario': usuario, 'content-type': 'application/json' },
      body: cuerpo && JSON.stringify(cuerpo),
    });
    return { status: r.status, datos: await r.json() };
  };

  const sse = await fetch(`http://localhost:${PUERTO}/api/eventos`);
  const lector = sse.body.getReader();

  assert.equal((await api('/api/estado', 'nadie')).status, 401);
  await api('/api/sim/falla', 'sup1', { tipo: 'no_confirma', equipo: 'INST-01-BOM-02' });
  const { datos: orden } = await api('/api/ordenes', 'oper1', { bomba: 'INST-01-BOM-02', accion: 'arrancar', duracion_s: 60 });
  assert.equal(orden.estado, 'PENDIENTE DE APROBACIÓN');
  const propia = await api(`/api/ordenes/${orden.id}/aprobar`, 'oper1', {});
  assert.equal(propia.status, 403);
  assert.match(propia.datos.error, /propia/);
  assert.equal((await api(`/api/ordenes/${orden.id}/aprobar`, 'sup1', {})).status, 200);

  await espera(2_500);
  const { datos: estado } = await api('/api/estado', 'sup1');
  const o = estado.ordenes.find((x) => x.id === orden.id);
  assert.equal(o.estado, 'SIN CONFIRMACIÓN');
  assert.ok(estado.avisos.some((a) => a.orden === orden.id && !a.atendido_en));

  const { datos: bit } = await api(`/api/bitacora?orden=${orden.id}`, 'sup1');
  assert.deepEqual(bit.map((b) => b.evento).filter((e) => e !== 'ACUSE RECIBIDO'),
    ['ORDEN SOLICITADA', 'APROBACIÓN DENEGADA', 'ORDEN APROBADA', 'ORDEN ENVIADA', 'SIN CONFIRMACIÓN']);

  const { value } = await lector.read();
  assert.match(new TextDecoder().decode(value), /event: (hola|cambio)/);
  await lector.cancel();
});
