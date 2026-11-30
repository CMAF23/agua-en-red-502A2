// Verificacion de los controles de CD-03 EN PANTALLA, pedida por Direccion de Operacion
// el 29 nov 2026: las 35 pruebas corren sobre el servicio, asi que esto comprueba aparte
// que el supervisor puede hacerlo desde su pantalla. Cada control se acciona con un clic
// real en el navegador (no por la API) y se afirma lo que queda visible.
// Levanta su propio servidor con base en memoria y tiempos cortos, para que el resultado
// sea el mismo cada vez y no dependa de lo que haya quedado de una corrida anterior.
// Uso: node herramientas/verificacion-pantalla-cd03.mjs <carpeta-capturas> <reporte.md>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { arrancar } from '../src/servidor.js';
const [, , DEST, REPORTE] = process.argv;
const PUERTO = 4390;
const BASE = `http://localhost:${PUERTO}`;
const { servidor } = arrancar({
  puerto: PUERTO,
  archivo: ':memory:',
  tiempos: { TICK_MS: 2000, REVISAR_MS: 1000, COM_PERDIDA_MS: 60000, SELLO_ATRASO_MS: 30000,
    SELLO_ADELANTO_MS: 5000, ESC_SUP_RECONOCER_MS: 120000, ESC_SUP_RESOLVER_MS: 300000,
    ESC_DN_RECONOCER_MS: 120000, ESC_DN_RESOLVER_MS: 300000, SIN_CONFIRMACION_MS: 8000,
    SIM_RESPUESTA_MS: 1200 },
});
const puppeteer = createRequire('/home/manuel-flores/vigia-classroom/')('puppeteer-core');
const esp = (ms) => new Promise((r) => setTimeout(r, ms));
const B2 = 'INST-01-BOM-02';
const checks = [];

const api = async (ruta, u, cuerpo) => {
  const r = await fetch(BASE + ruta, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'x-usuario': u, 'content-type': 'application/json' },
    body: cuerpo && JSON.stringify(cuerpo),
  });
  return r.json().catch(() => ({}));
};
const falla = (tipo, extra = {}) => api('/api/sim/falla', 'sup1', { tipo, equipo: B2, ...extra });

// Montaje del escenario (esto NO es la verificacion: solo deja la orden en el estado de partida)
async function ordenSinConfirmar(tipoFalla) {
  await falla(tipoFalla);
  const o = await api('/api/ordenes', 'oper1', { bomba: B2, accion: 'arrancar', duracion_s: 600 });
  await api(`/api/ordenes/${o.id}/aprobar`, 'sup1', {});
  for (let i = 0; i < 40; i++) {
    const e = await api('/api/estado', 'sup1');
    if (e.ordenes?.find((y) => y.id === o.id)?.estado === 'SIN CONFIRMACIÓN') return o.id;
    await esp(1000);
  }
  throw new Error('la orden no llego a SIN CONFIRMACION');
}

fs.mkdirSync(DEST, { recursive: true });
const nav = await puppeteer.connect({ browserURL: 'http://localhost:9333', defaultViewport: null });
const p = await nav.newPage();
await p.setViewport({ width: 1280, height: 860, deviceScaleFactor: 2 });
let motivoPedido = null;
p.on('dialog', async (d) => {              // el cierre de seguimiento pide el motivo con prompt()
  motivoPedido = d.message();
  await d.accept('se revisó en sitio y se dejó la bomba bajo vigilancia del operador');
});

// --- lectura de la pantalla: botones de la fila de la orden y texto del panel de detalle
const pantalla = (id) => p.evaluate((oid) => {
  const fila = document.querySelector(`tr[data-ir="#ordenes/${oid}"]`);
  const paneles = [...document.querySelectorAll('.panel')];
  const detalle = paneles.find((x) => x.innerText.includes('orden_id') || x.innerText.includes('Orden '));
  return {
    botones: fila ? [...fila.querySelectorAll('button')].map((b) => b.innerText.trim()) : null,
    detalle: detalle ? detalle.innerText.replace(/\s+/g, ' ') : '',
  };
}, id);

async function abrir(id) {
  await p.goto(`${BASE}/?u=sup1#ordenes/${id}`, { waitUntil: 'networkidle2' });
  for (let i = 0; i < 40; i++) { if ((await pantalla(id)).botones?.length) return; await esp(500); }
}

// espera a que la pantalla cumpla la condicion (el panel se repinta solo cada tick)
async function hasta(id, cond, seg = 20) {
  let v = await pantalla(id);
  for (let i = 0; i < seg * 2 && !cond(v); i++) { await esp(500); v = await pantalla(id); }
  return v;
}

