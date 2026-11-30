import { EventEmitter } from 'node:events';
import { BaseDatos } from './db.js';
import { TIEMPOS_BASE } from './config.js';
import { Catalogo, ErrorNegocio } from './servicios/Catalogo.js';
import { Bitacora, Avisos } from './servicios/Bitacora.js';
import { ReceptorLecturas } from './servicios/ReceptorLecturas.js';
import { GestorAlarmas } from './servicios/GestorAlarmas.js';
import { Escalador } from './servicios/Escalador.js';
import { GestorOrdenes } from './servicios/GestorOrdenes.js';
import { GestorLimites } from './servicios/GestorLimites.js';
import { NOMBRE_ROL } from './dominio/Usuario.js';

export { ErrorNegocio };
const DIA = 86_400_000;

// Fachada: une los servicios y es lo único que usan el servidor y las pruebas.
// Cada operación de usuario recibe el id del usuario y valida sus permisos en el servidor.
export class Sistema extends EventEmitter {
  constructor({ tiempos = TIEMPOS_BASE, ahora = Date.now, archivo = ':memory:' } = {}) {
    super();
    this.t = tiempos;
    this.ahora = ahora;
    this.inicio = ahora();
    this.base = new BaseDatos(archivo, ahora);
    this.catalogo = new Catalogo(this.base);
    this.bitacora = new Bitacora(this.base, ahora, () => this.avisarCambio());
    this.avisos = new Avisos(this.base, ahora);
    this.receptor = new ReceptorLecturas(this);
    this.alarmas = new GestorAlarmas(this);
    this.escalador = new Escalador(this);
    this.ordenes = new GestorOrdenes(this);
    this.limites = new GestorLimites(this);
    this.simulador = null;
  }

  conectar(simulador) { this.simulador = simulador; }
  avisarCambio() { this.emit('cambio'); }
  usuario(id) { return this.catalogo.usuario(id); }

  // Entradas del simulador
  recibirLectura(m) { return this.receptor.recibir(m); }
  recibirConfirmacion(m) { return this.ordenes.recibirConfirmacion(m); }

  // Ciclo de vigilancia, cada REVISAR_MS
  revisar() {
    const ahora = this.ahora();
    this.receptor.revisarComunicacion(ahora);
    this.escalador.revisar(ahora);
    this.ordenes.revisar(ahora);
  }

  // Acciones de usuario
  reconocerAlarma(uid, id, datos) { return this.alarmas.reconocer(this.usuario(uid), id, datos); }
  solicitarCierre(uid, id) { return this.alarmas.solicitarCierre(this.usuario(uid), id); }
  solicitarOrden(uid, datos) { return this.ordenes.solicitar(this.usuario(uid), datos); }
  aprobarOrden(uid, id) { return this.ordenes.aprobar(this.usuario(uid), id); }
  rechazarOrden(uid, id, motivo) { return this.ordenes.rechazar(this.usuario(uid), id, motivo); }
  comprobarOrden(uid, id) { return this.ordenes.comprobar(this.usuario(uid), id); }
  cerrarSeguimiento(uid, id, motivo) { return this.ordenes.cerrarSeguimiento(this.usuario(uid), id, motivo); }
  reintentarOrden(uid, id) { return this.ordenes.reintentar(this.usuario(uid), id); }
  cancelarOrden(uid, id) { return this.ordenes.cancelar(this.usuario(uid), id); }
  proponerLimite(uid, datos) { return this.limites.proponer(this.usuario(uid), datos); }
  aprobarLimite(uid, id) { return this.limites.aprobar(this.usuario(uid), id); }
  rechazarLimite(uid, id, motivo) { return this.limites.rechazar(this.usuario(uid), id, motivo); }

