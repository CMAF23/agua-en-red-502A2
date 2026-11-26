// Alarma de nivel (DAT-005). Estados: ABIERTA -> RECONOCIDA -> CERRADA.
// Banderas: escalada (supervisor), aviso a Dirección Nacional y "sin verificar".
export class Alarma {
  constructor(fila) { Object.assign(this, fila); }

  get abierta() { return this.estado !== 'CERRADA'; }

  // RN-002: primer escalamiento, contado desde la generación
  motivoEscalarSupervisor(ahora, t) {
    if (this.escalada_en) return null;
    if (!this.reconocida_en && ahora - this.abierta_en >= t.ESC_SUP_RECONOCER_MS) return 'sin reconocimiento';
    if (ahora - this.abierta_en >= t.ESC_SUP_RESOLVER_MS) return 'sin resolver';
    return null;
  }

  // RN-A6: segundo nivel, contado desde el escalamiento al supervisor
  motivoAvisarDireccion(ahora, t) {
    if (!this.escalada_en || this.aviso_dn_en) return null;
    const desde = ahora - this.escalada_en;
    if (!this.reconocida_en && desde >= t.ESC_DN_RECONOCER_MS) return `${t.ESC_DN_RECONOCER_MS / 1000} s sin reconocimiento tras el escalamiento`;
    if (desde >= t.ESC_DN_RESOLVER_MS) return `${t.ESC_DN_RESOLVER_MS / 1000} s sin resolver tras el escalamiento`;
    return null;
  }

  // PEN-005: copia de la lectura de cierre, guardada con la alarma
  get copiaCierre() {
    return this.cerrada_en ? { equipo: this.cierre_equipo, valor: this.cierre_valor, sello_utc: this.cierre_sello } : null;
  }

  vista() { return { ...this, copia_cierre: this.copiaCierre }; }
}
