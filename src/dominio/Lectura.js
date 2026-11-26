// Lectura INT-001 recibida del simulador (DAT-003).
export class Lectura {
  constructor(mensaje) { this.m = mensaje; }

  get equipoId() { return this.m?.equipo_id ?? null; }
  get nivel() { return this.m.nivel_pct; }
  get sello() { return this.m.sello_utc; }

  // RN-011 y sección 2.3 del SRS. Devuelve el motivo de rechazo o null si es válida.
  motivoRechazo(equipo, ahora, t) {
    const m = this.m;
    if (!m || typeof m !== 'object') return 'ERR-005 mensaje mal formado';
    if (m.version_proto !== '1.0' || m.tipo !== 'lectura') return 'ERR-005 versión o tipo inválido';
    if (!equipo) return 'ERR-005 equipo no registrado';
    if (m.equipo_tipo !== equipo.tipo) return 'ERR-005 tipo de equipo incorrecto';
    if (!Number.isInteger(m.secuencia) || m.secuencia < 1) return 'ERR-005 secuencia inválida';
    if (typeof m.sello_utc !== 'string' || !m.sello_utc.endsWith('Z') || Number.isNaN(Date.parse(m.sello_utc))) return 'ERR-005 sello sin formato ISO UTC';
    if (typeof m.zona_instalacion !== 'string' || !m.zona_instalacion.includes('/')) return 'ERR-005 zona inválida';
    if (equipo.tipo === 'deposito' && !(typeof m.nivel_pct === 'number' && m.nivel_pct >= 0 && m.nivel_pct <= 100)) return `ERR-005 nivel fuera de 0 a 100 (${m.nivel_pct})`;
    if (equipo.tipo === 'bomba' && (!['encendida', 'apagada', 'falla'].includes(m.estado_bomba) || !['remoto', 'manual'].includes(m.modo))) return 'ERR-005 estado o modo de bomba inválido';
    const sello = Date.parse(m.sello_utc);
    if (sello - ahora > t.SELLO_ADELANTO_MS) return 'ERR-005 sello adelantado';
    if (ahora - sello > t.SELLO_ATRASO_MS) return 'ERR-007 lectura atrasada';
    if (m.secuencia === equipo.ultima_secuencia) return 'ERR-006 lectura repetida';
    if (m.secuencia < equipo.ultima_secuencia) return 'ERR-007 secuencia atrasada';
    return null;
  }
}
