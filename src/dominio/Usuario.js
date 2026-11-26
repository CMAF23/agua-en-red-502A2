export const NOMBRE_ROL = { operador: 'operador', supervisor: 'supervisor regional', direccion: 'Dirección Nacional' };

// Usuario y sus permisos por rol (PER-001 a PER-012). La autorización se decide aquí, en el servidor.
export class Usuario {
  constructor(fila) { Object.assign(this, fila); }

  get etiqueta() { return `${this.nombre} (${NOMBRE_ROL[this.rol]})`; }
  get esOperador() { return this.rol === 'operador'; }
  get esSupervisor() { return this.rol === 'supervisor'; }
  get esDireccion() { return this.rol === 'direccion'; }

  // PER-001/002: operador sus asignadas, supervisor su región, DN todas
  puedeVer(inst) {
    if (!inst) return false;
    if (this.esDireccion) return true;
    if (this.esSupervisor) return inst.region === this.region;
    return inst.operador === this.id;
  }

  // PER-003/007: atiende alarmas el operador responsable o el supervisor de la región
  puedeAtenderAlarma(inst) {
    return (this.esOperador && inst.operador === this.id) || (this.esSupervisor && inst.region === this.region);
  }

  // PER-004 (y PEN-007: Dirección Nacional también puede solicitar)
  puedeSolicitarOrden(inst) { return this.puedeVer(inst); }

  // PER-008
  puedeProponerLimite(inst) { return this.esSupervisor && inst.region === this.region; }

  // PEN-008 (supuesto): el supervisor de la región atiende las órdenes SIN CONFIRMACIÓN
  puedeAtenderSinConfirmacion(inst) { return this.esSupervisor && inst.region === this.region; }
}
