-- =========================================================================
-- Agrega/actualiza la columna tipo_bingo en configuracion_bingo (acumulados | reservas)
-- Script idempotente: se puede ejecutar múltiples veces sin error.
-- =========================================================================

ALTER TABLE configuracion_bingo
  ADD COLUMN IF NOT EXISTS tipo_bingo VARCHAR(30) NOT NULL DEFAULT 'acumulados';

-- Migrar cualquier registro previo con 'prima'/'primas'/'reserva' a 'reservas'
UPDATE configuracion_bingo
SET tipo_bingo = 'reservas'
WHERE LOWER(TRIM(tipo_bingo)) IN ('prima', 'primas', 'reserva');

ALTER TABLE configuracion_bingo
  DROP CONSTRAINT IF EXISTS configuracion_bingo_tipo_bingo_chk;

ALTER TABLE configuracion_bingo
  ADD CONSTRAINT configuracion_bingo_tipo_bingo_chk
  CHECK (tipo_bingo IN ('acumulados', 'reservas'));
