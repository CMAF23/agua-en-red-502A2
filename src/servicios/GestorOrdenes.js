import { randomUUID } from 'node:crypto';
import { ErrorNegocio } from './Catalogo.js';

const iso = (ms) => new Date(ms).toISOString();

// Órdenes a bombas: aprobación (RN-A1, RN-A2), ejecución (RN-004), modo manual (RN-A3)
// y confirmación en 20 s (RN-A4, PEN-008).
export class GestorOrdenes {
  constructor(s) { this.s = s; }

  solicitar(u, { bomba, accion, duracion_s, en_s = 0 } = {}) {
    const { s } = this;
    const b = s.catalogo.equipo(bomba, 'bomba');
    if (!u.puedeSolicitarOrden(s.catalogo.instalacionDe(b.id))) throw new ErrorNegocio('Acceso no autorizado: la bomba no está en sus instalaciones', 403);
    if (!['arrancar', 'detener'].includes(accion)) throw new ErrorNegocio('La acción debe ser arrancar o detener');
    const dur = accion === 'arrancar' ? Number(duracion_s) : null;
    if (accion === 'arrancar' && !(Number.isInteger(dur) && dur > 0)) throw new ErrorNegocio('El arranque necesita una duración en segundos (entero mayor que 0)');
    const espera = Number(en_s);
    if (!(Number.isFinite(espera) && espera >= 0)) throw new ErrorNegocio('La hora programada no es válida');
    const id = randomUUID();
    const hora = s.ahora() + Math.round(espera * 1000);
    // RN-A1: toda orden, de arranque o de detención programada, nace pendiente de aprobación
    s.base.ej(`INSERT INTO ordenes (id, bomba, accion, duracion_s, hora, solicitante, rol_solicitante, estado, creada_en)
      VALUES (?,?,?,?,?,?,?, 'PENDIENTE DE APROBACIÓN', ?)`, id, b.id, accion, dur, hora, u.id, u.rol, s.ahora());
    const o = s.catalogo.orden(id);
    s.bitacora.registrar(u, b.id, 'ORDEN SOLICITADA', `${o.texto}, hora ${iso(hora)}; la aprueba ${o.quienAprueba}`, { orden: id });
    return o;
  }

  // Quien no puede aprobar recibe el motivo, y el intento queda en la bitácora (CD-04)
  autorizarAprobador(u, o) {
    const motivo = o.motivoNoAprobador(u, this.s.catalogo.instalacionDe(o.bomba));
    if (!motivo) return;
    this.s.bitacora.registrar(u, o.bomba, 'APROBACIÓN DENEGADA', motivo, { orden: o.id });
    throw new ErrorNegocio(motivo, 403);
  }

  aprobar(u, id) {
    const { s } = this;
    const o = s.catalogo.orden(id);
    if (!o.pendiente) throw new ErrorNegocio(`La orden ya no está pendiente: está ${o.estado}`, 409);
    this.autorizarAprobador(u, o);
    s.base.ej("UPDATE ordenes SET estado='PROGRAMADA', aprobador=?, aprobada_en=? WHERE id=?", u.id, s.ahora(), o.id);
    s.bitacora.registrar(u, o.bomba, 'ORDEN APROBADA', `queda PROGRAMADA para ${iso(o.hora)}`, { orden: o.id });
    this.revisar(s.ahora());
    return s.catalogo.orden(id);
  }

  rechazar(u, id, motivo) {
    const { s } = this;
    const o = s.catalogo.orden(id);
    if (!o.pendiente) throw new ErrorNegocio(`La orden ya no está pendiente: está ${o.estado}`, 409);
    this.autorizarAprobador(u, o);
    const txt = String(motivo ?? '').trim();
    if (!txt) throw new ErrorNegocio('El rechazo necesita un motivo');
    this.terminar(o, 'RECHAZADA', txt, u, 'ORDEN RECHAZADA');
    return s.catalogo.orden(id);
  }

