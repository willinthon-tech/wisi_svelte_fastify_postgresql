import { writable } from 'svelte/store';
import { toBackendUrl } from '../config/api.config.js';

export const pendingSyncCountStore = writable(0);
export const isLocalDbReadyStore = writable(false);

const DB_NAME = 'wisi_local_db_v1';
const DB_VERSION = 10;

/**
 * Generador de UUID v4 seguro y compatible con cualquier entorno:
 * navegadores modernos, HTTP local (insecure origin), Capacitor (Android) y Tauri (Windows).
 */
export function generateSafeUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch (_) {}
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    try {
      return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
        (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
      );
    } catch (_) {}
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export const LOCAL_STORES = [
  'clientes',
  'empleados',
  'salas',
  'departamentos',
  'areas',
  'cargos',
  'horarios',
  'maquinas',
  'mesas',
  'mesas_borradas',
  'llaves',
  'llaves_borradas',
  'estados',
  'sociedades',
  'valores',
  'juegos',
  'juegos_maquinas',
  'marcas',
  'modelos',
  'tipos',
  'modos',
  'legal',
  'rangos',
  'metodos_pago',
  'tipo_clientes',
  'tipo_incidencias',
  'dispositivos',
  'descargas',
  'usuarios',
  'paginas',
  'modulos',
  'excepciones',
  'fechas_patrias',
  'cortes',
  'cortes_detalle',
  'ciclos',
  'libros',
  'libros_bingo',
  'libro_control_clientes',
  'libro_aportes',
  'libro_control_llaves',
  'libro_incidencias_generales',
  'libro_novedades_mesas',
  'libro_datos',
  'libro_drop_mesas',
  'libro_reporte',
  'libro_conteo_maquinas',
  'libro_arqueo_fichas',
  'record_libro_score_baccarat',
  'record_libro_score_baccarat_mesa',
  'attlogs',
  'outbox_sync_queue'
];

let dbInstance = null;
let isInitializing = false;

/**
 * Inicializa la Base de Datos Local IndexedDB (Local-First)
 * Compatible con navegadores modernos, PWAs, Tauri (Windows) y Capacitor (Android).
 */
export async function initLocalDb() {
  if (dbInstance) return dbInstance;
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    console.warn('[LocalDb] IndexedDB no soportado en este entorno.');
    return null;
  }

  if (isInitializing) {
    // Esperar a que la instancia previa termine
    while (isInitializing) {
      await new Promise(r => setTimeout(r, 50));
    }
    return dbInstance;
  }

  isInitializing = true;

  return new Promise((resolve, reject) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        for (const storeName of LOCAL_STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, { keyPath: '_local_key' });
            store.createIndex('id', 'id', { unique: false });
            store.createIndex('uuid', 'uuid', { unique: false });
            store.createIndex('updated_at', 'updated_at', { unique: false });
            if (storeName === 'outbox_sync_queue') {
              store.createIndex('status', 'status', { unique: false });
              store.createIndex('created_at', 'created_at', { unique: false });
            }
          }
        }
      };

      request.onsuccess = (event) => {
        dbInstance = event.target.result;
        isInitializing = false;
        isLocalDbReadyStore.set(true);
        refreshPendingSyncCount().catch(() => {});
        resolve(dbInstance);
      };

      request.onerror = (event) => {
        isInitializing = false;
        console.error('[LocalDb] Error abriendo IndexedDB:', event.target.error);
        reject(event.target.error);
      };
    } catch (err) {
      isInitializing = false;
      console.error('[LocalDb] Excepción inicializando IndexedDB:', err);
      reject(err);
    }
  });
}

function getItemKey(item) {
  if (!item) return generateSafeUuid();
  if (item._local_key) return String(item._local_key);
  if (item.uuid) return String(item.uuid);
  if (item.id !== undefined && item.id !== null) return `id_${item.id}`;
  return generateSafeUuid();
}

/**
 * Guarda o actualiza masivamente un conjunto de registros en una tabla local.
 */
