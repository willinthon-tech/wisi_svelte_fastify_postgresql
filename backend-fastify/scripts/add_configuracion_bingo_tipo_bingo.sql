-- =========================================================================
-- Agrega/actualiza la columna tipo_bingo en configuracion_bingo (acumulados | reserva)
-- Script idempotente: se puede ejecutar múltiples veces sin error.
-- =========================================================================

ALTER TABLE configuracion_bingo
  ADD COLUMN IF NOT EXISTS tipo_bingo VARCHAR(30) NOT NULL DEFAULT 'acumulados';

-- Migrar cualquier registro previo con 'primas' a 'reserva'
UPDATE configuracion_bingo
SET tipo_bingo = 'reserva'
WHERE LOWER(TRIM(tipo_bingo)) IN ('prima', 'primas', 'reservas');

ALTER TABLE configuracion_bingo
  DROP CONSTRAINT IF EXISTS configuracion_bingo_tipo_bingo_chk;

ALTER TABLE configuracion_bingo
  ADD CONSTRAINT configuracion_bingo_tipo_bingo_chk
  CHECK (tipo_bingo IN ('acumulados', 'reserva'));