  atenderAviso(uid, id) {
    const u = this.usuario(uid);
    const av = this.avisos.uno(id);
    if (!av) throw new ErrorNegocio('El aviso no existe', 404);
    if (av.para !== u.id && !(av.para === 'DN' && u.esDireccion)) throw new ErrorNegocio('Acceso no autorizado: el aviso es para otra persona', 403);
    if (av.orden && this.catalogo.buscarOrden(av.orden)?.estado === 'SIN CONFIRMACIÓN') {
      throw new ErrorNegocio('Este aviso se atiende reintentando o cancelando la orden', 409);
    }
    this.avisos.cerrar('id', av.id, u.id);
    this.bitacora.registrar(u, null, 'AVISO ATENDIDO', av.texto, { alarma: av.alarma, orden: av.orden });
  }

  // DAT-003 / PEN-005: borra lecturas de más de 30 días; la copia de cierre vive en la alarma (un año)
  depurar(uid, diasSimulados = 0) {
    const u = this.usuario(uid);
    const dias = Number(diasSimulados) || 0;
    const ref = this.ahora() + dias * DIA;
    const lect = Number(this.base.ej('DELETE FROM lecturas WHERE recibido_en < ?', ref - 30 * DIA).changes);
    const alm = Number(this.base.ej("DELETE FROM alarmas WHERE estado='CERRADA' AND cerrada_en < ?", ref - 365 * DIA).changes);
    this.bitacora.registrar(u, null, 'DEPURACIÓN DE LECTURAS',
      `simulando ${dias} días: ${lect} lecturas ordinarias eliminadas (más de 30 días); ${alm} alarmas de más de un año eliminadas`);
    return { lecturas: lect, alarmas: alm };
  }

  // Panel de fallas de la demo
  provocarFalla(uid, datos) {
    const u = this.usuario(uid);
    if (!this.simulador) throw new ErrorNegocio('Simulador no conectado', 409);
    let texto;
    try { texto = this.simulador.falla(datos ?? {}); } catch (e) { throw new ErrorNegocio(e.message); }
    this.bitacora.registrar(`simulador (demo, a petición de ${u.id})`, datos.equipo, 'FALLA PROVOCADA', texto);
  }

  confirmarTarde(uid, ordenId) {
    this.usuario(uid);
    if (!this.simulador?.confirmarTarde(ordenId)) throw new ErrorNegocio('El simulador no tiene esa orden pendiente de confirmar', 409);
  }

  // Lo que ve un usuario según su rol
  estado(uid) {
    const u = this.usuario(uid);
    const ahora = this.ahora();
    const visibleEq = (id) => u.puedeVer(this.catalogo.instalacionDe(id));
    const instalaciones = this.catalogo.instalaciones().filter((i) => u.puedeVer(i)).map((i) => {
      const equipos = this.catalogo.equipos('instalacion=?', i.id).map((e) => ({
        ...e.vista(), antiguedad_ms: e.ultima_valida_en == null ? null : ahora - e.ultima_valida_en,
        limite: e.tipo === 'deposito' ? this.catalogo.limiteVigente(e.id) : null,
      }));
      return { ...i, sin_comunicacion: i.sinComunicacion(equipos), equipos };
    });
    return {
      ahora,
      tiempos: this.t,
      usuario: { ...u, etiqueta: u.etiqueta, rol_nombre: NOMBRE_ROL[u.rol] },
      instalaciones,
      alarmas: this.catalogo.alarmas().filter((a) => visibleEq(a.deposito)).slice(0, 100).map((a) => a.vista()),
      ordenes: this.catalogo.ordenes().filter((o) => visibleEq(o.bomba)).slice(0, 100).map((o) => ({ ...o, quien_aprueba: o.quienAprueba })),
      limites: this.base.todos("SELECT * FROM limites WHERE estado IN ('PROPUESTO','APROBADO') ORDER BY deposito, id").filter((l) => visibleEq(l.deposito)),
      avisos: this.avisos.de(u),
      fallas: this.simulador?.estadoFallas() ?? [],
      lecturas: this.base.uno("SELECT COUNT(*) n FROM lecturas WHERE resultado='aceptada'").n,
    };
  }

  consultarBitacora(uid, filtros) {
    const u = this.usuario(uid);
    return this.bitacora.consultar(filtros).filter((f) => !f.equipo || u.puedeVer(this.catalogo.instalacionDe(f.equipo)));
  }
}
