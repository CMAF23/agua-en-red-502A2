// Simulador de campo: 3 instalaciones x (2 depósitos + 2 bombas).
// Envía INT-001 por equipo en cada tick y contesta INT-002 con INT-003.
// No usa números aleatorios (RF-026): el nivel oscila con una función fija.

export class Simulador {
  constructor(sistema, { respuestaMs = 0 } = {}) {
    this.sistema = sistema;
    this.respuestaMs = respuestaMs;
    this.n = 0;
    this.equipos = new Map();
    for (const e of sistema.base.todos('SELECT id, tipo, ultima_secuencia FROM equipos ORDER BY id')) {
      const k = this.equipos.size;
      this.equipos.set(e.id, {
        id: e.id, tipo: e.tipo, sec: e.ultima_secuencia,
        base: 50 + (k % 4) * 4, estado: 'apagada', modo: 'remoto',
      });
    }
    // Fallas provocables desde el panel de la demo
    this.fallas = {
      nivel: new Map(), incomunicado: new Set(), noConfirma: new Set(),
      // CD-03: la bomba SÍ ejecuta pero nunca avisa (el caso que más confunde al supervisor)
      ejecutaSinAvisar: new Set(),
      // CD-03: la bomba ejecutó pero no sabe a qué hora (su reloj se perdió)
      sinReloj: new Set(),
    };
    this.ejecutadas = new Map(); // orden_id -> estado resultante (idempotencia)
    this.ejecutadasEn = new Map(); // orden_id -> hora real en que la bomba ejecutó
    this.sinConfirmar = new Map(); // orden_id -> comando que se recibió pero no se confirmó
  }

  zona() { return 'America/Mexico_City'; }

  nivelDe(e) {
    if (this.fallas.nivel.has(e.id)) return this.fallas.nivel.get(e.id);
    return Math.round((e.base + 3 * Math.sin(this.n / 6)) * 10) / 10;
  }

  lectura(e) {
    e.sec += 1;
    const dep = e.tipo === 'deposito';
    return {
      version_proto: '1.0', tipo: 'lectura', equipo_id: e.id, equipo_tipo: e.tipo,
      secuencia: e.sec, sello_utc: new Date(this.sistema.ahora()).toISOString(),
      zona_instalacion: this.zona(),
      nivel_pct: dep ? this.nivelDe(e) : null,
      estado_bomba: dep ? null : e.estado,
      modo: dep ? null : e.modo,
    };
  }

  tick() {
    this.n += 1;
    for (const e of this.equipos.values()) {
      if (this.fallas.incomunicado.has(e.id)) continue;
      this.sistema.recibirLectura(this.lectura(e));
    }
  }

  // INT-002 -> INT-003
  recibirOrden(cmd) {
    const e = this.equipos.get(cmd.equipo_id);
    if (!e || this.fallas.incomunicado.has(e.id)) return; // no llega nada
    const conf = (resultado, estado = e.estado) => ({
      tipo: 'confirmacion', orden_id: cmd.orden_id, equipo_id: e.id, resultado,
      estado_resultante: estado, sello_utc: new Date(this.sistema.ahora()).toISOString(),
    });
    if (this.ejecutadas.has(cmd.orden_id)) return this.responder([conf('estado_confirmado', this.ejecutadas.get(cmd.orden_id))]);
    if (e.modo === 'manual') return this.responder([conf('modo_manual')]);
    if (this.fallas.ejecutaSinAvisar.has(e.id)) {
      // acusa recibo, ejecuta de verdad y se queda callada: el sistema nunca sabrá que se ejecutó
      this.sinConfirmar.set(cmd.orden_id, cmd);
      this.responder([conf('recibida')]);
      this.ejecutarSilencioso(cmd);
      return;
    }
    if (this.fallas.noConfirma.has(e.id)) {
      this.sinConfirmar.set(cmd.orden_id, cmd);
      return this.responder([conf('recibida')]);
    }
    this.responder([conf('recibida'), this.ejecutar(cmd, conf)]);
  }

  ejecutar(cmd, conf) {
    const e = this.equipos.get(cmd.equipo_id);
    e.estado = cmd.accion === 'arrancar' ? 'encendida' : 'apagada';
    this.ejecutadas.set(cmd.orden_id, e.estado);
    this.ejecutadasEn.set(cmd.orden_id, this.sistema.ahora());
    this.sinConfirmar.delete(cmd.orden_id);
    return conf('estado_confirmado', e.estado);
  }

  // La bomba cambia de estado sin mandar la confirmación (queda en sinConfirmar a propósito)
  ejecutarSilencioso(cmd) {
    const e = this.equipos.get(cmd.equipo_id);
    e.estado = cmd.accion === 'arrancar' ? 'encendida' : 'apagada';
    this.ejecutadas.set(cmd.orden_id, e.estado);
    this.ejecutadasEn.set(cmd.orden_id, this.sistema.ahora());
  }

