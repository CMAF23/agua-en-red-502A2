// Entorno de prueba con reloj controlado: las pruebas avanzan el tiempo sin esperar de verdad.
import { Sistema } from '../src/Sistema.js';
import { Simulador } from '../src/Simulador.js';
import { TIEMPOS_BASE } from '../src/config.js';

export const T0 = Date.parse('2026-11-30T16:00:00Z');

export function entorno(tiempos = {}) {
  let reloj = T0;
  const t = { ...TIEMPOS_BASE, SIM_RESPUESTA_MS: 0, ...tiempos };
  const s = new Sistema({ tiempos: t, ahora: () => reloj });
  const sim = new Simulador(s, { respuestaMs: 0 });
  s.conectar(sim);
  sim.tick();
  s.revisar();
  return {
    s, sim, t,
    ahora: () => reloj,
    // Avanza en pasos de 1 s: lectura del simulador cada TICK_MS y ciclo de vigilancia cada segundo
    avanzar(ms) {
      for (let i = 0; i < ms; i += 1000) {
        reloj += 1000;
        if ((reloj - T0) % t.TICK_MS === 0) sim.tick();
        s.revisar();
      }
    },
    // Avanza hasta que se cumpla la condición (máximo `tope` ms)
    hasta(cond, tope = 900_000) {
      for (let i = 0; i < tope && !cond(); i += 1000) this.avanzar(1000);
      if (!cond()) throw new Error('La condición no se cumplió a tiempo');
    },
    bitacora: (filtros) => s.consultarBitacora('dn1', filtros),
    alarma: (id) => s.catalogo.alarma(id),
    orden: (id) => s.catalogo.orden(id),
    falla: (tipo, equipo, extra = {}) => s.provocarFalla('sup1', { tipo, equipo, ...extra }),
  };
}

// Deja solo los eventos de interés, en el orden en que quedaron
export const soloEventos = (filas, eventos) => filas.filter((f) => eventos.includes(f.evento)).map((f) => f.evento);

// Lanza y devuelve el error de negocio para revisar su mensaje y estado HTTP
export function error(fn) {
  try { fn(); } catch (e) { return e; }
  throw new Error('Se esperaba un error');
}

// Preparación y flujo del caso CD-01 (lo reutiliza CD-06)
export const D1 = 'INST-01-DEP-01';
export function flujoCD01(env) {
  const { s } = env;
  env.falla('nivel', D1, { valor: 95 });
  env.hasta(() => s.catalogo.alarmaAbierta(D1));
  const id = s.catalogo.alarmaAbierta(D1).id;
  env.hasta(() => env.alarma(id).escalada_en);
  env.falla('incomunicado', D1);
  env.hasta(() => env.alarma(id).sin_verificar === 1);
  const enIncomunicacion = env.alarma(id);
  env.hasta(() => env.alarma(id).aviso_dn_en);
  const conAviso = env.alarma(id);
  env.falla('incomunicado', D1, { activo: false }); // vuelve la comunicación, el nivel sigue en 95 %
  env.hasta(() => !s.catalogo.equipo(D1).sin_com);
  const trasRegreso = env.alarma(id);
  env.falla('nivel', D1, { activo: false }); // el nivel regresa a la oscilación normal (~50 %)
  env.hasta(() => !env.alarma(id).abierta);
  return { id, enIncomunicacion, conAviso, trasRegreso, cerrada: env.alarma(id) };
}
