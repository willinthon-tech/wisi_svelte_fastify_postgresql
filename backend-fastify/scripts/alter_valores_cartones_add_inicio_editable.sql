-- ============================================================================
-- SCRIPT SQL (PostgreSQL): AGREGAR COLUMNA inicio_editable A valores_cartones
-- Idempotente (seguro de ejecutar varias veces)
-- ============================================================================

ALTER TABLE public.valores_cartones
  ADD COLUMN IF NOT EXISTS inicio_editable BOOLEAN NOT NULL DEFAULT false;

-- Verificación
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'valores_cartones'
  AND column_name = 'inicio_editable';

