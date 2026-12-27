-- =========================================================================
-- Agrega la columna modo_bingo a configuracion_bingo
-- Opciones válidas: '1_linea_bingo' (default), '1_linea_doble_linea_bingo', 'solo_bingo'
-- Script idempotente: se puede ejecutar múltiples veces sin error.
-- =========================================================================

ALTER TABLE configuracion_bingo
  ADD COLUMN IF NOT EXISTS modo_bingo VARCHAR(40) NOT NULL DEFAULT '1_linea_bingo';

ALTER TABLE configuracion_bingo
  DROP CONSTRAINT IF EXISTS configuracion_bingo_modo_bingo_chk;

ALTER TABLE configuracion_bingo
  ADD CONSTRAINT configuracion_bingo_modo_bingo_chk
  CHECK (modo_bingo IN ('1_linea_bingo', '1_linea_doble_linea_bingo', 'solo_bingo'));