async function clic(id, texto) {
  // el panel se repinta en cada lectura: hay que esperar a que el boton aparezca en la fila
  await hasta(id, (x) => hay(x.botones, texto), 25);
  const ok = await p.evaluate((oid, t) => {
    const fila = document.querySelector(`tr[data-ir="#ordenes/${oid}"]`);
    const b = fila && [...fila.querySelectorAll('button')].find((x) => x.innerText.trim().startsWith(t));
    if (!b) return false;
    b.click();
    return true;
  }, id, texto);
  if (!ok) throw new Error(`en pantalla no hay boton "${texto}" para la orden ${id}`);
  await esp(2500);
}

function check(clave, control, esperado, ok, visto, foto) {
  checks.push({ clave, control, esperado, ok, visto, foto });
  console.log(`${ok ? 'OK  ' : 'FALLA'} ${clave}  ${control}`);
}
const foto = async (n) => { await p.screenshot({ path: `${DEST}/${n}.png` }); return `${n}.png`; };
const hay = (b, t) => (b || []).some((x) => x.startsWith(t));

// ===== P-01  sin comprobar no hay reintento en pantalla
let id = await ordenSinConfirmar('no_confirma');
await abrir(id);
let v = await pantalla(id);
let f = await foto('pantalla-1-sin-comprobar');
check('P-01', 'Antes de comprobar, la pantalla no ofrece reintentar',
  'la fila muestra «Comprobar con el simulador» y NO muestra «Reintentar»',
  hay(v.botones, 'Comprobar con el simulador') && !hay(v.botones, 'Reintentar'),
  `botones en pantalla: ${JSON.stringify(v.botones)}`, f);
check('P-02', 'La pantalla dice al supervisor que debe comprobar primero',
  'el detalle contiene «comprobar primero con el simulador»',
  v.detalle.includes('comprobar primero con el simulador'),
  'texto del panel de detalle', f);

// ===== P-03/P-04  CASO A: la orden si se ejecuto
await falla('no_confirma', { activo: false });
id = await ordenSinConfirmar('ejecuta_sin_avisar');
await abrir(id);
await clic(id, 'Comprobar con el simulador');            // clic real en el navegador
v = await hasta(id, (x) => x.detalle.includes('Comprobación con el simulador'));
f = await foto('pantalla-2-caso-a-dos-horas');
// la pantalla imprime fecha y hora locales, p. ej. «29/11/26, 11:19:20 p.m.»
const horas = [...v.detalle.matchAll(/(?:Ejecutó|se supo):\s*(hora desconocida|[0-9/]+,\s*[0-9:]+\s*[ap]\.\s?m\.)/g)].map((m) => m[1].trim());
check('P-03', 'Consultar en pantalla el resultado de la orden original antes de reintentar',
  'tras el clic, el detalle muestra «Comprobación con el simulador: ejecutada»',
  /Comprobación con el simulador: ejecutada/.test(v.detalle), v.detalle.slice(0, 220), f);
check('P-04', 'La pantalla distingue la hora de ejecución de la hora de confirmación',
  'el detalle muestra «Ejecutó: …» y «se supo: …» con fecha y hora, y son distintas',
  horas.length === 2 && horas[0] !== horas[1], `horas leídas en pantalla: ${horas.join(' y ')}`, f);
check('P-05', 'Si la orden sí se ejecutó, la pantalla no ofrece reintentar',
  'la fila NO muestra «Reintentar»', !hay(v.botones, 'Reintentar'),
  `botones en pantalla: ${JSON.stringify(v.botones)}`, f);
await falla('ejecuta_sin_avisar', { activo: false });

// ===== P-06  CASO B: no se ejecuto, se habilita un reintento
id = await ordenSinConfirmar('no_confirma');
await abrir(id);
await clic(id, 'Comprobar con el simulador');
v = await hasta(id, (x) => hay(x.botones, 'Reintentar'));
f = await foto('pantalla-3-caso-b-reintento');
check('P-06', 'Si la orden no se ejecutó, la pantalla habilita un reintento',
  'tras el clic, la fila muestra «Reintentar (una vez)»', hay(v.botones, 'Reintentar (una vez)'),
  `botones en pantalla: ${JSON.stringify(v.botones)}`, f);

