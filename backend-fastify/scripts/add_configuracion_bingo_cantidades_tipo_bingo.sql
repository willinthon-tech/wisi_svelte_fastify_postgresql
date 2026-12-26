-- =========================================================================
-- Agrega la columna cantidades_tipo_bingo (JSONB) a configuracion_bingo
-- Guarda cantidad, nombre global y lista ordenada de nombres por posición (1, 2, 3...)
-- Script idempotente: se puede ejecutar múltiples veces sin error.
-- =========================================================================

ALTER TABLE configuracion_bingo
  ADD COLUMN IF NOT EXISTS cantidades_tipo_bingo JSONB NOT NULL DEFAULT '{
    "cantidad": 3,
    "global": "Total Acumulado",
    "items": [
      { "posicion": 1, "nombre": "Acumulado 1" },
      { "posicion": 2, "nombre": "Acumulado 2" },
      { "posicion": 3, "nombre": "Acumulado 3" }
    ]
  }'::jsonb;

