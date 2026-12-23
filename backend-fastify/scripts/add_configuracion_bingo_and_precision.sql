-- ============================================================================
-- SCRIPT SQL (PostgreSQL): CONFIGURACIÓN GENERAL BINGO + PRECISIÓN DE PRECIOS
--   1) Nueva tabla public.configuracion_bingo (por sala, 100% UUID):
--        - cartones_por_serie   INTEGER NOT NULL DEFAULT 6
--        - decimales_visuales   INTEGER NOT NULL DEFAULT 2
--        - permitir_precio_cero BOOLEAN NOT NULL DEFAULT true
--   2) Ajuste en public.valores_cartones:
--        - valor_real / valor_alka pasan de NUMERIC(14,2) a NUMERIC (sin truncar decimales)
--        - nueva columna modo_precio VARCHAR(20) NOT NULL DEFAULT 'carton' ('carton' | 'serie')
-- 100% Idempotente — ejecutar en el PostgreSQL del VPS antes de usar la vista General / Precios
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.configuracion_bingo (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sala_uuid UUID NOT NULL UNIQUE REFERENCES public.salas(uuid) ON DELETE CASCADE,
  cartones_por_serie INTEGER NOT NULL DEFAULT 6 CHECK (cartones_por_serie >= 1),
  decimales_visuales INTEGER NOT NULL DEFAULT 2 CHECK (decimales_visuales >= 0 AND decimales_visuales <= 6),
  permitir_precio_cero BOOLEAN NOT NULL DEFAULT true,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS configuracion_bingo_sala_uuid_idx
  ON public.configuracion_bingo USING btree (sala_uuid);

-- Permitir guardar TODOS los decimales exactos en valores_cartones (ej. 7 / 6 = 1.1666666666666667)
ALTER TABLE public.valores_cartones
  ALTER COLUMN valor_real TYPE NUMERIC,
  ALTER COLUMN valor_alka TYPE NUMERIC;

ALTER TABLE public.valores_cartones
  ADD COLUMN IF NOT EXISTS modo_precio VARCHAR(20) NOT NULL DEFAULT 'carton';

-- Verificación
SELECT table_name, column_name, data_type, numeric_precision, numeric_scale, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('configuracion_bingo', 'valores_cartones')
ORDER BY table_name, ordinal_position;