export async function saveLocalItems(storeName, items = []) {
  const db = await initLocalDb();
  if (!db || !Array.isArray(items) || items.length === 0) return;
  if (!db.objectStoreNames.contains(storeName)) {
    console.warn(`[LocalDb] Object store '${storeName}' no existe en IndexedDB.`);
    return;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction([storeName], 'readwrite');
      const store = tx.objectStore(storeName);

      for (const item of items) {
        if (!item) continue;
        const key = getItemKey(item);
        const record = {
          ...item,
          _local_key: key,
          _last_local_update: new Date().toISOString()
        };
        store.put(record);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Reemplaza completamente el contenido de una tabla local con un conjunto de registros frescos.
 * Limpia los registros antiguos (incluidos los borrados en servidor) y almacena el nuevo dataset completo.
 */
export async function replaceLocalItems(storeName, items = []) {
  const db = await initLocalDb();
  if (!db) return;
  if (!db.objectStoreNames.contains(storeName)) {
    console.warn(`[LocalDb] Object store '${storeName}' no existe en IndexedDB.`);
    return;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction([storeName], 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();

      if (Array.isArray(items)) {
        for (const item of items) {
          if (!item) continue;
          const key = getItemKey(item);
          const record = {
            ...item,
            _local_key: key,
            _last_local_update: new Date().toISOString()
          };
          store.put(record);
        }
      }

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Obtiene todos los registros locales de una tabla, asegurando orden cronológico por defecto.
 */
export async function getLocalItems(storeName, filterFn = null, sortBy = 'created_at', sortDir = 'desc') {
  const db = await initLocalDb();
  if (!db) return [];
  if (!db.objectStoreNames.contains(storeName)) {
    console.warn(`[LocalDb] Object store '${storeName}' no existe en IndexedDB.`);
    return [];
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction([storeName], 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        let results = request.result || [];
        if (typeof filterFn === 'function') {
          results = results.filter(filterFn);
        }

        // Ordenamiento robusto: cronológico y numérico
        if (sortBy && results.length > 1) {
          const dir = (sortDir || 'desc').toLowerCase() === 'asc' ? 1 : -1;
          const isDateField = sortBy.includes('date') || sortBy.includes('fecha') || sortBy.includes('time') || sortBy.includes('created') || sortBy.includes('updated');

          const parseDateVal = (d) => {
            if (!d) return 0;
            if (typeof d === 'string' && /^\d{2}[/-]\d{2}[/-]\d{4}/.test(d.trim())) {
              const parts = d.trim().split(/[\sT]+/);
              const dateParts = parts[0].split(/[/-]/);
              const timePart = parts[1] || '00:00:00';
              return new Date(`${dateParts[2]}-${dateParts[1]}-${dateParts[0]}T${timePart}`).getTime() || 0;
            }
            const parsed = new Date(d).getTime();
            return isNaN(parsed) ? 0 : parsed;
          };

          results.sort((a, b) => {
            if (isDateField || sortBy === 'created_at' || sortBy === 'event_time' || sortBy === 'fecha_hora') {
              const tA = parseDateVal(a[sortBy] || a.created_at || a.event_time || a.fecha_hora);
              const tB = parseDateVal(b[sortBy] || b.created_at || b.event_time || b.fecha_hora);
              if (tA !== tB) return (tA - tB) * dir;
            }

            const valA = a[sortBy];
            const valB = b[sortBy];
            if (valA === null || valA === undefined) return 1;
            if (valB === null || valB === undefined) return -1;
            if (typeof valA === 'number' && typeof valB === 'number') {
              return (valA - valB) * dir;
            }
            if (!isNaN(Number(valA)) && !isNaN(Number(valB)) && valA !== '' && valB !== '') {
              return (Number(valA) - Number(valB)) * dir;
            }
            return String(valA).localeCompare(String(valB), 'es', { numeric: true, sensitivity: 'base' }) * dir;
          });
        }

        resolve(results);
      };

      request.onerror = (e) => reject(e.target.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Guarda o actualiza un registro individual localmente.
 */
export async function upsertLocalItem(storeName, item) {
  const db = await initLocalDb();
  if (!db || !item) return null;
  if (!db.objectStoreNames.contains(storeName)) {
    console.warn(`[LocalDb] Object store '${storeName}' no existe en IndexedDB.`);
    return null;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction([storeName], 'readwrite');
      const store = tx.objectStore(storeName);
      const key = getItemKey(item);
      const record = {
        ...item,
        _local_key: key,
        _last_local_update: new Date().toISOString()
      };
      store.put(record);

      tx.oncomplete = () => resolve(record);
      tx.onerror = (e) => reject(e.target.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Elimina un registro localmente buscando por _local_key, uuid o id para asegurar borrado limpio.
 */
export async function deleteLocalItem(storeName, idOrUuid) {
  const db = await initLocalDb();
  if (!db || idOrUuid === undefined || idOrUuid === null) return;
  if (!db.objectStoreNames.contains(storeName)) {
    console.warn(`[LocalDb] Object store '${storeName}' no existe en IndexedDB.`);
    return;
  }

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction([storeName], 'readwrite');
      const store = tx.objectStore(storeName);
      
      const strVal = String(idOrUuid);
      store.delete(strVal);
      if (!strVal.startsWith('id_')) {
        store.delete(`id_${strVal}`);
      }

      // Buscar también por índices de uuid o id para borrar cualquier coincidencia
      try {
        if (store.indexNames.contains('uuid')) {
          const reqUuid = store.index('uuid').getKey(strVal);
          reqUuid.onsuccess = () => {
            if (reqUuid.result) store.delete(reqUuid.result);
          };
        }
        if (store.indexNames.contains('id')) {
          const numVal = Number(idOrUuid);
          const reqId = store.index('id').getKey(isNaN(numVal) ? strVal : numVal);
          reqId.onsuccess = () => {
            if (reqId.result) store.delete(reqId.result);
          };
        }
      } catch (_) {}

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Limpia las tablas locales en IndexedDB para reiniciar caché y eliminar inconsistencias acumuladas.
 */
export async function purgeStaleLocalData(storesToPurge = null) {
  const db = await initLocalDb();
  if (!db) return;
  const targetStores = Array.isArray(storesToPurge) ? storesToPurge : LOCAL_STORES.filter(s => s !== 'outbox_sync_queue');
  for (const s of targetStores) {
    try {
      const tx = db.transaction([s], 'readwrite');
      tx.objectStore(s).clear();
    } catch (_) {}
  }
}

/**
 * Encola una operación en la Cola de Sincronización de Salida (Outbox Queue).
 * Se ejecuta de inmediato en local y queda pendiente de subida a la nube.
 */
export async function queueOutboxAction({
  entity,
  action, // 'create' | 'update' | 'delete'
  endpoint,
  method = 'POST',
  payload = null,
  targetId = null,
  uuid = null
}) {
  const db = await initLocalDb();
  if (!db) return;

  const itemUuid = uuid || payload?.uuid || generateSafeUuid();
  const queueItem = {
    _local_key: itemUuid,
    uuid: itemUuid,
    entity,
    action,
    endpoint,
    method,
    payload: payload ? { ...payload, uuid: itemUuid } : null,
    target_id: targetId,
    status: 'pending',
    retries: 0,
    created_at: new Date().toISOString()
  };

  await upsertLocalItem('outbox_sync_queue', queueItem);
  await refreshPendingSyncCount();

  // Si hay conexión, intentar procesar de inmediato en segundo plano
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    processOutboxQueue().catch(() => {});
  }

  return queueItem;
}

/**
 * Refresca el conteo de elementos pendientes en la cola.
 */
export async function refreshPendingSyncCount() {
  try {
    const pending = await getLocalItems('outbox_sync_queue', item => item.status === 'pending');
    pendingSyncCountStore.set(pending.length);
    return pending.length;
  } catch (e) {
    return 0;
  }
}

let isProcessingQueue = false;

/**
 * Procesa la cola de sincronización de salida cuando hay conexión a internet.
 * Envía las operaciones pendientes al backend y las marca como sincronizadas.
 */
export async function processOutboxQueue() {
  if (isProcessingQueue) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  isProcessingQueue = true;

  try {
    const pendingItems = await getLocalItems('outbox_sync_queue', item => item.status === 'pending');
    if (pendingItems.length === 0) {
      pendingSyncCountStore.set(0);
      return;
    }

    // Ordenar cronológicamente (FIFO)
    pendingItems.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    for (const item of pendingItems) {
      try {
        const url = toBackendUrl(item.endpoint);
        const token = (typeof localStorage !== 'undefined') ? (localStorage.getItem('wisi_token') || localStorage.getItem('token')) : null;
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const options = {
          method: item.method || 'POST',
          headers
        };

        if (item.payload && ['POST', 'PUT', 'PATCH'].includes(options.method)) {
          options.body = JSON.stringify(item.payload);
        }

        const res = await fetch(url, options);
        if (res.ok) {
          // Marcar como sincronizado y eliminar de la cola
          await deleteLocalItem('outbox_sync_queue', item._local_key);
        } else {
          let isDuplicate = false;
          try {
            const errJson = await res.clone().json();
            const errMsg = String(errJson?.error || '').toLowerCase();
            if (res.status === 409 || errMsg.includes('ya existe') || errMsg.includes('duplicate') || errMsg.includes('already exists')) {
              isDuplicate = true;
            }
          } catch (_) {}

          if (isDuplicate) {
            console.log(`[OutboxSync] Registro ya existía en la nube (${item.endpoint}), marcando sincronizado.`);
            await deleteLocalItem('outbox_sync_queue', item._local_key);
          } else {
            // Incrementar reintentos si falló en el servidor
            item.retries = (item.retries || 0) + 1;
            if (item.retries > 5) {
              item.status = 'failed';
            }
            await upsertLocalItem('outbox_sync_queue', item);
          }
        }
      } catch (err) {
        // Error de red momentáneo, detener procesamiento hasta nueva reconexión
        console.warn(`[OutboxSync] Pausando sincronización por fallo de red:`, err);
        break;
      }
    }

    await refreshPendingSyncCount();
  } catch (err) {
    console.error('[OutboxSync] Error procesando cola de salida:', err);
  } finally {
    isProcessingQueue = false;
  }
}

// Escuchar eventos de reconexión para vaciar la cola automáticamente
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[LocalDb] Conexión reestablecida. Procesando cola de salida a la nube...');
    processOutboxQueue().catch(() => {});
  });
}
