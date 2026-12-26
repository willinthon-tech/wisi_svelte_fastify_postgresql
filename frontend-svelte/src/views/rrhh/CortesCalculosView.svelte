<script>
  import { onMount } from 'svelte';
  import { selectedCorteStore } from './CortesView.svelte';
  import { navigateToRoute } from '../../controllers/router.store.js';
  import { triggerToast } from '../../controllers/ui.store.js';
  import { toBackendUrl, toEmployeePhotoUrl } from '../../config/api.config.js';
  import SmartMultiSelect from '../../components/common/SmartMultiSelect.svelte';
  import CachedImage from '../../components/common/CachedImage.svelte';
  import { exportStyledXlsx } from '../../utils/excelExport.js';

  export let isPublic = false;
  export let corteId = null;

  let corte = null;
  let isLoading = true;
  let isExportingExcel = false;
  let activeTab = 'marcajes'; // 'marcajes' | 'calculos' | 'puntualidad'
  let searchQuery = '';
  let selectedSalas = [];
  let selectedDepartamentos = [];

  // Días y meses del corte
  let diasDelMes = [];
  let mesesAgrupados = [];

  let allCalendarFeriados = [];

  // Cálculos procesados de los empleados
  let processedEmployees = [];

  import { getLocalItems, saveLocalItems } from '../../services/localDb.service.js';
  import { currentUserStore, userSalasStore as authUserSalasStore } from '../../controllers/auth.store.js';
  import { masterSalasStore, userSalasStore as masterUserSalasStore } from '../../controllers/master.store.js';

  $: assignedSalaIds = (function () {
    if (isPublic) return [];
    const user = $currentUserStore;
    const username = (user?.username || '').toLowerCase();
    const isAdmin = username === 'admin' || username === 'willinthon' || user?.is_admin === true || user?.rol === 'admin';
    if (isAdmin) return [];

    const userId = user?.uuid || user?.id;
    if (!userId) return [];

    if (user && Array.isArray(user.salas) && user.salas.length > 0) {
      return user.salas
        .map((s) => (typeof s === "object" ? (s.uuid || s.id) : s))
        .filter(Boolean)
        .map(String);
    }

    const masterMap = $masterUserSalasStore;
    if (masterMap && typeof masterMap === "object" && !Array.isArray(masterMap)) {
      const userList = masterMap[userId] || masterMap[String(userId)] || (user?.id ? masterMap[user.id] : null);
      if (Array.isArray(userList) && userList.length > 0) {
        return userList
          .map((s) => (typeof s === "object" ? (s.uuid || s.id) : s))
          .filter(Boolean)
          .map(String);
      }
    }

    const authSalas = $authUserSalasStore;
    if (Array.isArray(authSalas) && authSalas.length > 0) {
      return authSalas
        .map((s) => (typeof s === "object" ? (s.uuid || s.id) : s))
        .filter(Boolean)
        .map(String);
    }

    return [];
  })();

  onMount(async () => {
    // 1. Obtener ID de prop, del store o de la URL hash / pathname
    let id = corteId;
    if (!id) {
      const unsub = selectedCorteStore.subscribe(val => {
        if (val && val.id) id = val.id;
      });
      unsub();
    }

    if (!id && typeof window !== 'undefined') {
      const hash = window.location.hash || '';
      const matchHashPublic = hash.match(/reportes\/rrhh\/corte\/([a-zA-Z0-9_-]+)/i);
      if (matchHashPublic) id = matchHashPublic[1];

      if (!id) {
        const matchHashId = hash.match(/[?&]id=([a-zA-Z0-9_-]+)/);
        if (matchHashId) id = matchHashId[1];
      }

      if (!id) {
        const path = window.location.pathname || '';
        const matchPath = path.match(/reportes\/rrhh\/corte\/([a-zA-Z0-9_-]+)/i);
        if (matchPath) id = matchPath[1];
      }
    }

    if (id) {
      corteId = id;
      await loadCorteData(id);
    } else {
      isLoading = false;
      triggerToast('No se especificó ningún corte histórico para visualizar', 'warning');
    }
  });

  let globalFechasPatrias = [];
  let allExcepciones = [];

  function isLightColor(colorStr) {
    if (!colorStr) return false;
    let r = 0, g = 0, b = 0;
    const str = String(colorStr).trim().toLowerCase();
    const namedLight = ['white', 'yellow', 'lightyellow', 'lightcyan', 'lightpink', 'pink', 'peachpuff', 'lavender', 'beige', 'wheat'];
    if (namedLight.includes(str)) return true;
    if (str.startsWith('#')) {
      let hex = str.slice(1);
      if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
      if (hex.length >= 6) {
        r = parseInt(hex.substring(0, 2), 16) || 0;
        g = parseInt(hex.substring(2, 4), 16) || 0;
        b = parseInt(hex.substring(4, 6), 16) || 0;
      }
    } else if (str.startsWith('rgb')) {
      const matches = str.match(/\d+/g);
      if (matches && matches.length >= 3) {
        r = parseInt(matches[0], 10) || 0;
        g = parseInt(matches[1], 10) || 0;
        b = parseInt(matches[2], 10) || 0;
      }
    } else {
      return false;
    }
    return ((r * 299 + g * 587 + b * 114) / 1000) >= 155;
  }

  function getShiftBadgeStyle(dia) {
    const bg = dia?.resultadoStr === 'ERROR'
      ? '#dc2626'
      : (dia?.resultadoStr === 'EN ESPERA'
          ? '#2563eb'
          : (dia?.shift ? (dia.shift.color || '#D9D9D9') : '#D9D9D9'));
    const light = isLightColor(bg);
    return {
      bg,
      color: light ? '#0f172a' : '#ffffff',
      border: light
        ? '1.5px solid rgba(15, 23, 42, 0.4)'
        : '1.5px solid rgba(255, 255, 255, 0.8)',
      shadow: light
        ? '0 1px 2px rgba(15, 23, 42, 0.14)'
        : '0 1px 3px rgba(0, 0, 0, 0.22)'
    };
  }

  $: excLabels = (() => {
    const list = Array.isArray(allExcepciones) ? allExcepciones : [];
    const findCode = (matcher, fallbackCode, fallbackDesc) => {
      const match = list.find(e => {
        const c = String(e?.codigo || '').trim().toUpperCase();
        const d = String(e?.descripcion || '').trim().toUpperCase();
        return matcher(c, d);
      });
      return {
        code: (match?.codigo || fallbackCode).trim().toUpperCase(),
        desc: (match?.descripcion || fallbackDesc).trim()
      };
    };
    return {
      faltaInjustificada: findCode((c, d) => c === 'F' || c === 'FI' || d.includes('INJUSTIFICADA'), 'F', 'Falta Injustificada'),
      justificativo: findCode((c, d) => c === 'J' || c === 'FJ' || (d.includes('JUSTIFICAD') && !d.includes('INJUSTIFICADA')), 'J', 'Falta Justificada'),
      nuevoIngreso: findCode((c, d) => c === 'NI' || d.includes('NUEVO INGRESO'), 'NI', 'Nuevo Ingreso'),
      permisoNoRemunerado: findCode((c, d) => c === 'PNR' || d.includes('NO REMUNERADO'), 'PNR', 'Permiso No Remunerado'),
      permisoRemunerado: findCode((c, d) => c === 'P' || c === 'PR' || (d.includes('PERMISO') && !d.includes('NO REMUNERADO')), 'P', 'Permiso Remunerado'),
      reposoIvss: findCode((c, d) => c === 'R' || c === 'IVSS' || d.includes('REPOSO') || d.includes('IVSS'), 'R', 'Reposo Médico / IVSS'),
      retirado: findCode((c, d) => c === 'RTR' || c === 'RET' || d.includes('RETIRADO'), 'RTR', 'Retirado'),
      suspendido: findCode((c, d) => c === 'S' || c === 'SUS' || d.includes('SUSPENDIDO'), 'S', 'Suspendido'),
      otroNegocio: findCode((c, d) => c === 'T' || c === 'OTRO' || d.includes('TRABAJA APOYO') || d.includes('OTRO NEGOCIO'), 'T', 'Trabaja Apoyo / Turno en otro negocio'),
      vacaciones: findCode((c, d) => c === 'V' || c === 'VAC' || d.includes('VACACION'), 'V', 'Vacaciones')
    };
  })();

  async function loadCorteData(id) {
    isLoading = true;
    try {
      // 1. Carga instantánea desde caché local si existe
      try {
        const local = await getLocalItems('cortes_detalle_' + id);
        if (local && (Array.isArray(local) ? local.length > 0 : local.id)) {
          corte = Array.isArray(local) ? local[0] : local;
          computeCalculos(corte);
          isLoading = false;
        }
      } catch (e) {}

      // Cargar feriados del calendario, fechas patrias y catálogo de excepciones
      try {
        const [resFer, resPatrias, resExc] = await Promise.all([
          fetch(toBackendUrl('/api/master/calendario?limit=500')),
          fetch(toBackendUrl('/api/master/fechas-patrias?limit=500')),
          fetch(toBackendUrl('/api/master/excepciones?limit=500'))
        ]);
        const jsonFer = await resFer.json();
        if (jsonFer) {
          allCalendarFeriados = jsonFer.data || jsonFer.items || (Array.isArray(jsonFer) ? jsonFer : []);
        }
        const jsonPatrias = await resPatrias.json();
        if (jsonPatrias && jsonPatrias.success) {
          globalFechasPatrias = jsonPatrias.data || [];
        }
        const jsonExc = await resExc.json();
        if (jsonExc) {
          allExcepciones = jsonExc.data || jsonExc.items || (Array.isArray(jsonExc) ? jsonExc : []);
        }
      } catch (e) {
        console.warn('Error cargando feriados/excepciones:', e);
      }

      const res = await fetch(toBackendUrl(`/api/master/cortes/${id}`));
      const json = await res.json();
      if (json && json.success && json.data) {
        corte = json.data;
        if (!isPublic && assignedSalaIds && assignedSalaIds.length > 0) {
          const allowedSalaIdsSet = new Set(assignedSalaIds.map(String));
          const allowedSalaNamesSet = new Set();
          ($masterSalasStore || []).forEach(s => {
            const sUuid = String(s.uuid || s.id || '');
            if (allowedSalaIdsSet.has(sUuid)) {
              if (s.nombre) allowedSalaNamesSet.add(s.nombre.trim().toLowerCase());
              if (s.nombre_comercial) allowedSalaNamesSet.add(s.nombre_comercial.trim().toLowerCase());
              if (s.id) allowedSalaIdsSet.add(String(s.id));
            }
          });
          const corteSalas = (corte.salas_uuids || corte.salas_ids || []).map(String);
          const corteNombres = (corte.salas_nombres || (corte.sala_nombre ? [corte.sala_nombre] : [])).map(n => String(n).trim().toLowerCase());
          const hasAccess = corteSalas.length === 0 || 
                            corteSalas.some(s => allowedSalaIdsSet.has(s)) ||
                            corteNombres.some(n => allowedSalaNamesSet.has(n));
          if (!hasAccess) {
            triggerToast('No tienes permisos para ver este corte', 'error');
            handleBack();
            return;
          }
        }
        computeCalculos(corte);
        saveLocalItems('cortes_detalle_' + id, [corte]).catch(() => {});
      } else if (!corte) {
        triggerToast(json?.error || 'No se encontró el corte solicitado', 'error');
      }
    } catch (err) {
      console.warn('Error de red al cargar corte histórico:', err);
      if (!corte) {
        triggerToast('Operando offline: no se encontró corte en caché local', 'warning');
      }
    } finally {
      isLoading = false;
    }
  }

  function isDayFeriado(fechaStr, emp) {
    if (!fechaStr) return false;
    const parts = String(fechaStr).split('-');
    if (parts.length < 3) return false;
    const mes = parseInt(parts[1], 10);
    const dia = parseInt(parts[2], 10);

    // 1. Fechas Patrias Globales de Base de Datos
    const patrias = globalFechasPatrias;
    if (patrias.some(bf => Number(bf.mes) === mes && Number(bf.dia) === dia)) {
      return true;
    }

    // 2. Feriados de sala en base de datos (no aplica cumpleaños)
    const empSalaId = emp && emp.sala_id ? String(emp.sala_id) : (corte && corte.sala_id ? String(corte.sala_id) : null);
    return allCalendarFeriados.some(f => {
      if (Number(f.mes) !== mes || Number(f.dia) !== dia) return false;
      const fTipo = String(f.tipo || f.tipo_evento || '').toUpperCase();
      if (fTipo === 'CUMPLEANOS' || fTipo === 'CUMPLEAÑOS' || f.empleado_id) return false;
      if (!f.sala_id) return true; // Feriado global de todas las salas
      if (empSalaId && String(f.sala_id) === empSalaId) return true; // Feriado de la sala del empleado
      return false;
    });
  }

  function getEntradaSalidaTimes(marcajeStr) {
    if (!marcajeStr || marcajeStr === "Sin Registros") return { entrada: null, salida: null };
    const clean = String(marcajeStr).replace(/ - (Sin descanso|Descanso Automático|Con descanso)/gi, "").trim();
    const parts = clean.split("-").map((s) => s.trim());
    if (parts.length >= 2) {
      return { entrada: parts[0], salida: parts[1] };
    } else if (parts.length === 1 && parts[0]) {
      return { entrada: parts[0], salida: null };
    }
    return { entrada: null, salida: null };
  }

  function toMinutes(timeStr) {
    if (!timeStr) return null;
    const parts = String(timeStr).split(':');
    if (parts.length >= 2) {
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
    }
    return null;
  }

  function toHHMM(totalMinutes) {
    if (!totalMinutes || isNaN(totalMinutes) || totalMinutes <= 0) return '00:00';
    const h = Math.floor(totalMinutes / 60);
    const m = Math.floor(totalMinutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function formatDate(dStr) {
    if (!dStr) return '';
    const parts = String(dStr).split('T')[0].split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dStr;
  }

  function handleBack() {
    navigateToRoute('rrhh/cortes');
  }

  function formatDateDDMMYYYY(val) {
    if (!val) {
      const now = new Date();
      return `${String(now.getDate()).padStart(2, '0')}${String(now.getMonth() + 1).padStart(2, '0')}${now.getFullYear()}`;
    }
    const str = String(val).trim();
    // Si viene como YYYY-MM-DD puro (sin hora), evitar desfase de zona horaria
    const pureDate = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (pureDate) {
      return `${pureDate[3]}${pureDate[2]}${pureDate[1]}`;
    }
    const dt = new Date(str);
    if (!isNaN(dt.getTime())) {
      return `${String(dt.getDate()).padStart(2, '0')}${String(dt.getMonth() + 1).padStart(2, '0')}${dt.getFullYear()}`;
    }
    const prefixDate = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (prefixDate) {
      return `${prefixDate[3]}${prefixDate[2]}${prefixDate[1]}`;
    }
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}${String(now.getMonth() + 1).padStart(2, '0')}${now.getFullYear()}`;
  }

  function normalizeSalaFileName(rawName) {
    const cleaned = String(rawName || 'general')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    return cleaned || 'general';
  }

  function resolveExportSalaName() {
    // Si hay una sola sala filtrada en el selector, usar ese nombre
    if (selectedSalas && selectedSalas.length === 1) {
      const found = (salaOptions || []).find(o => String(o.value) === String(selectedSalas[0]));
      if (found?.label) return found.label;
    }
    if (selectedSalas && selectedSalas.length > 1) {
      const labels = selectedSalas
        .map(v => (salaOptions || []).find(o => String(o.value) === String(v))?.label)
        .filter(Boolean);
      if (labels.length === 1) return labels[0];
      if (labels.length > 1) return `${labels.length}salas`;
    }
    if (salaOptions && salaOptions.length === 1 && salaOptions[0]?.label) {
      return salaOptions[0].label;
    }
    if (corte?.salas_nombres && corte.salas_nombres.length === 1) {
      return corte.salas_nombres[0];
    }
    if (corte?.sala_nombre) {
      return corte.sala_nombre;
    }
    if (salaOptions && salaOptions.length > 1) {
      return `${salaOptions.length}salas`;
    }
    return 'general';
  }

  async function handleExportCalculosExcel() {
    if (isExportingExcel) return;
    if (!filteredEmployees || filteredEmployees.length === 0) {
      triggerToast('No hay registros en Cálculos para exportar', 'warning');
      return;
    }
    isExportingExcel = true;
    try {
      const corteRegDate = formatDateDDMMYYYY(corte?.created_at || corte?.fecha_registro || corte?.fecha_desde);
      const salaSlug = normalizeSalaFileName(resolveExportSalaName());
      const now = new Date();
      const exportStamp =
        `${String(now.getDate()).padStart(2, '0')}` +
        `${String(now.getMonth() + 1).padStart(2, '0')}` +
        `${now.getFullYear()}` +
        `${String(now.getHours()).padStart(2, '0')}` +
        `${String(now.getMinutes()).padStart(2, '0')}`;
      const fileName = `${corteRegDate}_${salaSlug}_${exportStamp}.xlsx`;

      const columns = [
        { header: 'Cédula', key: 'cedula', align: 'left', minWidth: 14 },
        { header: 'Nombre', key: 'nombre', align: 'left', bold: true, minWidth: 26 },
        { header: 'Cargo', key: 'cargo', align: 'left', minWidth: 22 },
        { header: 'Diurnos', key: 'diurnos', align: 'center', minWidth: 11 },
        { header: 'Nocturnos', key: 'nocturnos', align: 'center', minWidth: 12 },
        { header: 'Horas Diurnas', key: 'horasDiurnas', align: 'center', minWidth: 15 },
        { header: 'Horas Nocturnas', key: 'horasNocturnas', align: 'center', minWidth: 16 },
        { header: 'Diferencia Horas', key: 'diferenciaHoras', align: 'center', minWidth: 17 },
        { header: 'Domingos', key: 'domingos', align: 'center', minWidth: 11 },
        { header: 'Feriados', key: 'feriados', align: 'center', minWidth: 11 },
        { header: excLabels.faltaInjustificada.code, key: 'faltaInjustificada', align: 'center', minWidth: 9 },
        { header: excLabels.justificativo.code, key: 'justificativo', align: 'center', minWidth: 9 },
        { header: excLabels.nuevoIngreso.code, key: 'nuevoIngreso', align: 'center', minWidth: 9 },
        { header: excLabels.permisoNoRemunerado.code, key: 'permisoNoRemunerado', align: 'center', minWidth: 9 },
        { header: excLabels.permisoRemunerado.code, key: 'permisoRemunerado', align: 'center', minWidth: 9 },
        { header: excLabels.reposoIvss.code, key: 'reposoIvss', align: 'center', minWidth: 9 },
        { header: excLabels.retirado.code, key: 'retirado', align: 'center', minWidth: 9 },
        { header: excLabels.suspendido.code, key: 'suspendido', align: 'center', minWidth: 9 },
        { header: excLabels.otroNegocio.code, key: 'otroNegocio', align: 'center', minWidth: 9 },
        { header: excLabels.vacaciones.code, key: 'vacaciones', align: 'center', minWidth: 9 }
      ];

      const rows = filteredEmployees.map((emp) => ({
        cedula: emp.cedula || (emp.id ? `#${emp.id}` : ''),
        nombre: emp.nombre || '',
        cargo: emp.cargo || 'Personal',
        diurnos: Number(emp.diurnosCount || 0),
        nocturnos: Number(emp.nocturnosCount || 0),
        horasDiurnas: emp.horasDiurnasStr || '00:00',
        horasNocturnas: emp.horasNocturnasStr || '00:00',
        diferenciaHoras: emp.diffHorasStr || '00:00',
        domingos: Number(emp.domingosCount || 0),
        feriados: Number(emp.feriadosCount || 0),
        faltaInjustificada: Number(emp.faltaInjustificadaCount || 0),
        justificativo: Number(emp.justificativoCount || 0),
        nuevoIngreso: Number(emp.nuevoIngresoCount || 0),
        permisoNoRemunerado: Number(emp.permisoNoRemuneradoCount || 0),
        permisoRemunerado: Number(emp.permisoRemuneradoCount || 0),
        reposoIvss: Number(emp.reposoIvssCount || 0),
        retirado: Number(emp.retiradoCount || 0),
        suspendido: Number(emp.suspendidoCount || 0),
        otroNegocio: Number(emp.otroNegocioCount || 0),
        vacaciones: Number(emp.vacacionesCount || 0)
      }));

      await exportStyledXlsx({
        fileName,
        sheetName: 'Calculos',
        columns,
        rows
      });
      triggerToast(`Excel exportado: ${fileName}`, 'success');
    } catch (err) {
      console.error('Error exportando Cálculos a Excel:', err);
      triggerToast('No se pudo generar el archivo Excel', 'error');
    } finally {
      isExportingExcel = false;
    }
  }

  function computeCalculos(corteObj) {
    if (!corteObj) return;
    selectedSalas = [];
    selectedDepartamentos = [];
    manualSalasFilter = [];
    let snapshotData = corteObj.data || {};
    if (typeof snapshotData === 'string') {
      try {
        snapshotData = JSON.parse(snapshotData);
      } catch (e) {
        snapshotData = {};
      }
    }

    let rawEmpleados = snapshotData.empleados || [];
    if ((!rawEmpleados || rawEmpleados.length === 0) && snapshotData.reportData) {
      if (snapshotData.reportData.empleados && snapshotData.reportData.empleados.length > 0) {
        rawEmpleados = snapshotData.reportData.empleados;
      } else if (snapshotData.reportData.salas) {
        const flat = [];
        snapshotData.reportData.salas.forEach(s => {
          (s.departamentos || []).forEach(d => {
            (d.empleados || []).forEach(e => {
              flat.push({ ...e, sala_id: s.id, sala_nombre: s.nombre, departamento_id: d.id, departamento_nombre: d.nombre });
            });
          });
        });
        rawEmpleados = flat;
      }
    }

    if (!isPublic && assignedSalaIds && assignedSalaIds.length > 0) {
      const allowedSalaIdsSet = new Set(assignedSalaIds.map(String));
      const allowedSalaNamesSet = new Set();
      const allSalas = $masterSalasStore || [];
      allSalas.forEach(s => {
        const sUuid = String(s.uuid || s.id || '');
        if (allowedSalaIdsSet.has(sUuid)) {
          if (s.nombre) allowedSalaNamesSet.add(s.nombre.trim().toLowerCase());
          if (s.nombre_comercial) allowedSalaNamesSet.add(s.nombre_comercial.trim().toLowerCase());
          if (s.id) allowedSalaIdsSet.add(String(s.id));
        }
      });

      rawEmpleados = rawEmpleados.filter(e => {
        const sUuid = e.sala_uuid ? String(e.sala_uuid) : '';
        const sId = e.sala_id ? String(e.sala_id) : '';
        const sName = e.sala_nombre ? e.sala_nombre.trim().toLowerCase() : '';

        if (sUuid && allowedSalaIdsSet.has(sUuid)) return true;
        if (sId && allowedSalaIdsSet.has(sId)) return true;
        if (sName && allowedSalaNamesSet.has(sName)) return true;
        if (!sUuid && !sId && !sName) return true;
        return false;
      });
    }

    // 1. Construir lista de días y cabecera de meses
    const MESES = [
      "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
      "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
    ];
    const DIAS = ["D", "L", "M", "M", "J", "V", "S"];

    let savedDiasDelMes = snapshotData.diasDelMes || (snapshotData.reportData && snapshotData.reportData.diasDelMes) || [];
    if (!savedDiasDelMes || savedDiasDelMes.length === 0) {
      if (rawEmpleados.length > 0 && rawEmpleados[0].dias && rawEmpleados[0].dias.length > 0) {
        savedDiasDelMes = rawEmpleados[0].dias.map(d => {
          const parts = String(d.fechaStr).split('-');
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1;
          const dayNum = parseInt(parts[2], 10);
          const dateObj = new Date(Date.UTC(y, m, dayNum));
          return {
            fechaStr: d.fechaStr,
            num: dayNum,
            diaSemana: DIAS[dateObj.getUTCDay()],
            rawDate: d.fechaStr
          };
        });
      }
    }

    diasDelMes = savedDiasDelMes;

    // Calcular meses agrupados para el colspan superior
    const monthsMap = new Map();
    diasDelMes.forEach(d => {
      let mIndex = null;
      let anio = '';
      if (d.fechaStr) {
        const parts = d.fechaStr.split('-');
        if (parts.length >= 2) {
          anio = parts[0];
          mIndex = parseInt(parts[1], 10) - 1;
        }
      } else if (d.rawDate) {
        const dt = new Date(d.rawDate);
        mIndex = dt.getUTCMonth();
        anio = dt.getUTCFullYear();
      }
      const key = (mIndex !== null && mIndex >= 0 && mIndex < 12) ? `${MESES[mIndex]} ${anio}`.trim() : 'PERÍODO';
      monthsMap.set(key, (monthsMap.get(key) || 0) + 1);
    });

    mesesAgrupados = Array.from(monthsMap.entries()).map(([nombre, colspan]) => ({
      nombre,
      colspan
    }));

    // 2. Procesar cálculos y puntualidad por empleado
    processedEmployees = rawEmpleados.map(emp => {
      const dias = emp.dias || [];

      let diurnosCount = 0;
      let nocturnosCount = 0;
      let horasDiurnasMins = 0;
      let horasNocturnasMins = 0;
      let diferenciaHorasMins = 0;
      let totalTrabajadosMins = 0;
      let domingosCount = 0;
      let feriadosCount = 0;

      // Novedades y excepciones específicas creadas por el usuario
      let faltaInjustificadaCount = 0;
      let justificativoCount = 0;
      let nuevoIngresoCount = 0;
      let permisoNoRemuneradoCount = 0;
      let permisoRemuneradoCount = 0;
      let reposoIvssCount = 0;
      let retiradoCount = 0;
      let suspendidoCount = 0;
      let otroNegocioCount = 0;
      let vacacionesCount = 0;

      // Métricas de asistencia
      let diasAsistidos = 0;

      // Métricas de Puntualidad (Contadores y Sumadores)
      let entradaTempranaCount = 0;
      let entradaTempranaMins = 0;
      let entradaTardeCount = 0;
      let entradaTardeMins = 0;
      let salidaTempranaCount = 0;
      let salidaTempranaMins = 0;
      let salidaTardeCount = 0;
      let salidaTardeMins = 0;

      dias.forEach(dia => {
        const resStr = String(dia.resultadoStr || '').toUpperCase().trim();
        const shiftCode = String((dia.shift && dia.shift.codigo) || '').toUpperCase().trim();
        const shiftNombre = String((dia.shift && dia.shift.nombre) || '').toUpperCase().trim();
        const mins = Number(dia.trabajadosMins) || 0;

        // Días de la semana (Domingo) y Feriados
        let isSunday = false;
        if (dia.fechaStr) {
          const parts = String(dia.fechaStr).split('-');
          if (parts.length >= 3) {
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const dNum = parseInt(parts[2], 10);
            const dateObj = new Date(Date.UTC(y, m, dNum));
            isSunday = dateObj.getUTCDay() === 0;
          }
        }
        const isFeriado = isDayFeriado(dia.fechaStr, emp);

        // Si trabajó
        const isTrabajadoExc = dia.isExcepcion && shiftCode && shiftCode.length >= 2 && shiftCode.endsWith('T');
        if (mins > 0 && resStr !== 'LIBRE' && (!dia.isExcepcion || isTrabajadoExc)) {
          totalTrabajadosMins += mins;
          diasAsistidos++;

          // Domingo trabajado
          if (isSunday) domingosCount++;

          // Feriado trabajado (nacionales y de su sala, sin cumpleaños)
          if (isFeriado) feriadosCount++;

          // 1) DIURNOS: contador de días donde la etiqueta dice DIURNO
          if (resStr === 'DIURNO') {
            diurnosCount++;
          }
          // 2) NOCTURNO: contador de días donde la etiqueta dice NOCTURNO
          else if (resStr === 'NOCTURNO') {
            nocturnosCount++;
          }
          // 3) y 4) HORAS DIURNAS Y NOCTURNAS: de los turnos mixtos (D) HH:MM - (N) HH:MM
          else if (resStr.includes('(D)') && resStr.includes('(N)')) {
            const matchD = resStr.match(/\(D\)\s*(\d{1,2}):(\d{2})/);
            const matchN = resStr.match(/\(N\)\s*(\d{1,2}):(\d{2})/);
            if (matchD && matchN) {
              const dM = parseInt(matchD[1], 10) * 60 + parseInt(matchD[2], 10);
              const nM = parseInt(matchN[1], 10) * 60 + parseInt(matchN[2], 10);
              horasDiurnasMins += dM;
              horasNocturnasMins += nM;
            }
          }

          // 5) DIFERENCIA DE HORAS: sumatoria de horas desde las 2am hasta la salida (turnos que cruzan las 2am)
          const times = getEntradaSalidaTimes(dia.marcajeStr);
          if (times.entrada && times.salida) {
            const entM = toMinutes(times.entrada);
            const salM = toMinutes(times.salida);
            if (entM !== null && salM !== null) {
              // Si cruzó medianoche (ej: entra 22:00 y sale 05:30)
              if (salM < entM) {
                // Las 2:00 AM son 120 minutos
                if (salM > 120) {
                  diferenciaHorasMins += (salM - 120);
                }
              } else if (resStr.includes('NOCTURNO')) {
                // Si la jornada nocturna inició después de medianoche
                if (entM < 120 && salM > 120 && salM <= 12 * 60) {
                  diferenciaHorasMins += (salM - 120);
                } else if (entM >= 120 && entM < 6 * 60 && salM > entM && salM <= 12 * 60) {
                  diferenciaHorasMins += (salM - entM);
                }
              }
            }
          }

          // === Puntualidad: ENTRADA (Temprana vs Tarde) ===
          let entDiffFound = false;
          if (dia.entBadge && dia.entBadge.text && dia.entBadge.text !== '00:00') {
            const [eh, em] = String(dia.entBadge.text).split(':').map(Number);
            const badgeMins = (eh || 0) * 60 + (em || 0);
            if (badgeMins > 0) {
              entDiffFound = true;
              if (dia.entBadge.isAlert) {
                entradaTardeCount++;
                entradaTardeMins += badgeMins;
              } else {
                entradaTempranaCount++;
                entradaTempranaMins += badgeMins;
              }
            }
          }
          if (!entDiffFound && dia.shift && dia.shift.hora_entrada && dia.marcajeStr) {
            const times = getEntradaSalidaTimes(dia.marcajeStr);
            if (times.entrada) {
              const schedMins = toMinutes(dia.shift.hora_entrada);
              const realMins = toMinutes(times.entrada);
              if (schedMins !== null && realMins !== null) {
                const diff = realMins - schedMins;
                if (diff > 0) {
                  entradaTardeCount++;
                  entradaTardeMins += diff;
                } else if (diff < 0) {
                  entradaTempranaCount++;
                  entradaTempranaMins += Math.abs(diff);
                }
              }
            }
          }

          // === Puntualidad: SALIDA (Temprana vs Tarde) ===
          let salDiffFound = false;
          if (dia.salBadge && dia.salBadge.text && dia.salBadge.text !== '00:00') {
            const [sh, sm] = String(dia.salBadge.text).split(':').map(Number);
            const badgeMins = (sh || 0) * 60 + (sm || 0);
            if (badgeMins > 0) {
              salDiffFound = true;
              if (dia.salBadge.isAlert) {
                salidaTempranaCount++;
                salidaTempranaMins += badgeMins;
              } else {
                salidaTardeCount++;
                salidaTardeMins += badgeMins;
              }
            }
          }
          if (!salDiffFound && dia.shift && dia.shift.hora_salida && dia.marcajeStr) {
            const times = getEntradaSalidaTimes(dia.marcajeStr);
            if (times.salida) {
              const schedSalMins = toMinutes(dia.shift.hora_salida);
              const schedEntMins = dia.shift.hora_entrada ? toMinutes(dia.shift.hora_entrada) : null;
              const realSalMins = toMinutes(times.salida);
              const realEntMins = times.entrada ? toMinutes(times.entrada) : null;

              if (schedSalMins !== null && realSalMins !== null) {
                const isShiftCrossDay = schedEntMins !== null && schedSalMins <= schedEntMins;
                const isActualCrossDay = realEntMins !== null && realSalMins < realEntMins;

                const effectiveSched = isShiftCrossDay ? (schedSalMins + 1440) : schedSalMins;
                const effectiveReal = isActualCrossDay ? (realSalMins + 1440) : realSalMins;

                const diff = effectiveSched - effectiveReal;
                if (diff > 0) {
                  salidaTempranaCount++;
                  salidaTempranaMins += diff;
                } else if (diff < 0) {
                  salidaTardeCount++;
                  salidaTardeMins += Math.abs(diff);
                }
              }
            }
          }
        }

        // Conteo de novedades y excepciones (soporta códigos oficiales actuales y legados)
        if (shiftCode === 'F' || shiftCode === 'FI' || resStr.includes('INJUSTIFICADA') || shiftNombre.includes('INJUSTIFICADA')) {
          faltaInjustificadaCount++;
        } else if (shiftCode === 'J' || shiftCode === 'FJ' || resStr.includes('JUSTIFICAD') || shiftNombre.includes('JUSTIFICAD') || resStr.includes('CONSTANCIA')) {
          justificativoCount++;
        } else if (shiftCode === 'NI' || resStr.includes('NUEVO INGRESO') || shiftNombre.includes('NUEVO INGRESO')) {
          nuevoIngresoCount++;
        } else if (shiftCode === 'PNR' || resStr.includes('NO REMUNERADO') || shiftNombre.includes('NO REMUNERADO')) {
          permisoNoRemuneradoCount++;
        } else if (shiftCode === 'P' || shiftCode === 'PR' || (resStr.includes('PERMISO') && !resStr.includes('NO REMUNERADO')) || (shiftNombre.includes('PERMISO') && !shiftNombre.includes('NO REMUNERADO'))) {
          permisoRemuneradoCount++;
        } else if (shiftCode === 'R' || shiftCode === 'IVSS' || resStr.includes('REPOSO') || resStr.includes('IVSS') || shiftNombre.includes('REPOSO')) {
          reposoIvssCount++;
        } else if (shiftCode === 'RTR' || shiftCode === 'RET' || resStr.includes('RETIRADO') || shiftNombre.includes('RETIRADO')) {
          retiradoCount++;
        } else if (shiftCode === 'S' || shiftCode === 'SUS' || resStr.includes('SUSPENDIDO') || shiftNombre.includes('SUSPENDIDO')) {
          suspendidoCount++;
        } else if (shiftCode === 'T' || shiftCode === 'OTRO' || resStr.includes('OTRO NEGOCIO') || shiftNombre.includes('OTRO NEGOCIO') || resStr.includes('TRABAJA APOYO') || shiftNombre.includes('TRABAJA APOYO')) {
          otroNegocioCount++;
        } else if (shiftCode === 'V' || shiftCode === 'VAC' || resStr.includes('VACACION') || shiftNombre.includes('VACACION')) {
          vacacionesCount++;
        }
      });

      return {
        ...emp,
        diurnosCount,
        nocturnosCount,
        horasDiurnasStr: toHHMM(horasDiurnasMins),
        horasNocturnasStr: toHHMM(horasNocturnasMins),
        diffHorasStr: toHHMM(diferenciaHorasMins),
        diferenciaHorasMins,
        domingosCount,
        feriadosCount,
        faltaInjustificadaCount,
        justificativoCount,
        nuevoIngresoCount,
        permisoNoRemuneradoCount,
        permisoRemuneradoCount,
        reposoIvssCount,
        retiradoCount,
        suspendidoCount,
        otroNegocioCount,
        vacacionesCount,
        diasAsistidos,
        // Puntualidad solicitada
        diasTrabajados: diasAsistidos,
        horasTrabajadasStr: toHHMM(totalTrabajadosMins),
        entradaTempranaCount,
        entradaTardeCount,
        salidaTempranaCount,
        salidaTardeCount,
        entradaTempranaStr: toHHMM(entradaTempranaMins),
        entradaTardeStr: toHHMM(entradaTardeMins),
        salidaTempranaStr: toHHMM(salidaTempranaMins),
        salidaTardeStr: toHHMM(salidaTardeMins)
      };
    });
  }

  // Opciones dinámicas de Salas extraídas de los empleados asociados al corte
  $: salaOptions = (() => {
    if (!processedEmployees || processedEmployees.length === 0) return [];
    const salaMap = new Map();

    // Mantener siempre todas las salas con su cantidad de empleados en el corte para que no desaparezcan
    processedEmployees.forEach(emp => {
      const name = (emp.sala_nombre || emp.sala || '').trim();
      const id = emp.sala_id ? String(emp.sala_id) : (name ? name.toLowerCase() : 'sin_sala');
      const label = name || (emp.sala_id ? `Sala ${emp.sala_id}` : 'Sin Sala');

      if (!salaMap.has(id)) {
        salaMap.set(id, { id, key: id, label, count: 0 });
      }
      salaMap.get(id).count++;
    });

    return Array.from(salaMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' }));
  })();

  // Todas las opciones de departamentos en el corte (sin filtrar por salas)
  $: allDepartamentoOptions = (() => {
    if (!processedEmployees || processedEmployees.length === 0) return [];
    const deptoMap = new Map();

    processedEmployees.forEach(emp => {
      const deptoName = (emp.departamento_nombre || emp.departamento || '').trim();
      const deptoId = emp.departamento_id ? String(emp.departamento_id) : (deptoName ? deptoName.toLowerCase() : 'sin_depto');
      const salaName = (emp.sala_nombre || emp.sala || '').trim() || 'General';
      const salaId = emp.sala_id ? String(emp.sala_id) : '';

      const uniqueKey = `${salaId || salaName}__${deptoId}`;
      const label = deptoName || 'Sin Departamento';

      if (!deptoMap.has(uniqueKey)) {
        deptoMap.set(uniqueKey, { 
          id: uniqueKey, 
          key: uniqueKey, 
          label, 
          nombre: label,
          count: 0,
          sala_nombre: salaName,
          sala_id: salaId,
          departamento_id: deptoId,
          departamento_nombre: deptoName
        });
      }
      deptoMap.get(uniqueKey).count++;
    });

    return Array.from(deptoMap.values());
  })();

  function deptoMatchesSalas(deptoOpt, salasArray) {
    if (!salasArray || salasArray.length === 0) return true;
    const optSalaId = deptoOpt.sala_id ? String(deptoOpt.sala_id) : '';
    const optSalaName = String(deptoOpt.sala_nombre || '').trim().toLowerCase();

    return salasArray.some(sId => {
      const sStr = String(sId).trim();
      return (optSalaId && sStr === optSalaId) || (optSalaName && sStr.toLowerCase() === optSalaName);
    });
  }

  let manualSalasFilter = [];

  // Opciones visibles en el dropdown de Departamentos (agrupadas por sala_nombre)
  $: departamentoOptions = (() => {
    if (!allDepartamentoOptions || allDepartamentoOptions.length === 0) return [];

    let filtered = allDepartamentoOptions;
    // Si el usuario aplicó filtro directo en Salas, restringir los departamentos visibles a esas salas
    if (manualSalasFilter && manualSalasFilter.length > 0) {
      filtered = allDepartamentoOptions.filter(opt => deptoMatchesSalas(opt, manualSalasFilter));
    }

    return [...filtered].sort((a, b) => {
      if (a.sala_nombre !== b.sala_nombre) {
        return a.sala_nombre.localeCompare(b.sala_nombre, 'es', { sensitivity: 'base' });
      }
      return (b.count || 0) - (a.count || 0);
    });
  })();

  function handleSalasChange(e) {
    const newSalas = Array.isArray(e.detail) ? e.detail : [];
    manualSalasFilter = newSalas;
    selectedSalas = newSalas;

    if (newSalas.length === 0) {
      // Si se limpian o desmarcan todas las salas, se limpian también los departamentos seleccionados
      selectedDepartamentos = [];
    } else {
      // Descartar departamentos que no pertenezcan a las salas seleccionadas
      selectedDepartamentos = (selectedDepartamentos || []).filter(deptoKey => {
        const opt = allDepartamentoOptions.find(o => o.key === deptoKey || o.id === deptoKey);
        if (!opt) return false;
        return deptoMatchesSalas(opt, newSalas);
      });
    }
  }

  function handleDeptosChange(e) {
    selectedDepartamentos = Array.isArray(e.detail) ? e.detail : [];

    if (selectedDepartamentos.length > 0) {
      // Sincronizar automáticamente las salas que corresponden a los departamentos seleccionados
      const salasFromDeptos = new Set();
      selectedDepartamentos.forEach(deptoKey => {
        const opt = allDepartamentoOptions.find(o => o.key === deptoKey || o.id === deptoKey);
        if (opt) {
          const sId = opt.sala_id ? String(opt.sala_id) : (opt.sala_nombre ? opt.sala_nombre.toLowerCase() : '');
          if (sId) salasFromDeptos.add(sId);
        }
      });

      if (manualSalasFilter && manualSalasFilter.length > 0) {
        selectedSalas = Array.from(new Set([...manualSalasFilter, ...salasFromDeptos]));
      } else {
        selectedSalas = Array.from(salasFromDeptos);
      }
    } else {
      // Si se desmarcan todos los departamentos y no hubo selección manual de salas, limpiamos salas
      if (manualSalasFilter && manualSalasFilter.length > 0) {
        selectedSalas = [...manualSalasFilter];
      } else {
        selectedSalas = [];
      }
    }
  }

  // Chips visuales de filtros activos (estilo Registros)
  $: activeFilterChips = (() => {
    const chips = [];
    for (const sVal of (selectedSalas || [])) {
      const opt = (salaOptions || []).find(o => String(o.key || o.id) === String(sVal));
      chips.push({
        type: 'sala',
        val: sVal,
        category: 'Sala',
        label: opt ? opt.label : String(sVal)
      });
    }
    for (const dVal of (selectedDepartamentos || [])) {
      const opt = (allDepartamentoOptions || []).find(o => String(o.key || o.id) === String(dVal));
      chips.push({
        type: 'depto',
        val: dVal,
        category: 'Depto',
        label: opt ? opt.label : String(dVal)
      });
    }
    if (searchQuery && searchQuery.trim()) {
      chips.push({
        type: 'search',
        val: searchQuery.trim(),
        category: 'Búsqueda',
        label: `"${searchQuery.trim()}"`
      });
    }
    return chips;
  })();

  function removeFilterChip(type, val) {
    if (type === 'sala') {
      const next = (selectedSalas || []).filter(s => String(s) !== String(val));
      handleSalasChange({ detail: next });
    } else if (type === 'depto') {
      const next = (selectedDepartamentos || []).filter(d => String(d) !== String(val));
      handleDeptosChange({ detail: next });
    } else if (type === 'search') {
      searchQuery = '';
    }
  }

  function clearAllFilters() {
    manualSalasFilter = [];
    selectedSalas = [];
    selectedDepartamentos = [];
    searchQuery = '';
  }

  $: filteredEmployees = processedEmployees.filter(emp => {
    // 1. Filtro por salas seleccionadas
    if (selectedSalas && selectedSalas.length > 0) {
      const empSalaId = emp.sala_id ? String(emp.sala_id) : '';
      const empSalaName = String(emp.sala_nombre || emp.sala || '').trim().toLowerCase();
      
      const matchesSala = selectedSalas.some(sel => {
        const selStr = String(sel).trim();
        if (empSalaId && selStr === empSalaId) return true;
        if (empSalaName && selStr.toLowerCase() === empSalaName) return true;
        if (selStr === 'sin_sala' && !empSalaId && !empSalaName) return true;
        return false;
      });
      if (!matchesSala) return false;
    }

    // 2. Filtro por departamentos seleccionados
    if (selectedDepartamentos && selectedDepartamentos.length > 0) {
      const empDeptoId = emp.departamento_id ? String(emp.departamento_id) : '';
      const empDeptoName = String(emp.departamento_nombre || emp.departamento || '').trim().toLowerCase();
      const empSalaId = emp.sala_id ? String(emp.sala_id) : '';
      const empSalaName = String(emp.sala_nombre || emp.sala || '').trim();
      const empUniqueKey = `${empSalaId || empSalaName}__${empDeptoId || (empDeptoName ? empDeptoName.toLowerCase() : 'sin_depto')}`;
      const altKey = `${empSalaName}__${empDeptoId || (empDeptoName ? empDeptoName.toLowerCase() : 'sin_depto')}`;

      const matchesDepto = selectedDepartamentos.some(sel => {
        const selStr = String(sel).trim();
        return selStr === empUniqueKey || selStr === altKey;
      });
      if (!matchesDepto) return false;
    }

    // 3. Filtro por término de búsqueda (nombre, cédula, cargo, sala o departamento)
    if (!searchQuery.trim()) return true;
    const term = searchQuery.toLowerCase().trim();
    return (
      (emp.nombre || '').toLowerCase().includes(term) ||
      (emp.cedula || '').toLowerCase().includes(term) ||
      (emp.cargo || '').toLowerCase().includes(term) ||
      (emp.sala_nombre || '').toLowerCase().includes(term) ||
      (emp.departamento_nombre || '').toLowerCase().includes(term)
    );
  });
</script>

<div class="corte-calculos-wrapper">
  
  {#if isLoading}
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Cargando datos y cálculos del corte histórico...</p>
    </div>
  {:else if !corte}
    <div class="error-state">
      <span class="error-icon">⚠️</span>
      <h3>Corte no encontrado</h3>
      <p>No se pudo cargar la información del corte histórico solicitado.</p>
      <button type="button" class="btn-back" on:click={handleBack}>
        Volver
      </button>
    </div>
  {:else}

    <!-- Purple Header -->
    <div class="purple-header-card">
      <div class="purple-header-top">
        <div class="header-left">
          <div class="header-badge-row">
            <span class="corte-id-badge">Corte #{corte.id}</span>
            <span class="corte-sala-badge">
              {#if (salaOptions && salaOptions.length > 1) || (corte.salas_ids && corte.salas_ids.length > 1)}
                {(salaOptions && salaOptions.length > 1) ? salaOptions.length : corte.salas_ids.length} Salas
              {:else if salaOptions && salaOptions.length === 1}
                {salaOptions[0].label}
              {:else if corte.salas_nombres && corte.salas_nombres.length === 1}
                {corte.salas_nombres[0]}
              {:else}
                {corte.sala_nombre || 'General'}
              {/if}
            </span>
            <span class="corte-fecha-badge">Desde: {formatDate(corte.fecha_desde)} - Hasta: {formatDate(corte.fecha_hasta)}</span>
            <div class="emp-counter-chip">
              <span class="emp-icon">👥</span>
              <span class="emp-text">
                {#if (selectedDepartamentos && selectedDepartamentos.length > 0) || (selectedSalas && selectedSalas.length > 0)}
                  <strong>{filteredEmployees.length}</strong> de {processedEmployees.length} empleado(s)
                {:else}
                  <strong>{filteredEmployees.length}</strong> empleado(s)
                {/if}
              </span>
            </div>

            <!-- Filtro MultiSelect de Salas asociadas a los empleados del listado -->
            {#if salaOptions.length > 0}
              <div class="sala-multiselect-wrap">
                <SmartMultiSelect
                  id="corte-filtro-salas"
                  label="Salas"
                  icon="🎰"
                  options={salaOptions}
                  bind:selectedValues={selectedSalas}
                  placeholder="Filtrar salas..."
                  on:change={handleSalasChange}
                />
              </div>
            {/if}

            <!-- Filtro MultiSelect de Departamentos asociados a los empleados del listado -->
            {#if allDepartamentoOptions.length > 0}
              <div class="depto-multiselect-wrap">
                <SmartMultiSelect
                  id="corte-filtro-departamentos"
                  label="Departamentos"
                  icon="🏢"
                  options={departamentoOptions}
                  groupBy="sala_nombre"
                  bind:selectedValues={selectedDepartamentos}
                  placeholder="Filtrar departamentos..."
                  on:change={handleDeptosChange}
                />
              </div>
            {/if}
          </div>
        </div>

        {#if !isPublic}
          <div class="header-right">
            <button type="button" class="btn-volver" on:click={handleBack} title="Volver al listado de cortes">
              Volver
            </button>
          </div>
        {/if}
      </div>

      <!-- Fila de filtros activos (estilo Registros) -->
      {#if activeFilterChips.length > 0}
        <div class="header-active-filters-row">
          <span class="header-filter-label">FILTROS:</span>
          <div class="header-chips-list">
            {#each activeFilterChips as chip (chip.type + '_' + chip.val)}
              <div class="header-filter-chip">
                <span class="hchip-category">{chip.category}:</span>
                <span class="hchip-value">{chip.label}</span>
                <button
                  type="button"
                  class="hchip-remove-btn"
                  on:click={() => removeFilterChip(chip.type, chip.val)}
                  title="Eliminar este filtro"
                >
                  ✕
                </button>
              </div>
            {/each}
            <button
              type="button"
              class="hchip-clear-all-btn"
              on:click={clearAllFilters}
              title="Limpiar todos los filtros"
            >
              Borrar todos
            </button>
          </div>
        </div>
      {/if}
    </div>

    <!-- Navigation Tabs & Search Controls -->
    <div class="toolbar-card no-print">
      <div class="tabs-group">
        <button
          type="button"
          class="tab-btn {activeTab === 'marcajes' ? 'active' : ''}"
          on:click={() => activeTab = 'marcajes'}
        >
          <span>Marcajes</span>
        </button>

        <button
          type="button"
          class="tab-btn {activeTab === 'calculos' ? 'active' : ''}"
          on:click={() => activeTab = 'calculos'}
        >
          <span>Calculos</span>
        </button>

        <button
          type="button"
          class="tab-btn {activeTab === 'puntualidad' ? 'active' : ''}"
          on:click={() => activeTab = 'puntualidad'}
        >
          <span>Puntualidad</span>
        </button>
      </div>

      <div class="toolbar-right">
        {#if activeTab === 'calculos'}
          <button
            type="button"
            class="btn-export-excel"
            on:click={handleExportCalculosExcel}
            disabled={isExportingExcel || filteredEmployees.length === 0}
            title="Exportar tabla de Cálculos a Excel (.xlsx)"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <path d="M12 18v-6" />
              <path d="m9 15 3 3 3-3" />
            </svg>
            <span>{isExportingExcel ? 'Exportando...' : 'Exportar'}</span>
          </button>
        {/if}

        <div class="search-wrap">
          <input
            type="text"
            placeholder="Buscar empleado por nombre, cédula o cargo..."
            bind:value={searchQuery}
            class="search-input"
          />
          {#if searchQuery}
            <button type="button" class="clear-search" on:click={() => searchQuery = ''}>✕</button>
          {/if}
        </div>
      </div>
    </div>

    <!-- TAB 1: Marcajes (Histórico Congelado de Asistencia - Matriz Fija) -->
    {#if activeTab === 'marcajes'}
      <div class="table-container">
        <table class="report-matrix-table">
          <thead>
            <!-- Fila 1: Grupos de Meses con Colspan -->
            <tr class="header-months-tr">
              <th rowspan="2" class="th-empleado-sticky">
                EMPLEADO
              </th>
              {#each mesesAgrupados as mes}
                <th
                  colspan={mes.colspan}
                  class="th-month-group"
                  title={mes.nombre}
                >
                  {mes.nombre}
                </th>
              {/each}
            </tr>

            <!-- Fila 2: Días del Mes (Número y Letra) -->
            <tr class="header-days-tr">
              {#each diasDelMes as dia}
                <th class="th-day-col">
                  <div class="th-day-inner">
                    <span class="day-num">{dia.num}</span>
                    <span class="day-letter">{dia.diaSemana}</span>
                  </div>
                </th>
              {/each}
            </tr>
          </thead>

          <tbody>
            {#if filteredEmployees.length === 0}
              <tr>
                <td colspan={diasDelMes.length + 1} class="empty-row">
                  No se encontraron empleados registrados en este corte histórico.
                </td>
              </tr>
            {:else}
              {#each filteredEmployees as emp, idx (emp.id || idx)}
                <tr class="tbody-emp-tr {idx % 2 === 0 ? 'even' : 'odd'}">
                  
                  <!-- Columna Sticky Izquierda del Empleado -->
                  <td class="td-empleado-sticky">
                    <div class="emp-sticky-content">
                      <div class="emp-avatar-box">
                        {#if toEmployeePhotoUrl(emp, emp.id)}
                          <CachedImage
                            src={toEmployeePhotoUrl(emp, emp.id)}
                            alt={emp.nombre || 'Empleado'}
                            className="emp-avatar-img"
                            style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; display: block;"
                            version={emp.updated_at}
                          />
                        {:else}
                          <div class="emp-avatar-fallback">
                            {(emp.nombre || 'E').charAt(0).toUpperCase()}
                          </div>
                        {/if}
                      </div>
                      <div class="emp-text-details">
                        <span class="emp-name-text" title={emp.nombre}>{emp.nombre}</span>
                        <span class="emp-cedula-pill" title={emp.cedula || `ID: #${emp.id}`}>
                          {emp.cedula || `ID: #${emp.id}`}
                        </span>
                        <span class="emp-cargo-text" title={emp.cargo || 'Personal'}>
                          {emp.cargo || 'Personal'}
                        </span>
                      </div>
                    </div>
                  </td>

                  <!-- Celdas de cada Día del Corte -->
                  {#each (emp.dias || []) as dia}
                    {@const times = getEntradaSalidaTimes(dia.marcajeStr)}
                    {@const badgeStyle = getShiftBadgeStyle(dia)}
                    <td class="td-day-matrix-cell">
                      <div class="day-cell-inner-wrap">
                        
                        <!-- Top Row: [ Turno ] [ Horas Entrada / Salida ] [ Horas Trabajadas ] -->
                        <div class="day-top-row">
                          <div
                            class="shift-badge-static"
                            style="background-color: {badgeStyle.bg}; color: {badgeStyle.color}; border: {badgeStyle.border}; box-shadow: {badgeStyle.shadow};"
                            title={dia.shift ? (dia.shift.nombre || dia.shift.codigo) : 'Sin plantilla'}
                          >
                            {dia.shift ? dia.shift.codigo : '-'}
                          </div>

                          <div class="times-stack-center">
                            {#if times.entrada && (!dia.isExcepcion || (dia.shift && dia.shift.codigo && dia.shift.codigo.length >= 2 && dia.shift.codigo.endsWith('T'))) && dia.resultadoStr !== 'LIBRE'}
                              <span>{times.entrada}</span>
                              {#if times.salida}
                                <span>{times.salida}</span>
                              {/if}
                            {:else}
                              <span class="bars-empty">||||||</span>
                            {/if}
                          </div>

                          <div class="worked-hours-pill {dia.resultadoStr === 'ERROR' ? 'error' : (dia.resultadoStr === 'EN ESPERA' ? 'espera' : (dia.trabajadosMins > 0 && (!dia.isExcepcion || (dia.shift && dia.shift.codigo && dia.shift.codigo.length >= 2 && dia.shift.codigo.endsWith('T'))) && dia.resultadoStr !== 'LIBRE' ? 'active' : 'zero'))}">
                            {(!dia.isExcepcion || (dia.shift && dia.shift.codigo && dia.shift.codigo.length >= 2 && dia.shift.codigo.endsWith('T'))) ? (dia.trabajadoStr || "00:00") : "00:00"}
                          </div>
                        </div>

                        <!-- Middle Row: Resultado / Novedad -->
                        <div
                          class="result-status-title"
                          style="color: {dia.resultadoStr === 'ERROR' ? '#dc2626' : (dia.resultadoStr === 'EN ESPERA' ? '#2563eb' : (dia.resultadoStr === 'LIBRE' ? '#475569' : '#0f172a'))};"
                        >
                          {@html (dia.resultadoStr || "").replace(/\(\s*D\s*\)/gi, "(D)").replace(/\(\s*N\s*\)/gi, "(N)")}
                        </div>

                        <!-- Bottom Row: [ entBadge (Entrada) ] & [ salBadge (Salida) ] -->
                        <div class="badges-bottom-row">
                          <div
                            class="ent-sal-pill {dia.entBadge && dia.entBadge.isAlert ? 'alert' : (dia.entBadge && dia.entBadge.text !== '00:00' ? 'ok' : 'neutral')}"
                            style="background-color: {dia.entBadge ? (dia.entBadge.isAlert ? '#fff1f2' : '#f0fdf4') : '#f8fafc'}; color: {dia.entBadge ? (dia.entBadge.isAlert ? '#dc2626' : '#166534') : '#94a3b8'}; border: 1px solid {dia.entBadge ? (dia.entBadge.isAlert ? '#fecdd3' : '#bbf7d0') : '#e2e8f0'};"
                            title="Entrada: {dia.entBadge && dia.entBadge.isAlert ? 'Retraso' : 'Temprana'}"
                          >
                            {dia.entBadge ? dia.entBadge.text : "00:00"}
                          </div>

                          <div
                            class="ent-sal-pill {dia.salBadge && dia.salBadge.isAlert ? 'alert' : (dia.salBadge && dia.salBadge.text !== '00:00' ? 'ok' : 'neutral')}"
                            style="background-color: {dia.salBadge ? (dia.salBadge.isAlert ? '#fff1f2' : '#f0fdf4') : '#f8fafc'}; color: {dia.salBadge ? (dia.salBadge.isAlert ? '#dc2626' : '#166534') : '#94a3b8'}; border: 1px solid {dia.salBadge ? (dia.salBadge.isAlert ? '#fecdd3' : '#bbf7d0') : '#e2e8f0'};"
                            title="Salida: {dia.salBadge && dia.salBadge.isAlert ? 'Temprana' : 'Tarde'}"
                          >
                            {dia.salBadge ? dia.salBadge.text : "00:00"}
                          </div>
                        </div>

                      </div>
                    </td>
                  {/each}
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>
    {/if}

    <!-- TAB 2: Tabla Oficial de Cálculos (Sin columna Libre) -->
    {#if activeTab === 'calculos'}
      <div class="table-container">
        <table class="calculos-table">
          <thead>
            <tr>
              <th class="col-emp sticky-col">Empleado</th>
              <th class="col-num" title="Total Días Diurnos">Diurnos</th>
              <th class="col-num" title="Total Días Nocturnos">Nocturnos</th>
              <th class="col-hours" title="Horas Diurnas de Turnos Mixtos">Horas Diurnas</th>
              <th class="col-hours" title="Horas Nocturnas de Turnos Mixtos">Horas Nocturnas</th>
              <th class="col-hours" title="Diferencia de Horas (Sumatoria de horas trabajadas desde las 2:00 AM hasta la salida)">Diferencia Horas</th>
              <th class="col-num" title="Domingos Trabajados">Domingos</th>
              <th class="col-num" title="Días Feriados Trabajados (Nacionales y de Sala)">Feriados</th>
              <th class="col-num alert-col" title="{excLabels.faltaInjustificada.code} — {excLabels.faltaInjustificada.desc}">{excLabels.faltaInjustificada.code}</th>
              <th class="col-num" title="{excLabels.justificativo.code} — {excLabels.justificativo.desc}">{excLabels.justificativo.code}</th>
              <th class="col-num" title="{excLabels.nuevoIngreso.code} — {excLabels.nuevoIngreso.desc}">{excLabels.nuevoIngreso.code}</th>
              <th class="col-num" title="{excLabels.permisoNoRemunerado.code} — {excLabels.permisoNoRemunerado.desc}">{excLabels.permisoNoRemunerado.code}</th>
              <th class="col-num" title="{excLabels.permisoRemunerado.code} — {excLabels.permisoRemunerado.desc}">{excLabels.permisoRemunerado.code}</th>
              <th class="col-num" title="{excLabels.reposoIvss.code} — {excLabels.reposoIvss.desc}">{excLabels.reposoIvss.code}</th>
              <th class="col-num" title="{excLabels.retirado.code} — {excLabels.retirado.desc}">{excLabels.retirado.code}</th>
              <th class="col-num" title="{excLabels.suspendido.code} — {excLabels.suspendido.desc}">{excLabels.suspendido.code}</th>
              <th class="col-num" title="{excLabels.otroNegocio.code} — {excLabels.otroNegocio.desc}">{excLabels.otroNegocio.code}</th>
              <th class="col-num" title="{excLabels.vacaciones.code} — {excLabels.vacaciones.desc}">{excLabels.vacaciones.code}</th>
            </tr>
          </thead>
          <tbody>
            {#if filteredEmployees.length === 0}
              <tr>
                <td colspan="18" class="empty-row">
                  No se encontraron empleados en este corte histórico.
                </td>
              </tr>
            {:else}
              {#each filteredEmployees as emp, idx}
                <tr class="data-row {idx % 2 === 0 ? 'even' : 'odd'}">
                  <td class="col-emp sticky-col">
                    <div class="emp-sticky-content">
                      <div class="emp-avatar-box">
                        {#if toEmployeePhotoUrl(emp, emp.id)}
                          <CachedImage
                            src={toEmployeePhotoUrl(emp, emp.id)}
                            alt={emp.nombre || 'Empleado'}
                            className="emp-avatar-img"
                            style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; display: block;"
                            version={emp.updated_at}
                          />
                        {:else}
                          <div class="emp-avatar-fallback">
                            {(emp.nombre || 'E').charAt(0).toUpperCase()}
                          </div>
                        {/if}
                      </div>
                      <div class="emp-text-details">
                        <span class="emp-name-text" title={emp.nombre}>{emp.nombre}</span>
                        <span class="emp-cedula-pill" title={emp.cedula || `ID: #${emp.id}`}>
                          {emp.cedula || `ID: #${emp.id}`}
                        </span>
                        <span class="emp-cargo-text" title={emp.cargo || 'Personal'}>
                          {emp.cargo || 'Personal'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td class="col-num {emp.diurnosCount > 0 ? 'val-active' : ''}">{emp.diurnosCount || 0}</td>
                  <td class="col-num {emp.nocturnosCount > 0 ? 'val-active' : ''}">{emp.nocturnosCount || 0}</td>
                  <td class="col-hours font-mono">{emp.horasDiurnasStr}</td>
                  <td class="col-hours font-mono">{emp.horasNocturnasStr}</td>
                  <td class="col-hours font-mono {emp.diferenciaHorasMins > 0 ? 'diff-pos' : ''}">
                    {emp.diffHorasStr}
                  </td>
                  <td class="col-num {emp.domingosCount > 0 ? 'val-sunday' : ''}">{emp.domingosCount || 0}</td>
                  <td class="col-num {emp.feriadosCount > 0 ? 'val-feriado' : ''}">{emp.feriadosCount || 0}</td>
                  <td class="col-num {emp.faltaInjustificadaCount > 0 ? 'val-falta' : ''}">{emp.faltaInjustificadaCount || 0}</td>
                  <td class="col-num {emp.justificativoCount > 0 ? 'val-active' : ''}">{emp.justificativoCount || 0}</td>
                  <td class="col-num">{emp.nuevoIngresoCount || 0}</td>
                  <td class="col-num">{emp.permisoNoRemuneradoCount || 0}</td>
                  <td class="col-num">{emp.permisoRemuneradoCount || 0}</td>
                  <td class="col-num">{emp.reposoIvssCount || 0}</td>
                  <td class="col-num">{emp.retiradoCount || 0}</td>
                  <td class="col-num">{emp.suspendidoCount || 0}</td>
                  <td class="col-num">{emp.otroNegocioCount || 0}</td>
                  <td class="col-num">{emp.vacacionesCount || 0}</td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>
    {/if}

    <!-- TAB 3: Puntualidad (Contadores y Sumadores de Entrada/Salida) -->
    {#if activeTab === 'puntualidad'}
      <div class="table-container">
        <table class="calculos-table puntualidad-table">
          <thead>
            <!-- Fila Superior de Encabezados -->
            <tr class="super-header-tr">
              <th rowspan="2" class="col-emp sticky-col">Empleado</th>
              <th rowspan="2" class="col-num" title="Total de días trabajados">Días Trabajados</th>
              <th rowspan="2" class="col-hours" title="Total de horas acumuladas trabajadas">Horas Trabajadas</th>
              <th colspan="4" class="col-super-group">Contadores (Días)</th>
              <th colspan="4" class="col-super-group">Sumadores (Tiempo Excedente)</th>
            </tr>

            <!-- Fila Inferior de Columnas Específicas -->
            <tr class="sub-header-tr">
              <!-- Contadores -->
              <th class="col-num" title="Días con Entrada Temprana">Entrada Temprana</th>
              <th class="col-num" title="Días con Entrada Tarde (Retraso)">Entrada Tarde</th>
              <th class="col-num" title="Días con Salida Temprana">Salida Temprana</th>
              <th class="col-num" title="Días con Salida Tarde">Salida Tarde</th>
              <!-- Sumadores -->
              <th class="col-hours" title="Tiempo acumulado de entrada antes de turno">Entrada Temprana</th>
              <th class="col-hours" title="Tiempo acumulado de retraso en entrada">Entrada Tarde</th>
              <th class="col-hours" title="Tiempo acumulado de salida antes de hora">Salida Temprana</th>
              <th class="col-hours" title="Tiempo acumulado después de hora de salida">Salida Tarde</th>
            </tr>
          </thead>

          <tbody>
            {#if filteredEmployees.length === 0}
              <tr>
                <td colspan="11" class="empty-row">
                  No se encontraron empleados en este corte histórico.
                </td>
              </tr>
            {:else}
              {#each filteredEmployees as emp, idx}
                <tr class="data-row {idx % 2 === 0 ? 'even' : 'odd'}">
                  <!-- Empleado Sticky -->
                  <td class="col-emp sticky-col">
                    <div class="emp-sticky-content">
                      <div class="emp-avatar-box">
                        {#if toEmployeePhotoUrl(emp, emp.id)}
                          <CachedImage
                            src={toEmployeePhotoUrl(emp, emp.id)}
                            alt={emp.nombre || 'Empleado'}
                            className="emp-avatar-img"
                            style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; display: block;"
                            version={emp.updated_at}
                          />
                        {:else}
                          <div class="emp-avatar-fallback">
                            {(emp.nombre || 'E').charAt(0).toUpperCase()}
                          </div>
                        {/if}
                      </div>
                      <div class="emp-text-details">
                        <span class="emp-name-text" title={emp.nombre}>{emp.nombre}</span>
                        <span class="emp-cedula-pill" title={emp.cedula || `ID: #${emp.id}`}>
                          {emp.cedula || `ID: #${emp.id}`}
                        </span>
                        <span class="emp-cargo-text" title={emp.cargo || 'Personal'}>
                          {emp.cargo || 'Personal'}
                        </span>
                      </div>
                    </div>
                  </td>

                  <!-- 1) Días Trabajados -->
                  <td class="col-num font-bold">{emp.diasTrabajados}</td>

                  <!-- 2) Horas Trabajadas -->
                  <td class="col-hours font-mono font-bold">{emp.horasTrabajadasStr}</td>

                  <!-- 3) Contador Entrada Temprana -->
                  <td class="col-num font-bold {emp.entradaTempranaCount > 0 ? 'val-active' : ''}">
                    {emp.entradaTempranaCount}
                  </td>

                  <!-- 4) Contador Entrada Tarde -->
                  <td class="col-num font-bold {emp.entradaTardeCount > 0 ? 'val-falta' : ''}">
                    {emp.entradaTardeCount}
                  </td>

                  <!-- 5) Contador Salida Temprana -->
                  <td class="col-num font-bold {emp.salidaTempranaCount > 0 ? 'val-falta' : ''}">
                    {emp.salidaTempranaCount}
                  </td>

                  <!-- 6) Contador Salida Tarde -->
                  <td class="col-num font-bold {emp.salidaTardeCount > 0 ? 'val-active' : ''}">
                    {emp.salidaTardeCount}
                  </td>

                  <!-- 7) Sumador Entrada Temprana -->
                  <td class="col-hours font-mono {emp.entradaTempranaStr !== '00:00' ? 'text-green' : ''}">
                    {emp.entradaTempranaStr}
                  </td>

                  <!-- 8) Sumador Entrada Tarde -->
                  <td class="col-hours font-mono {emp.entradaTardeStr !== '00:00' ? 'text-red' : ''}">
                    {emp.entradaTardeStr}
                  </td>

                  <!-- 9) Sumador Salida Temprana -->
                  <td class="col-hours font-mono {emp.salidaTempranaStr !== '00:00' ? 'text-red' : ''}">
                    {emp.salidaTempranaStr}
                  </td>

                  <!-- 10) Sumador Salida Tarde -->
                  <td class="col-hours font-mono {emp.salidaTardeStr !== '00:00' ? 'text-green' : ''}">
                    {emp.salidaTardeStr}
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>
    {/if}

  {/if}

</div>

<style>
  .corte-calculos-wrapper {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 0;
    width: 100%;
    box-sizing: border-box;
    background: transparent;
  }

  /* Purple Header */
  .purple-header-card {
    background: linear-gradient(135deg, #581c87 0%, #6b21a8 50%, #7c3aed 100%);
    color: #ffffff;
    border-radius: 14px;
    padding: 16px 22px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    box-shadow: 0 10px 15px -3px rgba(88, 28, 135, 0.25);
    position: relative;
    z-index: 60;
  }

  .purple-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    width: 100%;
  }

  .header-active-filters-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.22);
  }

  .header-filter-label {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.5px;
    color: rgba(255, 255, 255, 0.9);
    text-transform: uppercase;
    white-space: nowrap;
  }

  .header-chips-list {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 7px;
  }

  .header-filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: #ffffff;
    color: #1e293b;
    border: 1px solid rgba(255, 255, 255, 0.65);
    border-radius: 8px;
    padding: 3px 8px 3px 10px;
    font-size: 12px;
    line-height: 1.2;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.14);
  }

  .hchip-category {
    color: #6b21a8;
    font-weight: 700;
  }

  .hchip-value {
    color: #0f172a;
    font-weight: 800;
  }

  .hchip-remove-btn {
    border: none;
    background: transparent;
    color: #64748b;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
    padding: 2px 3px;
    line-height: 1;
    border-radius: 4px;
    transition: color 0.12s ease, background 0.12s ease;
  }

  .hchip-remove-btn:hover {
    color: #dc2626;
    background: #fee2e2;
  }

  .hchip-clear-all-btn {
    border: none;
    background: transparent;
    color: #fecdd3;
    font-size: 12px;
    font-weight: 800;
    text-decoration: underline;
    cursor: pointer;
    padding: 3px 6px;
    transition: color 0.12s ease;
  }

  .hchip-clear-all-btn:hover {
    color: #ffffff;
  }

  .header-left {
    display: flex;
    align-items: center;
    flex: 1;
  }

  .header-badge-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .corte-id-badge {
    background: rgba(255, 255, 255, 0.22);
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 800;
    padding: 5px 10px;
    border-radius: 8px;
    letter-spacing: 0.5px;
  }

  .corte-sala-badge {
    background: #ffffff;
    color: #581c87;
    font-size: 11.5px;
    font-weight: 800;
    padding: 5px 12px;
    border-radius: 8px;
    text-transform: uppercase;
  }

  .corte-fecha-badge {
    background: rgba(255, 255, 255, 0.18);
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
    padding: 5px 12px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.25);
  }

  .emp-counter-chip {
    background: rgba(255, 255, 255, 0.18);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 8px;
    padding: 5px 12px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
  }

  /* Filtros MultiSelect de Salas y Departamentos en Cabecera */
  .sala-multiselect-wrap,
  .depto-multiselect-wrap {
    min-width: 145px;
    max-width: 195px;
    position: relative;
    z-index: 70;
  }

  .sala-multiselect-wrap :global(.smart-multiselect-trigger),
  .depto-multiselect-wrap :global(.smart-multiselect-trigger) {
    height: 31px !important;
    background: #ffffff !important;
    color: #581c87 !important;
    font-weight: 800 !important;
    font-size: 11.5px !important;
    border: 1px solid rgba(255, 255, 255, 0.4) !important;
    border-radius: 8px !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12) !important;
    padding: 0 10px !important;
  }

  .sala-multiselect-wrap :global(.smart-multiselect-trigger:hover),
  .depto-multiselect-wrap :global(.smart-multiselect-trigger:hover) {
    background: #fdf4ff !important;
    border-color: #a855f7 !important;
  }

  .sala-multiselect-wrap :global(.smart-multiselect-trigger.active),
  .depto-multiselect-wrap :global(.smart-multiselect-trigger.active) {
    background: #fdf4ff !important;
    border-color: #a855f7 !important;
    color: #581c87 !important;
    box-shadow: 0 0 0 1px #a855f7 !important;
  }

  .sala-multiselect-wrap :global(.smart-multiselect-trigger .trigger-badge),
  .depto-multiselect-wrap :global(.smart-multiselect-trigger .trigger-badge) {
    background: #7c3aed !important;
    color: #ffffff !important;
  }

  .sala-multiselect-wrap :global(.smart-multiselect-dropdown),
  .depto-multiselect-wrap :global(.smart-multiselect-dropdown) {
    z-index: 100 !important;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  .btn-volver {
    background: rgba(255, 255, 255, 0.2);
    color: #ffffff;
    border: 1px solid rgba(255, 255, 255, 0.35);
    border-radius: 9px;
    padding: 8px 20px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s ease;
  }

  .btn-volver:hover {
    background: rgba(255, 255, 255, 0.3);
  }

  /* Toolbar and Tabs */
  .toolbar-card {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    padding: 10px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .tabs-group {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .tab-btn {
    border: 1px solid #cbd5e1;
    background: #f1f5f9;
    color: #475569;
    border-radius: 8px;
    padding: 8px 18px;
    font-size: 12.5px;
    font-weight: 800;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.15s ease;
  }

  .tab-btn:hover {
    background: #e2e8f0;
    color: #0f172a;
  }

  .tab-btn.active {
    background: #15803d;
    color: #ffffff;
    border-color: #166534;
    box-shadow: 0 2px 4px rgba(21, 128, 61, 0.25);
  }

  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .btn-export-excel {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px 14px;
    background: #15803d;
    color: #ffffff;
    border: 1px solid #166534;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 800;
    cursor: pointer;
    white-space: nowrap;
    box-shadow: 0 2px 4px rgba(21, 128, 61, 0.22);
    transition: background 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease;
  }

  .btn-export-excel:hover:not(:disabled) {
    background: #166534;
    box-shadow: 0 3px 6px rgba(21, 128, 61, 0.28);
    transform: translateY(-1px);
  }

  .btn-export-excel:disabled {
    opacity: 0.55;
    cursor: not-allowed;
    transform: none;
  }

  .search-wrap {
    position: relative;
    width: 320px;
  }

  .search-input {
    width: 100%;
    padding: 8px 30px 8px 12px;
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    font-size: 12.5px;
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.15s;
  }

  .search-input:focus {
    border-color: #15803d;
  }

  .clear-search {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    color: #94a3b8;
    cursor: pointer;
    font-size: 13px;
  }

  /* Table Containers */
  .table-container {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    overflow: auto;
    max-height: calc(100vh - 185px);
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    position: relative;
  }

  .table-container::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  .table-container::-webkit-scrollbar-track {
    background: #f1f5f9;
  }

  .table-container::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 4px;
  }

  .table-container::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }

  /* ===== TAB 1: MARCAJES MATRIX TABLE (Verde unificado como Cálculos y Puntualidad) ===== */
  .report-matrix-table {
    width: max-content;
    min-width: 100%;
    border-collapse: separate;
    border-spacing: 0;
  }

  .report-matrix-table thead {
    position: sticky;
    top: 0;
    z-index: 25;
  }

  .header-months-tr {
    background: #166534;
  }

  .th-month-group {
    position: sticky;
    top: 0;
    z-index: 20;
    background: #166534;
    text-align: center;
    padding: 6px 8px;
    font-size: 10.5px;
    font-weight: 800;
    color: #ffffff;
    border-right: 1px solid rgba(255, 255, 255, 0.2);
    border-bottom: 1px solid rgba(255, 255, 255, 0.2);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    line-height: 1.1;
    box-sizing: border-box;
  }

  .header-days-tr {
    background: #15803d;
  }

  .th-day-col {
    position: sticky;
    top: 25px;
    z-index: 20;
    background: #15803d;
    text-align: center;
    width: 110px;
    min-width: 110px;
    max-width: 110px;
    padding: 6px 2px;
    border-right: 1px solid rgba(255, 255, 255, 0.15);
    border-bottom: 2px solid #14532d;
    box-sizing: border-box;
    color: #ffffff;
  }

  .th-day-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    line-height: 1.1;
  }

  .day-num {
    font-weight: 900;
    font-size: 12px;
    color: #ffffff;
  }

  .day-letter {
    font-size: 10.5px;
    color: #dcfce7;
    font-weight: 800;
    text-transform: uppercase;
  }

  .th-empleado-sticky {
    position: sticky;
    top: 0;
    left: 0;
    z-index: 40 !important;
    background: #15803d !important;
    width: 200px;
    min-width: 200px;
    max-width: 200px;
    padding: 8px 10px;
    box-sizing: border-box;
    border-right: 2px solid rgba(255, 255, 255, 0.25);
    border-bottom: 2px solid #14532d;
    vertical-align: middle;
    font-size: 11.5px;
    font-weight: 900;
    color: #ffffff !important;
    letter-spacing: 0.5px;
    text-align: center;
  }

  .td-empleado-sticky {
    position: sticky;
    left: 0;
    z-index: 15;
    background: #ffffff;
    width: 200px;
    min-width: 200px;
    max-width: 200px;
    height: 58px;
    padding: 6px 8px;
    box-sizing: border-box;
    border-right: 2px solid #cbd5e1;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: middle;
    box-shadow: 2px 0 5px rgba(0, 0, 0, 0.04);
  }

  .tbody-emp-tr.even .td-empleado-sticky { background: #ffffff; }
  .tbody-emp-tr.odd .td-empleado-sticky { background: #f8fafc; }
  .tbody-emp-tr:hover .td-empleado-sticky { background: #f0fdf4; }

  .emp-sticky-content {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    overflow: hidden;
  }

  .emp-avatar-box {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  :global(.emp-avatar-img) {
    width: 32px !important;
    height: 32px !important;
    border-radius: 50% !important;
    object-fit: cover !important;
    border: 1.5px solid #cbd5e1 !important;
    display: block !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08) !important;
  }

  .emp-avatar-fallback {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #e2e8f0;
    color: #475569;
    font-weight: 800;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1.5px solid #cbd5e1;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .emp-text-details {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 1.5px;
    min-width: 0;
    flex: 1;
    overflow: hidden;
  }

  .emp-name-text {
    font-size: 10.5px;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    width: 100%;
  }

  .emp-cedula-pill {
    font-size: 8px;
    color: #334155;
    font-weight: 800;
    background: #f1f5f9;
    padding: 0px 5px;
    line-height: 13px;
    height: 13px;
    border-radius: 3px;
    white-space: nowrap;
    display: inline-block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .emp-cargo-text {
    font-size: 8px;
    color: #2563eb;
    font-weight: 700;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    width: 100%;
    line-height: 1.1;
  }

  .td-day-matrix-cell {
    padding: 4px 2px;
    text-align: center;
    width: 110px;
    min-width: 110px;
    max-width: 110px;
    height: 58px;
    box-sizing: border-box;
    border-right: 1px solid #f1f5f9;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: middle;
  }

  .day-cell-inner-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    height: 100%;
    width: 100%;
    gap: 1px;
    box-sizing: border-box;
    overflow: hidden;
  }

  .day-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 2px;
    min-height: 18px;
    overflow: hidden;
  }

  .shift-badge-static {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 22px;
    height: 18px;
    padding: 0 4px;
    border-radius: 4px;
    font-weight: 900;
    font-size: 10px;
    text-transform: uppercase;
    box-shadow: 0 1px 2px rgba(0,0,0,0.1);
    flex-shrink: 0;
    border: 1.5px solid rgba(15, 23, 42, 0.25);
  }

  .times-stack-center {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1.05;
    font-size: 7.5px;
    font-weight: 800;
    color: #0f172a;
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  .bars-empty {
    color: #cbd5e1;
    font-size: 8px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  .worked-hours-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 3px;
    border-radius: 2.5px;
    font-size: 8px;
    height: 13px;
    line-height: 1;
    flex-shrink: 0;
    max-width: 48%;
    overflow: hidden;
  }

  .worked-hours-pill.active {
    font-weight: 800;
    background-color: #dcfce7;
    color: #15803d;
    border: 1px solid #86efac;
  }

  .worked-hours-pill.error {
    font-weight: 800;
    background-color: #fff1f2;
    color: #dc2626;
    border: 1px solid #fecdd3;
  }

  .worked-hours-pill.espera {
    font-weight: 800;
    background-color: #eff6ff;
    color: #2563eb;
    border: 1px solid #bfdbfe;
  }

  .worked-hours-pill.zero {
    font-weight: 700;
    background-color: #f8fafc;
    color: #94a3b8;
    border: 1px solid #e2e8f0;
  }

  .result-status-title {
    font-size: 7.5px;
    font-weight: 800;
    line-height: 1.1;
    white-space: normal;
    overflow: hidden;
    width: 100%;
    text-align: center;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 1px 0;
    padding: 0;
  }

  .badges-bottom-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 2px;
  }

  .ent-sal-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: 12px;
    border-radius: 2px;
    font-size: 7px;
    font-weight: 800;
    line-height: 1;
    overflow: hidden;
    white-space: nowrap;
  }

  .ent-sal-pill.alert {
    background-color: #fff1f2 !important;
    color: #dc2626 !important;
    border: 1px solid #fecdd3 !important;
    font-weight: 900;
  }

  .ent-sal-pill.ok {
    background-color: #f0fdf4 !important;
    color: #166534 !important;
    border: 1px solid #bbf7d0 !important;
    font-weight: 800;
  }

  .ent-sal-pill.neutral {
    background-color: #f8fafc !important;
    color: #94a3b8 !important;
    border: 1px solid #e2e8f0 !important;
  }

  /* ===== TAB 2 & 3: CALCULOS & PUNTUALIDAD TABLES ===== */
  .calculos-table {
    width: max-content;
    min-width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 11.5px;
    white-space: nowrap;
  }

  .calculos-table thead {
    position: sticky;
    top: 0;
    z-index: 25;
  }

  .calculos-table thead tr {
    background: #15803d;
    color: #ffffff;
  }

  .calculos-table thead th {
    position: sticky;
    top: 0;
    z-index: 20;
    background: #15803d;
    padding: 10px 12px;
    font-size: 11px;
    font-weight: 800;
    text-align: center;
    border-right: 1px solid rgba(255, 255, 255, 0.15);
    border-bottom: 2px solid #14532d;
    letter-spacing: 0.2px;
    box-sizing: border-box;
  }

  .puntualidad-table thead .super-header-tr th {
    position: sticky;
    top: 0;
    z-index: 20;
    background: #15803d;
    color: #ffffff;
  }

  .col-super-group {
    background: #166534 !important;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-size: 11px;
    padding: 6px 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.2);
    box-sizing: border-box;
  }

  .puntualidad-table thead .sub-header-tr th {
    position: sticky;
    top: 29px; /* Height of super-header row */
    z-index: 20;
    background: #14532d;
    color: #ffffff;
    font-size: 10.5px;
    padding: 8px 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    border-right: 1px solid rgba(255, 255, 255, 0.15);
    border-bottom: 2px solid #14532d;
    box-sizing: border-box;
  }

  .calculos-table td,
  .puntualidad-table td {
    padding: 8px 10px;
    border-bottom: 1px solid #e2e8f0;
    border-right: 1px solid #f1f5f9;
    text-align: center;
    vertical-align: middle;
  }

  .data-row.even { background: #ffffff; }
  .data-row.odd { background: #f8fafc; }
  .data-row:hover { background: #f0fdf4; }

  /* Sticky Employee Column in Calculos & Puntualidad */
  .col-emp {
    text-align: left !important;
    width: 200px;
    min-width: 200px;
    max-width: 200px;
    box-sizing: border-box;
    padding: 6px 8px !important;
    height: 58px;
    vertical-align: middle;
  }

  .sticky-col {
    position: sticky;
    left: 0;
    z-index: 15;
    box-shadow: 2px 0 5px rgba(0, 0, 0, 0.04);
  }

  .data-row.even .sticky-col { background: #ffffff !important; }
  .data-row.odd .sticky-col { background: #f8fafc !important; }
  .data-row:hover .sticky-col { background: #f0fdf4 !important; }

  thead .sticky-col,
  thead th.sticky-col,
  .puntualidad-table thead .super-header-tr .sticky-col {
    position: sticky;
    top: 0;
    left: 0;
    background: #15803d !important;
    z-index: 40 !important;
    border-right: 2px solid rgba(255, 255, 255, 0.25);
    border-bottom: 2px solid #14532d;
  }

  .emp-cell {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .emp-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid #cbd5e1;
    background: #f1f5f9;
  }

  .emp-info {
    display: flex;
    flex-direction: column;
    gap: 1px;
    text-align: left;
  }

  .emp-name {
    font-weight: 800;
    color: #0f172a;
    font-size: 12px;
  }

  .emp-meta {
    font-size: 10px;
    color: #64748b;
    font-weight: 600;
  }

  .col-num {
    font-weight: 700;
    min-width: 60px;
  }

  .col-hours {
    font-weight: 700;
    min-width: 90px;
  }

  .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  .font-bold { font-weight: 800; }

  .val-active { color: #16a34a; font-weight: 800; }
  .val-sunday { color: #7c3aed; font-weight: 800; }
  .val-feriado { color: #0284c7; font-weight: 800; }
  .val-falta { color: #dc2626; font-weight: 900; background: #fef2f2; }

  .diff-pos { color: #16a34a; font-weight: 800; }

  .text-red { color: #dc2626; font-weight: 800; }
  .text-green { color: #16a34a; font-weight: 800; }

  .empty-row {
    padding: 40px !important;
    text-align: center;
    color: #64748b;
    font-size: 13px;
    font-weight: 600;
  }

  /* States */
  .loading-state, .error-state {
    background: #ffffff;
    border-radius: 12px;
    padding: 60px 20px;
    text-align: center;
    border: 1px solid #e2e8f0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .spinner {
    width: 36px;
    height: 36px;
    border: 3.5px solid #cbd5e1;
    border-top-color: #6b21a8;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .error-icon {
    font-size: 36px;
  }

  .btn-back {
    background: #2563eb;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
  }

  /* Print Styles */
  @media print {
    .no-print {
      display: none !important;
    }
    .purple-header-card {
      background: #581c87 !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .calculos-table thead tr, .report-matrix-table thead tr {
      background: #15803d !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
  }
</style>
