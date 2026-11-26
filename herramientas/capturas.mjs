// Prepara la demo por la API y toma capturas 1440x900 de cada tarea principal.
// Uso: node herramientas/capturas.mjs <url-servidor> <ruta-chrome> <ruta-playwright-core>
import { createRequire } from 'node:module';
const [, , BASE, CHROME, PW] = process.argv;
const { chromium } = createRequire(import.meta.url)(PW);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (ruta, u, cuerpo) => {
  const r = await fetch(BASE + ruta, { method: cuerpo ? 'POST' : 'GET', headers: { 'x-usuario': u, 'content-type': 'application/json' }, body: cuerpo && JSON.stringify(cuerpo) });
  const d = await r.json();
  if (!r.ok) console.log('  (esperado o error)', ruta, u, d.error);
  return d;
};
const D1 = 'INST-01-DEP-01';
const falla = (tipo, equipo, extra = {}) => api('/api/sim/falla', 'sup1', { tipo, equipo, ...extra });
const alarmaD1 = async () => (await api('/api/estado', 'sup1')).alarmas.find((a) => a.deposito === D1);
const hasta = async (cond, tope = 60) => { for (let i = 0; i < tope; i++) { if (await cond()) return; await espera(1000); } throw new Error('tiempo agotado'); };

// CD-01
await falla('nivel', D1, { valor: 95 });
await hasta(async () => (await alarmaD1())?.escalada_en);
await falla('incomunicado', D1);
await hasta(async () => (await alarmaD1())?.aviso_dn_en);
await falla('incomunicado', D1, { activo: false });
await espera(2500);
await falla('nivel', D1, { activo: false });
await hasta(async () => (await alarmaD1())?.estado === 'CERRADA');
// alarma abierta que se ve en el panel
await falla('nivel', 'INST-02-DEP-02', { valor: 12 });
// CD-02
await falla('manual', 'INST-01-BOM-01');
await espera(1500);
const o2 = await api('/api/ordenes', 'oper1', { bomba: 'INST-01-BOM-01', accion: 'arrancar', duracion_s: 1800 });
await api(`/api/ordenes/${o2.id}/aprobar`, 'sup1', {});
// CD-03
await falla('no_confirma', 'INST-01-BOM-02');
const o3 = await api('/api/ordenes', 'oper1', { bomba: 'INST-01-BOM-02', accion: 'arrancar', duracion_s: 900 });
await api(`/api/ordenes/${o3.id}/aprobar`, 'sup1', {});
// CD-04
const o4 = await api('/api/ordenes', 'sup1', { bomba: 'INST-02-BOM-01', accion: 'detener', en_s: 3600 });
await api(`/api/ordenes/${o4.id}/aprobar`, 'sup1', {});
const o5 = await api('/api/ordenes', 'oper2', { bomba: 'INST-02-BOM-01', accion: 'arrancar', duracion_s: 600, en_s: 1200 });
// CD-05
await falla('nivel', 'INST-03-DEP-02', { valor: 93 });
await api('/api/limites', 'sup2', { deposito: 'INST-03-DEP-02', bajo: 15, arranque_min: 25, arranque_max: 88, alto: 88 });
await hasta(async () => (await api('/api/estado', 'sup1')).ordenes.find((o) => o.id === o3.id).estado === 'SIN CONFIRMACIÓN', 40);
await falla('incomunicado', 'INST-03-BOM-01');
await espera(5000);

const nav = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-gpu'] });
const pagina = await nav.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const foto = async (archivo, usuario, hash, antes) => {
  await pagina.goto(`${BASE}/?u=${usuario}${hash}`);
  await pagina.waitForSelector('#vista h1');
  await espera(900);
  if (antes) await antes();
  await pagina.screenshot({ path: `capturas/${archivo}` });
  console.log('captura', archivo);
};
const a = await alarmaD1();
await foto('01-panel-instalaciones-supervisor.png', 'sup1', '#instalaciones');
await foto('02-detalle-alarma-con-bitacora-cd01.png', 'sup1', `#alarmas/${a.id}`);
await foto('03-ordenes-crear-y-aprobar.png', 'sup1', `#ordenes/${o3.id}`);
await foto('04-limites-propuesto-por-aprobar.png', 'dn1', '#limites');
await foto('05-panel-de-fallas-demo.png', 'sup1', '#fallas');
await foto('06-bitacora-consultable.png', 'dn1', '#bitacora');
await foto('07-avisos-direccion-nacional.png', 'dn1', '#alarmas', async () => { await pagina.click('#btn-avisos'); await espera(300); });
await nav.close();
console.log('ids', JSON.stringify({ o2: o2.id, o3: o3.id, o4: o4.id, o5: o5.id }));
