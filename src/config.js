// Tiempos del sistema en milisegundos. Los valores por omisión son los de la minuta del 26 nov;
// cada uno se puede cambiar con una variable de entorno del mismo nombre (útil para pruebas y demo).
const num = (nombre, valor) => {
  const v = process.env[nombre];
  if (v === undefined || v === '') return valor;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Variable ${nombre} inválida: ${v}`);
  return n;
};

export const TIEMPOS_BASE = {
  TICK_MS: 10_000, // lectura del simulador por equipo
  REVISAR_MS: 1_000, // ciclo de vigilancia (comunicación, escalamientos, órdenes)
  COM_PERDIDA_MS: 30_000, // RN-007: sin lectura válida = sin comunicación
  SELLO_ATRASO_MS: 30_000, // RN-011
  SELLO_ADELANTO_MS: 5_000, // RN-011
  ESC_SUP_RECONOCER_MS: 120_000, // RN-002: 2 min sin reconocer
  ESC_SUP_RESOLVER_MS: 300_000, // RN-002: 5 min sin resolver
  ESC_DN_RECONOCER_MS: 120_000, // RN-A6: 2 min tras el escalamiento
  ESC_DN_RESOLVER_MS: 300_000, // RN-A6: 5 min tras el escalamiento
  SIN_CONFIRMACION_MS: 20_000, // RN-A4
  SIM_RESPUESTA_MS: 1_500, // retraso con que el simulador contesta una orden
};

export function leerTiempos() {
  return Object.fromEntries(Object.entries(TIEMPOS_BASE).map(([k, v]) => [k, num(k, v)]));
}

export const PUERTO = num('PORT', 4380);
export const DB_ARCHIVO = process.env.DB_ARCHIVO || ':memory:';