  terminar(o, estado, motivo, actor, evento) {
    this.s.base.ej('UPDATE ordenes SET estado=?, motivo=? WHERE id=?', estado, motivo, o.id);
    this.s.avisos.cerrar('orden', o.id, 'sistema');
    this.s.bitacora.registrar(actor, o.bomba, evento, `motivo: ${motivo}`, { orden: o.id });
  }

  // RN-004 en orden: comunicación, modo, nivel. Devuelve [estado, motivo] si algo falla.
  verificar(o, ahora) {
    const { s } = this;
    const b = s.catalogo.equipo(o.bomba);
    if (!b.comunicacionReciente(ahora, s.t)) return ['NO EJECUTADA', 'falta de comunicación'];
    if (b.enManual) return ['RECHAZADA', 'bomba en modo manual']; // RN-A3 / CD-02
    if (o.accion === 'arrancar') {
      const dep = s.catalogo.equipo(b.depositoPareado);
      const lim = s.catalogo.limiteVigente(dep.id);
      if (lim && dep.nivel != null && !lim.permiteArranque(dep.nivel)) {
        return ['NO EJECUTADA', `nivel fuera de rango para arrancar: ${dep.nivel} % (rango ${lim.arranque_min} a ${lim.arranque_max} %)`];
      }
    }
    return null;
  }

  enviar(o, intento, ahora) {
    const { s } = this;
    s.base.ej("UPDATE ordenes SET estado='ENVIADA', intento=?, enviada_en=?, ultimo_estado='ENVIADA', ultimo_estado_en=?, sin_conf_en=NULL WHERE id=?",
      intento, ahora, ahora, o.id);
    s.bitacora.registrar('proceso de órdenes', o.bomba, 'ORDEN ENVIADA', `INT-002 intento ${intento} a las ${iso(ahora)}`, { orden: o.id });
    s.simulador?.recibirOrden(s.catalogo.orden(o.id).comando(ahora));
  }

  despachar(o, ahora) {
    const falla = this.verificar(o, ahora);
    if (falla) return this.terminar(o, falla[0], falla[1], 'proceso de órdenes', falla[0] === 'RECHAZADA' ? 'ORDEN RECHAZADA' : 'ORDEN NO EJECUTADA');
    this.enviar(o, 1, ahora);
  }

  // Ciclo: órdenes que llegan a su hora y órdenes que vencen sin confirmación
  revisar(ahora) {
    const { s } = this;
    for (const o of s.catalogo.ordenes("estado='PROGRAMADA' AND hora<=?", ahora)) this.despachar(o, ahora);
    for (const o of s.catalogo.ordenes("estado IN ('ENVIADA','RECIBIDA')")) {
      if (!o.vencioConfirmacion(ahora, s.t)) continue;
      s.base.ej("UPDATE ordenes SET estado='SIN CONFIRMACIÓN', sin_conf_en=? WHERE id=?", ahora, o.id);
      const sup = s.catalogo.supervisorDe(s.catalogo.instalacionDe(o.bomba).region);
      s.avisos.crear(sup.id, `Orden sin confirmación: ${o.texto}. Reintente una vez o cancele.`, { orden: o.id });
      s.bitacora.registrar('proceso de órdenes', o.bomba, 'SIN CONFIRMACIÓN',
        `${s.t.SIN_CONFIRMACION_MS / 1000} s sin confirmación; último estado conocido ${o.ultimo_estado} (${iso(o.ultimo_estado_en)}); aviso a ${sup.nombre}`, { orden: o.id });
    }
  }

