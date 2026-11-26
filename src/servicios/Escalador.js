// Escalamiento de alarmas: supervisor regional (RN-002) y luego Dirección Nacional (RN-A6).
export class Escalador {
  constructor(s) { this.s = s; }

  revisar(ahora) {
    for (const a of this.s.catalogo.alarmas("estado<>'CERRADA'")) {
      const aSup = a.motivoEscalarSupervisor(ahora, this.s.t);
      if (aSup) { this.escalarSupervisor(a, aSup, ahora); continue; }
      const aDn = a.motivoAvisarDireccion(ahora, this.s.t);
      if (aDn) this.avisarDireccion(a, aDn, ahora);
    }
  }

  escalarSupervisor(a, motivo, ahora) {
    const { s } = this;
    const sup = s.catalogo.supervisorDe(s.catalogo.instalacionDe(a.deposito).region);
    s.base.ej('UPDATE alarmas SET escalada_en=?, escalada_a=? WHERE id=?', ahora, sup.id, a.id);
    s.avisos.crear(sup.id, `Alarma escalada (${motivo}) en ${a.deposito}: ${a.tipo} ${a.valor} %`, { alarma: a.id });
    s.bitacora.registrar('proceso de escalamiento', a.deposito, 'ESCALAMIENTO A SUPERVISOR REGIONAL',
      `${motivo}; destinatario: ${sup.nombre} (${sup.id}); el responsable sigue siendo ${a.responsable}`, { alarma: a.id });
  }

  avisarDireccion(a, motivo, ahora) {
    const { s } = this;
    const para = `Dirección Nacional: ${s.catalogo.direccion().map((d) => `${d.nombre} (${d.id})`).join(', ')}`;
    s.base.ej('UPDATE alarmas SET aviso_dn_en=?, aviso_dn_a=?, aviso_dn_motivo=? WHERE id=?', ahora, para, motivo, a.id);
    s.avisos.crear('DN', `Alarma sin atender en ${a.deposito}: ${a.tipo} ${a.valor} % (${motivo})`, { alarma: a.id });
    s.bitacora.registrar('proceso de escalamiento', a.deposito, 'AVISO A DIRECCIÓN NACIONAL',
      `${motivo}; destinatario: ${para}; hora ${new Date(ahora).toISOString()}`, { alarma: a.id });
  }
}
