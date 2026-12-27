import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const PGHOST = process.env.PGHOST;
const PGPORT = process.env.PGPORT ? Number(process.env.PGPORT) : 5432;
const PGDATABASE = process.env.PGDATABASE;
const PGUSER = process.env.PGUSER;
const PGPASSWORD = process.env.PGPASSWORD;

export let sql = null;
export let isPgConnected = false;
let lastDbError = null;
let reconnectTimer = null;
let isInitializingDb = false;

function scheduleDbReconnect(delayMs = 5000) {
  if (reconnectTimer || isPgConnected) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!isPgConnected) {
      console.log(`\x1b[33m[POSTGRESQL]\x1b[0m Reintentando conexión automática a PostgreSQL (${PGHOST}:${PGPORT}/${PGDATABASE})...`);
      initDb();
    }
  }, delayMs);
}

// Fallback in-memory storage Proxy para retrocompatibilidad con modelos existentes
export const inMemoryData = new Proxy({}, {
  get: (target, prop) => {
    if (!target[prop]) target[prop] = [];
    return target[prop];
  },
  set: (target, prop, value) => {
    target[prop] = value;
    return true;
  }
});

export async function initDb() {
  if (isInitializingDb || isPgConnected) return;
  isInitializingDb = true;
  try {
    if (!PGHOST || !PGDATABASE || !PGUSER) {
      throw new Error('Variables de conexión a PostgreSQL (PGHOST, PGDATABASE, PGUSER) no están configuradas en .env');
    }

    if (sql) {
      try { await sql.end({ timeout: 2 }); } catch (_) {}
      sql = null;
    }

    sql = postgres({
      host: PGHOST,
      port: PGPORT,
      database: PGDATABASE,
      username: PGUSER,
      password: PGPASSWORD,
      connect_timeout: 15,
      max_lifetime: 600, // 10 minutos de vida útil máxima para reciclar conexiones
      idle_timeout: 10,  // Cierra conexiones inactivas suavemente
      max: Number(process.env.PGMAX_CONNECTIONS) || 25, // Soporta ráfagas concurrentes de clientes sin saturar PostgreSQL
      onnotice: () => { },
      parameters: {
        timezone: 'UTC'
      }
    });

    // Fijar zona horaria UTC y verificar conexión activa
    await sql`SET TIME ZONE 'UTC';`;
    await sql`SELECT 1;`;

    // Garantizar existencia de tabla de reportes compartibles de máquinas
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS maquinas_reportes (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          subtipo VARCHAR(50) DEFAULT 'simple',
          filtros JSONB NOT NULL DEFAULT '{}'::jsonb,
          filtros_hash VARCHAR(64) NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_maquinas_reportes_hash ON maquinas_reportes (filtros_hash);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_maquinas_reportes_uuid ON maquinas_reportes (uuid);`;
    } catch (eMaqRep) {
      console.warn('Advertencia migrando maquinas_reportes:', eMaqRep.message);
    }

    // Garantizar tablas y columnas de auditoría CECOM IA
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS cecom_ia_eventos (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          sala_uuid UUID NOT NULL,
          mesa_uuid UUID NOT NULL,
          camara_uuid UUID,
          juego_nombre VARCHAR(100),
          tipo_evento VARCHAR(50) NOT NULL,
          descripcion TEXT NOT NULL,
          foto TEXT DEFAULT NULL,
          metadata JSONB DEFAULT '{}',
          es_novedad BOOLEAN NOT NULL DEFAULT false,
          nivel_alerta VARCHAR(20) NOT NULL DEFAULT 'INFO',
          atendido BOOLEAN NOT NULL DEFAULT false,
          atendido_por VARCHAR(150),
          active INT NOT NULL DEFAULT 1,
          is_deleted BOOLEAN NOT NULL DEFAULT false,
          deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
      `;
      await sql`ALTER TABLE cecom_ia_eventos ADD COLUMN IF NOT EXISTS foto TEXT DEFAULT NULL;`;
      await sql`ALTER TABLE cecom_ia_eventos ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';`;
    } catch (eMig) {
      console.warn('Advertencia migrando cecom_ia_eventos:', eMig.message);
    }

    // Garantizar tablas para Sesiones y Mesas del Scoreboard de Baccarat (Estándar WISI: UUID PRIMARY KEY)
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS record_libro_score_baccarat (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          sala_uuid VARCHAR(100) NOT NULL,
          fecha VARCHAR(50) NOT NULL,
          estado VARCHAR(20) DEFAULT 'abierta',
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_record_baccarat_sala_uuid ON record_libro_score_baccarat (sala_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_record_baccarat_fecha ON record_libro_score_baccarat (fecha);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_record_baccarat_uuid ON record_libro_score_baccarat (uuid);`;

      await sql`
        CREATE TABLE IF NOT EXISTS record_libro_score_baccarat_mesa (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          record_libro_score_baccarat_uuid UUID,
          mesa_uuid VARCHAR(100),
          shoe_number INTEGER DEFAULT 1,
          tie_mode VARCHAR(20) DEFAULT 'slash',
          history JSONB NOT NULL DEFAULT '[]'::jsonb,
          shoes JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `;

      // Migraciones seguras para migrar tablas previas hacia UUID PRIMARY KEY y estandarización a UUIDs
      try {
        await sql`ALTER TABLE record_libro_score_baccarat ADD COLUMN IF NOT EXISTS uuid UUID DEFAULT gen_random_uuid();`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa ADD COLUMN IF NOT EXISTS uuid UUID DEFAULT gen_random_uuid();`;
        await sql`UPDATE record_libro_score_baccarat SET uuid = gen_random_uuid() WHERE uuid IS NULL;`;
        await sql`UPDATE record_libro_score_baccarat_mesa SET uuid = gen_random_uuid() WHERE uuid IS NULL;`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa DROP CONSTRAINT IF EXISTS record_libro_score_baccarat_mesa_pkey CASCADE;`;
        await sql`ALTER TABLE record_libro_score_baccarat DROP CONSTRAINT IF EXISTS record_libro_score_baccarat_pkey CASCADE;`;
        await sql`ALTER TABLE record_libro_score_baccarat DROP COLUMN IF EXISTS id CASCADE;`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa DROP COLUMN IF EXISTS id CASCADE;`;
        await sql`
          DO $$
          BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'record_libro_score_baccarat_pkey') THEN
              ALTER TABLE record_libro_score_baccarat ADD PRIMARY KEY (uuid);
            END IF;
            IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'record_libro_score_baccarat_mesa_pkey') THEN
              ALTER TABLE record_libro_score_baccarat_mesa ADD PRIMARY KEY (uuid);
            END IF;
          END $$;
        `;

        // Estandarizar sala_uuid y eliminar sala_id
        await sql`ALTER TABLE record_libro_score_baccarat ADD COLUMN IF NOT EXISTS sala_uuid VARCHAR(100);`;
        await sql`
          DO $$
          BEGIN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'record_libro_score_baccarat' AND column_name = 'sala_id') THEN
              UPDATE record_libro_score_baccarat SET sala_uuid = sala_id WHERE sala_uuid IS NULL;
              ALTER TABLE record_libro_score_baccarat DROP COLUMN IF EXISTS sala_id CASCADE;
            END IF;
          END $$;
        `;

        // Estandarizar record_libro_score_baccarat_uuid y mesa_uuid
        await sql`ALTER TABLE record_libro_score_baccarat_mesa ADD COLUMN IF NOT EXISTS record_libro_score_baccarat_uuid UUID;`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa ADD COLUMN IF NOT EXISTS mesa_uuid VARCHAR(100);`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa ADD COLUMN IF NOT EXISTS shoes JSONB NOT NULL DEFAULT '[]'::jsonb;`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;`;

        await sql`
          DO $$
          BEGIN
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'record_libro_score_baccarat_mesa' AND column_name = 'session_uuid') THEN
              UPDATE record_libro_score_baccarat_mesa
              SET record_libro_score_baccarat_uuid = session_uuid::uuid
              WHERE record_libro_score_baccarat_uuid IS NULL 
                AND session_uuid ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
            END IF;
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'record_libro_score_baccarat_mesa' AND column_name = 'session_id') THEN
              UPDATE record_libro_score_baccarat_mesa
              SET record_libro_score_baccarat_uuid = session_id::uuid
              WHERE record_libro_score_baccarat_uuid IS NULL 
                AND session_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
            END IF;
            IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'record_libro_score_baccarat_mesa' AND column_name = 'mesa_id') THEN
              UPDATE record_libro_score_baccarat_mesa
              SET mesa_uuid = mesa_id
              WHERE mesa_uuid IS NULL;
            END IF;

            -- Eliminar columnas obsoletas
            ALTER TABLE record_libro_score_baccarat_mesa DROP COLUMN IF EXISTS session_id CASCADE;
            ALTER TABLE record_libro_score_baccarat_mesa DROP COLUMN IF EXISTS session_uuid CASCADE;
            ALTER TABLE record_libro_score_baccarat_mesa DROP COLUMN IF EXISTS mesa_id CASCADE;
          END $$;
        `;

        await sql`ALTER TABLE record_libro_score_baccarat_mesa DROP CONSTRAINT IF EXISTS uq_baccarat_mesa_session CASCADE;`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa DROP CONSTRAINT IF EXISTS uq_baccarat_mesa_uuid CASCADE;`;
        await sql`ALTER TABLE record_libro_score_baccarat_mesa ADD CONSTRAINT uq_baccarat_mesa_uuid UNIQUE (record_libro_score_baccarat_uuid, mesa_uuid);`;
      } catch (eAlt) {
        // Ignorar si ya fueron alteradas
      }
      await sql`CREATE INDEX IF NOT EXISTS idx_record_baccarat_m_sess_uuid ON record_libro_score_baccarat_mesa (record_libro_score_baccarat_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_record_baccarat_m_mesa_uuid ON record_libro_score_baccarat_mesa (mesa_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_record_baccarat_m_uuid ON record_libro_score_baccarat_mesa (uuid);`;
    } catch (eBacc) {
      console.warn('Advertencia migrando tablas baccarat:', eBacc.message);
    }

    // Garantizar columnas de notificaciones y ruta por defecto en usuarios
    try {
      await sql`ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS recibe_notificaciones BOOLEAN DEFAULT true;`;
      await sql`ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS ruta_defecto VARCHAR(255) DEFAULT '/dashboard';`;
      await sql`UPDATE usuarios SET recibe_notificaciones = true WHERE recibe_notificaciones IS NULL;`;
      await sql`UPDATE usuarios SET ruta_defecto = '/dashboard' WHERE ruta_defecto IS NULL OR TRIM(ruta_defecto) = '';`;
    } catch (eUserCol) {
      console.warn('Advertencia migrando columnas de usuarios:', eUserCol.message);
    }

    // Garantizar columna multisalas, fichas y active en salas
    try {
      await sql`ALTER TABLE salas ADD COLUMN IF NOT EXISTS multisalas JSONB DEFAULT '[]'::jsonb;`;
      await sql`UPDATE salas SET multisalas = '[]'::jsonb WHERE multisalas IS NULL;`;
      await sql`ALTER TABLE salas ADD COLUMN IF NOT EXISTS fichas JSONB DEFAULT '[]'::jsonb;`;
      await sql`UPDATE salas SET fichas = '[]'::jsonb WHERE fichas IS NULL;`;
      await sql`ALTER TABLE salas ADD COLUMN IF NOT EXISTS active INT DEFAULT 1;`;
      await sql`UPDATE salas SET active = 1 WHERE active IS NULL;`;
    } catch (eSalasCol) {
      console.warn('Advertencia migrando columnas en salas:', eSalasCol.message);
    }

    // Garantizar columna banca en mesas
    try {
      await sql`ALTER TABLE mesas ADD COLUMN IF NOT EXISTS banca JSONB DEFAULT '[]'::jsonb;`;
      await sql`UPDATE mesas SET banca = '[]'::jsonb WHERE banca IS NULL;`;
    } catch (eMesasCol) {
      console.warn('Advertencia migrando columna banca en mesas:', eMesasCol.message);
    }

    // Garantizar tablas y columna multisala_uuid en todas las tablas del módulo Libro
    try {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS libro_conteo_maquinas (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          libro_uuid UUID NOT NULL,
          multisala_uuid UUID,
          maquina_uuid UUID NOT NULL,
          denominacion_100 INT DEFAULT 0,
          denominacion_50 INT DEFAULT 0,
          denominacion_20 INT DEFAULT 0,
          denominacion_10 INT DEFAULT 0,
          denominacion_5 INT DEFAULT 0,
          denominacion_1 INT DEFAULT 0,
          total NUMERIC(14, 2) DEFAULT 0.00,
          is_deleted BOOLEAN DEFAULT FALSE,
          deleted_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_libro_conteo_maquinas_libro ON libro_conteo_maquinas (libro_uuid);
        CREATE INDEX IF NOT EXISTS idx_libro_conteo_maquinas_maquina ON libro_conteo_maquinas (maquina_uuid);
        CREATE INDEX IF NOT EXISTS idx_libro_conteo_maquinas_multisala ON libro_conteo_maquinas (multisala_uuid);

        CREATE TABLE IF NOT EXISTS libro_arqueo_fichas (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          libro_uuid UUID NOT NULL,
          multisala_uuid UUID,
          mesa_uuid UUID NOT NULL,
          tipo VARCHAR(20) NOT NULL DEFAULT 'apertura',
          fichas JSONB NOT NULL DEFAULT '[]'::jsonb,
          rellenos_devoluciones JSONB NOT NULL DEFAULT '[]'::jsonb,
          total NUMERIC(14, 2) DEFAULT 0.00,
          observaciones TEXT,
          is_deleted BOOLEAN DEFAULT FALSE,
          deleted_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_libro_arqueo_fichas_libro ON libro_arqueo_fichas (libro_uuid);
        CREATE INDEX IF NOT EXISTS idx_libro_arqueo_fichas_mesa ON libro_arqueo_fichas (mesa_uuid);
        CREATE INDEX IF NOT EXISTS idx_libro_arqueo_fichas_multisala ON libro_arqueo_fichas (multisala_uuid);
        CREATE INDEX IF NOT EXISTS idx_libro_arqueo_fichas_tipo ON libro_arqueo_fichas (tipo);
      `);

      const libroTables = [
        'libro_datos',
        'libro_drop_mesas',
        'libro_control_llaves',
        'libro_incidencias_generales',
        'libro_control_clientes',
        'libro_aportes',
        'libro_novedades_mesas',
        'libro_reporte',
        'libro_conteo_maquinas',
        'libro_arqueo_fichas'
      ];
      for (const t of libroTables) {
        await sql.unsafe(`ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS multisala_uuid UUID;`);
      }
      await sql.unsafe(`ALTER TABLE libro_control_clientes DROP COLUMN IF EXISTS caja;`);
      await sql.unsafe(`ALTER TABLE libro_aportes ADD COLUMN IF NOT EXISTS hora VARCHAR(20);`);
      await sql.unsafe(`ALTER TABLE libro_aportes ADD COLUMN IF NOT EXISTS operador VARCHAR(150);`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS rellenos_devoluciones JSONB DEFAULT '[]'::jsonb;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS hora_apertura VARCHAR(10);`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS empleado_apertura_uuid UUID;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS empleado_apertura_nombre VARCHAR(255);`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS hora_cierre VARCHAR(10);`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS empleado_cierre_uuid UUID;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS empleado_cierre_nombre VARCHAR(255);`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS fichas_cierre JSONB DEFAULT '[]'::jsonb;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS total_apertura NUMERIC(14, 2) DEFAULT 0.00;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS total_cierre NUMERIC(14, 2) DEFAULT 0.00;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS diferencia NUMERIC(14, 2) DEFAULT 0.00;`);
      await sql.unsafe(`ALTER TABLE libro_arqueo_fichas ADD COLUMN IF NOT EXISTS nota TEXT;`);
      await sql.unsafe(`ALTER TABLE libro_datos DROP CONSTRAINT IF EXISTS libro_datos_libro_uuid_key;`);
      await sql.unsafe(`DROP INDEX IF EXISTS libro_datos_libro_uuid_key;`);
    } catch (eLibroCol) {
      console.warn('Advertencia migrando multisala_uuid en tablas de libro:', eLibroCol.message);
    }

    // Garantizar que fk_maquinas_juego_uuid referencie a juegos_maquinas(uuid) y NO a juegos(uuid)
    try {
      await sql.unsafe(`
        DO $$
        DECLARE
          v_ref_table text;
        BEGIN
          SELECT ccu.table_name INTO v_ref_table
          FROM information_schema.table_constraints tc
          JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
          WHERE tc.constraint_name = 'fk_maquinas_juego_uuid' AND tc.table_name = 'maquinas'
          LIMIT 1;

          IF v_ref_table IS NOT NULL AND v_ref_table != 'juegos_maquinas' THEN
            ALTER TABLE maquinas DROP CONSTRAINT fk_maquinas_juego_uuid;
            v_ref_table := NULL;
          END IF;

          IF v_ref_table IS NULL THEN
            UPDATE maquinas SET juego_uuid = NULL 
            WHERE juego_uuid IS NOT NULL AND juego_uuid NOT IN (SELECT uuid FROM juegos_maquinas);

            ALTER TABLE maquinas DROP CONSTRAINT IF EXISTS fk_maquinas_juego_uuid;

            ALTER TABLE maquinas ADD CONSTRAINT fk_maquinas_juego_uuid 
              FOREIGN KEY (juego_uuid) REFERENCES juegos_maquinas(uuid) ON DELETE SET NULL;
          END IF;
        EXCEPTION WHEN OTHERS THEN
          NULL;
        END $$;
      `);
    } catch (eFkMaq) {
      console.warn('Advertencia verificando fk_maquinas_juego_uuid en initDb:', eFkMaq.message);
    }

    // Garantizar columna tipo_operaciones en whatsapp_group_mappings ('todo', 'control_clientes', 'aportes_maquinas')
    try {
      await sql.unsafe(`ALTER TABLE whatsapp_group_mappings ADD COLUMN IF NOT EXISTS tipo_operaciones VARCHAR(50) DEFAULT 'todo';`);
    } catch (eWaCol) {
      console.warn('Advertencia migrando tipo_operaciones en whatsapp_group_mappings:', eWaCol.message);
    }

    // Sanear nombres de clientes con prefijos "De " / "Del " residuales de WhatsApp y corregir clientes inválidos ('a')
    try {
      await sql.unsafe(`
        DO $$
        DECLARE
          r RECORD;
          v_clean_nombre TEXT;
          v_target_uuid UUID;
          v_real_cliente TEXT;
        BEGIN
          -- 1. Arreglar registros en libro_control_clientes que apuntaban a clientes inválidos de 1 letra (ej: 'a')
          FOR r IN 
            SELECT lcc.uuid as lcc_uuid, lcc.cliente_uuid, c.nombre as cliente_nombre, wl.parsed_data->>'cliente' as parsed_cliente
            FROM libro_control_clientes lcc
            JOIN clientes c ON lcc.cliente_uuid = c.uuid
            LEFT JOIN whatsapp_logs wl ON wl.inserted_record_uuid = lcc.uuid
            WHERE (LENGTH(TRIM(c.nombre)) < 2 OR LOWER(TRIM(c.nombre)) IN ('a', 'de', 'del', 'el', 'la', 'c', 'p', 'd'))
          LOOP
            v_real_cliente := TRIM(COALESCE(r.parsed_cliente, ''));
            IF LENGTH(v_real_cliente) >= 2 AND LOWER(v_real_cliente) NOT IN ('a', 'general') THEN
              SELECT uuid INTO v_target_uuid FROM clientes WHERE LOWER(TRIM(nombre)) = LOWER(v_real_cliente) AND COALESCE(is_deleted, false) = false LIMIT 1;
              IF v_target_uuid IS NULL THEN
                INSERT INTO clientes (nombre) VALUES (v_real_cliente) RETURNING uuid INTO v_target_uuid;
              END IF;
              UPDATE libro_control_clientes SET cliente_uuid = v_target_uuid WHERE uuid = r.lcc_uuid;
            END IF;
          END LOOP;

          -- 2. Desactivar clientes de 1 letra o preposiciones sueltas
          UPDATE clientes 
          SET is_deleted = true, deleted_at = NOW(), nombre = nombre || ' (inválido)'
          WHERE (LENGTH(TRIM(nombre)) < 2 OR LOWER(TRIM(nombre)) IN ('a', 'de', 'del', 'el', 'la', 'c', 'p', 'd'))
            AND COALESCE(is_deleted, false) = false;

          -- 3. Sanear prefijos "De " / "Del " en clientes válidos
          FOR r IN 
            SELECT uuid, nombre, sala_uuid 
            FROM clientes 
            WHERE nombre ~* '^(?:de\\s+|del\\s+)+' 
              AND COALESCE(is_deleted, false) = false
          LOOP
            v_clean_nombre := TRIM(REGEXP_REPLACE(r.nombre, '^(?:de\\s+|del\\s+)+', '', 'i'));
            IF length(v_clean_nombre) >= 2 THEN
              SELECT uuid INTO v_target_uuid
              FROM clientes
              WHERE LOWER(TRIM(nombre)) = LOWER(v_clean_nombre)
                AND (sala_uuid = r.sala_uuid OR (sala_uuid IS NULL AND r.sala_uuid IS NULL))
                AND COALESCE(is_deleted, false) = false
                AND uuid != r.uuid
              LIMIT 1;

              IF v_target_uuid IS NOT NULL THEN
                UPDATE libro_control_clientes 
                SET cliente_uuid = v_target_uuid 
                WHERE cliente_uuid = r.uuid;

                UPDATE clientes 
                SET is_deleted = true, deleted_at = NOW(), nombre = v_clean_nombre || ' (duplicado fusionado)' 
                WHERE uuid = r.uuid;
              ELSE
                UPDATE clientes 
                SET nombre = v_clean_nombre 
                WHERE uuid = r.uuid;
              END IF;
            END IF;
          END LOOP;
        END $$;
      `);
    } catch (eSanear) {
      console.warn('Advertencia saneando nombres de clientes en initDb:', eSanear.message);
    }

    // Garantizar tabla libros_bingo (BINGO: Operacion) espejo de libros
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS libros_bingo (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          descripcion VARCHAR(255) NOT NULL,
          sala_uuid UUID REFERENCES salas(uuid) ON DELETE CASCADE,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`CREATE INDEX IF NOT EXISTS libros_bingo_sala_uuid_idx ON libros_bingo (sala_uuid);`;

      await sql`
        CREATE TABLE IF NOT EXISTS rangos_bingo (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          nombre VARCHAR(255) NOT NULL,
          sala_uuid UUID NOT NULL REFERENCES salas(uuid) ON DELETE CASCADE,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`CREATE INDEX IF NOT EXISTS rangos_bingo_sala_uuid_idx ON rangos_bingo (sala_uuid);`;

      await sql`
        CREATE TABLE IF NOT EXISTS precios_bingo (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          precio NUMERIC NOT NULL DEFAULT 0,
          modo_precio VARCHAR(20) NOT NULL DEFAULT 'carton',
          sala_uuid UUID NOT NULL REFERENCES salas(uuid) ON DELETE CASCADE,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`CREATE INDEX IF NOT EXISTS precios_bingo_sala_uuid_idx ON precios_bingo (sala_uuid);`;

      await sql`
        CREATE TABLE IF NOT EXISTS valores_cartones (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          nombre VARCHAR(255) NOT NULL,
          valor_real NUMERIC NOT NULL DEFAULT 0,
          precio_real_uuid UUID REFERENCES precios_bingo(uuid) ON DELETE SET NULL,
          alk0 BOOLEAN NOT NULL DEFAULT false,
          color VARCHAR(20) DEFAULT '#3b82f6',
          cartones_reutilizables BOOLEAN NOT NULL DEFAULT false,
          sala_uuid UUID NOT NULL REFERENCES salas(uuid) ON DELETE CASCADE,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'valores_cartones' AND column_name = 'inicio_editable'
          ) AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'valores_cartones' AND column_name = 'cartones_reutilizables'
          ) THEN
            ALTER TABLE valores_cartones RENAME COLUMN inicio_editable TO cartones_reutilizables;
          END IF;
        END $$;
      `;
      await sql`ALTER TABLE valores_cartones ADD COLUMN IF NOT EXISTS color VARCHAR(20) DEFAULT '#3b82f6';`;
      await sql`ALTER TABLE valores_cartones ADD COLUMN IF NOT EXISTS cartones_reutilizables BOOLEAN NOT NULL DEFAULT false;`;
      await sql`ALTER TABLE valores_cartones ADD COLUMN IF NOT EXISTS alk0 BOOLEAN NOT NULL DEFAULT false;`;
      await sql`ALTER TABLE valores_cartones ADD COLUMN IF NOT EXISTS precio_real_uuid UUID REFERENCES precios_bingo(uuid) ON DELETE SET NULL;`;
      await sql`ALTER TABLE valores_cartones ALTER COLUMN valor_real TYPE NUMERIC;`;
      await sql`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'valores_cartones' AND column_name = 'valor_alka'
          ) THEN
            UPDATE valores_cartones
            SET alk0 = true
            WHERE COALESCE(valor_alka, 0) = 0 AND COALESCE(valor_real, 0) > 0;
          END IF;
        END $$;
      `;
      await sql`DROP INDEX IF EXISTS valores_cartones_precio_alka_idx;`;
      await sql`ALTER TABLE valores_cartones DROP COLUMN IF EXISTS precio_alka_uuid;`;
      await sql`ALTER TABLE valores_cartones DROP COLUMN IF EXISTS valor_alka;`;
      await sql`ALTER TABLE valores_cartones DROP COLUMN IF EXISTS inicio_editable;`;
      await sql`CREATE INDEX IF NOT EXISTS valores_cartones_sala_uuid_idx ON valores_cartones (sala_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS valores_cartones_precio_real_idx ON valores_cartones (precio_real_uuid);`;

      await sql`
        CREATE TABLE IF NOT EXISTS configuracion_bingo (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          sala_uuid UUID NOT NULL UNIQUE REFERENCES salas(uuid) ON DELETE CASCADE,
          tipo_bingo VARCHAR(30) NOT NULL DEFAULT 'acumulados',
          cantidades_tipo_bingo JSONB NOT NULL DEFAULT '{"cantidad":3,"global":"Total Acumulado","items":[{"posicion":1,"nombre":"Acumulado 1"},{"posicion":2,"nombre":"Acumulado 2"},{"posicion":3,"nombre":"Acumulado 3"}]}'::jsonb,
          modo_bingo VARCHAR(40) NOT NULL DEFAULT '1_linea_bingo',
          cartones_por_serie INTEGER NOT NULL DEFAULT 6 CHECK (cartones_por_serie >= 1),
          decimales_visuales INTEGER NOT NULL DEFAULT 2 CHECK (decimales_visuales >= 0 AND decimales_visuales <= 6),
          permitir_precio_cero BOOLEAN NOT NULL DEFAULT true,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`ALTER TABLE configuracion_bingo ADD COLUMN IF NOT EXISTS tipo_bingo VARCHAR(30) NOT NULL DEFAULT 'acumulados';`;
      await sql`UPDATE configuracion_bingo SET tipo_bingo = 'reservas' WHERE LOWER(TRIM(tipo_bingo)) IN ('prima', 'primas', 'reserva');`;
      await sql`ALTER TABLE configuracion_bingo DROP CONSTRAINT IF EXISTS configuracion_bingo_tipo_bingo_chk;`;
      await sql`ALTER TABLE configuracion_bingo ADD CONSTRAINT configuracion_bingo_tipo_bingo_chk CHECK (tipo_bingo IN ('acumulados', 'reservas'));`;
      await sql`ALTER TABLE configuracion_bingo ADD COLUMN IF NOT EXISTS cantidades_tipo_bingo JSONB NOT NULL DEFAULT '{"cantidad":3,"global":"Total Acumulado","items":[{"posicion":1,"nombre":"Acumulado 1"},{"posicion":2,"nombre":"Acumulado 2"},{"posicion":3,"nombre":"Acumulado 3"}]}'::jsonb;`;
      await sql`ALTER TABLE configuracion_bingo ADD COLUMN IF NOT EXISTS modo_bingo VARCHAR(40) NOT NULL DEFAULT '1_linea_bingo';`;
      await sql`ALTER TABLE configuracion_bingo DROP CONSTRAINT IF EXISTS configuracion_bingo_modo_bingo_chk;`;
      await sql`ALTER TABLE configuracion_bingo ADD CONSTRAINT configuracion_bingo_modo_bingo_chk CHECK (modo_bingo IN ('1_linea_bingo', '1_linea_doble_linea_bingo', 'solo_bingo'));`;
      await sql`CREATE INDEX IF NOT EXISTS configuracion_bingo_sala_uuid_idx ON configuracion_bingo (sala_uuid);`;

      await sql`
        CREATE TABLE IF NOT EXISTS longitudes_series_bingo (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          codigo VARCHAR(20) NOT NULL,
          longitud INTEGER NOT NULL DEFAULT 0 CHECK (longitud >= 0),
          sala_uuid UUID NOT NULL REFERENCES salas(uuid) ON DELETE CASCADE,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`CREATE INDEX IF NOT EXISTS longitudes_series_bingo_sala_uuid_idx ON longitudes_series_bingo (sala_uuid);`;
      await sql`
        CREATE UNIQUE INDEX IF NOT EXISTS longitudes_series_bingo_sala_codigo_uq
        ON longitudes_series_bingo (sala_uuid, UPPER(TRIM(codigo)))
        WHERE COALESCE(is_deleted, false) = false;
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS sube_y_baja_libro_bingo (
          uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          libro_bingo_uuid UUID NOT NULL REFERENCES libros_bingo(uuid) ON DELETE CASCADE,
          rango_bingo_uuid UUID REFERENCES rangos_bingo(uuid) ON DELETE SET NULL,
          valor_carton_uuid UUID REFERENCES valores_cartones(uuid) ON DELETE SET NULL,
          inicio INTEGER NOT NULL,
          fin INTEGER NOT NULL,
          cierre_inicio INTEGER DEFAULT NULL,
          cierre_fin INTEGER DEFAULT NULL,
          orden INTEGER DEFAULT 0,
          active INTEGER DEFAULT 1,
          is_deleted BOOLEAN DEFAULT false,
          deleted_at TIMESTAMPTZ DEFAULT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT chk_sube_y_baja_inicio_le_fin CHECK (inicio <= fin),
          CONSTRAINT chk_sube_y_baja_cierre_le_fin CHECK (
            cierre_inicio IS NULL OR cierre_fin IS NULL OR cierre_inicio <= cierre_fin
          )
        );
      `;
      await sql`ALTER TABLE sube_y_baja_libro_bingo ADD COLUMN IF NOT EXISTS valor_carton_uuid UUID REFERENCES valores_cartones(uuid) ON DELETE SET NULL;`;
      await sql`CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_libro_idx ON sube_y_baja_libro_bingo (libro_bingo_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_rango_idx ON sube_y_baja_libro_bingo (rango_bingo_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS sube_y_baja_libro_bingo_valor_idx ON sube_y_baja_libro_bingo (valor_carton_uuid);`;
    } catch (eBingo) {
      console.warn('Advertencia migrando tabla libros_bingo:', eBingo.message);
    }

    // Índices de rendimiento para consultas y filtros de Marcajes (attlogs)
    try {
      await sql`CREATE INDEX IF NOT EXISTS idx_attlogs_event_time_desc ON attlogs (event_time DESC, uuid DESC);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_attlogs_dispositivo_uuid ON attlogs (dispositivo_uuid);`;
      await sql`CREATE INDEX IF NOT EXISTS idx_attlogs_employee_no ON attlogs (employee_no);`;
    } catch (eAttIdx) {
      console.warn('Advertencia creando índices de attlogs:', eAttIdx.message);
    }

    // Garantizar columna fecha_egreso en empleados (RRHH: Desincorporados)
    try {
      await sql`ALTER TABLE empleados ADD COLUMN IF NOT EXISTS fecha_egreso DATE DEFAULT NULL;`;
      await sql`CREATE INDEX IF NOT EXISTS idx_empleados_fecha_egreso ON empleados (fecha_egreso);`;
    } catch (eEmpEgreso) {
      console.warn('Advertencia migrando fecha_egreso en empleados:', eEmpEgreso.message);
    }

    isPgConnected = true;
    lastDbError = null;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    console.log(`\x1b[32m[CONECTADO]\x1b[0m Base de Datos: PostgreSQL | Host: ${PGHOST}:${PGPORT} | Base: ${PGDATABASE}`);
  } catch (err) {
    isPgConnected = false;
    lastDbError = err?.message || 'Error de conexión desconocido';
    console.error(`\x1b[31m[ERROR POSTGRESQL]\x1b[0m Falló la conexión a PostgreSQL (${PGHOST}:${PGPORT}/${PGDATABASE}):`, err.message);
    scheduleDbReconnect(5000);
  } finally {
    isInitializingDb = false;
  }
}

export function getDbStatus() {
  return {
    connected: isPgConnected,
    mode: isPgConnected ? 'PostgreSQL' : 'Desconectado',
    host: `${PGHOST}:${PGPORT}`,
    database: PGDATABASE,
    ...(lastDbError && !isPgConnected ? { error: lastDbError } : {})
  };
}
