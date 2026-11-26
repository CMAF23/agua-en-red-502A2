import { ErrorNegocio } from './Catalogo.js';

// Abre, mantiene y cierra alarmas de nivel (RF-004 a RF-008, RN-A5, RN-A7).
export class GestorAlarmas {
  constructor(s) { this.s = s; }

  evaluarNivel(dep, nivel, sello) {
    const { s } = this;
    const lim = s.catalogo.limiteVigente(dep.id); // RN-A7: sin límite aprobado no hay alarma
    const fuera = lim?.clasificar(nivel) ?? null;
    const a = s.catalogo.alarmaAbierta(dep.id);
    if (a) {
      if (a.sin_verificar) s.base.ej('UPDATE alarmas SET sin_verificar=0 WHERE id=?', a.id);
      if (fuera || !lim) {
        if (a.sin_verificar) s.bitacora.registrar('proceso de alarmas', dep.id, 'CONDICIÓN VERIFICADA: SIGUE FUERA DE LÍMITE', `lectura ${nivel} % (${sello}); la alarma sigue abierta`, { alarma: a.id });
        return;
      }
      this.cerrar(a, dep, nivel, sello, lim);
      return;
    }
    if (fuera) this.abrir(dep, fuera, nivel, sello, lim);
  }

  abrir(dep, tipo, nivel, sello, lim) {
    const { s } = this;
    const inst = s.catalogo.instalacionDe(dep.id);
    const r = s.base.ej(`INSERT INTO alarmas (deposito, tipo, valor, sello_lectura, limite_bajo, limite_alto, abierta_en, responsable, estado)
      VALUES (?,?,?,?,?,?,?,?, 'ABIERTA')`, dep.id, tipo, nivel, sello, lim.bajo, lim.alto, s.ahora(), inst.operador);
    const id = Number(r.lastInsertRowid);
    s.avisos.crear(inst.operador, `Alarma ${tipo} en ${dep.id}: ${nivel} %`, { alarma: id }); // RF-005
    s.bitacora.registrar('proceso de alarmas', dep.id, 'ALARMA ABIERTA',
      `${tipo}: ${nivel} % fuera del límite aprobado ${lim.bajo} a ${lim.alto} % (lectura ${sello}); responsable ${inst.operador}`, { alarma: id });
  }

  // RN-A5 / RF-008: solo una lectura válida dentro del límite cierra la alarma, y se guarda su copia (PEN-005)
  cerrar(a, dep, nivel, sello, lim) {
    const { s } = this;
    s.bitacora.registrar('proceso de alarmas', dep.id, 'LECTURA VÁLIDA DENTRO DEL LÍMITE', `${nivel} % (${sello}); límite ${lim.bajo} a ${lim.alto} %`, { alarma: a.id });
    s.base.ej("UPDATE alarmas SET estado='CERRADA', cerrada_en=?, cierre_equipo=?, cierre_valor=?, cierre_sello=? WHERE id=?",
      s.ahora(), dep.id, nivel, sello, a.id);
    s.avisos.cerrar('alarma', a.id, 'sistema (alarma cerrada)');
    s.bitacora.registrar('proceso de alarmas', dep.id, 'ALARMA CERRADA', `copia de la lectura de cierre: ${dep.id}, ${nivel} %, ${sello}`, { alarma: a.id });
  }

  // PEN-003: la alarma sigue abierta y queda "sin verificar"
  marcarSinVerificar(equipoId) {
    const { s } = this;
    for (const a of s.catalogo.alarmas("deposito=? AND estado<>'CERRADA'", equipoId)) {
      s.base.ej('UPDATE alarmas SET sin_verificar=1 WHERE id=?', a.id);
      s.bitacora.registrar('proceso de alarmas', equipoId, 'CONDICIÓN SIN VERIFICAR', 'la alarma sigue abierta; condición sin verificar por pérdida de comunicación', { alarma: a.id });
    }
  }

  autorizar(u, a) {
    if (!u.puedeAtenderAlarma(this.s.catalogo.instalacionDe(a.deposito))) throw new ErrorNegocio('Acceso no autorizado: esta alarma no le corresponde', 403);
  }

  // RF-006
  reconocer(u, id, { hallazgo = '', accion = '' } = {}) {
    const { s } = this;
    const a = s.catalogo.alarma(id);
    this.autorizar(u, a);
    if (!a.abierta) throw new ErrorNegocio('La alarma ya está cerrada', 409);
    if (a.reconocida_en) {
      s.bitacora.registrar(u, a.deposito, 'RECONOCIMIENTO REPETIDO', `se conserva el primero (${a.reconocida_por})`, { alarma: a.id });
      return s.catalogo.alarma(id);
    }
    s.base.ej("UPDATE alarmas SET estado='RECONOCIDA', reconocida_por=?, reconocida_en=?, hallazgo=?, accion=? WHERE id=?",
      u.id, s.ahora(), String(hallazgo).slice(0, 500), String(accion).slice(0, 500), a.id);
    s.bitacora.registrar(u, a.deposito, 'ALARMA RECONOCIDA', `hallazgo: ${hallazgo || 'sin dato'}; acción: ${accion || 'sin dato'}`, { alarma: a.id });
    return s.catalogo.alarma(id);
  }

  // Nadie cierra a mano: la petición se rechaza explicando por qué (RN-003, "condición activa")
  solicitarCierre(u, id) {
    const { s } = this;
    const a = s.catalogo.alarma(id);
    this.autorizar(u, a);
    if (!a.abierta) return a;
    const eq = s.catalogo.equipo(a.deposito);
    const motivo = a.sin_verificar
      ? 'condición sin verificar por pérdida de comunicación'
      : `condición activa: última lectura válida ${eq.nivel} % (${eq.sello_ultima})`;
    s.bitacora.registrar(u, a.deposito, 'CIERRE RECHAZADO', motivo, { alarma: a.id });
    throw new ErrorNegocio(`No se puede cerrar: ${motivo}. Se cierra sola con la primera lectura válida dentro del límite.`, 409);
  }
}
