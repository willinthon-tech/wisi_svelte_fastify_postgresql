-- ============================================================================
-- SCRIPT SQL (PostgreSQL): CREAR TABLA "libros_bingo"
-- Estructura espejo de public.libros (100% UUID, FK a salas(uuid))
-- Idempotente: seguro de ejecutar múltiples veces
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.libros_bingo (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  descripcion VARCHAR(255) NOT NULL,
  sala_uuid UUID REFERENCES public.salas(uuid) ON DELETE CASCADE,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS libros_bingo_sala_uuid_idx
  ON public.libros_bingo USING btree (sala_uuid);

-- Verificación de columnas y constraints creados
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'libros_bingo'
ORDER BY ordinal_position;

