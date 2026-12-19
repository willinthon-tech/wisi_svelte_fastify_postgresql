-- ============================================================================
-- SCRIPT SQL (PostgreSQL): CREAR TABLA "sube_y_baja_libro_bingo"
-- Registros de Sube y Baja asociados a cada libro de bingo (libros_bingo)
-- Campos: inicio, fin, cierre_inicio, cierre_fin, libro_bingo_uuid, rango_bingo_uuid
-- 100% UUID e idempotente
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sube_y_baja_libro_bingo (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  libro_bingo_uuid UUID NOT NULL REFERENCES public.libros_bingo(uuid) ON DELETE CASCADE,
  rango_bingo_uuid UUID REFERENCES public.rangos_bingo(uuid) ON DELETE SET NULL,
  valor_carton_uuid UUID REFERENCES public.valores_cartones(uuid) ON DELETE SET NULL,
  inicio INTEGER NOT NULL,
  fin INTEGER NOT NULL,
  cierre_inicio INTEGER DEFAULT NULL,
  cierre_fin INTEGER DEFAULT NULL,
  orden INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_sube_y_baja_inicio_le_fin CHECK (inicio <= fin),
  CONSTRAINT chk_sube_y_baja_cierre_le_fin CHECK (
    cierre_inicio IS NULL OR cierre_fin IS NULL OR cierre_inicio <= cierre_fin
  )
);

CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_libro_idx
  ON public.sube_y_baja_libro_bingo USING btree (libro_bingo_uuid);

CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_rango_idx
  ON public.sube_y_baja_libro_bingo USING btree (rango_bingo_uuid);

CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_valor_idx
  ON public.sube_y_baja_libro_bingo USING btree (valor_carton_uuid);

-- Verificación de columnas creadas
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'sube_y_baja_libro_bingo'
ORDER BY ordinal_position;

