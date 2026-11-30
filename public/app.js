// Interfaz de Agua en Red. Pide el estado al servidor y se redibuja con cada aviso SSE.
const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ZONA = 'America/Mexico_City';
const fmtLocal = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'medium' });
const fmtHora = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, timeStyle: 'medium' });
const local = (ms) => (ms == null ? 'sin dato' : fmtLocal.format(ms));
const hora = (ms) => (ms == null ? '' : fmtHora.format(ms));
const utc = (ms) => (ms == null ? '' : new Date(ms).toISOString().replace('.000', ''));
const seg = (ms) => (ms == null ? 'sin dato' : ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`);

const guardado = (() => { try { return localStorage.getItem('usuario'); } catch { return null; } })();
const params = new URLSearchParams(location.search);
let usuario = params.get('u') || guardado || 'oper1';
let estado = null;
let usuarios = [];
const sel = { alarma: null, orden: null };
const vistaBitacora = { equipo: '', texto: '' };

async function api(ruta, cuerpo) {
  const r = await fetch(ruta, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { 'x-usuario': usuario, 'content-type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json();
  if (!r.ok) throw new Error(datos.error || 'Error');
  return datos;
}

function toast(texto, mal = false) {
  const t = $('#toast');
  t.textContent = texto;
  t.className = `ver${mal ? ' mal' : ''}`;
  clearTimeout(toast.h);
  toast.h = setTimeout(() => { t.className = ''; }, 4200);
}

async function accion(ruta, cuerpo = {}, ok = 'Listo') {
  try { await api(ruta, cuerpo); toast(ok); await cargar(); } catch (e) { toast(e.message, true); await cargar(); }
}

const chipEstado = (e) => {
  const tipo = { ABIERTA: 'mal', RECONOCIDA: 'alerta', CERRADA: 'ok', 'PENDIENTE DE APROBACIÓN': 'alerta', PROGRAMADA: 'info', ENVIADA: 'info', RECIBIDA: 'info',
    EJECUTADA: 'ok', RECHAZADA: 'mal', 'NO EJECUTADA': 'mal', 'SIN CONFIRMACIÓN': 'mal', CANCELADA: '', PROPUESTO: 'alerta', APROBADO: 'ok' }[e] ?? '';
  return `<span class="chip ${tipo}">${esc(e)}</span>`;
};
const nombre = (id) => usuarios.find((u) => u.id === id)?.nombre ?? id ?? '';
const equipos = () => estado.instalaciones.flatMap((i) => i.equipos.map((e) => ({ ...e, inst: i })));

// ---------- vistas ----------
function vInstalaciones() {
  return `<h1>Instalaciones</h1><p class="sub">${esc(estado.usuario.etiqueta)} ve ${estado.instalaciones.length} instalación(es). Lectura cada ${estado.tiempos.TICK_MS / 1000} s; sin lectura válida en ${estado.tiempos.COM_PERDIDA_MS / 1000} s el equipo se marca sin comunicación.</p>
  <div class="rejilla">${estado.instalaciones.map((i) => `
    <section class="panel inst" aria-label="${esc(i.nombre)}">
      <h2><span>${esc(i.id)} · ${esc(i.nombre)}</span><span class="fila">${i.sin_comunicacion ? '<span class="chip mal">Instalación sin comunicación</span>' : ''}<span class="chip">Región ${esc(i.region)}</span></span></h2>
      <p class="meta">Operador responsable: ${esc(nombre(i.operador))} · hora local ${esc(i.zona)}, sellos en UTC</p>
      <div class="equipos">${[...i.equipos].sort((a, b) => b.tipo.localeCompare(a.tipo) || a.id.localeCompare(b.id)).map(tarjetaEquipo).join('')}</div>
    </section>`).join('')}</div>`;
}

function tarjetaEquipo(e) {
  const banderas = [];
  if (e.sin_com) banderas.push('<span class="chip mal">Sin comunicación</span>');
  if (e.rechazadas) banderas.push(`<span class="chip alerta">Lecturas rechazadas: ${e.rechazadas}</span>`);
  const alarma = estado.alarmas.find((a) => a.deposito === e.id && a.estado !== 'CERRADA');
  if (alarma) banderas.push(`<a class="chip mal" href="#alarmas/${alarma.id}">Alarma ${esc(alarma.tipo)}${alarma.sin_verificar ? ' · sin verificar' : ''}</a>`);
  const pie = `<div class="meta">Última lectura válida: ${hora(e.ultima_valida_en) || 'sin dato'} hora local<br>${esc(e.sello_ultima ?? '')} · hace ${seg(e.antiguedad_ms)}</div>`;
  if (e.tipo === 'deposito') {
    const L = e.limite;
    const fuera = L && e.nivel != null && (e.nivel < L.bajo || e.nivel > L.alto);
    return `<div class="equipo"><div class="entre"><b>${esc(e.nombre)}</b><span class="id">${esc(e.id)}</span></div>
      <div class="valor">${e.nivel == null ? 'sin dato' : `${e.nivel} %`}</div>
      <div class="nivel ${fuera ? 'fuera' : ''}" role="img" aria-label="Nivel ${e.nivel ?? 'sin dato'} %"><span style="width:${e.nivel ?? 0}%"></span>${L ? `<i style="left:${L.bajo}%"></i><i style="left:${L.alto}%"></i>` : ''}</div>
      <div class="meta">${L ? `Límite aprobado: ${L.bajo} a ${L.alto} %` : '<b>Sin límite aprobado</b>: no genera alarmas'}</div>
      <div class="fila" style="margin:6px 0">${banderas.join('')}</div>${pie}</div>`;
  }
  const est = e.estado_mostrado;
  return `<div class="equipo"><div class="entre"><b>${esc(e.nombre)}</b><span class="id">${esc(e.id)}</span></div>
    <div class="valor">${esc(est)}</div>
    <div class="fila" style="margin:6px 0"><span class="chip ${e.modo === 'manual' ? 'alerta' : 'info'}">Modo ${esc(e.modo ?? 'sin dato')}</span>${banderas.join('')}</div>${pie}</div>`;
}

function vAlarmas(id) {
  sel.alarma = id ? Number(id) : sel.alarma ?? estado.alarmas[0]?.id ?? null;
  const a = estado.alarmas.find((x) => x.id === sel.alarma);
  return `<h1>Alarmas</h1><p class="sub">Se abren con una lectura válida fuera del límite aprobado y solo se cierran con una lectura válida dentro del límite.</p>
  <div class="dos"><div class="panel"><div class="tabla"><table><thead><tr><th>#</th><th>Depósito</th><th>Tipo</th><th>Valor</th><th>Estado</th><th>Banderas</th><th>Abierta</th></tr></thead><tbody>
  ${estado.alarmas.map((x) => `<tr class="clic ${x.id === sel.alarma ? 'sel' : ''}" data-ir="#alarmas/${x.id}"><td>${x.id}</td><td>${esc(x.deposito)}</td><td>${esc(x.tipo)}</td><td class="num">${x.valor} %</td><td>${chipEstado(x.estado)}</td>
    <td><div class="fila">${x.sin_verificar ? '<span class="chip alerta">Sin verificar</span>' : ''}${x.escalada_en ? '<span class="chip info">Escalada</span>' : ''}${x.aviso_dn_en ? '<span class="chip mal">Aviso a DN</span>' : ''}</div></td><td>${hora(x.abierta_en)}</td></tr>`).join('') || '<tr><td colspan="7" class="vacio">Sin alarmas. Use el panel de fallas para provocar un nivel fuera de límite.</td></tr>'}
  </tbody></table></div>${a ? `<div id="detalle-alarma" style="margin-top:16px">${detalleAlarma(a)}</div>` : ''}</div>
  <div class="panel"><h2>Bitácora de esta alarma</h2>${a ? '<ol class="linea-tiempo" id="bit-alarma"><li class="meta">Cargando…</li></ol>' : '<p class="vacio">Seleccione una alarma para ver su detalle y la secuencia de eventos.</p>'}</div></div>`;
}

function detalleAlarma(a) {
  const c = a.copia_cierre;
  return `<div class="entre"><h2>Alarma #${a.id} · ${esc(a.deposito)}</h2>${chipEstado(a.estado)}</div>
  ${a.sin_verificar ? '<div class="caja alerta"><b>Condición sin verificar</b> por pérdida de comunicación. La alarma sigue abierta.</div>' : ''}
  <dl class="ficha">
    <dt>Tipo y valor</dt><dd>${esc(a.tipo)}: ${a.valor} % (límite ${a.limite_bajo} a ${a.limite_alto} %)</dd>
    <dt>Abierta</dt><dd>${local(a.abierta_en)} · UTC ${utc(a.abierta_en)}</dd>
    <dt>Responsable</dt><dd>${esc(nombre(a.responsable))}</dd>
    <dt>Reconocida</dt><dd>${a.reconocida_en ? `${esc(nombre(a.reconocida_por))}, ${local(a.reconocida_en)}<br>Hallazgo: ${esc(a.hallazgo || 'sin dato')} · Acción: ${esc(a.accion || 'sin dato')}` : 'No'}</dd>
    <dt>Escalada a supervisor</dt><dd>${a.escalada_en ? `${local(a.escalada_en)} · ${esc(nombre(a.escalada_a))}` : 'No'}</dd>
    <dt>Aviso a Dirección Nacional</dt><dd>${a.aviso_dn_en ? `${local(a.aviso_dn_en)} · ${esc(a.aviso_dn_a)}<br><span class="meta">${esc(a.aviso_dn_motivo)}</span>` : 'No'}</dd>
  </dl>
  ${c ? `<div class="caja ok"><b>Copia de la lectura de cierre</b> (se conserva un año): ${esc(c.equipo)} · ${c.valor} % · ${esc(c.sello_utc)}</div>` : ''}
  ${a.estado !== 'CERRADA' && estado.usuario.rol !== 'direccion' ? `<form class="formulario" data-form="reconocer" data-id="${a.id}">
      <label>Hallazgo<input name="hallazgo" placeholder="Qué se encontró"></label>
      <label>Acción<input name="accion" placeholder="Qué se hizo"></label>
      <button class="btn prim">Reconocer</button>
      <button class="btn" type="button" data-accion="/api/alarmas/${a.id}/cerrar">Solicitar cierre</button></form>` : ''}`;
}

async function cargarBitacoraAlarma(a) {
  const filas = await api(`/api/bitacora?equipo=${encodeURIComponent(a.deposito)}`);
  const fin = a.cerrada_en ?? Infinity;
  const propias = filas.filter((b) => b.en >= a.abierta_en && b.en <= fin && (b.alarma == null || b.alarma === a.id) && b.evento !== 'FALLA PROVOCADA');
  const ol = $('#bit-alarma');
  if (ol) ol.innerHTML = lineaTiempo(propias);
}

const lineaTiempo = (filas) => filas.map((b) => `<li><time datetime="${utc(b.en)}" title="UTC ${utc(b.en)}">${hora(b.en)}</time><div><b>${esc(b.evento)}</b><span class="det">${esc(b.actor)}${b.equipo ? ` · ${esc(b.equipo)}` : ''}</span><div class="det">${esc(b.detalle)}</div></div></li>`).join('') || '<li class="meta">Sin eventos.</li>';

function vOrdenes(id) {
  sel.orden = id || sel.orden;
  const o = estado.ordenes.find((x) => x.id === sel.orden);
  const bombas = equipos().filter((e) => e.tipo === 'bomba');
  return `<h1>Órdenes</h1><p class="sub">Toda orden de arranque o detención programada requiere aprobación. Operador: aprueba el supervisor regional. Supervisor: aprueba Dirección Nacional. Dirección Nacional: aprueba otra persona de Dirección Nacional. Nadie aprueba lo suyo.</p>
  <section class="panel" style="margin-bottom:16px"><h2>Solicitar orden</h2>
    <form class="formulario" data-form="orden">
      <label>Bomba<select name="bomba">${bombas.map((b) => `<option value="${esc(b.id)}">${esc(b.id)} · ${esc(b.inst.nombre)}</option>`).join('')}</select></label>
      <label>Acción<select name="accion"><option value="arrancar">Arrancar</option><option value="detener">Detener</option></select></label>
      <label>Duración (s, solo arranque)<input name="duracion_s" type="number" min="1" value="3600"></label>
      <label>Programar dentro de (s)<input name="en_s" type="number" min="0" value="0"></label>
      <button class="btn prim">Solicitar</button>
    </form></section>
  <div class="dos ancho"><div class="panel"><div class="tabla"><table><thead><tr><th>Creada</th><th>Bomba</th><th>Acción</th><th>Solicitó</th><th>Estado</th><th>Aprueba</th><th>Acciones</th></tr></thead><tbody>
  ${estado.ordenes.map((x) => `<tr class="clic ${x.id === sel.orden ? 'sel' : ''}" data-ir="#ordenes/${x.id}"><td>${hora(x.creada_en)}</td><td class="nw">${esc(x.bomba)}</td><td>${esc(x.accion)}</td><td>${esc(nombre(x.solicitante))}</td>
    <td>${chipEstado(x.estado)}${x.motivo ? `<div class="meta">${esc(x.motivo)}</div>` : ''}${x.confirmacion_tardia_en ? '<div class="meta">Confirmación tardía registrada</div>' : ''}</td>
    <td>${x.aprobador ? esc(nombre(x.aprobador)) : esc(x.quien_aprueba)}</td><td><div class="fila">${botonesOrden(x)}</div></td></tr>`).join('') || '<tr><td colspan="7" class="vacio">Sin órdenes.</td></tr>'}
  </tbody></table></div></div>
  <div class="panel">${o ? detalleOrden(o) : '<p class="vacio">Seleccione una orden para ver su secuencia en la bitácora.</p>'}</div></div>`;
}

function botonesOrden(x) {
  if (x.estado === 'PENDIENTE DE APROBACIÓN') return `<button class="btn pequeno prim" data-accion="/api/ordenes/${x.id}/aprobar">Aprobar</button><button class="btn pequeno peligro" data-rechazar="/api/ordenes/${x.id}/rechazar">Rechazar</button>`;
  // CD-03: sin comprobar con el simulador no se ofrece el reintento (acuerdo del 29 nov 2026)
  if (x.estado === 'SIN CONFIRMACIÓN') {
    if (!x.comprobacion_resultado) return `<button class="btn pequeno prim" data-accion="/api/ordenes/${x.id}/comprobar">Comprobar con el simulador</button><button class="btn pequeno peligro" data-accion="/api/ordenes/${x.id}/cancelar">Cancelar</button>`;
    if (x.comprobacion_resultado === 'desconocido' && !x.seguimiento_cerrado_en) return `<button class="btn pequeno" data-accion="/api/ordenes/${x.id}/cerrar-seguimiento" data-pide="motivo">Cerrar seguimiento</button><button class="btn pequeno peligro" data-accion="/api/ordenes/${x.id}/cancelar">Cancelar</button>`;
    return `${x.reintento_habilitado && x.intento < 2 ? `<button class="btn pequeno prim" data-accion="/api/ordenes/${x.id}/reintentar">Reintentar (una vez)</button>` : ''}<button class="btn pequeno peligro" data-accion="/api/ordenes/${x.id}/cancelar">Cancelar</button>`;
  }
  return '';
}

function detalleOrden(o) {
  return `<div class="entre"><h2>Orden ${esc(o.id.slice(0, 8))}</h2>${chipEstado(o.estado)}</div>
  ${o.estado === 'SIN CONFIRMACIÓN' ? `<div class="caja mal"><b>Sin confirmación.</b> No se marca como ejecutada. Último estado conocido: ${esc(o.ultimo_estado)} (${local(o.ultimo_estado_en)}). ${o.comprobacion_resultado ? '' : 'El supervisor regional debe <b>comprobar primero con el simulador</b> qué pasó con la orden original; sin esa comprobación no se permite reintentar.'}</div>` : ''}
  ${o.comprobacion_resultado ? `<div class="caja"><b>Comprobación con el simulador:</b> ${esc(o.comprobacion_resultado)} · ${esc(o.comprobacion_detalle || '')} <small>(${esc(o.comprobacion_por)}, ${local(o.comprobada_en)})</small>${o.comprobacion_resultado === 'ejecutada' ? `<br><b>Ejecutó:</b> ${o.ejecucion_hora_desconocida ? 'hora desconocida' : local(o.ejecutada_en)} · <b>se supo:</b> ${local(o.confirmacion_tardia_en)}` : ''}${o.seguimiento_cerrado_en ? `<br><b>Seguimiento cerrado:</b> ${esc(o.seguimiento_motivo)} (${local(o.seguimiento_cerrado_en)})` : ''}</div>` : ''}
  ${o.motivo ? `<div class="caja ${o.estado === 'CANCELADA' ? 'alerta' : 'mal'}"><b>Motivo:</b> ${esc(o.motivo)}</div>` : ''}
  <dl class="ficha">
    <dt>orden_id</dt><dd><code>${esc(o.id)}</code></dd>
    <dt>Acción</dt><dd>${esc(o.accion)} ${esc(o.bomba)}${o.duracion_s ? ` por ${o.duracion_s} s` : ''}</dd>
    <dt>Hora programada</dt><dd>${local(o.hora)}</dd>
    <dt>Solicitó</dt><dd>${esc(nombre(o.solicitante))} (${esc(o.rol_solicitante)})</dd>
    <dt>Aprobó</dt><dd>${o.aprobador ? `${esc(nombre(o.aprobador))}, ${local(o.aprobada_en)}` : `pendiente: ${esc(o.quien_aprueba)}`}</dd>
    <dt>Intento</dt><dd>${o.intento}</dd>
  </dl>
  <h2>Bitácora de esta orden</h2><ol class="linea-tiempo" id="bit-orden"><li class="meta">Cargando…</li></ol>`;
}

function vLimites() {
  const deps = equipos().filter((e) => e.tipo === 'deposito');
  return `<h1>Límites por depósito</h1><p class="sub">El supervisor regional propone; Dirección Nacional aprueba. Un límite propuesto no genera alarmas hasta que se aprueba.</p>
  <section class="panel" style="margin-bottom:16px"><h2>Proponer límite</h2>
  <form class="formulario" data-form="limite">
    <label>Depósito<select name="deposito">${deps.map((d) => `<option value="${esc(d.id)}">${esc(d.id)}${d.limite ? '' : ' (sin límite)'}</option>`).join('')}</select></label>
    <label>Alarma si menor que (%)<input name="bajo" type="number" step="0.1" value="20"></label>
    <label>Arranque mínimo (%)<input name="arranque_min" type="number" step="0.1" value="25"></label>
    <label>Arranque máximo (%)<input name="arranque_max" type="number" step="0.1" value="90"></label>
    <label>Alarma si mayor que (%)<input name="alto" type="number" step="0.1" value="90"></label>
    <button class="btn prim">Proponer</button>
  </form></section>
  <div class="panel"><div class="tabla"><table><thead><tr><th>Depósito</th><th>Estado</th><th>Alarma bajo</th><th>Arranque</th><th>Alarma alto</th><th>Litros (10 000 L)</th><th>Propuso</th><th>Aprobó</th><th>Acciones</th></tr></thead><tbody>
  ${estado.limites.map((l) => `<tr><td>${esc(l.deposito)}</td><td>${chipEstado(l.estado)}</td><td class="num">&lt; ${l.bajo} %</td><td class="num">${l.arranque_min} a ${l.arranque_max} %</td><td class="num">&gt; ${l.alto} %</td>
    <td class="num">${(l.bajo * 100).toLocaleString('es-MX')} a ${(l.alto * 100).toLocaleString('es-MX')} L</td>
    <td>${esc(nombre(l.propuesto_por))}<div class="meta">${local(l.propuesto_en)}</div></td><td>${l.aprobado_por ? `${esc(nombre(l.aprobado_por))}<div class="meta">${local(l.aprobado_en)}</div>` : ''}</td>
    <td><div class="fila">${l.estado === 'PROPUESTO' ? `<button class="btn pequeno prim" data-accion="/api/limites/${l.id}/aprobar">Aprobar</button><button class="btn pequeno peligro" data-rechazar="/api/limites/${l.id}/rechazar">Rechazar</button>` : ''}</div></td></tr>`).join('')}
  ${deps.filter((d) => !estado.limites.some((l) => l.deposito === d.id)).map((d) => `<tr><td>${esc(d.id)}</td><td><span class="chip">SIN LÍMITE</span></td><td colspan="7" class="meta">Depósito nuevo: no genera alarmas hasta tener un límite aprobado.</td></tr>`).join('')}
  </tbody></table></div></div>`;
}

function vBitacora() {
  const eqs = equipos();
  return `<h1>Bitácora</h1><p class="sub">Solo se agregan eventos; nadie los edita ni los borra. Hora local (${ZONA}) y UTC.</p>
  <div class="panel"><form class="fila" data-form="filtro" style="margin-bottom:10px">
    <label class="fila">Equipo <select name="equipo"><option value="">Todos</option>${eqs.map((e) => `<option ${vistaBitacora.equipo === e.id ? 'selected' : ''}>${esc(e.id)}</option>`).join('')}</select></label>
    <label class="fila">Evento <input name="texto" value="${esc(vistaBitacora.texto)}" placeholder="p. ej. ALARMA"></label>
    <button class="btn">Filtrar</button></form>
  <div class="tabla"><table><thead><tr><th>Fecha y hora local</th><th>UTC</th><th>Actor</th><th>Equipo</th><th>Evento</th><th>Detalle</th></tr></thead><tbody id="bit-tabla"><tr><td colspan="6" class="meta">Cargando…</td></tr></tbody></table></div></div>`;
}

async function cargarBitacoraTabla() {
  const filas = (await api(`/api/bitacora?limite=400${vistaBitacora.equipo ? `&equipo=${encodeURIComponent(vistaBitacora.equipo)}` : ''}`))
    .filter((b) => !vistaBitacora.texto || b.evento.includes(vistaBitacora.texto.toUpperCase())).reverse();
  const t = $('#bit-tabla');
  if (t) t.innerHTML = filas.map((b) => `<tr><td>${local(b.en)}</td><td class="meta">${utc(b.en)}</td><td>${esc(b.actor)}</td><td>${esc(b.equipo ?? '')}</td><td><b>${esc(b.evento)}</b></td><td>${esc(b.detalle)}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Sin eventos.</td></tr>';
}

