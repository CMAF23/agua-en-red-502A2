import { ErrorNegocio } from './Catalogo.js';
import { Limite } from '../dominio/Limite.js';

// Límites por depósito: el supervisor regional propone, Dirección Nacional aprueba (PEN-006, RN-A7).
export class GestorLimites {
  constructor(s) { this.s = s; }

  proponer(u, datos = {}) {
    const { s } = this;
    const dep = s.catalogo.equipo(datos.deposito, 'deposito');
    if (!u.puedeProponerLimite(s.catalogo.instalacionDe(dep.id))) throw new ErrorNegocio('Solo el supervisor regional de la instalación propone límites', 403);
    let v;
    try { v = Limite.validarValores(datos); } catch (e) { throw new ErrorNegocio(e.message); }
    const anterior = s.catalogo.limiteVigente(dep.id);
    const r = s.base.ej(`INSERT INTO limites (deposito, bajo, alto, arranque_min, arranque_max, estado, propuesto_por, propuesto_en, anterior)
      VALUES (?,?,?,?,?, 'PROPUESTO', ?,?,?)`, dep.id, v.bajo, v.alto, v.arranque_min, v.arranque_max, u.id, s.ahora(), anterior?.id ?? null);
    const lim = s.catalogo.limite(Number(r.lastInsertRowid));
    s.bitacora.registrar(u, dep.id, 'LÍMITE PROPUESTO', `${lim.texto}; valor anterior: ${anterior ? anterior.texto : 'sin límite aprobado'}`);
    return lim;
  }

  autorizar(u, lim) {
    if (!u.esDireccion) throw new ErrorNegocio('Solo Dirección Nacional aprueba límites', 403);
    if (lim.propuesto_por === u.id) throw new ErrorNegocio('No puede aprobar su propia solicitud (ERR-010)', 403);
    if (lim.estado !== 'PROPUESTO') throw new ErrorNegocio(`El límite ya está ${lim.estado}`, 409);
  }

  aprobar(u, id) {
    const { s } = this;
    const lim = s.catalogo.limite(id);
    this.autorizar(u, lim);
    const anterior = s.catalogo.limiteVigente(lim.deposito);
    if (anterior) s.base.ej("UPDATE limites SET estado='REEMPLAZADO' WHERE id=?", anterior.id);
    s.base.ej("UPDATE limites SET estado='APROBADO', aprobado_por=?, aprobado_en=? WHERE id=?", u.id, s.ahora(), lim.id);
    s.bitacora.registrar(u, lim.deposito, 'LÍMITE APROBADO',
      `${lim.texto}; propuso ${lim.propuesto_por}; valor anterior: ${anterior ? anterior.texto : 'sin límite aprobado'}`);
    return s.catalogo.limite(id);
  }

  rechazar(u, id, motivo) {
    const { s } = this;
    const lim = s.catalogo.limite(id);
    this.autorizar(u, lim);
    const txt = String(motivo ?? '').trim() || 'sin motivo';
    s.base.ej("UPDATE limites SET estado='RECHAZADO', aprobado_por=?, aprobado_en=?, motivo=? WHERE id=?", u.id, s.ahora(), txt, lim.id);
    s.bitacora.registrar(u, lim.deposito, 'LÍMITE RECHAZADO', `${lim.texto}; motivo: ${txt}`);
    return s.catalogo.limite(id);
  }
}