  // INT-003. Solo "estado_confirmado" lleva a EJECUTADA (RN-005).
  recibirConfirmacion(m) {
    const { s } = this;
    const o = m?.orden_id && s.catalogo.buscarOrden(m.orden_id);
    if (!o) return s.bitacora.registrar('proceso de órdenes', m?.equipo_id ?? null, 'CONFIRMACIÓN DESCONOCIDA', `orden ${m?.orden_id}`);
    const ahora = s.ahora();
    if (!o.esperaConfirmacion) {
      // CD-03: lo tardío se registra aparte; no se reescribe el estado anterior
      if (m.resultado === 'estado_confirmado') s.base.ej('UPDATE ordenes SET confirmacion_tardia_en=? WHERE id=?', ahora, o.id);
      return s.bitacora.registrar('simulador', o.bomba, 'CONFIRMACIÓN TARDÍA',
        `resultado ${m.resultado}, estado resultante ${m.estado_resultante}; la orden se conserva en ${o.estado}`, { orden: o.id });
    }
    if (m.resultado === 'recibida') {
      s.base.ej("UPDATE ordenes SET estado='RECIBIDA', ultimo_estado='RECIBIDA', ultimo_estado_en=? WHERE id=?", ahora, o.id);
      s.bitacora.registrar('simulador', o.bomba, 'ACUSE RECIBIDO', 'la bomba recibió la orden; falta confirmar el estado', { orden: o.id });
    } else if (m.resultado === 'estado_confirmado') {
      s.base.ej("UPDATE ordenes SET estado='EJECUTADA', ultimo_estado='EJECUTADA', ultimo_estado_en=? WHERE id=?", ahora, o.id);
      s.bitacora.registrar('simulador', o.bomba, 'ORDEN EJECUTADA', `estado confirmado: ${m.estado_resultante}`, { orden: o.id });
    } else if (m.resultado === 'modo_manual') {
      this.terminar(o, 'RECHAZADA', 'bomba en modo manual', 'simulador', 'ORDEN RECHAZADA');
    }
  }

  autorizarAtencion(u, o) {
    if (!u.puedeAtenderSinConfirmacion(this.s.catalogo.instalacionDe(o.bomba))) {
      throw new ErrorNegocio('Solo el supervisor regional de la instalación atiende una orden sin confirmación', 403);
    }
    if (o.estado !== 'SIN CONFIRMACIÓN') throw new ErrorNegocio(`La orden no está SIN CONFIRMACIÓN (está ${o.estado})`, 409);
  }

  // CD-03 (acuerdo con Dirección de Operación, 29 nov 2026): ANTES de reintentar, el supervisor
  // comprueba con el simulador qué pasó con la orden original. Sin esa comprobación no hay reintento.
  // La comprobación queda en la bitácora con la orden, la hora, el usuario y el resultado.
  comprobar(u, id) {
    const { s } = this;
    const o = s.catalogo.orden(id);
    this.autorizarAtencion(u, o);
    if (!s.simulador) throw new ErrorNegocio('Simulador no conectado', 409);
    if (o.comprobada) throw new ErrorNegocio('Esa orden ya se comprobó', 409);
    const r = s.simulador.comprobar(o.id);
    const ahora = s.ahora();
    const habilita = r.resultado === 'no_ejecutada' && r.admite_remoto ? 1 : 0;
    s.base.ej(`UPDATE ordenes SET comprobada_en=?, comprobacion_resultado=?, comprobacion_por=?,
      comprobacion_detalle=?, reintento_habilitado=? WHERE id=?`,
      ahora, r.resultado, u.id, r.detalle ?? null, habilita, o.id);
    s.bitacora.registrar(u, o.bomba, 'COMPROBACIÓN CON EL SIMULADOR',
      `resultado ${r.resultado}: ${r.detalle}; la bomba ${r.admite_remoto ? 'sí' : 'no'} admite órdenes remotas`, { orden: o.id });

    if (r.resultado === 'ejecutada') {
      // La orden sí se ejecutó: queda EJECUTADA con la hora REAL, y la hora en que lo supimos
      // se guarda por separado. El reintento queda bloqueado. El aviso de los 20 s se conserva.
      const sinHora = r.hora_ejecucion == null;
      s.base.ej(`UPDATE ordenes SET estado='EJECUTADA', ejecutada_en=?, ejecucion_hora_desconocida=?,
        confirmacion_tardia_en=?, ultimo_estado='EJECUTADA', ultimo_estado_en=? WHERE id=?`,
        r.hora_ejecucion ?? null, sinHora ? 1 : 0, ahora, ahora, o.id);
      s.avisos.cerrar('orden', o.id, u.id);
      s.bitacora.registrar(u, o.bomba, 'ORDEN EJECUTADA',
        sinHora
          ? `la bomba ejecutó la orden (estado ${r.estado_resultante}); la hora exacta se desconoce. Se supo a las ${iso(ahora)}`
          : `la bomba ejecutó la orden a las ${iso(r.hora_ejecucion)} (estado ${r.estado_resultante}); la confirmación llegó a las ${iso(ahora)}`,
        { orden: o.id });
    } else if (r.resultado === 'no_ejecutada' && !r.admite_remoto) {
      s.bitacora.registrar(u, o.bomba, 'REINTENTO BLOQUEADO',
        'la orden no se ejecutó, pero la bomba no admite órdenes remotas', { orden: o.id });
    } else if (r.resultado === 'no_ejecutada') {
      s.bitacora.registrar(u, o.bomba, 'REINTENTO HABILITADO',
        'la orden no se ejecutó y la bomba admite órdenes remotas: se permite un reintento', { orden: o.id });
    }
    return { orden: s.catalogo.orden(id), comprobacion: r };
  }

