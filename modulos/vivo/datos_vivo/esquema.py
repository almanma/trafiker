"""Esquema de las tres capas. Se adjuntan a una sola conexión SQLite (ATTACH)."""

CRUDO = """
CREATE TABLE IF NOT EXISTS crudo.eventos (
  id           INTEGER PRIMARY KEY,
  sesion_id    TEXT    NOT NULL,
  recibido_en  REAL    NOT NULL,          -- reloj del equipo (epoch)
  proveedor    TEXT    NOT NULL,
  inicio_s     REAL    NOT NULL,
  fin_s        REAL    NOT NULL,
  hablante     TEXT,
  texto        TEXT    NOT NULL,
  final        INTEGER NOT NULL,          -- 0 = versión parcial, 1 = versión final
  carga        TEXT                       -- respuesta original del proveedor (JSON), para auditoría
);
CREATE INDEX IF NOT EXISTS crudo.ix_eventos_sesion ON eventos(sesion_id, id);
CREATE TRIGGER IF NOT EXISTS crudo.crudo_no_se_edita BEFORE UPDATE ON eventos
  BEGIN SELECT RAISE(ABORT, 'capa cruda: no se edita'); END;
CREATE TRIGGER IF NOT EXISTS crudo.crudo_no_se_borra BEFORE DELETE ON eventos
  BEGIN SELECT RAISE(ABORT, 'capa cruda: no se borra'); END;
"""

LIMPIO = """
CREATE TABLE IF NOT EXISTS main.sesiones (
  id          TEXT PRIMARY KEY,
  fuente_tipo TEXT NOT NULL,              -- youtube | tiktok | sistema | reunion | simulada
  url         TEXT,
  titulo      TEXT,
  proveedor   TEXT NOT NULL,
  abierta_en  REAL NOT NULL,
  cerrada_en  REAL,
  estado      TEXT NOT NULL DEFAULT 'en_vivo'   -- en_vivo | cerrada | error
);
CREATE TABLE IF NOT EXISTS main.segmentos (
  id          INTEGER PRIMARY KEY,
  sesion_id   TEXT NOT NULL REFERENCES sesiones(id),
  inicio_s    REAL NOT NULL,
  fin_s       REAL NOT NULL,
  hablante    TEXT,
  texto       TEXT NOT NULL,
  texto_norm  TEXT NOT NULL,              -- sin tildes ni mayúsculas, para buscar
  evento_id   INTEGER NOT NULL,           -- trazabilidad: de qué evento crudo salió
  UNIQUE (sesion_id, inicio_s, hablante)  -- un mismo tramo no entra dos veces
);
CREATE INDEX IF NOT EXISTS main.ix_segmentos_sesion ON segmentos(sesion_id, inicio_s);
"""

FINAL = """
CREATE TABLE IF NOT EXISTS final.vigilancias (
  id         INTEGER PRIMARY KEY,
  cliente    TEXT NOT NULL,
  sesion_id  TEXT NOT NULL,
  palabras   TEXT NOT NULL,               -- JSON: lista de palabras o frases
  brief      TEXT,
  creada_en  REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS final.coincidencias (
  id            INTEGER PRIMARY KEY,
  vigilancia_id INTEGER NOT NULL REFERENCES vigilancias(id),
  segmento_id   INTEGER NOT NULL,
  palabra       TEXT NOT NULL,
  inicio_s      REAL NOT NULL,
  fragmento     TEXT NOT NULL,
  UNIQUE (vigilancia_id, segmento_id, palabra)
);
CREATE TABLE IF NOT EXISTS final.resumenes (
  id            INTEGER PRIMARY KEY,
  vigilancia_id INTEGER NOT NULL REFERENCES vigilancias(id),
  hasta_s       REAL NOT NULL,
  resumen       TEXT NOT NULL,
  temas         TEXT NOT NULL,            -- JSON
  tareas        TEXT NOT NULL,            -- JSON
  metodo        TEXT NOT NULL             -- extractivo-sin-ia | claude-<modelo>
);
CREATE TABLE IF NOT EXISTS final.informes (
  vigilancia_id INTEGER PRIMARY KEY REFERENCES vigilancias(id),
  markdown      TEXT NOT NULL,
  creado_en     REAL NOT NULL
);
"""
