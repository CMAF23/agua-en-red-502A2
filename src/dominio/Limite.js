// Límite de un depósito en % de capacidad (DAT-004, tabla 2.10). Flujo PROPUESTO -> APROBADO.
export class Limite {
  constructor(fila) { Object.assign(this, fila); }

  // RN-001: tipo de alarma que provoca un nivel, o null si está dentro
  clasificar(nivel) {
    if (nivel < this.bajo) return 'NIVEL BAJO';
    if (nivel > this.alto) return 'NIVEL ALTO';
    return null;
  }

  // RN-004 paso 4
  permiteArranque(nivel) { return nivel >= this.arranque_min && nivel <= this.arranque_max; }

  get texto() { return `alarma <${this.bajo} % o >${this.alto} %; arranque ${this.arranque_min} a ${this.arranque_max} %`; }

  // Devuelve los valores normalizados o lanza un mensaje legible
  static validarValores(v) {
    const campos = ['bajo', 'alto', 'arranque_min', 'arranque_max'];
    const n = Object.fromEntries(campos.map((c) => [c, Number(v?.[c])]));
    if (campos.some((c) => !Number.isFinite(n[c]) || n[c] < 0 || n[c] > 100)) throw new Error('Cada valor debe ser un porcentaje entre 0 y 100');
    if (!(n.bajo < n.arranque_min && n.arranque_min <= n.arranque_max && n.arranque_max <= n.alto)) {
      throw new Error('Debe cumplirse: bajo < arranque mínimo <= arranque máximo <= alto');
    }
    return n;
  }
}