function vFallas() {
  return `<h1>Panel de fallas (demostración)</h1><p class="sub">Provoca en el simulador las fallas acordadas con la cliente. Cada acción queda en la bitácora como FALLA PROVOCADA.</p>
  <div class="panel" style="margin-bottom:16px"><div class="tabla"><table><thead><tr><th>Equipo</th><th>Nivel forzado</th><th>Comunicación</th><th>Modo</th><th>Confirmación de órdenes</th><th>Otras</th></tr></thead><tbody>
  ${estado.fallas.map((f) => `<tr><td><b>${esc(f.equipo)}</b></td>
    <td>${f.tipo === 'deposito' ? `<span class="fila"><input type="number" step="0.1" min="0" max="100" value="${f.nivel ?? 95}" style="width:80px" id="nv-${esc(f.equipo)}" aria-label="Nivel para ${esc(f.equipo)}">
      <button class="btn pequeno" data-falla="nivel" data-eq="${esc(f.equipo)}">Fijar</button>${f.nivel != null ? `<button class="btn pequeno" data-falla="nivel" data-eq="${esc(f.equipo)}" data-off>Normal</button> <span class="chip alerta">${f.nivel} %</span>` : ''}</span>` : '<span class="meta">no aplica</span>'}</td>
    <td>${f.incomunicado ? `<span class="chip mal">Incomunicado</span> <button class="btn pequeno" data-falla="incomunicado" data-eq="${esc(f.equipo)}" data-off>Restablecer</button>` : `<button class="btn pequeno" data-falla="incomunicado" data-eq="${esc(f.equipo)}">Incomunicar</button>`}</td>
    <td>${f.tipo === 'bomba' ? (f.manual ? `<span class="chip alerta">Manual</span> <button class="btn pequeno" data-falla="manual" data-eq="${esc(f.equipo)}" data-off>Pasar a remoto</button>` : `<button class="btn pequeno" data-falla="manual" data-eq="${esc(f.equipo)}">Pasar a manual</button>`) : '<span class="meta">no aplica</span>'}</td>
    <td>${f.tipo === 'bomba' ? `${f.no_confirma ? `<span class="chip mal">No confirma</span> <button class="btn pequeno" data-falla="no_confirma" data-eq="${esc(f.equipo)}" data-off>Volver a confirmar</button>` : `<button class="btn pequeno" data-falla="no_confirma" data-eq="${esc(f.equipo)}">No confirmar órdenes</button>`}
      ${f.pendientes.map((p) => `<button class="btn pequeno" data-tarde="${esc(p)}">Confirmación tardía ${esc(p.slice(0, 8))}</button>`).join('')}` : '<span class="meta">no aplica</span>'}</td>
    <td><button class="btn pequeno" data-falla="lectura_invalida" data-eq="${esc(f.equipo)}">Lectura inválida</button></td></tr>`).join('')}
  </tbody></table></div></div>
  <section class="panel"><h2>Depuración de lecturas ordinarias</h2><p class="meta">Simula el paso del tiempo: borra las lecturas de más de 30 días. Las alarmas conservan la copia de su lectura de cierre durante un año. Lecturas aceptadas guardadas ahora: <b>${estado.lecturas}</b>.</p>
    <form class="fila" data-form="depurar"><label class="fila">Simular que pasaron <input name="dias" type="number" min="0" value="31" style="width:80px"> días</label><button class="btn prim">Depurar</button></form></section>`;
}

