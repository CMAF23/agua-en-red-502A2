// Orden de arranque o detención de una bomba (DAT-006).
// PENDIENTE DE APROBACIÓN -> PROGRAMADA -> ENVIADA -> RECIBIDA -> EJECUTADA,
// con salidas a RECHAZADA, NO EJECUTADA, SIN CONFIRMACIÓN y CANCELADA.
export const APROBADOR_DE = { operador: 'supervisor', supervisor: 'direccion', direccion: 'direccion' };
const NOMBRE = { supervisor: 'el supervisor regional', direccion: 'Dirección Nacional' };

export class Orden {
  constructor(fila) { Object.assign(this, fila); }

  get pendiente() { return this.estado === 'PENDIENTE DE APROBACIÓN'; }
  get esperaConfirmacion() { return this.estado === 'ENVIADA' || this.estado === 'RECIBIDA'; }

  get quienAprueba() { return NOMBRE[APROBADOR_DE[this.rol_solicitante]]; }

  // RN-A2, PEN-007 y RN-009. Devuelve el motivo por el que u NO puede aprobar, o null.
  motivoNoAprobador(u, inst) {
    if (u.id === this.solicitante) return 'No puede aprobar su propia solicitud (ERR-010)';
    if (u.rol !== APROBADOR_DE[this.rol_solicitante]) return `Esta orden solo la puede aprobar ${this.quienAprueba}`;
    if (u.esSupervisor && inst.region !== u.region) return 'La orden es de una instalación de otra región';
    return null;
  }

  // RN-A4: 20 s sin confirmación desde el envío
  vencioConfirmacion(ahora, t) { return this.esperaConfirmacion && ahora - this.enviada_en >= t.SIN_CONFIRMACION_MS; }

  // PEN-008 (supuesto): un solo reintento
  get puedeReintentar() { return this.estado === 'SIN CONFIRMACIÓN' && this.intento < 2; }

  get texto() {
    return this.accion === 'arrancar' ? `arrancar ${this.bomba} por ${this.duracion_s} s` : `detener ${this.bomba}`;
  }

  comando(ahora) {
    return {
      tipo: 'comando', orden_id: this.id, intento: this.intento, equipo_id: this.bomba,
      accion: this.accion, duracion_s: this.accion === 'arrancar' ? this.duracion_s : null,
      sello_utc: new Date(ahora).toISOString(),
    };
  }
}
