import { DatabaseSync } from 'node:sqlite';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('operador','supervisor','direccion')),
  region TEXT
);
CREATE TABLE IF NOT EXISTS instalaciones (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, region TEXT NOT NULL,
  zona TEXT NOT NULL, operador TEXT NOT NULL REFERENCES usuarios(id)
);
CREATE TABLE IF NOT EXISTS equipos (
  id TEXT PRIMARY KEY, instalacion TEXT NOT NULL REFERENCES instalaciones(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('deposito','bomba')), nombre TEXT NOT NULL,
  capacidad_l INTEGER,
  nivel REAL, estado_bomba TEXT, modo TEXT, sello_ultima TEXT,
  ultima_valida_en INTEGER, ultima_secuencia INTEGER NOT NULL DEFAULT 0,
  sin_com INTEGER NOT NULL DEFAULT 0, rechazadas INTEGER NOT NULL DEFAULT 0
);
-- DAT-003: lecturas ordinarias, se depuran a los 30 días
CREATE TABLE IF NOT EXISTS lecturas (
  id INTEGER PRIMARY KEY, equipo TEXT, secuencia INTEGER, sello_utc TEXT,
  recibido_en INTEGER NOT NULL, nivel REAL, estado_bomba TEXT, modo TEXT,
  resultado TEXT NOT NULL, motivo TEXT
);
-- DAT-004
CREATE TABLE IF NOT EXISTS limites (
  id INTEGER PRIMARY KEY, deposito TEXT NOT NULL REFERENCES equipos(id),
  bajo REAL NOT NULL, alto REAL NOT NULL, arranque_min REAL NOT NULL, arranque_max REAL NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('PROPUESTO','APROBADO','RECHAZADO','REEMPLAZADO')),
  propuesto_por TEXT NOT NULL, propuesto_en INTEGER NOT NULL,
  aprobado_por TEXT, aprobado_en INTEGER, anterior INTEGER, motivo TEXT
);
-- DAT-005: la copia de la lectura de cierre vive aquí, fuera de la depuración de lecturas
CREATE TABLE IF NOT EXISTS alarmas (
  id INTEGER PRIMARY KEY, deposito TEXT NOT NULL REFERENCES equipos(id),
  tipo TEXT NOT NULL, valor REAL NOT NULL, sello_lectura TEXT NOT NULL,
  limite_bajo REAL NOT NULL, limite_alto REAL NOT NULL,
  abierta_en INTEGER NOT NULL, responsable TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('ABIERTA','RECONOCIDA','CERRADA')),
  sin_verificar INTEGER NOT NULL DEFAULT 0,
  reconocida_por TEXT, reconocida_en INTEGER, hallazgo TEXT, accion TEXT,
  escalada_en INTEGER, escalada_a TEXT, aviso_dn_en INTEGER, aviso_dn_a TEXT, aviso_dn_motivo TEXT,
  cerrada_en INTEGER, cierre_equipo TEXT, cierre_valor REAL, cierre_sello TEXT
);
-- DAT-006
CREATE TABLE IF NOT EXISTS ordenes (
  id TEXT PRIMARY KEY, bomba TEXT NOT NULL REFERENCES equipos(id),
  accion TEXT NOT NULL CHECK (accion IN ('arrancar','detener')), duracion_s INTEGER,
  hora INTEGER NOT NULL, solicitante TEXT NOT NULL, rol_solicitante TEXT NOT NULL,
  estado TEXT NOT NULL, creada_en INTEGER NOT NULL,
  aprobador TEXT, aprobada_en INTEGER, motivo TEXT, intento INTEGER NOT NULL DEFAULT 0,
  enviada_en INTEGER, ultimo_estado TEXT, ultimo_estado_en INTEGER,
  sin_conf_en INTEGER, confirmacion_tardia_en INTEGER,
  -- CD-03 (acuerdo con Dirección de Operación): antes de reintentar hay que comprobar
  -- con el simulador qué pasó con la orden original. El resultado manda.
  comprobada_en INTEGER, comprobacion_resultado TEXT, comprobacion_por TEXT,
  comprobacion_detalle TEXT, reintento_habilitado INTEGER NOT NULL DEFAULT 0,
  ejecutada_en INTEGER, ejecucion_hora_desconocida INTEGER NOT NULL DEFAULT 0,
  seguimiento_cerrado_en INTEGER, seguimiento_motivo TEXT
);
CREATE TABLE IF NOT EXISTS avisos (
  id INTEGER PRIMARY KEY, para TEXT NOT NULL, texto TEXT NOT NULL,
  alarma INTEGER, orden TEXT, creado_en INTEGER NOT NULL,
  atendido_por TEXT, atendido_en INTEGER
);
-- DAT-007 / RF-022: solo se agregan filas, nunca se editan ni se borran
CREATE TABLE IF NOT EXISTS bitacora (
  id INTEGER PRIMARY KEY, en INTEGER NOT NULL, actor_id TEXT, actor TEXT NOT NULL,
  equipo TEXT, evento TEXT NOT NULL, detalle TEXT, alarma INTEGER, orden TEXT
);
CREATE TRIGGER IF NOT EXISTS bitacora_sin_cambios BEFORE UPDATE ON bitacora
  BEGIN SELECT RAISE(ABORT, 'La bitácora no se modifica'); END;
