-- =========================================================================
-- Índices de rendimiento para Marcajes (public.attlogs)
-- Idempotente y seguro para ejecutar en el VPS PostgreSQL
-- =========================================================================
CREATE INDEX IF NOT EXISTS idx_attlogs_event_time_desc ON public.attlogs (event_time DESC, uuid DESC);
CREATE INDEX IF NOT EXISTS idx_attlogs_dispositivo_uuid ON public.attlogs (dispositivo_uuid);
CREATE INDEX IF NOT EXISTS idx_attlogs_employee_no ON public.attlogs (employee_no);
CREATE INDEX IF NOT EXISTS idx_attlogs_dispositivo_time_desc ON public.attlogs (dispositivo_uuid, event_time DESC, uuid DESC);

