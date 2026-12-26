-- =========================================================================
-- Migración de valores_cartones (Bingo -> Configuración -> Valores):
--   1. Renombra inicio_editable -> cartones_reutilizables (BOOLEAN NOT NULL DEFAULT false)
--   2. Agrega alk0 (BOOLEAN NOT NULL DEFAULT false) y migra datos previos
--      (si valor_alka era 0 y valor_real > 0, marca alk0 = true)
--   3. Elimina columnas obsoletas precio_alka_uuid y valor_alka
--      (cuando alk0 = true el valor Alt + K es 0; cuando alk0 = false toma valor_real)
-- Script idempotente: se puede ejecutar múltiples veces sin error.
-- =========================================================================

DO $$
BEGIN
  -- 1. Renombrar inicio_editable -> cartones_reutilizables si aún existe
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'valores_cartones' AND column_name = 'inicio_editable'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'valores_cartones' AND column_name = 'cartones_reutilizables'
  ) THEN
    ALTER TABLE valores_cartones RENAME COLUMN inicio_editable TO cartones_reutilizables;
  END IF;
END $$;

ALTER TABLE valores_cartones
  ADD COLUMN IF NOT EXISTS cartones_reutilizables BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE valores_cartones
  ADD COLUMN IF NOT EXISTS alk0 BOOLEAN NOT NULL DEFAULT false;

-- 2. Migrar valores existentes de valor_alka -> alk0 antes de eliminar la columna
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'valores_cartones' AND column_name = 'valor_alka'
  ) THEN
    UPDATE valores_cartones
    SET alk0 = true
    WHERE COALESCE(valor_alka, 0) = 0 AND COALESCE(valor_real, 0) > 0;
  END IF;
END $$;

-- 3. Limpiar columnas e índice obsoletos de Alt + K
DROP INDEX IF EXISTS valores_cartones_precio_alka_idx;
ALTER TABLE valores_cartones DROP COLUMN IF EXISTS precio_alka_uuid;
ALTER TABLE valores_cartones DROP COLUMN IF EXISTS valor_alka;
ALTER TABLE valores_cartones DROP COLUMN IF EXISTS inicio_editable;

