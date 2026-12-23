-- ============================================================================
-- SCRIPT SQL (PostgreSQL): CREAR TABLAS DE CONFIGURACIÓN BINGO
--   1) public.rangos_bingo      (uuid, nombre, sala_uuid)
--   2) public.valores_cartones  (uuid, nombre, valor_real, valor_alka, sala_uuid)
-- 100% UUID, FK a public.salas(uuid), idempotente
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rangos_bingo (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(255) NOT NULL,
  sala_uuid UUID NOT NULL REFERENCES public.salas(uuid) ON DELETE CASCADE,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS rangos_bingo_sala_uuid_idx
  ON public.rangos_bingo USING btree (sala_uuid);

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

CREATE TABLE IF NOT EXISTS public.valores_cartones (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(255) NOT NULL,
  valor_real NUMERIC NOT NULL DEFAULT 0,
  valor_alka NUMERIC NOT NULL DEFAULT 0,
  precio_real_uuid UUID REFERENCES public.precios_bingo(uuid) ON DELETE SET NULL,
  precio_alka_uuid UUID REFERENCES public.precios_bingo(uuid) ON DELETE SET NULL,
  color VARCHAR(20) DEFAULT '#3b82f6',
  inicio_editable BOOLEAN NOT NULL DEFAULT false,
  sala_uuid UUID NOT NULL REFERENCES public.salas(uuid) ON DELETE CASCADE,
  active INTEGER DEFAULT 1,
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS valores_cartones_sala_uuid_idx
  ON public.valores_cartones USING btree (sala_uuid);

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

-- Verificación de columnas creadas
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('rangos_bingo', 'precios_bingo', 'valores_cartones', 'configuracion_bingo')
ORDER BY table_name, ordinal_position;

