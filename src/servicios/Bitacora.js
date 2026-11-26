// Bitácora (RF-022, DAT-007): solo agrega; la base de datos impide editar o borrar filas.
export class Bitacora {
  constructor(base, ahora, alCambiar) { this.b = base; this.ahora = ahora; this.alCambiar = alCambiar; }

  registrar(actor, equipo, evento, detalle = '', { alarma = null, orden = null } = {}) {
    const [actorId, texto] = typeof actor === 'string' ? [null, actor] : [actor.id, actor.etiqueta];
    this.b.ej('INSERT INTO bitacora (en, actor_id, actor, equipo, evento, detalle, alarma, orden) VALUES (?,?,?,?,?,?,?,?)',
      this.ahora(), actorId, texto, equipo, evento, detalle, alarma, orden);
    this.alCambiar();
  }

  // Filtros: equipo, alarma, orden. Orden cronológico (instante UTC y luego secuencia de registro).
  consultar({ equipo, alarma, orden, limite = 500 } = {}) {
    const w = []; const p = [];
    if (equipo) { w.push('equipo=?'); p.push(String(equipo)); }
    if (alarma) { w.push('alarma=?'); p.push(Number(alarma)); }
    if (orden) { w.push('orden=?'); p.push(String(orden)); }
    const filas = this.b.todos(`SELECT * FROM bitacora ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`, ...p, Number(limite) || 500);
    return filas.reverse();
  }
}

// Avisos internos (PEN-004: en esta etapa el aviso es dentro del sistema).
export class Avisos {
  constructor(base, ahora) { this.b = base; this.ahora = ahora; }

  crear(para, texto, { alarma = null, orden = null } = {}) {
    this.b.ej('INSERT INTO avisos (para, texto, alarma, orden, creado_en) VALUES (?,?,?,?,?)', para, texto, alarma, orden, this.ahora());
  }
  cerrar(campo, valor, quien) {
    this.b.ej(`UPDATE avisos SET atendido_por=?, atendido_en=? WHERE ${campo}=? AND atendido_en IS NULL`, quien, this.ahora(), valor);
  }
  uno(id) { return this.b.uno('SELECT * FROM avisos WHERE id=?', Number(id)); }
  de(u) { return this.b.todos("SELECT * FROM avisos WHERE para=? OR (para='DN' AND ?) ORDER BY atendido_en IS NOT NULL, id DESC LIMIT 50", u.id, u.esDireccion ? 1 : 0); }
}
