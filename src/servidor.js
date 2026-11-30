import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sistema, ErrorNegocio } from './Sistema.js';
import { Simulador } from './Simulador.js';
import { leerTiempos, PUERTO, DB_ARCHIVO } from './config.js';

const PUBLICO = fileURLToPath(new URL('../public/', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

// Rutas de la API: [método, patrón, función(sistema, usuario, params, cuerpo, query)]
const RUTAS = [
  ['GET', /^\/api\/usuarios$/, (s) => s.catalogo.usuarios().map((u) => ({ id: u.id, nombre: u.nombre, rol: u.rol, region: u.region, etiqueta: u.etiqueta }))],
  ['GET', /^\/api\/estado$/, (s, u) => s.estado(u)],
  ['GET', /^\/api\/bitacora$/, (s, u, p, c, q) => s.consultarBitacora(u, Object.fromEntries(q))],
  ['POST', /^\/api\/alarmas\/(\d+)\/reconocer$/, (s, u, p, c) => s.reconocerAlarma(u, p[1], c)],
  ['POST', /^\/api\/alarmas\/(\d+)\/cerrar$/, (s, u, p) => s.solicitarCierre(u, p[1])],
  ['POST', /^\/api\/ordenes$/, (s, u, p, c) => s.solicitarOrden(u, c)],
  ['POST', /^\/api\/ordenes\/([\w-]+)\/aprobar$/, (s, u, p) => s.aprobarOrden(u, p[1])],
  ['POST', /^\/api\/ordenes\/([\w-]+)\/rechazar$/, (s, u, p, c) => s.rechazarOrden(u, p[1], c.motivo)],
  ['POST', /^\/api\/ordenes\/([\w-]+)\/comprobar$/, (s, u, p) => s.comprobarOrden(u, p[1])],
  ['POST', /^\/api\/ordenes\/([\w-]+)\/cerrar-seguimiento$/, (s, u, p, c) => s.cerrarSeguimiento(u, p[1], c?.motivo)],
  ['POST', /^\/api\/ordenes\/([\w-]+)\/reintentar$/, (s, u, p) => s.reintentarOrden(u, p[1])],
  ['POST', /^\/api\/ordenes\/([\w-]+)\/cancelar$/, (s, u, p) => s.cancelarOrden(u, p[1])],
  ['POST', /^\/api\/limites$/, (s, u, p, c) => s.proponerLimite(u, c)],
  ['POST', /^\/api\/limites\/(\d+)\/aprobar$/, (s, u, p) => s.aprobarLimite(u, p[1])],
  ['POST', /^\/api\/limites\/(\d+)\/rechazar$/, (s, u, p, c) => s.rechazarLimite(u, p[1], c.motivo)],
  ['POST', /^\/api\/avisos\/(\d+)\/atender$/, (s, u, p) => s.atenderAviso(u, p[1])],
  ['POST', /^\/api\/sim\/falla$/, (s, u, p, c) => s.provocarFalla(u, c)],
  ['POST', /^\/api\/sim\/confirmar-tarde$/, (s, u, p, c) => s.confirmarTarde(u, c.orden)],
  ['POST', /^\/api\/depurar$/, (s, u, p, c) => s.depurar(u, c.dias)],
];

function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let datos = '';
    req.on('data', (t) => { datos += t; if (datos.length > 1e5) req.destroy(); });
    req.on('end', () => { try { ok(datos ? JSON.parse(datos) : {}); } catch { mal(new ErrorNegocio('JSON inválido')); } });
    req.on('error', mal);
  });
}

function json(res, status, cuerpo) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(cuerpo ?? { ok: true }));
}

export function crearServidor(sistema) {
  const clientes = new Set();
  let pendiente = null;
  // SSE: un aviso "cambio" agrupado cada 250 ms; el navegador vuelve a pedir /api/estado
  sistema.on('cambio', () => {
    if (pendiente) return;
    pendiente = setTimeout(() => { pendiente = null; for (const r of clientes) r.write('event: cambio\ndata: {}\n\n'); }, 250);
  });

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local');
    try {
      if (url.pathname === '/api/eventos') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
        res.write('event: hola\ndata: {}\n\n');
        clientes.add(res);
        req.on('close', () => clientes.delete(res));
        return;
      }
      if (url.pathname.startsWith('/api/')) {
        for (const [metodo, patron, fn] of RUTAS) {
          const p = url.pathname.match(patron);
          if (!p || req.method !== metodo) continue;
          const cuerpo = metodo === 'POST' ? await leerCuerpo(req) : {};
          // El selector de usuario de la interfaz manda este encabezado; el servidor valida el rol en cada acción
          return json(res, 200, fn(sistema, req.headers['x-usuario'], p, cuerpo, url.searchParams));
        }
        return json(res, 404, { error: 'Ruta inexistente' });
      }
      const archivo = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (archivo.includes('..')) return json(res, 400, { error: 'Ruta inválida' });
      const contenido = await readFile(join(PUBLICO, archivo));
      res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream' });
      res.end(contenido);
    } catch (e) {
      if (e instanceof ErrorNegocio) return json(res, e.status, { error: e.message });
      if (e.code === 'ENOENT') return json(res, 404, { error: 'No encontrado' });
      console.error(e);
      json(res, 500, { error: 'No se pudo completar la operación; reintente' }); // ERR-011
    }
  });
}

export function arrancar({ tiempos = leerTiempos(), puerto = PUERTO, archivo = DB_ARCHIVO } = {}) {
  const sistema = new Sistema({ tiempos, archivo });
  const simulador = new Simulador(sistema, { respuestaMs: tiempos.SIM_RESPUESTA_MS });
  sistema.conectar(simulador);
  simulador.tick();
  const relojes = [
    setInterval(() => simulador.tick(), tiempos.TICK_MS),
    setInterval(() => sistema.revisar(), tiempos.REVISAR_MS),
  ];
  const servidor = crearServidor(sistema);
  servidor.on('close', () => relojes.forEach(clearInterval));
  servidor.listen(puerto, () => console.log(`Agua en Red escuchando en http://localhost:${servidor.address().port} (lecturas cada ${tiempos.TICK_MS / 1000} s)`));
  return { sistema, simulador, servidor };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) arrancar();
