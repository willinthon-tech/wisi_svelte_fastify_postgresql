-- ============================================================================
-- SCRIPT SQL (PostgreSQL): AGREGAR COLUMNA "valor_carton_uuid" A "sube_y_baja_libro_bingo"
-- Idempotente: seguro de ejecutar sobre tablas existentes
-- ============================================================================

ALTER TABLE public.sube_y_baja_libro_bingo
  ADD COLUMN IF NOT EXISTS valor_carton_uuid UUID REFERENCES public.valores_cartones(uuid) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_valor_idx
  ON public.sube_y_baja_libro_bingo USING btree (valor_carton_uuid);

-- Verificación
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'sube_y_baja_libro_bingo'
ORDER BY ordinal_position;

