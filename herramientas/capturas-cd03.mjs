// Capturas de los tres casos de CD-03 para el reporte a Direccion de Operacion.
// Uso: node herramientas/capturas-cd03.mjs <url> <destino>
// Se conecta al Edge ya abierto (puerto 9333), que es lo que hay en esta maquina.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const [, , BASE, DEST] = process.argv;
const puppeteer = createRequire('/home/manuel-flores/vigia-classroom/')('puppeteer-core');
const esp = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (ruta, u, cuerpo) => {
  const r = await fetch(BASE + ruta, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'x-usuario': u, 'content-type': 'application/json' },
    body: cuerpo && JSON.stringify(cuerpo),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) console.log('   (respuesta)', ruta, d.error || r.status);
  return d;
};
const B2 = 'INST-01-BOM-02';
const falla = (tipo, equipo, extra = {}) => api('/api/sim/falla', 'sup1', { tipo, equipo, ...extra });

// Deja una orden en SIN CONFIRMACION con la falla pedida y devuelve su id
async function ordenSinConfirmar(tipoFalla) {
  await falla(tipoFalla, B2);
  const o = await api('/api/ordenes', 'oper1', { bomba: B2, accion: 'arrancar', duracion_s: 600 });
  await api(`/api/ordenes/${o.id}/aprobar`, 'sup1', {});
  for (let i = 0; i < 40; i++) {
    const e = await api('/api/estado', 'sup1');
    const x = e.ordenes?.find((y) => y.id === o.id);
    if (x?.estado === 'SIN CONFIRMACIÓN') return o.id;
    await esp(1000);
  }
  throw new Error('la orden no llego a SIN CONFIRMACION');
}

fs.mkdirSync(DEST, { recursive: true });
const navegador = await puppeteer.connect({ browserURL: 'http://localhost:9333', defaultViewport: null });
const p = await navegador.newPage();
await p.setViewport({ width: 1280, height: 860, deviceScaleFactor: 2 });

async function foto(nombre, ordenId) {
  await p.goto(`${BASE}/#ordenes/${ordenId}`, { waitUntil: 'networkidle2' });
  await esp(1600);
  await p.screenshot({ path: `${DEST}/${nombre}.png` });
  console.log('  ', nombre + '.png');
}

// --- antes de comprobar: el supervisor solo ve "Comprobar con el simulador"
const id0 = await ordenSinConfirmar('no_confirma');
await foto('cd03-1-sin-comprobar', id0);

// --- CASO A: la orden si se ejecuto
await falla('no_confirma', B2, { activo: false });
const idA = await ordenSinConfirmar('ejecuta_sin_avisar');
await api(`/api/ordenes/${idA}/comprobar`, 'sup1', {});
await foto('cd03-2-caso-a-si-se-ejecuto', idA);
await falla('ejecuta_sin_avisar', B2, { activo: false });

// --- CASO B: no se ejecuto, se habilita un reintento
const idB = await ordenSinConfirmar('no_confirma');
await api(`/api/ordenes/${idB}/comprobar`, 'sup1', {});
await foto('cd03-3-caso-b-no-se-ejecuto', idB);

// --- CASO C: resultado desconocido, se cierra el seguimiento con motivo
const idC = await ordenSinConfirmar('no_confirma');
await falla('incomunicado', B2);
await api(`/api/ordenes/${idC}/comprobar`, 'sup1', {});
await foto('cd03-4-caso-c-desconocido', idC);
await api(`/api/ordenes/${idC}/cerrar-seguimiento`, 'sup1', { motivo: 'se revisó en sitio y se dejó la bomba bajo vigilancia del operador' });
await foto('cd03-5-caso-c-seguimiento-cerrado', idC);

// --- la bitacora, que es la evidencia que pidio Direccion de Operacion
await p.goto(`${BASE}/#bitacora`, { waitUntil: 'networkidle2' });
await esp(1800);
await p.screenshot({ path: `${DEST}/cd03-6-bitacora.png`, fullPage: false });
console.log('   cd03-6-bitacora.png');

await p.close();
navegador.disconnect();
console.log('\nlistas en', DEST);
