// Instalación de abastecimiento (DAT-001): pertenece a una región y tiene un operador responsable.
export class Instalacion {
  constructor(fila) { Object.assign(this, fila); }

  // RN-007: la instalación está incomunicada cuando todos sus equipos lo están
  sinComunicacion(equipos) { return equipos.length > 0 && equipos.every((e) => e.sin_com); }
}
