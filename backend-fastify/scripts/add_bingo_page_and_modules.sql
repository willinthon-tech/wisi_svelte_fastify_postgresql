-- ============================================================================
-- SCRIPT SQL (PostgreSQL): CREAR / ACTUALIZAR PÁGINA "BINGO" Y SUS 2 MÓDULOS
--   1) Configuracion  -> /bingo/configuracion
--   2) Operacion      -> /bingo/operacion
-- Permisos asignados (VER, AGREGAR, EDITAR, ELIMINAR) al usuario: willinthon
-- 100% UUID e idempotente (actualiza si ya existían como configuracionbingo / operacionbingo)
-- ============================================================================

DO $$
DECLARE
  v_page_uuid UUID;
  v_mod_config_uuid UUID;
  v_mod_oper_uuid UUID;
  v_user_uuid UUID;
  r_perm RECORD;
BEGIN
  -- 1. Obtener o crear la página "BINGO"
  SELECT uuid INTO v_page_uuid
  FROM paginas
  WHERE UPPER(TRIM(nombre)) = 'BINGO'
  LIMIT 1;

  IF v_page_uuid IS NULL THEN
    v_page_uuid := gen_random_uuid();
    INSERT INTO paginas (uuid, nombre, is_deleted, created_at, updated_at)
    VALUES (v_page_uuid, 'BINGO', false, NOW(), NOW());
    RAISE NOTICE 'Página BINGO creada con UUID: %', v_page_uuid;
  ELSE
    UPDATE paginas
    SET nombre = 'BINGO', is_deleted = false, deleted_at = NULL, updated_at = NOW()
    WHERE uuid = v_page_uuid;
    RAISE NOTICE 'Página BINGO ya existía (UUID: %), asegurada activa.', v_page_uuid;
  END IF;

  -- 2. Obtener o crear módulo 1: Configuracion (/bingo/configuracion)
  SELECT uuid INTO v_mod_config_uuid
  FROM modulos
  WHERE page_uuid = v_page_uuid
    AND (
      LOWER(TRIM(ruta)) IN ('/bingo/configuracion', '/bingo/configuracionbingo')
      OR LOWER(TRIM(nombre)) IN ('configuracion', 'configuración', 'configuracion bingo', 'configuración bingo')
    )
  LIMIT 1;

  IF v_mod_config_uuid IS NULL THEN
    v_mod_config_uuid := gen_random_uuid();
    INSERT INTO modulos (uuid, page_uuid, nombre, ruta, icono, orden, is_deleted, created_at, updated_at)
    VALUES (v_mod_config_uuid, v_page_uuid, 'Configuracion', '/bingo/configuracion', 'settings', 1, false, NOW(), NOW());
    RAISE NOTICE 'Módulo Configuracion creado con UUID: %', v_mod_config_uuid;
  ELSE
    UPDATE modulos
    SET nombre = 'Configuracion',
        ruta = '/bingo/configuracion',
        icono = COALESCE(icono, 'settings'),
        orden = 1,
        is_deleted = false,
        deleted_at = NULL,
        updated_at = NOW()
    WHERE uuid = v_mod_config_uuid;
    RAISE NOTICE 'Módulo Configuracion actualizado (UUID: %).', v_mod_config_uuid;
  END IF;

  -- 3. Obtener o crear módulo 2: Operacion (/bingo/operacion)
  SELECT uuid INTO v_mod_oper_uuid
  FROM modulos
  WHERE page_uuid = v_page_uuid
    AND (
      LOWER(TRIM(ruta)) IN ('/bingo/operacion', '/bingo/operacionbingo')
      OR LOWER(TRIM(nombre)) IN ('operacion', 'operación', 'operacion bingo', 'operación bingo')
    )
  LIMIT 1;

  IF v_mod_oper_uuid IS NULL THEN
    v_mod_oper_uuid := gen_random_uuid();
    INSERT INTO modulos (uuid, page_uuid, nombre, ruta, icono, orden, is_deleted, created_at, updated_at)
    VALUES (v_mod_oper_uuid, v_page_uuid, 'Operacion', '/bingo/operacion', 'confirmation_number', 2, false, NOW(), NOW());
    RAISE NOTICE 'Módulo Operacion creado con UUID: %', v_mod_oper_uuid;
  ELSE
    UPDATE modulos
    SET nombre = 'Operacion',
        ruta = '/bingo/operacion',
        icono = COALESCE(icono, 'confirmation_number'),
        orden = 2,
        is_deleted = false,
        deleted_at = NULL,
        updated_at = NOW()
    WHERE uuid = v_mod_oper_uuid;
    RAISE NOTICE 'Módulo Operacion actualizado (UUID: %).', v_mod_oper_uuid;
  END IF;

  -- 4. Asignar todos los permisos (VER, AGREGAR, EDITAR, ELIMINAR) al usuario willinthon
  SELECT uuid INTO v_user_uuid
  FROM usuarios
  WHERE LOWER(TRIM(usuario)) = 'willinthon'
    AND COALESCE(is_deleted, false) = false
  LIMIT 1;

  IF v_user_uuid IS NOT NULL THEN
    FOR r_perm IN
      SELECT uuid FROM permissions WHERE COALESCE(is_deleted, false) = false
    LOOP
      INSERT INTO user_module_permissions (user_uuid, module_uuid, permission_uuid, is_deleted, created_at, updated_at)
      VALUES
        (v_user_uuid, v_mod_config_uuid, r_perm.uuid, false, NOW(), NOW()),
        (v_user_uuid, v_mod_oper_uuid, r_perm.uuid, false, NOW(), NOW())
      ON CONFLICT DO NOTHING;
    END LOOP;

    UPDATE user_module_permissions
    SET is_deleted = false, deleted_at = NULL, updated_at = NOW()
    WHERE user_uuid = v_user_uuid
      AND module_uuid IN (v_mod_config_uuid, v_mod_oper_uuid);

    RAISE NOTICE 'Permisos completos asignados a willinthon (UUID: %).', v_user_uuid;
  ELSE
    RAISE WARNING 'No se encontró el usuario willinthon para asignar permisos.';
  END IF;
END $$;

-- Verificación rápida de lo creado / actualizado
SELECT
  p.nombre AS pagina,
  m.nombre AS modulo,
  m.ruta,
  m.orden,
  u.usuario,
  STRING_AGG(perm.nombre, ', ' ORDER BY perm.nombre) AS permisos
FROM paginas p
JOIN modulos m ON m.page_uuid = p.uuid
LEFT JOIN user_module_permissions ump
  ON ump.module_uuid = m.uuid AND COALESCE(ump.is_deleted, false) = false
LEFT JOIN usuarios u ON u.uuid = ump.user_uuid
LEFT JOIN permissions perm ON perm.uuid = ump.permission_uuid
WHERE UPPER(TRIM(p.nombre)) = 'BINGO'
GROUP BY p.nombre, m.nombre, m.ruta, m.orden, u.usuario
ORDER BY m.orden ASC;
