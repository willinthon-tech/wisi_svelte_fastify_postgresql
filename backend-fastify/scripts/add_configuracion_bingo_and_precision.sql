-- ============================================================================
-- SCRIPT SQL (PostgreSQL): CONFIGURACIÓN BINGO + PRECIOS BINGO + PRECISIÓN EXACTA
--   1) public.configuracion_bingo (por sala, 100% UUID):
--        - cartones_por_serie   INTEGER NOT NULL DEFAULT 6
--        - decimales_visuales   INTEGER NOT NULL DEFAULT 2
--        - permitir_precio_cero BOOLEAN NOT NULL DEFAULT true
--   2) public.precios_bingo (por sala, 100% UUID):
--        - precio      NUMERIC NOT NULL DEFAULT 0 (guarda TODOS los decimales exactos)
--        - modo_precio VARCHAR(20) NOT NULL DEFAULT 'carton' ('carton' | 'serie')
--   3) public.valores_cartones:
--        - valor_real / valor_alka pasan de NUMERIC(14,2) a NUMERIC (precisión completa)
--        - precio_real_uuid / precio_alka_uuid FK -> public.precios_bingo(uuid)
-- 100% Idempotente — ejecutar en el PostgreSQL del VPS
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

CREATE TABLE IF NOT EXISTS public.precios_bingo (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  precio NUMERIC NOT NULL DEFAULT 0,
  modo_precio VARCHAR(20) NOT NULL DEFAULT 'carton',
  sala_uuid UUID NOT NULL REFERENCES public.salas(uuid) ON DELETE CASCADE,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS precios_bingo_sala_uuid_idx
  ON public.precios_bingo USING btree (sala_uuid);

-- Permitir guardar TODOS los decimales exactos en valores_cartones y enlazar a precios_bingo
ALTER TABLE public.valores_cartones
  ALTER COLUMN valor_real TYPE NUMERIC,
  ALTER COLUMN valor_alka TYPE NUMERIC;

ALTER TABLE public.valores_cartones
  ADD COLUMN IF NOT EXISTS precio_real_uuid UUID REFERENCES public.precios_bingo(uuid) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS precio_alka_uuid UUID REFERENCES public.precios_bingo(uuid) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS valores_cartones_precio_real_idx
  ON public.valores_cartones USING btree (precio_real_uuid);

CREATE INDEX IF NOT EXISTS valores_cartones_precio_alka_idx
  ON public.valores_cartones USING btree (precio_alka_uuid);

-- Verificación
SELECT table_name, column_name, data_type, numeric_precision, numeric_scale, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('configuracion_bingo', 'precios_bingo', 'valores_cartones')
ORDER BY table_name, ordinal_position;
