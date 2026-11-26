import { Usuario } from '../dominio/Usuario.js';
import { Instalacion } from '../dominio/Instalacion.js';
import { Equipo } from '../dominio/Equipo.js';
import { Limite } from '../dominio/Limite.js';
import { Alarma } from '../dominio/Alarma.js';
import { Orden } from '../dominio/Orden.js';

export class ErrorNegocio extends Error {
  constructor(mensaje, status = 400) { super(mensaje); this.status = status; }
}

// Repositorio: lee de SQLite y entrega objetos del dominio.
export class Catalogo {
  constructor(base) { this.b = base; }

  usuario(id) {
    const f = id && this.b.uno('SELECT * FROM usuarios WHERE id=?', String(id));
    if (!f) throw new ErrorNegocio('Acceso no autorizado', 401); // ERR-001
    return new Usuario(f);
  }
  usuarios() { return this.b.todos('SELECT * FROM usuarios ORDER BY rol DESC, id').map((f) => new Usuario(f)); }
  supervisorDe(region) { return new Usuario(this.b.uno("SELECT * FROM usuarios WHERE rol='supervisor' AND region=?", region)); }
  direccion() { return this.b.todos("SELECT * FROM usuarios WHERE rol='direccion' ORDER BY id").map((f) => new Usuario(f)); }

  instalaciones() { return this.b.todos('SELECT * FROM instalaciones ORDER BY id').map((f) => new Instalacion(f)); }
  instalacionDe(equipoId) {
    const f = this.b.uno('SELECT i.* FROM instalaciones i JOIN equipos e ON e.instalacion=i.id WHERE e.id=?', equipoId);
    return f && new Instalacion(f);
  }

  equipo(id, tipo) {
    const e = Equipo.desde(this.b.uno('SELECT * FROM equipos WHERE id=?', String(id)));
    if (!e || (tipo && e.tipo !== tipo)) throw new ErrorNegocio(`No existe ${tipo === 'bomba' ? 'la bomba' : tipo === 'deposito' ? 'el depósito' : 'el equipo'} ${id}`, 404);
    return e;
  }
  buscarEquipo(id) { return Equipo.desde(this.b.uno('SELECT * FROM equipos WHERE id=?', String(id))); }
  equipos(where = '1=1', ...p) { return this.b.todos(`SELECT * FROM equipos WHERE ${where} ORDER BY id`, ...p).map(Equipo.desde); }

  limiteVigente(deposito) {
    const f = this.b.uno("SELECT * FROM limites WHERE deposito=? AND estado='APROBADO' ORDER BY id DESC LIMIT 1", deposito);
    return f && new Limite(f);
  }
  limite(id) {
    const f = this.b.uno('SELECT * FROM limites WHERE id=?', Number(id));
    if (!f) throw new ErrorNegocio('El límite no existe', 404);
    return new Limite(f);
  }

  alarma(id) {
    const f = this.b.uno('SELECT * FROM alarmas WHERE id=?', Number(id));
    if (!f) throw new ErrorNegocio('La alarma no existe', 404);
    return new Alarma(f);
  }
  alarmaAbierta(deposito) {
    const f = this.b.uno("SELECT * FROM alarmas WHERE deposito=? AND estado<>'CERRADA'", deposito);
    return f && new Alarma(f);
  }
  alarmas(where = '1=1', ...p) { return this.b.todos(`SELECT * FROM alarmas WHERE ${where} ORDER BY id DESC`, ...p).map((f) => new Alarma(f)); }

  orden(id) {
    const f = this.b.uno('SELECT * FROM ordenes WHERE id=?', String(id));
    if (!f) throw new ErrorNegocio('La orden no existe', 404);
    return new Orden(f);
  }
  buscarOrden(id) { const f = this.b.uno('SELECT * FROM ordenes WHERE id=?', String(id)); return f && new Orden(f); }
  ordenes(where = '1=1', ...p) { return this.b.todos(`SELECT * FROM ordenes WHERE ${where} ORDER BY creada_en DESC`, ...p).map((f) => new Orden(f)); }
}