// ---------- ciclo de pintado ----------
function pintar() {
  if (!estado) return;
  const [tab, id] = (location.hash.slice(1) || 'instalaciones').split('/');
  document.querySelectorAll('.pestanas a').forEach((a) => a.classList.toggle('activa', a.dataset.tab === tab));
  const activo = document.activeElement;
  if (activo && activo.closest('form') && activo.matches('input, textarea, select') && $('#vista').contains(activo)) return; // no borrar lo que se escribe
  const vistas = { instalaciones: vInstalaciones, alarmas: vAlarmas, ordenes: vOrdenes, limites: vLimites, bitacora: vBitacora, fallas: vFallas };
  $('#vista').innerHTML = (vistas[tab] ?? vInstalaciones)(id && decodeURIComponent(id));
  if (tab === 'alarmas') { const a = estado.alarmas.find((x) => x.id === sel.alarma); if (a) cargarBitacoraAlarma(a); }
  if (tab === 'ordenes' && sel.orden) api(`/api/bitacora?orden=${encodeURIComponent(sel.orden)}`).then((f) => { const ol = $('#bit-orden'); if (ol) ol.innerHTML = lineaTiempo(f); });
  if (tab === 'bitacora') cargarBitacoraTabla();
  pintarAvisos();
}

function pintarAvisos() {
  const pendientes = estado.avisos.filter((a) => !a.atendido_en);
  const n = $('#n-avisos');
  n.textContent = pendientes.length;
  n.classList.toggle('hay', pendientes.length > 0);
  $('#avisos').innerHTML = `<h2>Avisos para ${esc(estado.usuario.nombre)}</h2>${estado.avisos.map((a) => `<div class="aviso ${a.atendido_en ? 'atendido' : ''}"><div>${esc(a.texto)}<div class="meta">${local(a.creado_en)}${a.atendido_en ? ` · atendido por ${esc(nombre(a.atendido_por))}` : ''}</div></div>
    ${a.atendido_en ? '' : a.orden ? `<a class="btn pequeno" href="#ordenes/${esc(a.orden)}">Ver orden</a>` : `<span class="fila">${a.alarma ? `<a class="btn pequeno" href="#alarmas/${a.alarma}">Ver</a>` : ''}<button class="btn pequeno" data-accion="/api/avisos/${a.id}/atender">Atender</button></span>`}</div>`).join('') || '<p class="meta">Sin avisos.</p>'}`;
}

