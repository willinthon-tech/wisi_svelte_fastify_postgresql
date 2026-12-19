-- ============================================================================
-- SCRIPT SQL (PostgreSQL): AGREGAR COLUMNA "color" A "valores_cartones"
-- Idempotente: seguro de ejecutar múltiples veces
-- ============================================================================

ALTER TABLE public.valores_cartones
  ADD COLUMN IF NOT EXISTS color VARCHAR(20) DEFAULT '#3b82f6';

UPDATE public.valores_cartones
SET color = '#3b82f6'
WHERE color IS NULL OR TRIM(color) = '';

-- Verificación
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'valores_cartones'
ORDER BY ordinal_position;

