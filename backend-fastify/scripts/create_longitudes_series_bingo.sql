-- =========================================================================
-- Tabla: longitudes_series_bingo (Bingo -> Configuración -> Longitud de Serie)
-- Guarda por sala el código de serie (AA, AB, ..., AZ) y su longitud (entero >= 0)
-- Script idempotente: se puede ejecutar múltiples veces sin error.
-- =========================================================================

CREATE TABLE IF NOT EXISTS longitudes_series_bingo (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo VARCHAR(20) NOT NULL,
  longitud INTEGER NOT NULL DEFAULT 0 CHECK (longitud >= 0),
  sala_uuid UUID NOT NULL REFERENCES salas(uuid) ON DELETE CASCADE,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS longitudes_series_bingo_sala_uuid_idx
  ON longitudes_series_bingo (sala_uuid);

CREATE UNIQUE INDEX IF NOT EXISTS longitudes_series_bingo_sala_codigo_uq
  ON longitudes_series_bingo (sala_uuid, UPPER(TRIM(codigo)))
  WHERE COALESCE(is_deleted, false) = false;

