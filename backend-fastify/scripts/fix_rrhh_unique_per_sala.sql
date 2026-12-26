-- =========================================================================
-- Eliminar restricciones/índices UNIQUE globales solo sobre "nombre" en
-- departamentos, areas y cargos (para permitir mismos nombres entre salas,
-- manteniendo la unicidad por sala desde el backend/frontend).
-- Seguro e idempotente para ejecutar en PostgreSQL (pgAdmin / psql).
-- =========================================================================

DO $$
DECLARE
  r RECORD;
BEGIN
  -- 1. Eliminar constraints UNIQUE que abarquen únicamente la columna "nombre"
  FOR r IN
    SELECT
      n.nspname AS schema_name,
      t.relname AS table_name,
      c.conname AS constraint_name
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname IN ('departamentos', 'areas', 'cargos')
      AND c.contype = 'u'
      AND array_length(c.conkey, 1) = 1
      AND EXISTS (
        SELECT 1
        FROM pg_attribute a
        WHERE a.attrelid = t.oid
          AND a.attnum = c.conkey[1]
          AND a.attname = 'nombre'
      )
  LOOP
    RAISE NOTICE 'Eliminando constraint UNIQUE global %.%: %', r.schema_name, r.table_name, r.constraint_name;
    EXECUTE format('ALTER TABLE %I.%I DROP CONSTRAINT IF EXISTS %I;', r.schema_name, r.table_name, r.constraint_name);
  END LOOP;

  -- 2. Eliminar índices UNIQUE sueltos (no ligados a constraint) que solo indexen "nombre"
  FOR r IN
    SELECT
      ns.nspname AS schema_name,
      t.relname AS table_name,
      i.relname AS index_name
    FROM pg_index ix
    JOIN pg_class t ON t.oid = ix.indrelid
    JOIN pg_class i ON i.oid = ix.indexrelid
    JOIN pg_namespace ns ON ns.oid = t.relnamespace
    LEFT JOIN pg_constraint con ON con.conindid = ix.indexrelid
    WHERE ns.nspname = 'public'
      AND t.relname IN ('departamentos', 'areas', 'cargos')
      AND ix.indisunique = true
      AND ix.indisprimary = false
      AND con.oid IS NULL
      AND ix.indnatts = 1
      AND pg_get_indexdef(ix.indexrelid) ~* '\(.*nombre.*\)'
      AND pg_get_indexdef(ix.indexrelid) !~* 'sala_uuid|departamento_uuid|area_uuid'
  LOOP
    RAISE NOTICE 'Eliminando índice UNIQUE global en %.%: %', r.schema_name, r.table_name, r.index_name;
    EXECUTE format('DROP INDEX IF EXISTS %I.%I;', r.schema_name, r.index_name);
  END LOOP;
END $$;

-- 3. (Opcional) Verificar qué constraints e índices UNIQUE quedan activos en las 3 tablas
SELECT
  t.relname AS tabla,
  i.relname AS indice_o_constraint,
  ix.indisprimary AS es_pk,
  ix.indisunique AS es_unique,
  pg_get_indexdef(ix.indexrelid) AS definicion
FROM pg_index ix
JOIN pg_class t ON t.oid = ix.indrelid
JOIN pg_class i ON i.oid = ix.indexrelid
JOIN pg_namespace ns ON ns.oid = t.relnamespace
WHERE ns.nspname = 'public'
  AND t.relname IN ('departamentos', 'areas', 'cargos')
  AND ix.indisunique = true
ORDER BY t.relname, i.relname;

