-- =========================================================================
-- Agregar columna fecha_egreso a public.empleados
-- Idempotente y seguro para ejecutar en PostgreSQL (pgAdmin / psql)
-- =========================================================================

ALTER TABLE public.empleados
  ADD COLUMN IF NOT EXISTS fecha_egreso DATE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_empleados_fecha_egreso
  ON public.empleados (fecha_egreso);