  // CD-03, tercer caso: el resultado sigue sin saberse. El supervisor cierra el seguimiento
  // con un motivo; la orden conserva SIN CONFIRMACIÓN y nunca se marca EJECUTADA.
  cerrarSeguimiento(u, id, motivo) {
    const { s } = this;
    const o = s.catalogo.orden(id);
    this.autorizarAtencion(u, o);
    if (!o.comprobada) throw new ErrorNegocio('Primero hay que comprobar con el simulador qué pasó con la orden', 409);
    if (o.comprobacion_resultado !== 'desconocido') {
      throw new ErrorNegocio(`El seguimiento solo se cierra cuando el resultado es desconocido (fue ${o.comprobacion_resultado})`, 409);
    }
    if (o.seguimientoCerrado) throw new ErrorNegocio('El seguimiento de esa orden ya estaba cerrado', 409);
    const txt = String(motivo ?? '').trim();
    if (!txt) throw new ErrorNegocio('El cierre de seguimiento necesita un motivo');
    s.base.ej('UPDATE ordenes SET seguimiento_cerrado_en=?, seguimiento_motivo=? WHERE id=?', s.ahora(), txt, o.id);
    s.avisos.cerrar('orden', o.id, u.id);
    s.bitacora.registrar(u, o.bomba, 'SEGUIMIENTO CERRADO',
      `motivo: ${txt}; la orden conserva SIN CONFIRMACIÓN y no se reintenta`, { orden: o.id });
    return s.catalogo.orden(id);
  }

  // PEN-008: un reintento con el mismo orden_id y el intento incrementado (RN-010)
  reintentar(u, id) {
    const { s } = this;
    const o = s.catalogo.orden(id);
    this.autorizarAtencion(u, o);
    const no = o.motivoNoReintento;
    if (no) throw new ErrorNegocio(`No se puede reintentar: ${no}`, 409);
    if (!o.puedeReintentar) throw new ErrorNegocio('Solo se permite un reintento; ahora solo puede cancelarla', 409);
    s.avisos.cerrar('orden', o.id, u.id);
    s.bitacora.registrar(u, o.bomba, 'ORDEN REINTENTADA', `intento ${o.intento + 1} con el mismo orden_id`, { orden: o.id });
    const ahora = s.ahora();
    const falla = this.verificar(o, ahora);
    if (falla) this.terminar(o, falla[0], falla[1], 'proceso de órdenes', falla[0] === 'RECHAZADA' ? 'ORDEN RECHAZADA' : 'ORDEN NO EJECUTADA');
    else this.enviar(o, o.intento + 1, ahora);
    return s.catalogo.orden(id);
  }

  cancelar(u, id) {
    const o = this.s.catalogo.orden(id);
    this.autorizarAtencion(u, o);
    this.s.base.ej("UPDATE ordenes SET estado='CANCELADA', motivo=? WHERE id=?", 'cancelada por el supervisor tras quedar sin confirmación', o.id);
    this.s.avisos.cerrar('orden', o.id, u.id);
    this.s.bitacora.registrar(u, o.bomba, 'ORDEN CANCELADA', 'la orden nunca se marcó EJECUTADA', { orden: o.id });
    return this.s.catalogo.orden(id);
  }
}