// ===== P-07/P-08  CASO C: resultado desconocido y cierre de seguimiento con motivo
id = await ordenSinConfirmar('no_confirma');
await falla('incomunicado');
await abrir(id);
await clic(id, 'Comprobar con el simulador');
v = await hasta(id, (x) => hay(x.botones, 'Cerrar seguimiento'));
f = await foto('pantalla-4-caso-c-desconocido');
check('P-07', 'Si el resultado sigue desconocido, la pantalla ofrece cerrar el seguimiento y no reintentar',
  'la fila muestra «Cerrar seguimiento» y NO muestra «Reintentar»',
  hay(v.botones, 'Cerrar seguimiento') && !hay(v.botones, 'Reintentar'),
  `botones en pantalla: ${JSON.stringify(v.botones)}`, f);

await clic(id, 'Cerrar seguimiento');                     // el prompt lo contesta el manejador de dialogos
v = await hasta(id, (x) => x.detalle.includes('Seguimiento cerrado'));
f = await foto('pantalla-5-caso-c-cerrado');
check('P-08', 'El cierre de seguimiento pide el motivo en pantalla',
  'al pulsar «Cerrar seguimiento» la pantalla pide el motivo',
  !!motivoPedido, `la pantalla preguntó: «${motivoPedido || 'no preguntó'}»`, f);
check('P-09', 'El motivo queda visible en el detalle de la orden',
  'el detalle muestra «Seguimiento cerrado:» con el motivo escrito',
  /Seguimiento cerrado: se revisó en sitio/.test(v.detalle), v.detalle.slice(0, 260), f);
check('P-10', 'Tras cerrar el seguimiento la orden sigue «Sin confirmación» y sin reintento',
  'el detalle conserva SIN CONFIRMACIÓN y la fila NO muestra «Reintentar»',
  /SIN CONFIRMACIÓN/.test(v.detalle) && !hay(v.botones, 'Reintentar'),
  `botones en pantalla: ${JSON.stringify(v.botones)}`, f);

// ===== P-11  la bitacora en pantalla
await p.goto(`${BASE}/?u=sup1#bitacora`, { waitUntil: 'networkidle2' });
await esp(2500);
const bit = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
f = await foto('pantalla-6-bitacora');
check('P-11', 'La comprobación y el cierre quedan en la bitácora que se ve en pantalla',
  'la bitácora muestra los eventos de comprobación y de cierre de seguimiento',
  /comprob/i.test(bit) && /seguimiento/i.test(bit), 'texto de la pantalla de bitácora', f);

await p.close(); nav.disconnect(); servidor.close();

const pasan = checks.filter((c) => c.ok).length;
const md = `# CD-03 · Verificación de los controles en pantalla

Direccion de Operacion pidio el 29 de noviembre de 2026 que, si las 35 pruebas automatizadas
corren sobre el servicio, se indicara **por separado** como se comprobaron los controles en la
pantalla del supervisor. Esta es esa verificacion.

- **Version verificada:** \`6e0fa1e\` (la interfaz y sus capturas).
- **Como se hizo:** un navegador real abre el panel como **supervisor regional (sup1)**, acciona
  cada control **con un clic en la pantalla** (no por la API) y se afirma lo que queda visible en
  la fila de la orden y en su panel de detalle. El escenario de partida si se monta por la API:
  lo que se verifica es la pantalla, no el montaje.
- **Herramienta:** \`herramientas/verificacion-pantalla-cd03.mjs\`
- **Capturas:** \`evidencias/cd03-pantalla/\`
- **Resultado:** ${pasan} de ${checks.length} comprobaciones pasan.

| Clave | Control en pantalla | Lo que se afirma | Resultado | Lo que se leyó en pantalla | Captura |
|---|---|---|---|---|---|
${checks.map((c) => `| ${c.clave} | ${c.control} | ${c.esperado} | ${c.ok ? 'Pasa' : 'FALLA'} | ${String(c.visto).replace(/\|/g, '/').slice(0, 180)} | \`${c.foto}\` |`).join('\n')}

## Correspondencia con lo que pidio Direccion de Operacion

| Lo pedido en el hilo | Donde se ve | Comprobaciones |
|---|---|---|
| El supervisor puede consultar el resultado de la orden original antes de reintentar | boton «Comprobar con el simulador» en la fila; resultado en el panel de detalle | P-01, P-02, P-03, P-06 |
| Cerrar el seguimiento con motivo si el resultado sigue desconocido | boton «Cerrar seguimiento», que pide el motivo | P-07, P-08, P-09, P-10 |
| Distinguir la hora de ejecucion de la hora de confirmacion | «Ejecutó: …» y «se supo: …» en el panel de detalle | P-04, P-05 |
| Que todo quede en la bitacora | pantalla de bitacora | P-11 |
`;
fs.writeFileSync(REPORTE, md);
console.log(`\n${pasan}/${checks.length} comprobaciones en pantalla · reporte en ${REPORTE}`);
if (pasan !== checks.length) process.exit(1);