  // CD-03: qué pasó de verdad con una orden. Es lo que el supervisor consulta ANTES de reintentar.
  //   ejecutada     la bomba sí la ejecutó (con su hora, o sin ella si la bomba no la sabe)
  //   no_ejecutada  la bomba la recibió y no la ejecutó
  //   desconocido   la bomba no contesta: no se puede saber
  comprobar(ordenId) {
    const cmd = this.sinConfirmar.get(ordenId);
    const equipoId = cmd?.equipo_id ?? null;
    const e = equipoId ? this.equipos.get(equipoId) : null;
    if (e && this.fallas.incomunicado.has(e.id)) {
      return { resultado: 'desconocido', detalle: 'la bomba no contesta la consulta', admite_remoto: false };
    }
    if (this.ejecutadas.has(ordenId)) {
      const sinReloj = e ? this.fallas.sinReloj.has(e.id) : false;
      return {
        resultado: 'ejecutada',
        hora_ejecucion: sinReloj ? null : (this.ejecutadasEn.get(ordenId) ?? null),
        estado_resultante: this.ejecutadas.get(ordenId),
        detalle: sinReloj ? 'la bomba confirma que ejecutó, pero no sabe a qué hora' : 'la bomba confirma la ejecución y su hora',
        admite_remoto: e ? e.modo === 'remoto' : true,
      };
    }
    if (cmd) {
      return {
        resultado: 'no_ejecutada',
        detalle: 'la bomba recibió la orden y no la ejecutó',
        admite_remoto: e ? e.modo === 'remoto' : false,
      };
    }
    return { resultado: 'desconocido', detalle: 'el simulador no tiene registro de esa orden', admite_remoto: false };
  }

  // Falla de la demo: la bomba sí cambia, pero la confirmación llega tarde
  confirmarTarde(ordenId) {
    const cmd = this.sinConfirmar.get(ordenId);
    if (!cmd) return false;
    const e = this.equipos.get(cmd.equipo_id);
    this.responder([this.ejecutar(cmd, (resultado, estado) => ({
      tipo: 'confirmacion', orden_id: ordenId, equipo_id: e.id, resultado,
      estado_resultante: estado, sello_utc: new Date(this.sistema.ahora()).toISOString(),
    }))]);
    return true;
  }

  responder(mensajes) {
    if (!this.respuestaMs) return mensajes.forEach((m) => this.sistema.recibirConfirmacion(m));
    mensajes.forEach((m, i) => setTimeout(() => this.sistema.recibirConfirmacion(m), this.respuestaMs * (i + 1)).unref?.());
  }

  // Panel de fallas. Devuelve el texto que queda en la bitácora.
  falla({ tipo, equipo, valor, activo }) {
    const e = this.equipos.get(equipo);
    if (!e) throw new Error('Equipo inexistente');
    const on = activo !== false;
    switch (tipo) {
      case 'nivel': {
        if (e.tipo !== 'deposito') throw new Error('El nivel solo aplica a depósitos');
        if (!on) { this.fallas.nivel.delete(e.id); return 'nivel normal (oscilación del simulador)'; }
        const v = Number(valor);
        if (!Number.isFinite(v)) throw new Error('Valor de nivel inválido');
        this.fallas.nivel.set(e.id, v);
        return `nivel fijado en ${v} %`;
      }
      case 'incomunicado':
        on ? this.fallas.incomunicado.add(e.id) : this.fallas.incomunicado.delete(e.id);
        return on ? 'sensor incomunicado (deja de enviar lecturas)' : 'sensor vuelve a comunicar';
      case 'manual':
        if (e.tipo !== 'bomba') throw new Error('El modo solo aplica a bombas');
        e.modo = on ? 'manual' : 'remoto';
        return `bomba en modo ${e.modo}`;
      case 'no_confirma':
        if (e.tipo !== 'bomba') throw new Error('Solo aplica a bombas');
        on ? this.fallas.noConfirma.add(e.id) : this.fallas.noConfirma.delete(e.id);
        return on ? 'el simulador no confirmará órdenes de esta bomba' : 'el simulador vuelve a confirmar órdenes';
      case 'ejecuta_sin_avisar':
        if (e.tipo !== 'bomba') throw new Error('Solo aplica a bombas');
        on ? this.fallas.ejecutaSinAvisar.add(e.id) : this.fallas.ejecutaSinAvisar.delete(e.id);
        return on ? 'la bomba ejecutará la orden sin avisar al sistema' : 'la bomba vuelve a avisar lo que ejecuta';
      case 'sin_reloj':
        if (e.tipo !== 'bomba') throw new Error('Solo aplica a bombas');
        on ? this.fallas.sinReloj.add(e.id) : this.fallas.sinReloj.delete(e.id);
        return on ? 'la bomba ya no sabe a qué hora ejecuta' : 'la bomba vuelve a reportar la hora de ejecución';
      case 'lectura_invalida': {
        const m = { ...this.lectura(e), nivel_pct: 104 };
        if (e.tipo === 'bomba') m.estado_bomba = 'rota';
        this.sistema.recibirLectura(m);
        return 'se envió una lectura inválida';
      }
      default:
        throw new Error(`Falla desconocida: ${tipo}`);
    }
  }

  estadoFallas() {
    return [...this.equipos.values()].map((e) => ({
      equipo: e.id, tipo: e.tipo,
      nivel: this.fallas.nivel.get(e.id) ?? null,
      incomunicado: this.fallas.incomunicado.has(e.id),
      manual: e.modo === 'manual',
      no_confirma: this.fallas.noConfirma.has(e.id),
      ejecuta_sin_avisar: this.fallas.ejecutaSinAvisar.has(e.id),
      sin_reloj: this.fallas.sinReloj.has(e.id),
      pendientes: [...this.sinConfirmar.values()].filter((c) => c.equipo_id === e.id).map((c) => c.orden_id),
    }));
  }
}
