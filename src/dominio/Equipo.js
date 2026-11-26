// Equipo de campo (DAT-002). Depósito y Bomba especializan lo que cada uno reporta.
export class Equipo {
  constructor(fila) { Object.assign(this, fila); }

  static desde(fila) { return fila && new (fila.tipo === 'bomba' ? Bomba : Deposito)(fila); }

  // RN-007: más de COM_PERDIDA_MS sin lectura válida
  perdioComunicacion(ahora, tiempos, inicio) {
    return ahora - (this.ultima_valida_en ?? inicio) > tiempos.COM_PERDIDA_MS;
  }

  // Comunicación reciente para ejecutar una orden (RN-004 paso 2)
  comunicacionReciente(ahora, tiempos) {
    return !this.sin_com && this.ultima_valida_en != null && ahora - this.ultima_valida_en <= tiempos.COM_PERDIDA_MS;
  }

  vista() { return { ...this }; }
}

export class Deposito extends Equipo {
  // Bomba que se alimenta de este depósito: misma instalación y mismo número
  get bombaPareada() { return this.id.replace('-DEP-', '-BOM-'); }
}

export class Bomba extends Equipo {
  get enManual() { return this.modo === 'manual'; }
  get depositoPareado() { return this.id.replace('-BOM-', '-DEP-'); }

  // RF-020 / EST-COM-03: una bomba encendida que pierde comunicación no se supone apagada
  get estadoMostrado() {
    if (this.sin_com && this.estado_bomba === 'encendida') return 'ESTADO DESCONOCIDO';
    return this.estado_bomba ?? 'sin dato';
  }

  vista() { return { ...this, estado_mostrado: this.estadoMostrado }; }
}