async function cargar() {
  try { estado = await api('/api/estado'); pintar(); } catch (e) { $('#vista').innerHTML = `<p class="vacio">${esc(e.message)}</p>`; }
}

// ---------- eventos ----------
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-accion], [data-rechazar], [data-falla], [data-tarde], [data-ir]');
  if (!t) return;
  if (t.dataset.accion) {
    ev.stopPropagation();
    // CD-03: el cierre de seguimiento necesita un motivo, que queda en la bitácora
    if (t.dataset.pide === 'motivo') {
      const motivo = prompt('Motivo del cierre de seguimiento (queda en la bitácora)');
      return motivo && accion(t.dataset.accion, { motivo }, 'Seguimiento cerrado');
    }
    return accion(t.dataset.accion);
  }
  if (t.dataset.rechazar) {
    ev.stopPropagation();
    const motivo = prompt('Motivo del rechazo');
    return motivo && accion(t.dataset.rechazar, { motivo }, 'Rechazado');
  }
  if (t.dataset.falla) {
    const cuerpo = { tipo: t.dataset.falla, equipo: t.dataset.eq, activo: !('off' in t.dataset) };
    if (t.dataset.falla === 'nivel') cuerpo.valor = Number(document.getElementById(`nv-${t.dataset.eq}`)?.value);
    return accion('/api/sim/falla', cuerpo, 'Falla aplicada en el simulador');
  }
  if (t.dataset.tarde) return accion('/api/sim/confirmar-tarde', { orden: t.dataset.tarde }, 'Confirmación tardía enviada');
  if (t.dataset.ir && !ev.target.closest('button, a')) location.hash = t.dataset.ir;
});

