import { Lectura } from '../dominio/Lectura.js';

const iso = (ms) => (ms == null ? 'sin dato' : new Date(ms).toISOString());

// Recibe INT-001, actualiza la última lectura válida y vigila la comunicación (RF-003, RF-019).
export class ReceptorLecturas {
  constructor(s) { this.s = s; }

  recibir(mensaje) {
    const { s } = this;
    const ahora = s.ahora();
    const lectura = new Lectura(mensaje);
    const e = lectura.equipoId ? s.catalogo.buscarEquipo(lectura.equipoId) : null;
    const motivo = lectura.motivoRechazo(e, ahora, s.t);
    const m = mensaje ?? {};
    s.base.ej('INSERT INTO lecturas (equipo, secuencia, sello_utc, recibido_en, nivel, estado_bomba, modo, resultado, motivo) VALUES (?,?,?,?,?,?,?,?,?)',
      e?.id ?? null, Number.isInteger(m.secuencia) ? m.secuencia : null, String(m.sello_utc ?? ''), ahora,
      typeof m.nivel_pct === 'number' ? m.nivel_pct : null, m.estado_bomba ?? null, m.modo ?? null,
      motivo ? 'rechazada' : 'aceptada', motivo);
    if (motivo) {
      if (e) s.base.ej('UPDATE equipos SET rechazadas=rechazadas+1 WHERE id=?', e.id);
      s.bitacora.registrar('receptor de lecturas', e?.id ?? null, 'LECTURA RECHAZADA', motivo);
      return { aceptada: false, motivo };
    }
    s.base.ej('UPDATE equipos SET nivel=?, estado_bomba=?, modo=?, sello_ultima=?, ultima_valida_en=?, ultima_secuencia=?, sin_com=0 WHERE id=?',
      m.nivel_pct, m.estado_bomba, m.modo, m.sello_utc, ahora, m.secuencia, e.id);
    if (e.sin_com) s.bitacora.registrar('vigilancia de comunicación', e.id, 'COMUNICACIÓN RESTABLECIDA', `primera lectura válida ${m.sello_utc}`);
    if (e.tipo === 'deposito') s.alarmas.evaluarNivel(e, lectura.nivel, lectura.sello);
    s.avisarCambio();
    return { aceptada: true };
  }

  // RN-007: marca sin comunicación al equipo que pasa el tiempo límite sin lectura válida
  revisarComunicacion(ahora) {
    const { s } = this;
    for (const e of s.catalogo.equipos('sin_com=0')) {
      if (!e.perdioComunicacion(ahora, s.t, s.inicio)) continue;
      s.base.ej('UPDATE equipos SET sin_com=1 WHERE id=?', e.id);
      const desconocido = e.tipo === 'bomba' && e.estado_bomba === 'encendida' ? '; bomba en ESTADO DESCONOCIDO' : '';
      // PEN-003: la pérdida de comunicación es un evento propio, aparte de la alarma
      s.bitacora.registrar('vigilancia de comunicación', e.id, 'COMUNICACIÓN PERDIDA', `última lectura válida ${iso(e.ultima_valida_en)}${desconocido}`);
      s.alarmas.marcarSinVerificar(e.id);
    }
  }
}
