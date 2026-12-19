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

CREATE TABLE IF NOT EXISTS public.valores_cartones (
  uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(255) NOT NULL,
  valor_real NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  valor_alka NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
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

-- Verificación de columnas creadas
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('rangos_bingo', 'valores_cartones')
ORDER BY table_name, ordinal_position;