CREATE TRIGGER IF NOT EXISTS bitacora_sin_borrado BEFORE DELETE ON bitacora
  BEGIN SELECT RAISE(ABORT, 'La bitácora no se borra'); END;
`;

const USUARIOS = [
  ['oper1', 'Ana López', 'operador', 'Mixteca'],
  ['oper2', 'Luis Martínez', 'operador', 'Mixteca'],
  ['oper3', 'Rosa Jiménez', 'operador', 'Costa'],
  ['sup1', 'Jorge Ramírez', 'supervisor', 'Mixteca'],
  ['sup2', 'Elena Cruz', 'supervisor', 'Costa'],
  ['dn1', 'Marta Sánchez', 'direccion', null],
  ['dn2', 'Raúl Torres', 'direccion', null],
];
const INSTALACIONES = [
  ['INST-01', 'Huajuapan', 'Mixteca', 'oper1'],
  ['INST-02', 'Tlaxiaco', 'Mixteca', 'oper2'],
  ['INST-03', 'Pinotepa', 'Costa', 'oper3'],
];
// Valores iniciales de la tabla 2.10 del SRS (SUPUESTO por validar con Operación)
export const LIMITE_INICIAL = { bajo: 20, alto: 90, arranque_min: 25, arranque_max: 90 };
// "Depósito nuevo" del caso CD-05: arranca sin límite aprobado
export const DEPOSITO_SIN_LIMITE = 'INST-03-DEP-02';

export function abrirBase(archivo, ahora) {
  const db = new DatabaseSync(archivo);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(ESQUEMA);
  if (db.prepare('SELECT COUNT(*) n FROM usuarios').get().n === 0) sembrar(db, ahora);
  return db;
}

function sembrar(db, ahora) {
  const t = ahora();
  const u = db.prepare('INSERT INTO usuarios VALUES (?,?,?,?)');
  USUARIOS.forEach((f) => u.run(...f));
  const i = db.prepare('INSERT INTO instalaciones VALUES (?,?,?,?,?)');
  const e = db.prepare('INSERT INTO equipos (id, instalacion, tipo, nombre, capacidad_l) VALUES (?,?,?,?,?)');
  const l = db.prepare(`INSERT INTO limites (deposito, bajo, alto, arranque_min, arranque_max, estado,
    propuesto_por, propuesto_en, aprobado_por, aprobado_en) VALUES (?,?,?,?,?, 'APROBADO', ?, ?, 'dn1', ?)`);
  const b = db.prepare(`INSERT INTO bitacora (en, actor_id, actor, equipo, evento, detalle) VALUES (?,?,?,?,?,?)`);
  for (const [id, nombre, region, operador] of INSTALACIONES) {
    i.run(id, nombre, region, 'America/Mexico_City', operador);
    const sup = region === 'Mixteca' ? 'sup1' : 'sup2';
    for (const n of ['01', '02']) {
      const dep = `${id}-DEP-${n}`;
      e.run(dep, id, 'deposito', `Depósito D${+n}`, 10_000);
      e.run(`${id}-BOM-${n}`, id, 'bomba', `Bomba B${+n}`, null);
      if (dep === DEPOSITO_SIN_LIMITE) continue;
      const L = LIMITE_INICIAL;
      l.run(dep, L.bajo, L.alto, L.arranque_min, L.arranque_max, sup, t, t);
      b.run(t, 'carga', 'carga inicial', dep, 'LÍMITE APROBADO',
        `Valores iniciales tabla 2.10: alarma <${L.bajo} % o >${L.alto} %; arranque ${L.arranque_min} a ${L.arranque_max} %`);
    }
  }
}

// Acceso a SQLite con tres operaciones; el resto del sistema no ve SQL de conexión.
export class BaseDatos {
  constructor(archivo, ahora) { this.db = abrirBase(archivo, ahora); }
  uno(sql, ...p) { return this.db.prepare(sql).get(...p); }
  todos(sql, ...p) { return this.db.prepare(sql).all(...p); }
  ej(sql, ...p) { return this.db.prepare(sql).run(...p); }
}