document.addEventListener('submit', (ev) => {
  const f = ev.target.closest('form[data-form]');
  if (!f) return;
  ev.preventDefault();
  const d = Object.fromEntries(new FormData(f));
  document.activeElement?.blur();
  if (f.dataset.form === 'reconocer') return accion(`/api/alarmas/${f.dataset.id}/reconocer`, d, 'Alarma reconocida');
  if (f.dataset.form === 'orden') return accion('/api/ordenes', { ...d, duracion_s: Number(d.duracion_s), en_s: Number(d.en_s) }, 'Orden solicitada: queda PENDIENTE DE APROBACIÓN');
  if (f.dataset.form === 'limite') return accion('/api/limites', d, 'Límite propuesto: espera la aprobación de Dirección Nacional');
  if (f.dataset.form === 'depurar') return accion('/api/depurar', d, 'Depuración hecha');
  if (f.dataset.form === 'filtro') { Object.assign(vistaBitacora, d); return pintar(); }
});

$('#usuario').addEventListener('change', (ev) => {
  usuario = ev.target.value;
  try { localStorage.setItem('usuario', usuario); } catch { /* sin almacenamiento */ }
  sel.alarma = null; sel.orden = null;
  cargar();
});
$('#btn-avisos').addEventListener('click', () => {
  const p = $('#avisos');
  p.hidden = !p.hidden;
  $('#btn-avisos').setAttribute('aria-expanded', String(!p.hidden));
});
window.addEventListener('hashchange', () => { pintar(); $('#vista').focus({ preventScroll: true }); });

(async () => {
  usuarios = await api('/api/usuarios');
  if (!usuarios.some((u) => u.id === usuario)) usuario = 'oper1';
  $('#usuario').innerHTML = usuarios.map((u) => `<option value="${esc(u.id)}" ${u.id === usuario ? 'selected' : ''}>${esc(u.etiqueta)}</option>`).join('');
  await cargar();
  const fuente = new EventSource('/api/eventos');
  fuente.addEventListener('cambio', cargar);
  setInterval(() => { if (estado) cargar(); }, 5000); // también refresca antigüedades
})();
