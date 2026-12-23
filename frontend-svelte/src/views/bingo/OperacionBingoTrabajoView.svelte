<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import { currentRouteStore, navigateToRoute } from '../../controllers/router.store.js';
  import { currentRoutePermissionsStore } from '../../controllers/master.store.js';
  import { subscribeToLibroUpdates, isWsConnectedStore } from '../../controllers/websocket.store.js';
  import { triggerToast } from '../../controllers/ui.store.js';
  import { getPublicWebUrl, toBackendUrl } from '../../config/api.config.js';

  export let libroBingoId = null;
  export let isPublic = false;

  const SUBVISTAS = [
    { id: 'sube-y-baja', label: 'Sube y Baja', category: 'BINGO', categoryKey: 'libro' },
    { id: 'resumen', label: 'Resumen', category: 'LIBRO', categoryKey: 'mesas' }
  ];

  let activeSubvista = isPublic ? 'resumen' : 'sube-y-baja';
  $: if (isPublic && activeSubvista !== 'resumen') {
    activeSubvista = 'resumen';
  }

  let libro = null;
  let isLoadingLibro = true;
  let loadError = null;

  let rangosSala = [];
  let allValoresCartones = [];
  let configBingoSala = {
    cartones_por_serie: 6,
    decimales_visuales: 2,
    permitir_precio_cero: true
  };
  $: cartonesPorSerie = Math.max(1, Math.trunc(Number(configBingoSala?.cartones_por_serie || 6)));
  $: decimalesVisuales = Math.min(6, Math.max(0, Math.trunc(Number(configBingoSala?.decimales_visuales ?? 2))));
  let rows = [];
  let isLoadingRows = false;

  // Permisos heredados de bingo/operacion
  $: canAdd = Boolean($currentRoutePermissionsStore?.canAdd);
  $: canEdit = Boolean($currentRoutePermissionsStore?.canEdit);
  $: canDelete = Boolean($currentRoutePermissionsStore?.canDelete);

  // Estado del formulario Sube y Baja
  let formValorUuid = '';
  let routeValorUuid = '';
  let isValorLocked = true;
  let valorSelectEl = null;

  let formInicio = '';
  let formFin = '';
  let formRangoUuid = '';
  let isInicioLocked = false;
  let editingRowUuid = null;
  let savingForm = false;
  let savingCierre = false;
  let deletingRowUuid = null;
  let deletingInProgress = false;
  let inicioInputEl = null;
  let finInputEl = null;
  let activeKeypadTarget = 'fin';
  let isMobileViewport = false;
  let lastInicioTapAt = 0;
  let mobileSnapEl = null;
  let mobileTableSectionEl = null;
  let mobileMediaQuery = null;

  // Aviso temporal inline dentro de la barra de estado (evita toasts flotantes encima de los botones)
  let formStatusNotice = null;
  let formStatusNoticeTimer = null;

  function clearFormStatusNotice() {
    if (formStatusNoticeTimer) {
      clearTimeout(formStatusNoticeTimer);
      formStatusNoticeTimer = null;
    }
    if (formStatusNotice) formStatusNotice = null;
  }

  function showFormStatusNotice(text, type = 'info', duration = 2600) {
    if (formStatusNoticeTimer) {
      clearTimeout(formStatusNoticeTimer);
      formStatusNoticeTimer = null;
    }
    formStatusNotice = { text: String(text || ''), type };
    if (duration > 0) {
      formStatusNoticeTimer = setTimeout(() => {
        formStatusNotice = null;
        formStatusNoticeTimer = null;
      }, duration);
    }
  }

  function syncMobileViewport(e) {
    isMobileViewport = Boolean(e?.matches);
  }

  function handleInicioInputClick() {
    if (!isInicioLocked) {
      activeKeypadTarget = 'inicio';
      return;
    }
    if (isMobileViewport && isSelectedValorInicioEditable) {
      const now = Date.now();
      if (now - lastInicioTapAt < 380) {
        lastInicioTapAt = 0;
        unlockInicioOnDblClick();
      } else {
        lastInicioTapAt = now;
      }
    }
  }

  function handleFinInputClick() {
    activeKeypadTarget = 'fin';
  }

  function scrollMobileToSection(section) {
    if (!mobileSnapEl) return;
    if (section === 'table' && mobileTableSectionEl) {
      mobileTableSectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      mobileSnapEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  $: if (isInicioLocked && activeKeypadTarget === 'inicio') {
    activeKeypadTarget = 'fin';
  }

  $: keypadDisabled =
    savingForm ||
    savingCierre ||
    (!canAdd && !editingRowUuid) ||
    (Boolean(editingRowUuid) && !canEdit);

  function handleKeypadDigit(digit) {
    if (keypadDisabled) return;
    clearFormStatusNotice();
    const target = activeKeypadTarget === 'inicio' && !isInicioLocked ? 'inicio' : 'fin';
    if (target === 'inicio') {
      const current = formInicio === null || formInicio === undefined ? '' : String(formInicio);
      formInicio = current + String(digit);
      if (!isMobileViewport && inicioInputEl && !inicioInputEl.disabled) inicioInputEl.focus();
    } else {
      const current = formFin === null || formFin === undefined ? '' : String(formFin);
      formFin = current + String(digit);
      if (!isMobileViewport && finInputEl && !finInputEl.disabled) finInputEl.focus();
    }
  }

  function handleKeypadBackspace() {
    if (keypadDisabled) return;
    clearFormStatusNotice();
    const target = activeKeypadTarget === 'inicio' && !isInicioLocked ? 'inicio' : 'fin';
    if (target === 'inicio') {
      const current = formInicio === null || formInicio === undefined ? '' : String(formInicio);
      formInicio = current.slice(0, -1);
      if (!isMobileViewport && inicioInputEl && !inicioInputEl.disabled) inicioInputEl.focus();
    } else {
      const current = formFin === null || formFin === undefined ? '' : String(formFin);
      formFin = current.slice(0, -1);
      if (!isMobileViewport && finInputEl && !finInputEl.disabled) finInputEl.focus();
    }
  }

  // Modal de edición rápida cronológica (para último global, último de cada valor e Inicio Editable)
  let quickEditModal = {
    open: false,
    row: null,
    rowId: '',
    rowNumber: 0,
    isGlobalLast: false,
    valorNombre: '',
    valorColor: '#3b82f6',
    rangoNombre: '',
    rowTime: '',
    inicio: '',
    fin: '',
    cierreFin: '',
    inicioEditable: true,
    prevSameValorInfo: null,
    saving: false,
    deleting: false
  };
  let quickEditFinEl = null;
  let qeActiveField = 'fin'; // 'inicio' | 'fin' | 'cierreFin'

  function selectQeField(field) {
    if (quickEditModal.saving || quickEditModal.deleting) return;
    if (field === 'inicio' && !quickEditModal.inicioEditable) return;
    qeActiveField = field;
  }

  function handleQeKeypadDigit(digit) {
    if (!quickEditModal.open || quickEditModal.saving || quickEditModal.deleting || !canEdit) return;
    const field = qeActiveField === 'inicio' && !quickEditModal.inicioEditable ? 'fin' : qeActiveField;
    const current = quickEditModal[field] === null || quickEditModal[field] === undefined
      ? ''
      : String(quickEditModal[field]);
    quickEditModal = {
      ...quickEditModal,
      [field]: current + String(digit)
    };
  }

  function handleQeKeypadBackspace() {
    if (!quickEditModal.open || quickEditModal.saving || quickEditModal.deleting || !canEdit) return;
    const field = qeActiveField === 'inicio' && !quickEditModal.inicioEditable ? 'fin' : qeActiveField;
    const current = quickEditModal[field] === null || quickEditModal[field] === undefined
      ? ''
      : String(quickEditModal[field]);
    quickEditModal = {
      ...quickEditModal,
      [field]: current.slice(0, -1)
    };
  }

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  let unsubRoute = null;
  let unsubWs = null;

  function formatTimeCaracas(val) {
    if (!val) return '';
    try {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return '';
      const parts = {};
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Caracas',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      for (const p of fmt.formatToParts(d)) {
        parts[p.type] = p.value;
      }
      const hh = parts.hour === '24' ? '00' : (parts.hour || '00');
      const mm = parts.minute || '00';
      return `${hh}:${mm}`;
    } catch {
      return '';
    }
  }

  $: formatMoney = (val) => {
    const n = Number(val);
    const d = decimalesVisuales;
    if (!Number.isFinite(n)) return (0).toFixed(d);
    return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  };

  function formatDateDisplay(val) {
    if (!val) return '—';
    const str = String(val).trim();
    const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (match) {
      return `${match[3].padStart(2, '0')}/${match[2].padStart(2, '0')}/${match[1]}`;
    }
    const ddmmyyyy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (ddmmyyyy) {
      return `${ddmmyyyy[1].padStart(2, '0')}/${ddmmyyyy[2].padStart(2, '0')}/${ddmmyyyy[3]}`;
    }
    return str;
  }

  $: formatSeriesLabel = (totalCartones) => {
    const total = Math.max(0, Math.trunc(Number(totalCartones || 0)));
    if (!Number.isFinite(total) || total === 0) return '';
    const cps = cartonesPorSerie;
    const seriesEnteras = Math.floor(total / cps);
    const resto = total % cps;
    const serieTxt = seriesEnteras === 1 ? 'Serie' : 'Series';
    const cartonTxt = resto === 1 ? 'Cartón' : 'Cartones';
    if (resto === 0) {
      return `${seriesEnteras.toLocaleString('en-US')} ${serieTxt}`;
    }
    if (seriesEnteras === 0) {
      return `${resto} ${cartonTxt}`;
    }
    return `${seriesEnteras.toLocaleString('en-US')} ${serieTxt} + ${resto} ${cartonTxt}`;
  };

  $: formatSeries = (totalCartones) => {
    const total = Math.max(0, Math.trunc(Number(totalCartones || 0)));
    if (!Number.isFinite(total) || total === 0) return '0';
    const cps = cartonesPorSerie;
    const seriesEnteras = Math.floor(total / cps);
    const resto = total % cps;
    if (resto === 0) {
      return seriesEnteras.toLocaleString('en-US');
    }
    const unidad = resto === 1 ? 'Cartón' : 'Cartones';
    return `${seriesEnteras.toLocaleString('en-US')} + ${resto} ${unidad}`;
  };

  function formatInt(val) {
    const n = Number(val ?? 0);
    if (!Number.isFinite(n)) return '0';
    return Math.trunc(n).toLocaleString('en-US');
  }

  function calcTotalCartones(row) {
    const ini = Number(row?.inicio ?? 0);
    const fin = Number(row?.fin ?? 0);
    if (!Number.isFinite(ini) || !Number.isFinite(fin) || fin < ini) return 0;
    return (fin - ini) + 1;
  }

  function calcTotalCartonesCierre(row) {
    const ciRaw = row?.cierre_inicio;
    const cfRaw = row?.cierre_fin;
    if (ciRaw === null || ciRaw === undefined || String(ciRaw).trim() === '') return 0;
    if (cfRaw === null || cfRaw === undefined || String(cfRaw).trim() === '') return 0;
    const ci = Number(ciRaw);
    const cf = Number(cfRaw);
    if (!Number.isFinite(ci) || !Number.isFinite(cf) || cf < ci) return 0;
    return (cf - ci) + 1;
  }

  function applySequentialInicioForNew(list, targetValorUuid = formValorUuid) {
    if (editingRowUuid) return;
    const targetVal = String(targetValorUuid || '').trim();
    const matchingRows = Array.isArray(list)
      ? list.filter((r) => String(r.valor_carton_uuid || '').trim() === targetVal)
      : [];

    if (matchingRows.length > 0) {
      const lastRow = matchingRows[matchingRows.length - 1];
      const hasCierreFin = lastRow.cierre_fin !== null && lastRow.cierre_fin !== undefined && String(lastRow.cierre_fin).trim() !== '';
      const lastEndVal = hasCierreFin ? lastRow.cierre_fin : lastRow.fin;
      const lastEndNum = lastEndVal !== null && lastEndVal !== undefined && String(lastEndVal).trim() !== ''
        ? Math.trunc(Number(lastEndVal))
        : NaN;
      formInicio = Number.isFinite(lastEndNum) ? String(lastEndNum + 1) : '';
      isInicioLocked = formInicio !== '';
    } else {
      formInicio = '';
      isInicioLocked = false;
    }
  }

  async function parseJsonSafe(res) {
    const contentType = String(res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    if (!contentType.includes('application/json')) {
      const trimmed = rawText.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          return JSON.parse(trimmed);
        } catch {}
      }
      throw new Error(`El servidor respondió HTTP ${res.status} (respuesta HTML/no-JSON; verifica si el backend está activo)`);
    }
    try {
      return rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error(`Respuesta JSON inválida del servidor (HTTP ${res.status})`);
    }
  }

  async function loadLibroBingo(id) {
    if (!id) return;
    isLoadingLibro = true;
    loadError = null;
    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${id}`));
      const json = await parseJsonSafe(res);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'No se pudo cargar el libro de bingo');
      }
      libro = json.data;

      await Promise.all([
        loadConfiguracionBingoDeSala(libro?.sala_uuid || libro?.sala_id),
        loadRangosDeSala(libro?.sala_uuid || libro?.sala_id),
        loadValoresCartones(libro?.sala_uuid || libro?.sala_id),
        loadSubeYBajaRows(id, true)
      ]);
    } catch (err) {
      loadError = err.message || 'Error cargando libro de bingo';
      libro = null;
    } finally {
      isLoadingLibro = false;
    }
  }

  async function loadConfiguracionBingoDeSala(salaUuid) {
    if (!salaUuid) {
      configBingoSala = { cartones_por_serie: 6, decimales_visuales: 2, permitir_precio_cero: true };
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/configuracion-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await parseJsonSafe(res);
      if (res.ok && json?.success && json?.data) {
        configBingoSala = {
          cartones_por_serie: Math.max(1, Math.trunc(Number(json.data.cartones_por_serie ?? 6))),
          decimales_visuales: Math.min(6, Math.max(0, Math.trunc(Number(json.data.decimales_visuales ?? 2)))),
          permitir_precio_cero: json.data.permitir_precio_cero !== undefined ? Boolean(json.data.permitir_precio_cero) : true
        };
      }
    } catch (err) {
      console.warn('Error cargando configuracion_bingo de la sala:', err);
      configBingoSala = { cartones_por_serie: 6, decimales_visuales: 2, permitir_precio_cero: true };
    }
  }

  async function loadRangosDeSala(salaUuid) {
    if (!salaUuid) {
      rangosSala = [];
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/rangos-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await parseJsonSafe(res);
      if (res.ok && json?.success) {
        rangosSala = json.data || [];
        if (rangosSala.length > 0 && !rangosSala.some((r) => String(r.uuid || r.id) === String(formRangoUuid))) {
          formRangoUuid = String(rangosSala[0].uuid || rangosSala[0].id);
        }
      } else {
        rangosSala = [];
      }
    } catch (err) {
      console.warn('Error cargando rangos de bingo de la sala:', err);
      rangosSala = [];
    }
  }

  function syncValorToRoute(valUuid) {
    if (isPublic || !libroBingoId || !valUuid) return;
    const targetPath = activeSubvista === 'resumen'
      ? `bingo/operacion/${libroBingoId}/${valUuid}/resumen`
      : `bingo/operacion/${libroBingoId}/${valUuid}`;
    const currentClean = String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '').split('?')[0].trim();
    if (currentClean !== targetPath) {
      navigateToRoute(targetPath);
    }
  }

  async function loadValoresCartones(libroSalaUuid) {
    try {
      const res = await fetch(toBackendUrl('/api/master/valores-cartones'));
      const json = await parseJsonSafe(res);
      if (res.ok && json?.success) {
        allValoresCartones = json.data || [];
      } else {
        allValoresCartones = [];
      }
    } catch (err) {
      console.warn('Error cargando valores_cartones:', err);
      allValoresCartones = [];
    }

    const sUuid = String(libroSalaUuid || '');
    const matchFromRoute = routeValorUuid
      ? allValoresCartones.find((v) => String(v.uuid || v.id) === String(routeValorUuid))
      : null;

    if (matchFromRoute) {
      formValorUuid = String(matchFromRoute.uuid || matchFromRoute.id);
    } else {
      const salaDefault = allValoresCartones.find((v) => String(v.sala_uuid || v.sala_id) === sUuid);
      const fallback = salaDefault || allValoresCartones[0] || null;
      formValorUuid = fallback ? String(fallback.uuid || fallback.id) : '';
      if (formValorUuid) {
        routeValorUuid = formValorUuid;
        syncValorToRoute(formValorUuid);
      }
    }
    isValorLocked = true;
    applySequentialInicioForNew(rows, formValorUuid);
  }

  // Agrupar valores por sala, poniendo primero la sala del libro actual
  $: groupedValores = (() => {
    const currentSalaId = String(libro?.sala_uuid || libro?.sala_id || '');
    const map = new Map();
    for (const v of allValoresCartones) {
      const sId = String(v.sala_uuid || v.sala_id || 'sin-sala');
      const sName = v.sala_nombre || 'Sin Sala';
      if (!map.has(sId)) {
        map.set(sId, { salaId: sId, salaNombre: sName, isCurrentSala: sId === currentSalaId, items: [] });
      }
      map.get(sId).items.push(v);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.isCurrentSala && !b.isCurrentSala) return -1;
      if (!a.isCurrentSala && b.isCurrentSala) return 1;
      return a.salaNombre.localeCompare(b.salaNombre);
    });
  })();

  $: selectedValorObj = allValoresCartones.find((v) => String(v.uuid || v.id) === String(formValorUuid)) || null;

  function getRowValorColor(row) {
    if (!row?.valor_carton_uuid) return '';
    if (row.valor_carton_color) return row.valor_carton_color;
    const match = allValoresCartones.find((v) => String(v.uuid || v.id) === String(row.valor_carton_uuid));
    return match?.color || '';
  }

  function isRowValorInicioEditable(row, valoresList = allValoresCartones) {
    if (!row?.valor_carton_uuid) return false;
    if (row.valor_inicio_editable !== undefined && row.valor_inicio_editable !== null) {
      return Boolean(row.valor_inicio_editable);
    }
    const match = valoresList.find((v) => String(v.uuid || v.id) === String(row.valor_carton_uuid));
    return Boolean(match?.inicio_editable);
  }

  function formatValorOptionLabel(v) {
    if (!v) return '—';
    return String(v.nombre || '—');
  }

  async function unlockValorOnClick() {
    if (!isValorLocked) return;
    if (!canAdd && !canEdit) return;
    isValorLocked = false;
    await tick();
    if (valorSelectEl) {
      valorSelectEl.focus();
      try {
        if (typeof valorSelectEl.showPicker === 'function') {
          valorSelectEl.showPicker();
        }
      } catch {}
    }
  }

  function handleValorChange(event) {
    const newVal = String(event.currentTarget.value || '');
    clearFormStatusNotice();
    formValorUuid = newVal;
    routeValorUuid = newVal;
    isValorLocked = true;
    applySequentialInicioForNew(rows, newVal);
    if (newVal) {
      syncValorToRoute(newVal);
    }
  }

  async function loadSubeYBajaRows(id = libroBingoId, resetNewInicio = false) {
    if (!id) return;
    isLoadingRows = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${id}/sube-y-baja`));
      const json = await parseJsonSafe(res);
      if (res.ok && json?.success) {
        rows = json.data || [];
        if (resetNewInicio || !editingRowUuid) {
          applySequentialInicioForNew(rows);
        }
      }
    } catch (err) {
      console.warn('Error cargando sube y baja:', err);
    } finally {
      isLoadingRows = false;
    }
  }

  // Validación reactiva del formulario
  $: previewInicioNum = formInicio !== '' && formInicio !== null ? Number(formInicio) : NaN;
  $: previewFinNum = formFin !== '' && formFin !== null ? Number(formFin) : NaN;
  $: hasBothBounds = !Number.isNaN(previewInicioNum) && !Number.isNaN(previewFinNum);
  $: isFormRangeInvalid = hasBothBounds && previewInicioNum > previewFinNum;
  $: previewTotalCartones = hasBothBounds && !isFormRangeInvalid ? ((previewFinNum - previewInicioNum) + 1) : null;

  $: isSelectedValorInicioEditable = Boolean(selectedValorObj?.inicio_editable);

  async function unlockInicioOnDblClick() {
    if (!isInicioLocked || !isSelectedValorInicioEditable) return;
    if (!canAdd && !editingRowUuid) return;
    isInicioLocked = false;
    activeKeypadTarget = 'inicio';
    await tick();
    if (!isMobileViewport && inicioInputEl) {
      inicioInputEl.focus();
      inicioInputEl.select();
    }
  }

  async function focusFinInput() {
    activeKeypadTarget = 'fin';
    if (isMobileViewport) return;
    await tick();
    if (finInputEl && !finInputEl.disabled) {
      finInputEl.focus();
    }
    requestAnimationFrame(() => {
      if (finInputEl && !finInputEl.disabled) {
        finInputEl.focus();
      }
    });
  }

  async function handleSubmitForm() {
    if (!libroBingoId) return;
    if (editingRowUuid && !canEdit) {
      showFormStatusNotice('Sin permiso para editar', 'warning', 2600);
      return;
    }
    if (!editingRowUuid && !canAdd) {
      showFormStatusNotice('Sin permiso para agregar', 'warning', 2600);
      return;
    }

    if (String(formInicio).trim() === '' || String(formFin).trim() === '') {
      showFormStatusNotice('Complete los campos Inicio y Fin', 'warning', 2600);
      return;
    }

    const iniNum = Math.trunc(Number(formInicio));
    const finNum = Math.trunc(Number(formFin));
    if (Number.isNaN(iniNum) || Number.isNaN(finNum)) {
      showFormStatusNotice('Inicio y Fin deben ser números válidos', 'warning', 2600);
      return;
    }
    if (iniNum > finNum) {
      showFormStatusNotice('Inicio no puede ser mayor a Fin', 'error', 2800);
      return;
    }
    if (rangosSala.length > 0 && !formRangoUuid) {
      showFormStatusNotice('Seleccione un rango de bingo', 'warning', 2600);
      return;
    }

    const wasEditing = Boolean(editingRowUuid);
    const nextRowNum = rows.length + 1;

    savingForm = true;
    let savedOk = false;
    try {
      const url = editingRowUuid
        ? toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja/${editingRowUuid}`)
        : toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja`);
      const method = editingRowUuid ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inicio: iniNum,
          fin: finNum,
          rango_bingo_uuid: formRangoUuid || null,
          valor_carton_uuid: formValorUuid || null
        })
      });
      const json = await parseJsonSafe(res);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Error al guardar registro');
      }

      editingRowUuid = null;
      formFin = '';
      await loadSubeYBajaRows(libroBingoId, true);
      showFormStatusNotice(
        wasEditing ? '✓ Registro actualizado' : `✓ Registro #${nextRowNum} guardado (${formatInt((finNum - iniNum) + 1)} cart.)`,
        'success',
        2600
      );
      savedOk = true;
    } catch (err) {
      showFormStatusNotice(err.message || 'Error al guardar registro', 'error', 3200);
    } finally {
      savingForm = false;
    }

    if (savedOk) {
      await focusFinInput();
    }
  }

  async function startEditRow(row) {
    editingRowUuid = String(row.uuid || row.id);
    formInicio = String(row.inicio ?? '');
    formFin = String(row.fin ?? '');
    formRangoUuid = row.rango_bingo_uuid ? String(row.rango_bingo_uuid) : (rangosSala[0]?.uuid || '');
    isInicioLocked = false;
    deletingRowUuid = null;
    await tick();
    if (inicioInputEl) inicioInputEl.focus();
  }

  function cancelEditRow() {
    editingRowUuid = null;
    formFin = '';
    applySequentialInicioForNew(rows);
  }

  async function confirmDeleteRow(rowUuid) {
    if (!canDelete) {
      triggerToast('No tienes permiso para eliminar registros', 'warning');
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja/${rowUuid}`), {
        method: 'DELETE'
      });
      const json = await parseJsonSafe(res);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || json?.message || 'Error al eliminar registro');
      }
      triggerToast('Registro eliminado', 'success');
      if (editingRowUuid === rowUuid) cancelEditRow();
      deletingRowUuid = null;
      await loadSubeYBajaRows(libroBingoId, true);
    } catch (err) {
      triggerToast(err.message || 'Error al eliminar registro', 'error');
    }
  }

  // --- MODAL DE EDICIÓN RÁPIDA CRONOLÓGICA ---
  $: qeInicioNum = String(quickEditModal.inicio).trim() !== '' ? Math.trunc(Number(quickEditModal.inicio)) : NaN;
  $: qeFinNum = String(quickEditModal.fin).trim() !== '' ? Math.trunc(Number(quickEditModal.fin)) : NaN;
  $: qeHasInicioFin = !Number.isNaN(qeInicioNum) && !Number.isNaN(qeFinNum);
  $: qeRangeInvalid = qeHasInicioFin && qeInicioNum > qeFinNum;
  $: qeTotalCartones = qeHasInicioFin && !qeRangeInvalid ? ((qeFinNum - qeInicioNum) + 1) : 0;

  $: qeCierreInicioNum = !Number.isNaN(qeFinNum) ? qeFinNum + 1 : NaN;
  $: qeRawCierreFin = String(quickEditModal.cierreFin ?? '').trim();
  $: qeHasCierreInput = qeRawCierreFin !== '' && Number(qeRawCierreFin) !== 0;
  $: qeCierreFinNum = qeHasCierreInput ? Math.trunc(Number(qeRawCierreFin)) : NaN;
  $: qeCierreInvalid =
    qeHasCierreInput &&
    (Number.isNaN(qeCierreFinNum) || Number.isNaN(qeCierreInicioNum) || qeCierreFinNum < qeCierreInicioNum);
  $: qeTotalCierre = qeHasCierreInput && !qeCierreInvalid ? ((qeCierreFinNum - qeCierreInicioNum) + 1) : 0;
  $: qeTotalPartida = qeTotalCartones + qeTotalCierre;

  async function openQuickEditModal(row, rowNumber, isGlobalLast = false) {
    if (!row) return;
    if (!canEdit && !(isGlobalLast && canDelete)) return;
    const rowId = String(row.uuid || row.id || '');
    const rawVid = String(row.valor_carton_uuid || '').trim();
    const matchedValor = rawVid
      ? allValoresCartones.find((v) => String(v.uuid || v.id) === rawVid)
      : null;

    // Buscar registro anterior del mismo valor_carton_uuid para referencia cronológica
    const rowIdxInRows = rows.findIndex((r) => String(r.uuid || r.id) === rowId);
    let prevSameValorInfo = null;
    if (rowIdxInRows > 0) {
      for (let i = rowIdxInRows - 1; i >= 0; i--) {
        if (String(rows[i].valor_carton_uuid || '').trim() === rawVid) {
          const prevRow = rows[i];
          const hasPrevCF =
            prevRow.cierre_fin !== null &&
            prevRow.cierre_fin !== undefined &&
            String(prevRow.cierre_fin).trim() !== '';
          const prevEnd = hasPrevCF ? prevRow.cierre_fin : prevRow.fin;
          prevSameValorInfo = {
            rowNumber: i + 1,
            finalVal: prevEnd !== null && prevEnd !== undefined ? Math.trunc(Number(prevEnd)) : null
          };
          break;
        }
      }
    }

    const isValorInicioEditable = Boolean(row.valor_inicio_editable ?? matchedValor?.inicio_editable);
    const canEditInicio = !prevSameValorInfo || isValorInicioEditable;

    const matchedRango = row.rango_bingo_uuid
      ? rangosSala.find((rg) => String(rg.uuid || rg.id) === String(row.rango_bingo_uuid))
      : null;

    const hasCF =
      row.cierre_fin !== null &&
      row.cierre_fin !== undefined &&
      String(row.cierre_fin).trim() !== '';

    quickEditModal = {
      open: true,
      row,
      rowId,
      rowNumber,
      isGlobalLast: Boolean(isGlobalLast),
      valorNombre: row.valor_carton_nombre || matchedValor?.nombre || 'Sin Valor',
      valorColor: getRowValorColor(row) || '#3b82f6',
      rangoNombre: row.rango_nombre || matchedRango?.nombre || '',
      rowTime: formatTimeCaracas(row.created_at),
      inicio: row.inicio !== null && row.inicio !== undefined ? String(row.inicio) : '',
      fin: row.fin !== null && row.fin !== undefined ? String(row.fin) : '',
      cierreFin: hasCF ? String(row.cierre_fin) : '',
      inicioEditable: canEditInicio,
      prevSameValorInfo,
      saving: false,
      deleting: false
    };

    qeActiveField = 'fin';
    await tick();
    if (!isMobileViewport && quickEditFinEl && canEdit) {
      quickEditFinEl.focus();
      quickEditFinEl.select();
    }
  }

  function closeQuickEditModal() {
    if (quickEditModal.saving || quickEditModal.deleting) return;
    quickEditModal = { ...quickEditModal, open: false, row: null, rowId: '', isGlobalLast: false };
  }

  async function deleteQuickEditRow() {
    if (!quickEditModal.open || !quickEditModal.isGlobalLast || !quickEditModal.rowId) return;
    if (!canDelete || quickEditModal.saving || quickEditModal.deleting) return;

    quickEditModal = { ...quickEditModal, deleting: true };
    let deletedOk = false;
    try {
      const res = await fetch(
        toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja/${quickEditModal.rowId}`),
        { method: 'DELETE' }
      );
      const json = await parseJsonSafe(res);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || json?.message || 'Error al eliminar registro');
      }
      triggerToast(`Partida #${quickEditModal.rowNumber} eliminada`, 'success');
      if (editingRowUuid === quickEditModal.rowId) cancelEditRow();
      await loadSubeYBajaRows(libroBingoId, true);
      deletedOk = true;
    } catch (err) {
      triggerToast(err.message || 'Error al eliminar registro', 'error');
    } finally {
      quickEditModal = { ...quickEditModal, deleting: false };
    }

    if (deletedOk) {
      closeQuickEditModal();
      await focusFinInput();
    }
  }

  function handleQuickEditWindowKeydown(e) {
    if (quickEditModal.open && e.key === 'Escape') {
      e.preventDefault();
      closeQuickEditModal();
    }
  }

  async function saveQuickEditModal() {
    if (!quickEditModal.open || !quickEditModal.rowId || quickEditModal.saving) return;

    if (String(quickEditModal.inicio).trim() === '' || String(quickEditModal.fin).trim() === '') {
      triggerToast('Debe completar los campos Inicio y Fin', 'warning');
      return;
    }
    if (Number.isNaN(qeInicioNum) || Number.isNaN(qeFinNum)) {
      triggerToast('Inicio y Fin deben ser números válidos', 'warning');
      return;
    }
    if (qeInicioNum > qeFinNum) {
      triggerToast('Inicio no puede ser mayor a Fin', 'error');
      return;
    }

    let ciPayload = null;
    let cfPayload = null;
    if (qeHasCierreInput) {
      if (Number.isNaN(qeCierreFinNum)) {
        triggerToast('Cierre Fin debe ser un número válido', 'warning');
        return;
      }
      if (qeCierreFinNum < qeCierreInicioNum) {
        triggerToast(`Cierre Fin no puede ser menor a Cierre Inicio (${formatInt(qeCierreInicioNum)})`, 'error');
        return;
      }
      ciPayload = qeCierreInicioNum;
      cfPayload = qeCierreFinNum;
    }

    quickEditModal = { ...quickEditModal, saving: true };
    let savedOk = false;
    try {
      const res = await fetch(
        toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja/${quickEditModal.rowId}`),
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inicio: qeInicioNum,
            fin: qeFinNum,
            cierre_inicio: ciPayload,
            cierre_fin: cfPayload
          })
        }
      );
      const json = await parseJsonSafe(res);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Error al actualizar el registro');
      }

      triggerToast(`Partida #${quickEditModal.rowNumber} actualizada`, 'success');
      await loadSubeYBajaRows(libroBingoId, true);
      savedOk = true;
    } catch (err) {
      triggerToast(err.message || 'Error al actualizar el registro', 'error');
    } finally {
      quickEditModal = { ...quickEditModal, saving: false };
    }

    if (savedOk) {
      closeQuickEditModal();
      await focusFinInput();
    }
  }

  // --- DEFINIR CIERRE DEL REGISTRO ANTERIOR DEL VALOR SELECCIONADO DESDE EL FORMULARIO ---
  $: cierreTargetInfo = (() => {
    if (editingRowUuid || !Array.isArray(rows) || rows.length === 0) return null;
    const targetVal = String(formValorUuid || '').trim();
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (String(r.valor_carton_uuid || '').trim() === targetVal) {
        const hasCI = r.cierre_inicio !== null && r.cierre_inicio !== undefined && String(r.cierre_inicio).trim() !== '';
        const hasCF = r.cierre_fin !== null && r.cierre_fin !== undefined && String(r.cierre_fin).trim() !== '';
        if (hasCI || hasCF) return null;
        return {
          row: r,
          rowId: String(r.uuid || r.id || ''),
          rowNumber: i + 1,
          cierreInicio: Number.isFinite(Number(r.fin)) ? Math.trunc(Number(r.fin)) + 1 : null
        };
      }
    }
    return null;
  })();

  async function handleSubmitCierreFromForm() {
    if (!libroBingoId || !cierreTargetInfo || savingCierre || savingForm) return;
    if (!canEdit) {
      showFormStatusNotice('Sin permiso para definir el cierre', 'warning', 2600);
      return;
    }

    const { rowId, rowNumber, cierreInicio } = cierreTargetInfo;
    if (!rowId || cierreInicio === null) return;

    const rawFin = String(formFin ?? '').trim();
    // Si FIN está vacío, Cierre Fin toma el mismo valor de Cierre Inicio (1 cartón)
    const cfNum = rawFin === '' ? cierreInicio : Math.trunc(Number(rawFin));
    if (Number.isNaN(cfNum)) {
      showFormStatusNotice('Fin debe ser un número válido', 'warning', 2600);
      return;
    }
    if (cfNum < cierreInicio) {
      showFormStatusNotice(`Cierre no puede ser menor a ${formatInt(cierreInicio)}`, 'error', 2800);
      return;
    }

    savingCierre = true;
    let savedOk = false;
    try {
      const res = await fetch(
        toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja/${rowId}`),
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cierre_inicio: cierreInicio,
            cierre_fin: cfNum
          })
        }
      );
      const json = await parseJsonSafe(res);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Error guardando cierre');
      }

      formFin = '';
      await loadSubeYBajaRows(libroBingoId, true);
      showFormStatusNotice(
        `✓ Cierre #${rowNumber} guardado (${formatInt((cfNum - cierreInicio) + 1)} cart.)`,
        'success',
        2600
      );
      savedOk = true;
    } catch (err) {
      showFormStatusNotice(err.message || 'Error al guardar cierre', 'error', 3200);
    } finally {
      savingCierre = false;
    }

    if (savedOk) {
      await focusFinInput();
    }
  }

  // Orden en tabla Sube y Baja: alternable entre 1→N (asc) y N→1 (desc)
  let tableSortAsc = true;
  let displayRows = [];
  $: displayRows = Array.isArray(rows)
    ? (tableSortAsc ? rows : [...rows].reverse())
    : [];
  $: globalLastRow = Array.isArray(rows) && rows.length > 0 ? rows[rows.length - 1] : null;

  // Set con el UUID del último registro activo de cada valor_carton_uuid
  $: lastRowIdsByValor = (() => {
    const map = new Map();
    if (Array.isArray(rows)) {
      for (const r of rows) {
        const valKey = String(r.valor_carton_uuid || '').trim() || '__sin_valor__';
        const rid = String(r.uuid || r.id || '');
        if (rid) map.set(valKey, rid);
      }
    }
    return new Set(map.values());
  })();

  // Totales reactivos para footer y pestaña Resumen
  $: totals = rows.reduce(
    (acc, r) => {
      const tc = calcTotalCartones(r);
      const tcc = calcTotalCartonesCierre(r);
      acc.totalCartones += tc;
      acc.totalCartonesCierre += tcc;
      acc.totalPartidas += tc + tcc;
      return acc;
    },
    { totalCartones: 0, totalCartonesCierre: 0, totalPartidas: 0 }
  );

  $: leyendaValores = (() => {
    const salaId = String(libro?.sala_uuid || '');
    const seen = new Set();
    const list = [];

    for (const v of allValoresCartones) {
      if (salaId && String(v.sala_uuid || '') !== salaId) continue;
      const vid = String(v.uuid || v.id || '');
      if (!vid || seen.has(vid)) continue;
      seen.add(vid);
      list.push({
        uuid: vid,
        nombre: v.nombre || 'Sin nombre',
        color: v.color || '#3b82f6'
      });
    }

    for (const r of rows) {
      const vid = String(r.valor_carton_uuid || '');
      if (!vid || seen.has(vid)) continue;
      const matched = allValoresCartones.find((v) => String(v.uuid || v.id) === vid);
      seen.add(vid);
      list.push({
        uuid: vid,
        nombre: r.valor_carton_nombre || matched?.nombre || 'Valor',
        color: r.valor_carton_color || matched?.color || '#3b82f6'
      });
    }

    return list;
  })();

  function buildCuadreFromRows(sourceRows) {
    const map = new Map();

    // Solo incluir valores que tengan registros en el conjunto recibido
    for (const r of sourceRows) {
      const rawVid = String(r.valor_carton_uuid || '').trim();
      const key = rawVid || '__sin_valor__';

      if (!map.has(key)) {
        const matched = rawVid
          ? allValoresCartones.find((v) => String(v.uuid || v.id) === rawVid)
          : null;
        map.set(key, {
          key,
          nombre: rawVid ? (r.valor_carton_nombre || matched?.nombre || 'Sin nombre') : 'Sin Valor',
          color: rawVid ? (r.valor_carton_color || matched?.color || '#94a3b8') : '#94a3b8',
          valorReal: Number(r.valor_real ?? matched?.valor_real ?? 0),
          valorAlka: Number(r.valor_alka ?? matched?.valor_alka ?? 0),
          registros: 0,
          inicio: null,
          final: null,
          totalCartones: 0,
          totalAltK: 0,
          totalReal: 0
        });
      }

      const item = map.get(key);
      const tc = calcTotalCartones(r);
      const tcc = calcTotalCartonesCierre(r);
      const partidasRow = tc + tcc;

      if (item.registros === 0) {
        item.inicio = r.inicio !== null && r.inicio !== undefined ? Number(r.inicio) : null;
      }

      const hasCierreFin =
        r.cierre_fin !== null &&
        r.cierre_fin !== undefined &&
        String(r.cierre_fin).trim() !== '';
      const rowFinalVal = hasCierreFin ? r.cierre_fin : r.fin;
      item.final = rowFinalVal !== null && rowFinalVal !== undefined ? Number(rowFinalVal) : item.final;

      item.registros += 1;
      item.totalCartones += partidasRow;
    }

    const items = [];
    const totalsObj = { registros: 0, totalCartones: 0, totalAltK: 0, totalReal: 0 };
    for (const item of map.values()) {
      item.totalAltK = item.totalCartones * item.valorAlka;
      item.totalReal = item.totalCartones * item.valorReal;
      items.push(item);
      totalsObj.registros += item.registros;
      totalsObj.totalCartones += item.totalCartones;
      totalsObj.totalAltK += item.totalAltK;
      totalsObj.totalReal += item.totalReal;
    }

    return { items, totals: totalsObj };
  }

  $: cuadreGeneral = (() => {
    void allValoresCartones;
    return buildCuadreFromRows(rows);
  })();

  $: cuadreCartones = cuadreGeneral.items;
  $: cuadreTotals = cuadreGeneral.totals;

  async function handleCompartirReporte() {
    const id = libro?.uuid || libro?.id || libroBingoId;
    if (!id) return;
    const shareUrl = getPublicWebUrl(`/#/bingo/reporte/${id}`);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      triggerToast(`Enlace copiado al portapapeles: /#/bingo/reporte/${id}`, 'success');
    } catch {
      window.prompt('Copia el enlace del reporte:', shareUrl);
    }
  }

  function handleImprimirReporte() {
    window.print();
  }

  let lastLoadedPublicId = '';
  $: if (isPublic && libroBingoId && String(libroBingoId) !== String(lastLoadedPublicId)) {
    lastLoadedPublicId = String(libroBingoId);
    activeSubvista = 'resumen';
    loadLibroBingo(libroBingoId);
  }

  function parseRoute(routeStr) {
    if (!routeStr) return;
    const clean = String(routeStr).replace(/^#\/?/, '').replace(/^\//, '').split('?')[0].trim();
    const parts = clean.split('/').filter(Boolean);

    if (isPublic) {
      const pubMatch = clean.match(/(?:bingo\/reporte|reportes\/bingo(?:\/libro)?)\/([a-zA-Z0-9_-]+)/i);
      const parsedPubId = pubMatch ? pubMatch[1] : null;
      activeSubvista = 'resumen';
      if (parsedPubId && String(parsedPubId) !== String(lastLoadedPublicId)) {
        libroBingoId = parsedPubId;
        lastLoadedPublicId = String(parsedPubId);
        loadLibroBingo(parsedPubId);
      }
      return;
    }

    if (parts[0] === 'bingo' && parts[1] === 'operacion' && parts[2]) {
      const parsedId = parts[2];
      const p3 = parts[3] || '';
      const p4 = parts[4] || '';

      if (UUID_RE.test(p3)) {
        routeValorUuid = p3;
        if (formValorUuid !== p3) {
          formValorUuid = p3;
          applySequentialInicioForNew(rows, p3);
        }
        if (p4 === 'resumen') {
          activeSubvista = 'resumen';
        } else if (p4 === 'sube-y-baja' || !p4) {
          activeSubvista = 'sube-y-baja';
        }
      } else if (p3 === 'resumen') {
        activeSubvista = 'resumen';
      } else if (p3 === 'sube-y-baja') {
        activeSubvista = 'sube-y-baja';
      }

      if (parsedId !== libroBingoId) {
        libroBingoId = parsedId;
        editingRowUuid = null;
        formFin = '';
        isValorLocked = true;
        loadLibroBingo(libroBingoId);
        setupWs(libroBingoId);
      }
    }
  }

  function setupWs(id) {
    if (unsubWs) {
      unsubWs();
      unsubWs = null;
    }
    if (!id || isPublic) return;
    unsubWs = subscribeToLibroUpdates(id, ['sube_y_baja_bingo'], () => {
      loadSubeYBajaRows(id, false);
    });
  }

  onMount(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      mobileMediaQuery = window.matchMedia('(max-width: 768px)');
      isMobileViewport = mobileMediaQuery.matches;
      if (mobileMediaQuery.addEventListener) {
        mobileMediaQuery.addEventListener('change', syncMobileViewport);
      } else if (mobileMediaQuery.addListener) {
        mobileMediaQuery.addListener(syncMobileViewport);
      }
    }
    unsubRoute = currentRouteStore.subscribe((r) => parseRoute(r));
    if (isPublic) {
      activeSubvista = 'resumen';
      if (libroBingoId && String(libroBingoId) !== String(lastLoadedPublicId)) {
        lastLoadedPublicId = String(libroBingoId);
        loadLibroBingo(libroBingoId);
      }
    } else if (libroBingoId && !libro) {
      loadLibroBingo(libroBingoId);
      setupWs(libroBingoId);
    }
  });

  onDestroy(() => {
    clearFormStatusNotice();
    if (mobileMediaQuery) {
      if (mobileMediaQuery.removeEventListener) {
        mobileMediaQuery.removeEventListener('change', syncMobileViewport);
      } else if (mobileMediaQuery.removeListener) {
        mobileMediaQuery.removeListener(syncMobileViewport);
      }
    }
    if (unsubRoute) unsubRoute();
    if (unsubWs) unsubWs();
  });
</script>

<svelte:window on:keydown={handleQuickEditWindowKeydown} />

<div class="bingo-trabajo-container" class:is-public-report={isPublic}>
  <!-- Top Header Bar -->
  <div class="bingo-report-header">
    <div class="nav-left">
      <div class="header-titles">
        <div class="title-row">
          <h1 class="main-title">
            Operacion
            <span class="highlight-date">
              {libro?.descripcion ? formatDateDisplay(libro.descripcion) : (isLoadingLibro ? 'Cargando...' : '—')}
            </span>
          </h1>
          {#if libro?.sala_nombre || libro?.sala_nombre_comercial}
            <span class="badge-sala">{libro.sala_nombre || libro.sala_nombre_comercial}</span>
          {/if}
          {#if libro?.uuid}
            <span class="badge-id">#{String(libro.uuid).slice(0, 8)}</span>
          {/if}
          {#if !isPublic && $isWsConnectedStore}
            <span class="badge-live-ws no-print" title="Sincronización en tiempo real activa">Socket ON</span>
          {/if}
        </div>
        <p class="subtitle">
          Operación Bingo • {isPublic ? 'Resumen' : (SUBVISTAS.find((s) => s.id === activeSubvista)?.label || 'Sube y Baja')}
        </p>
      </div>
    </div>

    <div class="nav-right no-print">
      {#if isPublic}
        <button
          type="button"
          class="btn-resumen-action btn-resumen-print"
          on:click={handleImprimirReporte}
          title="Imprimir reporte"
        >
          <svg class="btn-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="6 9 6 2 18 2 18 9"></polyline>
            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
            <rect x="6" y="14" width="12" height="8"></rect>
          </svg>
          <span>Imprimir</span>
        </button>
      {:else}
        <button
          type="button"
          class="btn-back"
          on:click={() => navigateToRoute('bingo/operacion')}
        >
          <span class="icon">‹</span>
          <span>Volver<span class="btn-back-extra"> a Operacion</span></span>
        </button>
      {/if}
    </div>
  </div>

  <!-- Subviews Tab Bar (estilo ConfiguracionBingo / LibroTrabajo) -->
  {#if !isPublic}
    <div class="subvistas-tabs-wrapper no-print">
      <div class="subvistas-tabs" role="tablist" aria-label="Secciones del libro de Bingo">
        {#each SUBVISTAS as sub (sub.id)}
          <button
            type="button"
            role="tab"
            aria-selected={activeSubvista === sub.id}
            class="subvista-tab-btn"
            class:active={activeSubvista === sub.id}
            on:click={() => (activeSubvista = sub.id)}
          >
            <span class="tab-label">{sub.label}</span>
            <span class="tab-category-badge cat-{sub.categoryKey}">{sub.category}</span>
          </button>
        {/each}
      </div>

      {#if activeSubvista === 'resumen' && libro}
        <div class="resumen-bar-actions">
          <button
            type="button"
            class="btn-resumen-action btn-resumen-share"
            on:click={handleCompartirReporte}
            title="Copiar enlace público del reporte"
          >
            <svg class="btn-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="18" cy="5" r="3"></circle>
              <circle cx="6" cy="12" r="3"></circle>
              <circle cx="18" cy="19" r="3"></circle>
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
            </svg>
            <span>Compartir</span>
          </button>

          <button
            type="button"
            class="btn-resumen-action btn-resumen-print"
            on:click={handleImprimirReporte}
            title="Imprimir reporte de Resumen y Sube y Baja"
          >
            <svg class="btn-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 6 2 18 2 18 9"></polyline>
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
              <rect x="6" y="14" width="12" height="8"></rect>
            </svg>
            <span>Imprimir</span>
          </button>
        </div>
      {/if}
    </div>
  {/if}

  <!-- Main Workspace -->
  {#if isLoadingLibro}
    <div class="state-card">
      <p>Cargando libro de bingo...</p>
    </div>
  {:else if loadError}
    <div class="state-card error">
      <p>{loadError}</p>
      <button type="button" class="btn-retry" on:click={() => loadLibroBingo(libroBingoId)}>Reintentar</button>
    </div>
  {:else if libro}
    {#if activeSubvista === 'sube-y-baja'}
      <div class="datos-grid" bind:this={mobileSnapEl}>
        <!-- Tarjeta Izquierda: Formulario Sube y Baja -->
        <div class="card-form-datos">
          <div class="card-title-box">
            <div class="card-title-row">
              <h2 class="card-title">{editingRowUuid ? 'Editar Sube y Baja' : 'Sube y Baja'}</h2>
              {#if editingRowUuid}
                <span class="editing-pill">Editando</span>
              {/if}
            </div>
            <div class="title-underline"></div>
          </div>

          <form class="datos-form" on:submit|preventDefault={handleSubmitForm}>
            <!-- Selector de Valor de Cartón (1 clic para desbloquear y cambiar) -->
            <div class="form-section-box">
              <label class="field-label" for="syb-valor">VALOR CARTÓN</label>

              {#if allValoresCartones.length > 0}
                {#if isValorLocked}
                  <div
                    class="valor-locked-display"
                    role="button"
                    tabindex="0"
                    title="Clic para cambiar valor de cartón (o elegir de otra sala)"
                    on:click={unlockValorOnClick}
                    on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && unlockValorOnClick()}
                  >
                    <span class="valor-locked-text">
                      {#if selectedValorObj}
                        <span
                          class="valor-inline-color-dot"
                          style="background-color: {selectedValorObj.color || '#3b82f6'};"
                        ></span>
                        {formatValorOptionLabel(selectedValorObj)}
                        {#if selectedValorObj.sala_nombre && String(selectedValorObj.sala_uuid) !== String(libro?.sala_uuid)}
                          <span class="valor-other-sala-tag">{selectedValorObj.sala_nombre}</span>
                        {/if}
                      {:else}
                        Seleccionar valor...
                      {/if}
                    </span>
                    <span class="valor-locked-caret">▾</span>
                  </div>
                {:else}
                  <select
                    bind:this={valorSelectEl}
                    id="syb-valor"
                    class="field-input field-select"
                    value={formValorUuid}
                    on:change={handleValorChange}
                    on:blur={() => (isValorLocked = true)}
                    on:keydown={(e) => e.key === 'Escape' && (isValorLocked = true)}
                  >
                    {#each groupedValores as grp (grp.salaId)}
                      <optgroup label={grp.isCurrentSala ? `${grp.salaNombre} (Sala actual)` : grp.salaNombre}>
                        {#each grp.items as v (v.uuid || v.id)}
                          <option value={String(v.uuid || v.id)}>{formatValorOptionLabel(v)}</option>
                        {/each}
                      </optgroup>
                    {/each}
                  </select>
                {/if}
              {:else}
                <div class="no-rangos-hint">
                  No hay valores de cartones configurados. Créalos en <b>Bingo → Configuracion → Valores</b>.
                </div>
              {/if}
            </div>

            <!-- Inicio & Fin -->
            <div class="form-section-box">
              <div class="two-col-inputs">
                <div>
                  <label class="field-label" for="syb-inicio">INICIO</label>
                  <div
                    class="inicio-input-wrap"
                    role="group"
                    on:dblclick={unlockInicioOnDblClick}
                    title={isInicioLocked && isSelectedValorInicioEditable
                      ? 'Doble clic para desbloquear y editar Inicio'
                      : isInicioLocked
                        ? 'Correlativo automático según el último registro de este valor'
                        : ''}
                  >
                    {#if isInicioLocked && isSelectedValorInicioEditable}
                      <span class="inicio-lock-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                          <rect x="4" y="11" width="16" height="10" rx="2" />
                          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                        </svg>
                      </span>
                    {/if}
                    <input
                      bind:this={inicioInputEl}
                      id="syb-inicio"
                      type="number"
                      step="1"
                      inputmode={isMobileViewport ? 'none' : 'numeric'}
                      class="field-input"
                      class:field-locked={isInicioLocked}
                      class:field-locked-unlockable={isInicioLocked && isSelectedValorInicioEditable}
                      class:has-lock-icon={isInicioLocked && isSelectedValorInicioEditable}
                      class:field-keypad-active={isMobileViewport && !isInicioLocked && activeKeypadTarget === 'inicio'}
                      readonly={isInicioLocked || isMobileViewport}
                      placeholder="Ej. 1000"
                      bind:value={formInicio}
                      on:input={clearFormStatusNotice}
                      on:click={handleInicioInputClick}
                      on:focus={() => { if (!isInicioLocked) activeKeypadTarget = 'inicio'; }}
                      disabled={(isInicioLocked && !isSelectedValorInicioEditable) || savingForm || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
                    />
                  </div>
                </div>

                <div>
                  <label class="field-label" for="syb-fin">FIN</label>
                  <input
                    bind:this={finInputEl}
                    id="syb-fin"
                    type="number"
                    step="1"
                    inputmode={isMobileViewport ? 'none' : 'numeric'}
                    class="field-input"
                    class:field-keypad-active={isMobileViewport && activeKeypadTarget === 'fin'}
                    readonly={isMobileViewport}
                    placeholder="Ej. 1060"
                    bind:value={formFin}
                    on:input={clearFormStatusNotice}
                    on:click={handleFinInputClick}
                    on:focus={() => (activeKeypadTarget = 'fin')}
                    disabled={savingForm || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
                  />
                </div>
              </div>

              <div
                class="range-status-slot"
                class:is-notice={Boolean(formStatusNotice)}
                class:is-notice-success={formStatusNotice?.type === 'success'}
                class:is-notice-warning={formStatusNotice?.type === 'warning'}
                class:is-notice-error={formStatusNotice?.type === 'error'}
                class:is-notice-info={formStatusNotice?.type === 'info'}
                class:is-error={!formStatusNotice && isFormRangeInvalid}
                class:is-valid={!formStatusNotice && !isFormRangeInvalid && previewTotalCartones !== null}
              >
                {#if formStatusNotice}
                  <span class="range-status-notice-text">{formStatusNotice.text}</span>
                {:else if isFormRangeInvalid}
                  <span class="range-status-error-text">Inicio no puede ser mayor a Fin.</span>
                {:else if previewTotalCartones !== null}
                  <span class="range-status-metric">Cartones: <b>{formatInt(previewTotalCartones)}</b></span>
                  <span class="range-status-metric range-status-series">Series: <b>{formatSeries(previewTotalCartones)}</b></span>
                {:else}
                  <span class="range-status-metric is-muted">Cartones: <b>0</b></span>
                  <span class="range-status-metric is-muted">Series: <b>0</b></span>
                {/if}
              </div>
            </div>

            <!-- Botonera numérica rápida (3x3 + 0 y Borrar a la derecha) -->
            <div class="form-section-box keypad-section-box" role="group" aria-label="Teclado numérico rápido">
              <div class="keypad-layout">
                <div class="keypad-digits-grid">
                  {#each [1, 2, 3, 4, 5, 6, 7, 8, 9] as digit (digit)}
                    <button
                      type="button"
                      class="keypad-btn"
                      disabled={keypadDisabled}
                      on:mousedown|preventDefault
                      on:click={() => handleKeypadDigit(digit)}
                    >
                      {digit}
                    </button>
                  {/each}
                </div>
                <div class="keypad-side-col">
                  <button
                    type="button"
                    class="keypad-btn keypad-btn-tall keypad-btn-zero"
                    disabled={keypadDisabled}
                    on:mousedown|preventDefault
                    on:click={() => handleKeypadDigit(0)}
                  >
                    0
                  </button>
                  <button
                    type="button"
                    class="keypad-btn keypad-btn-tall keypad-btn-delete"
                    title="Borrar último dígito"
                    aria-label="Borrar último dígito"
                    disabled={keypadDisabled}
                    on:mousedown|preventDefault
                    on:click={handleKeypadBackspace}
                  >
                    <span class="keypad-del-text">Borrar</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Selector de Rango Bingo de esta sala (estilo radio-cards) -->
            <div class="form-section-box">
              <span class="field-label">RANGO BINGO: *</span>
              {#if rangosSala.length > 0}
                <div class="rangos-radio-grid" role="radiogroup" aria-label="Seleccionar rango de bingo">
                  {#each rangosSala as r (r.uuid || r.id)}
                    {@const rId = String(r.uuid || r.id)}
                    {@const isSelected = String(formRangoUuid) === rId}
                    {@const isDisabled = savingForm || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
                    <label
                      class="radio-option"
                      class:selected={isSelected}
                      class:disabled={isDisabled}
                    >
                      <input
                        type="radio"
                        name="form-rango-bingo"
                        value={rId}
                        bind:group={formRangoUuid}
                        disabled={isDisabled}
                      />
                      <span class="radio-text">{r.nombre}</span>
                    </label>
                  {/each}
                </div>
              {:else}
                <div class="no-rangos-hint">
                  No hay rangos configurados para esta sala. Créalos en <b>Bingo → Configuracion → Rangos</b>.
                </div>
              {/if}
            </div>

            <div class="form-actions">
              {#if !editingRowUuid && cierreTargetInfo && canEdit}
                <button
                  type="submit"
                  class="btn-primary-save"
                  disabled={savingForm || savingCierre || isFormRangeInvalid || !canAdd}
                  title="Guardar nuevo registro #{rows.length + 1}"
                >
                  {savingForm ? 'Guardando...' : `Guardar #${rows.length + 1}`}
                </button>
                <button
                  type="button"
                  class="btn-cierre-dark"
                  disabled={savingForm || savingCierre || isFormRangeInvalid}
                  title="Guardar cierre de la partida #{cierreTargetInfo.rowNumber} (desde {formatInt(cierreTargetInfo.cierreInicio)})"
                  on:click={handleSubmitCierreFromForm}
                >
                  {savingCierre ? 'Cerrando...' : `Cierre #${cierreTargetInfo.rowNumber}`}
                </button>
              {:else}
                <button
                  type="submit"
                  class="btn-primary-save"
                  disabled={savingForm || savingCierre || isFormRangeInvalid || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
                >
                  {savingForm ? 'Guardando...' : editingRowUuid ? 'Actualizar' : `Guardar Registro #${rows.length + 1}`}
                </button>
                {#if editingRowUuid}
                  <button type="button" class="btn-secondary-cancel" on:click={cancelEditRow}>
                    Cancelar
                  </button>
                {/if}
              {/if}
            </div>
            <button
              type="button"
              class="mobile-section-cue"
              on:click={() => scrollMobileToSection('table')}
            >
              <span>↓ Ver partidas ({rows.length})</span>
            </button>
          </form>
        </div>

        <!-- Columna Derecha: Leyenda de colores + Totales + Tabla Sube y Baja -->
        <div class="right-column" bind:this={mobileTableSectionEl}>
          <button
            type="button"
            class="mobile-section-cue mobile-section-cue-up"
            on:click={() => scrollMobileToSection('form')}
          >
            <span>↑ Volver a Sube y Baja</span>
          </button>
          {#if leyendaValores.length > 0}
            <div class="cierre-help-strip">
              <div class="color-legend-items">
                {#each leyendaValores as item (item.uuid)}
                  <span class="color-legend-chip">
                    <span class="color-legend-dot" style="background-color: {item.color};"></span>
                    <span>{item.nombre}</span>
                  </span>
                {/each}
              </div>
            </div>
          {/if}

          {#if rows.length > 0}
            <div class="totals-top-strip">
              <button
                type="button"
                class="btn-sort-order"
                class:is-desc={!tableSortAsc}
                title={tableSortAsc
                  ? 'Orden actual: de arriba hacia abajo (1 → ' + rows.length + '). Clic para invertir'
                  : 'Orden actual: de abajo hacia arriba (' + rows.length + ' → 1). Clic para invertir'}
                aria-label="Alternar orden de partidas"
                on:click={() => (tableSortAsc = !tableSortAsc)}
              >
                <svg class="sort-order-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  {#if tableSortAsc}
                    <path d="M12 5v14" />
                    <path d="m17 14-5 5-5-5" />
                  {:else}
                    <path d="M12 19V5" />
                    <path d="m7 10 5-5 5 5" />
                  {/if}
                </svg>
                <span class="sort-order-tag">{tableSortAsc ? '1→' + rows.length : rows.length + '→1'}</span>
              </button>
              <div class="totals-top-item totals-top-partidas">
                <span class="totals-top-label">Partidas</span>
                <span class="totals-top-val">{rows.length}</span>
              </div>
              <div class="totals-top-item totals-top-inicios">
                <span class="totals-top-label">Inicios y Finales</span>
                <div class="totals-top-val-row">
                  <span class="totals-top-val td-accent-blue">{formatInt(totals.totalCartones)}</span>
                  {#if totals.totalCartones > 0}
                    <span class="series-sub">{formatSeriesLabel(totals.totalCartones)}</span>
                  {/if}
                </div>
              </div>
              <div class="totals-top-item totals-top-cierre">
                <span class="totals-top-label">Cierre</span>
                <div class="totals-top-val-row">
                  <span class="totals-top-val td-accent-amber">{formatInt(totals.totalCartonesCierre)}</span>
                  {#if totals.totalCartonesCierre > 0}
                    <span class="series-sub">{formatSeriesLabel(totals.totalCartonesCierre)}</span>
                  {/if}
                </div>
              </div>
              <div class="totals-top-item totals-top-final">
                <span class="totals-top-label">Totales</span>
                <div class="totals-top-val-row">
                  <span class="totals-top-val td-accent-green">{formatInt(totals.totalPartidas)}</span>
                  {#if totals.totalPartidas > 0}
                    <span class="series-sub">{formatSeriesLabel(totals.totalPartidas)}</span>
                  {/if}
                </div>
              </div>
            </div>
          {/if}

          {#if globalLastRow}
            {@const lpNumber = rows.length}
            {@const lpCartones = calcTotalCartones(globalLastRow)}
            {@const lpCierre = calcTotalCartonesCierre(globalLastRow)}
            {@const lpTotal = lpCartones + lpCierre}
            {@const lpHasCierre = (globalLastRow.cierre_inicio !== null && globalLastRow.cierre_inicio !== undefined) || (globalLastRow.cierre_fin !== null && globalLastRow.cierre_fin !== undefined)}
            {@const lpTime = formatTimeCaracas(globalLastRow.created_at)}
            {@const lpColor = getRowValorColor(globalLastRow)}
            {@const lpCanClick = canEdit || canDelete}
            <div
              class="last-partida-card"
              class:last-partida-clickable={lpCanClick}
              role="button"
              tabindex="0"
              title={lpCanClick ? `Clic para editar o eliminar la última partida (#${lpNumber})` : `Última partida (#${lpNumber})`}
              on:click={() => lpCanClick && openQuickEditModal(globalLastRow, lpNumber, true)}
              on:keydown={(e) => {
                if (lpCanClick && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  openQuickEditModal(globalLastRow, lpNumber, true);
                }
              }}
            >
              <div class="last-partida-header">
                <div class="last-partida-title-group">
                  <span class="last-partida-label">Última Partida</span>
                  {#if globalLastRow.valor_carton_nombre}
                    <span class="last-partida-valor-chip">
                      {#if lpColor}
                        <span class="color-legend-dot" style="background-color: {lpColor};"></span>
                      {/if}
                      <span>{globalLastRow.valor_carton_nombre}</span>
                    </span>
                  {/if}
                </div>
                {#if lpCanClick}
                  <span class="last-partida-edit-hint">Clic para editar</span>
                {/if}
              </div>

              <div class="table-wrapper">
                <table class="datos-table last-partida-table">
                  <tbody>
                    <tr class="datos-row last-partida-row">
                      <td
                        class="td-center td-index"
                        class:td-index-colored={Boolean(lpColor)}
                        style={lpColor ? `background-color: ${lpColor};` : ''}
                      >
                        <div class="num-time-stack">
                          <span class="row-num-val">{lpNumber}</span>
                          {#if lpTime}
                            <span class="row-time-tiny">{lpTime}</span>
                          {/if}
                        </div>
                      </td>
                      <td class="td-inicios-group">
                        <div class="inicios-combined-box">
                          <div class="diag-cell diag-box-inline">
                            <svg class="diag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                              <line x1="0" y1="100" x2="100" y2="0" stroke="#cbd5e1" stroke-width="1.2" vector-effect="non-scaling-stroke" />
                            </svg>
                            <span class="diag-top-left td-num">{formatInt(globalLastRow.inicio)}</span>
                            <span class="diag-bottom-right td-num">{formatInt(globalLastRow.fin)}</span>
                          </div>
                          <div class="cartones-stack inicios-cartones-meta">
                            <span class="td-num td-accent-blue">{formatInt(lpCartones)}</span>
                            {#if lpCartones > 0}
                              <span class="series-sub">{formatSeriesLabel(lpCartones)}</span>
                            {/if}
                          </div>
                        </div>
                      </td>
                      <td class="td-cierre-group">
                        <div class="cierre-triple-box">
                          <div class="diag-cell diag-box-inline">
                            <svg class="diag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                              <line x1="0" y1="100" x2="100" y2="0" stroke="#cbd5e1" stroke-width="1.2" vector-effect="non-scaling-stroke" />
                            </svg>
                            {#if lpHasCierre && globalLastRow.cierre_inicio !== null && globalLastRow.cierre_inicio !== undefined}
                              <span class="diag-top-left td-num">{formatInt(globalLastRow.cierre_inicio)}</span>
                            {/if}
                            {#if lpHasCierre && globalLastRow.cierre_fin !== null && globalLastRow.cierre_fin !== undefined}
                              <span class="diag-bottom-right td-num">{formatInt(globalLastRow.cierre_fin)}</span>
                            {/if}
                          </div>
                          <div class="cierre-meta-stack">
                            <span class="cierre-total-badge" class:has-val={lpCierre > 0}>
                              {formatInt(lpCierre)}
                            </span>
                            {#if lpCierre > 0}
                              <span class="series-sub">{formatSeriesLabel(lpCierre)}</span>
                            {/if}
                          </div>
                        </div>
                      </td>
                      <td class="td-right td-num">
                        <div class="cartones-stack cartones-stack-right">
                          <span class="td-accent-green">{formatInt(lpTotal)}</span>
                          {#if lpTotal > 0}
                            <span class="series-sub">{formatSeriesLabel(lpTotal)}</span>
                          {/if}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          {/if}

          <div class="card-table-datos">
            <div class="table-wrapper">
              <table class="datos-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-center th-inicios-group">Inicios y Finales</th>
                    <th class="th-center th-cierre-group">Cierre</th>
                    <th class="th-right">Totales</th>
                  </tr>
                </thead>
                <tbody>
                  {#if isLoadingRows && rows.length === 0}
                    <tr>
                      <td colspan="4" class="td-empty">Cargando registros de Sube y Baja...</td>
                    </tr>
                  {:else if rows.length === 0}
                    <tr>
                      <td colspan="4" class="td-empty">
                        No hay registros de Sube y Baja para este libro todavía.
                      </td>
                    </tr>
                  {:else}
                    {#each displayRows as row, visualIdx (row.uuid || row.id)}
                      {@const rowNumber = tableSortAsc ? (visualIdx + 1) : (displayRows.length - visualIdx)}
                      {@const isGlobalLast = rowNumber === rows.length}
                      {@const rowId = String(row.uuid || row.id)}
                      {@const totalCartones = calcTotalCartones(row)}
                      {@const totalCierre = calcTotalCartonesCierre(row)}
                      {@const totalPartidas = totalCartones + totalCierre}
                      {@const hasSavedCierre = (row.cierre_inicio !== null && row.cierre_inicio !== undefined) || (row.cierre_fin !== null && row.cierre_fin !== undefined)}
                      {@const rowTime = formatTimeCaracas(row.created_at)}
                      {@const rowValorColor = getRowValorColor(row)}
                      {@const isLastOfValor = lastRowIdsByValor.has(rowId)}
                      {@const isRowInicioEditable = isRowValorInicioEditable(row, allValoresCartones)}
                      {@const canClickQuickEdit = (isGlobalLast && (canEdit || canDelete)) || (!isGlobalLast && canEdit && (isLastOfValor || isRowInicioEditable))}
                      <tr class="datos-row" class:row-editing={editingRowUuid === rowId}>
                        <td
                          class="td-center td-index"
                          class:td-index-colored={Boolean(rowValorColor)}
                          class:td-index-last-valor={isLastOfValor}
                          class:td-index-clickable={canClickQuickEdit}
                          class:td-index-quick-edit={canClickQuickEdit}
                          style={rowValorColor ? `background-color: ${rowValorColor};` : ''}
                        >
                          {#if canClickQuickEdit}
                            <button
                              type="button"
                              class="index-cell-btn"
                              title="Clic para editar {isGlobalLast ? 'o eliminar ' : ''}— {row.valor_carton_nombre || 'Valor'} (#{rowNumber})"
                              on:click={() => openQuickEditModal(row, rowNumber, isGlobalLast)}
                            >
                              <span class="num-time-stack">
                                <span class="row-num-val">{rowNumber}</span>
                                {#if rowTime}
                                  <span class="row-time-tiny">{rowTime}</span>
                                {/if}
                              </span>
                            </button>
                          {:else}
                            <div
                              class="num-time-stack"
                              title={row.valor_carton_nombre ? `Valor: ${row.valor_carton_nombre}` : ''}
                            >
                              <span class="row-num-val">{rowNumber}</span>
                              {#if rowTime}
                                <span class="row-time-tiny">{rowTime}</span>
                              {/if}
                            </div>
                          {/if}
                        </td>
                        <td class="td-inicios-group">
                          <div class="inicios-combined-box">
                            <div class="diag-cell diag-box-inline">
                              <svg class="diag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                                <line x1="0" y1="100" x2="100" y2="0" stroke="#cbd5e1" stroke-width="1.2" vector-effect="non-scaling-stroke" />
                              </svg>
                              <span class="diag-top-left td-num">{formatInt(row.inicio)}</span>
                              <span class="diag-bottom-right td-num">{formatInt(row.fin)}</span>
                            </div>
                            <div class="cartones-stack inicios-cartones-meta">
                              <span class="td-num td-accent-blue">{formatInt(totalCartones)}</span>
                              {#if totalCartones > 0}
                                <span class="series-sub">{formatSeriesLabel(totalCartones)}</span>
                              {/if}
                            </div>
                          </div>
                        </td>
                        <!-- Campo único Cierre: solo lectura (se define desde el botón Cierre del formulario) -->
                        <td class="td-cierre-group">
                          <div class="cierre-triple-box">
                            <div class="diag-cell diag-box-inline">
                              <svg class="diag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                                <line x1="0" y1="100" x2="100" y2="0" stroke="#cbd5e1" stroke-width="1.2" vector-effect="non-scaling-stroke" />
                              </svg>
                              {#if hasSavedCierre && row.cierre_inicio !== null && row.cierre_inicio !== undefined}
                                <span class="diag-top-left td-num">{formatInt(row.cierre_inicio)}</span>
                              {/if}
                              {#if hasSavedCierre && row.cierre_fin !== null && row.cierre_fin !== undefined}
                                <span class="diag-bottom-right td-num">{formatInt(row.cierre_fin)}</span>
                              {/if}
                            </div>

                            <div class="cierre-meta-stack">
                              <span class="cierre-total-badge" class:has-val={totalCierre > 0}>
                                {formatInt(totalCierre)}
                              </span>
                              {#if totalCierre > 0}
                                <span class="series-sub">{formatSeriesLabel(totalCierre)}</span>
                              {/if}
                            </div>
                          </div>
                        </td>

                        <td class="td-right td-num">
                          <div class="cartones-stack cartones-stack-right">
                            <span class="td-accent-green">{formatInt(totalPartidas)}</span>
                            {#if totalPartidas > 0}
                              <span class="series-sub">{formatSeriesLabel(totalPartidas)}</span>
                            {/if}
                          </div>
                        </td>
                      </tr>
                    {/each}
                  {/if}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    {:else if activeSubvista === 'resumen'}
      <!-- Pestaña Resumen -->
      <div class="resumen-wrapper">
        <!-- Tabla única TOTAL GENERAL / CUADRE DE CARTONES -->
        <div class="card-table-datos card-table-total">
          <div class="cuadre-header-bar cuadre-header-total">
            <div class="cuadre-header-left">
              <h3 class="cuadre-title">TOTAL GENERAL</h3>
            </div>
            <span class="cuadre-right-label">CUADRE DE CARTONES</span>
          </div>
          <div class="table-wrapper">
            <table class="datos-table cuadre-table">
              <thead>
                <tr>
                  <th class="th-left">Descripción</th>
                  <th class="th-right">Valor Real</th>
                  <th class="th-right">Valor Alt + K</th>
                  <th class="th-center">Inicio</th>
                  <th class="th-center">Final</th>
                  <th class="th-right">Total Cartones</th>
                  <th class="th-center">Total Partidas</th>
                  <th class="th-right">Total Alt + K</th>
                  <th class="th-right">Total Real</th>
                </tr>
              </thead>
              {#if cuadreCartones.length === 0}
                <tbody>
                  <tr>
                    <td colspan="9" class="td-empty">Aún no hay movimientos registrados en Sube y Baja.</td>
                  </tr>
                </tbody>
              {:else}
                <tbody>
                  {#each cuadreCartones as item, idx (item.key)}
                    <tr class="datos-row" class:cuadre-row-alt={idx % 2 === 1}>
                      <td class="td-left td-bold">
                        <span class="cuadre-desc-cell">
                          <span class="cuadre-color-dot" style="background-color: {item.color};"></span>
                          <span>{item.nombre}</span>
                        </span>
                      </td>
                      <td class="td-right td-num">{formatMoney(item.valorReal)}</td>
                      <td class="td-right td-num td-muted-num">{formatMoney(item.valorAlka)}</td>
                      <td class="td-center td-num">{item.inicio !== null ? formatInt(item.inicio) : '—'}</td>
                      <td class="td-center td-num">{item.final !== null ? formatInt(item.final) : '—'}</td>
                      <td class="td-right td-num">
                        <div class="cartones-stack cartones-stack-right">
                          <span class:td-accent-blue={item.totalCartones > 0}>{formatInt(item.totalCartones)}</span>
                          {#if item.totalCartones > 0}
                            <span class="series-sub">{formatSeriesLabel(item.totalCartones)}</span>
                          {/if}
                        </div>
                      </td>
                      <td class="td-center td-num">{formatInt(item.registros)}</td>
                      <td class="td-right td-num td-accent-indigo">{formatMoney(item.totalAltK)}</td>
                      <td class="td-right td-num td-accent-green">{formatMoney(item.totalReal)}</td>
                    </tr>
                  {/each}
                </tbody>
                <tfoot>
                  <tr class="totals-row">
                    <td colspan="5" class="td-left cuadre-totals-label">TOTALES</td>
                    <td class="td-right td-num">
                      <div class="cartones-stack cartones-stack-right">
                        <span>{formatInt(cuadreTotals.totalCartones)}</span>
                        {#if cuadreTotals.totalCartones > 0}
                          <span class="series-sub">{formatSeriesLabel(cuadreTotals.totalCartones)}</span>
                        {/if}
                      </div>
                    </td>
                    <td class="td-center td-num">{formatInt(cuadreTotals.registros)}</td>
                    <td class="td-right td-num td-accent-indigo">{formatMoney(cuadreTotals.totalAltK)}</td>
                    <td class="td-right td-num td-accent-green">{formatMoney(cuadreTotals.totalReal)}</td>
                  </tr>
                </tfoot>
              {/if}
            </table>
          </div>
        </div>

        <!-- Tabla de Sube y Baja en orden cronológico (#1 arriba → última partida abajo) -->
        {#if rows.length > 0}
          <div class="card-table-datos card-resumen-syb">
            <div class="cuadre-header-bar">
              <div class="cuadre-header-left">
                <h3 class="cuadre-title">SUBE Y BAJA</h3>
              </div>
              <span class="cuadre-right-label">{rows.length} {rows.length === 1 ? 'PARTIDA' : 'PARTIDAS'}</span>
            </div>
            <div class="table-wrapper">
              <table class="datos-table resumen-syb-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-center th-inicios-group">Inicios y Finales</th>
                    <th class="th-center th-cierre-group">Cierre</th>
                    <th class="th-right">Totales</th>
                  </tr>
                </thead>
                <tbody>
                  {#each rows as row, idx (row.uuid || row.id)}
                    {@const rowNumber = idx + 1}
                    {@const totalCartones = calcTotalCartones(row)}
                    {@const totalCierre = calcTotalCartonesCierre(row)}
                    {@const totalPartidas = totalCartones + totalCierre}
                    {@const hasSavedCierre = (row.cierre_inicio !== null && row.cierre_inicio !== undefined) || (row.cierre_fin !== null && row.cierre_fin !== undefined)}
                    {@const rowTime = formatTimeCaracas(row.created_at)}
                    {@const rowValorColor = getRowValorColor(row)}
                    <tr class="datos-row">
                      <td
                        class="td-center td-index"
                        class:td-index-colored={Boolean(rowValorColor)}
                        style={rowValorColor ? `background-color: ${rowValorColor};` : ''}
                        title={row.valor_carton_nombre ? `Valor: ${row.valor_carton_nombre}` : ''}
                      >
                        <div class="num-time-stack">
                          <span class="row-num-val">{rowNumber}</span>
                          {#if rowTime}
                            <span class="row-time-tiny">{rowTime}</span>
                          {/if}
                        </div>
                      </td>
                      <td class="td-inicios-group">
                        <div class="inicios-combined-box">
                          <div class="diag-cell diag-box-inline">
                            <svg class="diag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                              <line x1="0" y1="100" x2="100" y2="0" stroke="#cbd5e1" stroke-width="1.2" vector-effect="non-scaling-stroke" />
                            </svg>
                            <span class="diag-top-left td-num">{formatInt(row.inicio)}</span>
                            <span class="diag-bottom-right td-num">{formatInt(row.fin)}</span>
                          </div>
                          <div class="cartones-stack inicios-cartones-meta">
                            <span class="td-num td-accent-blue">{formatInt(totalCartones)}</span>
                            {#if totalCartones > 0}
                              <span class="series-sub">{formatSeriesLabel(totalCartones)}</span>
                            {/if}
                          </div>
                        </div>
                      </td>
                      <td class="td-cierre-group">
                        <div class="cierre-triple-box">
                          <div class="diag-cell diag-box-inline">
                            <svg class="diag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                              <line x1="0" y1="100" x2="100" y2="0" stroke="#cbd5e1" stroke-width="1.2" vector-effect="non-scaling-stroke" />
                            </svg>
                            {#if hasSavedCierre && row.cierre_inicio !== null && row.cierre_inicio !== undefined}
                              <span class="diag-top-left td-num">{formatInt(row.cierre_inicio)}</span>
                            {/if}
                            {#if hasSavedCierre && row.cierre_fin !== null && row.cierre_fin !== undefined}
                              <span class="diag-bottom-right td-num">{formatInt(row.cierre_fin)}</span>
                            {/if}
                          </div>
                          <div class="cierre-meta-stack">
                            <span class="cierre-total-badge" class:has-val={totalCierre > 0}>
                              {formatInt(totalCierre)}
                            </span>
                            {#if totalCierre > 0}
                              <span class="series-sub">{formatSeriesLabel(totalCierre)}</span>
                            {/if}
                          </div>
                        </div>
                      </td>
                      <td class="td-right td-num">
                        <div class="cartones-stack cartones-stack-right">
                          <span class="td-accent-green">{formatInt(totalPartidas)}</span>
                          {#if totalPartidas > 0}
                            <span class="series-sub">{formatSeriesLabel(totalPartidas)}</span>
                          {/if}
                        </div>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>

{#if quickEditModal.open}
  <div
    class="qe-modal-backdrop"
    role="presentation"
    on:click|self={closeQuickEditModal}
  >
    <div
      class="qe-modal-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qe-modal-title"
    >
      <div class="qe-modal-header">
        <div class="qe-header-info">
          <div class="qe-title-line">
            <span
              class="qe-color-dot"
              style="background-color: {quickEditModal.valorColor};"
            ></span>
            <h3 id="qe-modal-title" class="qe-modal-title">
              Edición rápida · Partida #{quickEditModal.rowNumber}
            </h3>
          </div>
          <div class="qe-meta-pills">
            <span class="qe-pill-valor">{quickEditModal.valorNombre}</span>
            {#if quickEditModal.rangoNombre}
              <span class="qe-pill-rango">{quickEditModal.rangoNombre}</span>
            {/if}
            {#if quickEditModal.rowTime}
              <span class="qe-pill-time">{quickEditModal.rowTime}</span>
            {/if}
          </div>
        </div>
        <button
          type="button"
          class="qe-close-btn"
          aria-label="Cerrar"
          disabled={quickEditModal.saving}
          on:click={closeQuickEditModal}
        >
          ✕
        </button>
      </div>

      <form class="qe-modal-body" on:submit|preventDefault={saveQuickEditModal}>
        <!-- Paso 1: Inicios y Finales -->
        <div class="qe-section">
          <div class="qe-section-head">
            <span class="qe-step-badge">1</span>
            <span class="qe-section-title">Inicios y Finales</span>
          </div>

          <div class="qe-grid-2">
            <div class="qe-field">
              <label for="qe-inicio" class="qe-label">Inicio</label>
              <input
                id="qe-inicio"
                type="number"
                step="1"
                inputmode={isMobileViewport ? 'none' : 'numeric'}
                readonly={isMobileViewport || !quickEditModal.inicioEditable}
                class="qe-input"
                class:qe-input-locked={!quickEditModal.inicioEditable}
                class:qe-input-error={qeRangeInvalid}
                class:qe-input-keypad-active={isMobileViewport && quickEditModal.inicioEditable && qeActiveField === 'inicio'}
                disabled={!quickEditModal.inicioEditable || quickEditModal.saving}
                bind:value={quickEditModal.inicio}
                on:click={() => selectQeField('inicio')}
                on:focus={() => selectQeField('inicio')}
              />
              {#if !quickEditModal.inicioEditable && quickEditModal.prevSameValorInfo}
                <span class="qe-field-hint">
                  Correlativo al #{quickEditModal.prevSameValorInfo.rowNumber} (Fin: {formatInt(quickEditModal.prevSameValorInfo.finalVal)})
                </span>
              {/if}
            </div>

            <div class="qe-field">
              <label for="qe-fin" class="qe-label">Fin</label>
              <input
                id="qe-fin"
                bind:this={quickEditFinEl}
                type="number"
                step="1"
                inputmode={isMobileViewport ? 'none' : 'numeric'}
                readonly={isMobileViewport}
                class="qe-input"
                class:qe-input-error={qeRangeInvalid}
                class:qe-input-keypad-active={isMobileViewport && qeActiveField === 'fin'}
                disabled={quickEditModal.saving}
                bind:value={quickEditModal.fin}
                on:click={() => selectQeField('fin')}
                on:focus={() => selectQeField('fin')}
              />
            </div>
          </div>

          <div
            class="qe-feedback"
            class:qe-feedback-error={qeRangeInvalid}
            class:qe-feedback-blue={!qeRangeInvalid && qeTotalCartones > 0}
            class:qe-feedback-muted={!qeRangeInvalid && qeTotalCartones <= 0}
          >
            {#if qeRangeInvalid}
              <span>Inicio no puede ser mayor a Fin</span>
            {:else if qeTotalCartones > 0}
              <span>Cartones: <strong>{formatInt(qeTotalCartones)}</strong></span>
              <span class="qe-feedback-sub">{formatSeriesLabel(qeTotalCartones)}</span>
            {:else}
              <span>Cartones: <strong>0</strong></span>
              <span class="qe-feedback-sub">Series: 0</span>
            {/if}
          </div>
        </div>

        <!-- Paso 2: Cierre -->
        <div class="qe-section">
          <div class="qe-section-head qe-section-head-between">
            <div class="qe-section-head-left">
              <span class="qe-step-badge qe-step-amber">2</span>
              <span class="qe-section-title">Cierre</span>
            </div>
            {#if qeHasCierreInput}
              <button
                type="button"
                class="qe-clear-cierre-btn"
                disabled={quickEditModal.saving}
                on:click={() => {
                  quickEditModal = { ...quickEditModal, cierreFin: '' };
                }}
              >
                Quitar cierre
              </button>
            {/if}
          </div>

          <div class="qe-grid-2">
            <div class="qe-field">
              <label for="qe-cierre-inicio" class="qe-label">Cierre Inicio (Auto)</label>
              <input
                id="qe-cierre-inicio"
                type="text"
                class="qe-input qe-input-locked"
                disabled
                value={!Number.isNaN(qeCierreInicioNum) ? String(qeCierreInicioNum) : '—'}
              />
            </div>

            <div class="qe-field">
              <label for="qe-cierre-fin" class="qe-label">Cierre Fin</label>
              <input
                id="qe-cierre-fin"
                type="number"
                step="1"
                inputmode={isMobileViewport ? 'none' : 'numeric'}
                readonly={isMobileViewport}
                class="qe-input"
                class:qe-input-error={qeCierreInvalid}
                class:qe-input-keypad-active={isMobileViewport && qeActiveField === 'cierreFin'}
                disabled={quickEditModal.saving}
                placeholder={!Number.isNaN(qeCierreInicioNum) ? `Ej. ${qeCierreInicioNum}` : 'Opcional'}
                bind:value={quickEditModal.cierreFin}
                on:click={() => selectQeField('cierreFin')}
                on:focus={() => selectQeField('cierreFin')}
              />
            </div>
          </div>

          <div
            class="qe-feedback"
            class:qe-feedback-error={qeCierreInvalid}
            class:qe-feedback-amber={!qeCierreInvalid && qeTotalCierre > 0}
            class:qe-feedback-muted={!qeCierreInvalid && qeTotalCierre <= 0}
          >
            {#if qeCierreInvalid}
              <span>Cierre Fin menor a {formatInt(qeCierreInicioNum)}</span>
            {:else if qeTotalCierre > 0}
              <span>Cierre: <strong>{formatInt(qeTotalCierre)}</strong></span>
              <span class="qe-feedback-sub">{formatSeriesLabel(qeTotalCierre)}</span>
            {:else}
              <span class="qe-feedback-muted-text">Sin cierre (vacío o 0 para omitir)</span>
            {/if}
          </div>
        </div>

        <!-- Resumen total de la partida -->
        <div class="qe-total-bar">
          <span class="qe-total-label">Total Partida</span>
          <div class="qe-total-right">
            <span class="qe-total-num">{formatInt(qeTotalPartida)}</span>
            {#if qeTotalPartida > 0}
              <span class="qe-total-sub">{formatSeriesLabel(qeTotalPartida)}</span>
            {/if}
          </div>
        </div>

        <!-- Botonera numérica rápida móvil (solo visible en móvil) -->
        <div class="qe-keypad-box" role="group" aria-label="Teclado numérico edición rápida">
          <div class="keypad-layout">
            <div class="keypad-digits-grid">
              {#each [1, 2, 3, 4, 5, 6, 7, 8, 9] as digit (digit)}
                <button
                  type="button"
                  class="keypad-btn"
                  disabled={quickEditModal.saving || quickEditModal.deleting || !canEdit}
                  on:mousedown|preventDefault
                  on:click={() => handleQeKeypadDigit(digit)}
                >
                  {digit}
                </button>
              {/each}
            </div>
            <div class="keypad-side-col">
              <button
                type="button"
                class="keypad-btn keypad-btn-tall keypad-btn-zero"
                disabled={quickEditModal.saving || quickEditModal.deleting || !canEdit}
                on:mousedown|preventDefault
                on:click={() => handleQeKeypadDigit(0)}
              >
                0
              </button>
              <button
                type="button"
                class="keypad-btn keypad-btn-tall keypad-btn-delete"
                title="Borrar último dígito"
                aria-label="Borrar último dígito"
                disabled={quickEditModal.saving || quickEditModal.deleting || !canEdit}
                on:mousedown|preventDefault
                on:click={handleQeKeypadBackspace}
              >
                <span class="keypad-del-text">Borrar</span>
              </button>
            </div>
          </div>
        </div>

        <div class="qe-modal-footer">
          <div class="qe-footer-left">
            {#if quickEditModal.isGlobalLast && canDelete}
              <button
                type="button"
                class="qe-btn-delete"
                disabled={quickEditModal.saving || quickEditModal.deleting}
                on:click={deleteQuickEditRow}
              >
                {quickEditModal.deleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            {/if}
          </div>
          <div class="qe-footer-right">
            <button
              type="button"
              class="qe-btn-cancel"
              disabled={quickEditModal.saving || quickEditModal.deleting}
              on:click={closeQuickEditModal}
            >
              Cancelar
            </button>
            {#if canEdit}
              <button
                type="submit"
                class="qe-btn-save"
                disabled={quickEditModal.saving || quickEditModal.deleting || qeRangeInvalid || qeCierreInvalid || !qeHasInicioFin}
              >
                {quickEditModal.saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            {/if}
          </div>
        </div>
      </form>
    </div>
  </div>
{/if}

<style>
  .bingo-trabajo-container {
    display: flex;
    flex-direction: column;
    width: 100%;
    gap: 16px;
    box-sizing: border-box;
    animation: fadeIn 0.15s ease-out;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(3px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* Top Navigation Bar (estilo LibroTrabajoView) */
  .bingo-report-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #ffffff;
    padding: 16px 22px;
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    gap: 16px;
    flex-wrap: wrap;
  }

  .nav-left {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .main-title {
    margin: 0;
    font-size: 20px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.3px;
  }

  .highlight-date {
    color: #2563eb;
    margin-left: 4px;
  }

  .subtitle {
    margin: 3px 0 0 0;
    font-size: 12.5px;
    color: #64748b;
    font-weight: 500;
  }

  .badge-sala {
    font-size: 12px;
    font-weight: 800;
    padding: 3px 10px;
    border-radius: 7px;
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  }

  .badge-id {
    font-family: monospace;
    font-size: 11.5px;
    font-weight: 700;
    padding: 3px 8px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #475569;
  }

  .badge-live-ws {
    font-size: 10.5px;
    font-weight: 800;
    padding: 2px 8px;
    border-radius: 999px;
    background: #dcfce7;
    color: #15803d;
    border: 1px solid #bbf7d0;
  }

  .btn-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    color: #334155;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .btn-back:hover {
    background: #f1f5f9;
    color: #0f172a;
  }

  /* Subviews Tab Bar */
  .subvistas-tabs-wrapper {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 6px 10px 6px 6px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
    overflow-x: auto;
  }

  .resumen-bar-actions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .btn-resumen-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 9px 15px;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s ease;
  }

  .btn-action-icon {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
  }

  .btn-resumen-share {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1d4ed8;
  }

  .btn-resumen-share:hover {
    background: #dbeafe;
    border-color: #93c5fd;
  }

  .btn-resumen-print {
    background: #0f172a;
    border: 1px solid #0f172a;
    color: #ffffff;
  }

  .btn-resumen-print:hover {
    background: #1e293b;
  }

  .bingo-trabajo-container.is-public-report {
    max-width: 1180px;
    margin: 0 auto;
  }

  .subvistas-tabs {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: max-content;
  }

  .subvista-tab-btn {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 7px 18px;
    min-width: 130px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.15s ease;
    white-space: nowrap;
  }

  .subvista-tab-btn:hover {
    background: #f8fafc;
  }

  .subvista-tab-btn.active {
    background: #0f172a;
    box-shadow: 0 2px 4px rgba(15, 23, 42, 0.2);
  }

  .tab-label {
    font-size: 12.5px;
    font-weight: 700;
    color: #475569;
    line-height: 1.2;
  }

  .subvista-tab-btn:hover .tab-label {
    color: #0f172a;
  }

  .subvista-tab-btn.active .tab-label {
    color: #ffffff;
  }

  .tab-category-badge {
    display: inline-block;
    font-size: 7.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    padding: 0px 5px;
    border-radius: 3px;
    line-height: 1.3;
  }

  .tab-category-badge.cat-libro {
    background: #f3e8ff;
    color: #7e22ce;
    border: 1px solid #e9d5ff;
  }

  .tab-category-badge.cat-mesas {
    background: #dcfce7;
    color: #15803d;
    border: 1px solid #bbf7d0;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-libro {
    background: #9333ea;
    color: #ffffff;
    border: 1px solid #a855f7;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-mesas {
    background: #16a34a;
    color: #ffffff;
    border: 1px solid #22c55e;
  }

  /* Layout 2 columnas */
  .datos-grid {
    display: grid;
    grid-template-columns: 330px 1fr;
    gap: 20px;
    align-items: flex-start;
    width: 100%;
    box-sizing: border-box;
  }

  @media (max-width: 1120px) {
    .datos-grid {
      grid-template-columns: 1fr;
    }
  }

  .card-form-datos {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 20px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .card-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .card-title {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    color: #1e293b;
    letter-spacing: -0.2px;
  }

  .editing-pill {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 9px;
    border-radius: 10px;
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fde68a;
  }

  .title-underline {
    margin-top: 8px;
    height: 2px;
    background: #3b82f6;
    width: 100%;
    border-radius: 2px;
  }

  .datos-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .form-section-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .keypad-section-box {
    padding: 10px;
  }

  .keypad-layout {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    width: 100%;
    box-sizing: border-box;
  }

  .keypad-digits-grid {
    grid-column: 1 / 4;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .keypad-side-col {
    grid-column: 4 / 5;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .keypad-btn {
    height: 42px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    background: #ffffff;
    color: #0f172a;
    font-size: 16px;
    font-weight: 800;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    user-select: none;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
    transition: background 0.12s ease, border-color 0.12s ease, transform 0.08s ease, box-shadow 0.12s ease;
    padding: 0;
  }

  .keypad-btn:hover:not(:disabled) {
    background: #eff6ff;
    border-color: #93c5fd;
    color: #1d4ed8;
  }

  .keypad-btn:active:not(:disabled) {
    transform: translateY(1px);
    background: #dbeafe;
    box-shadow: none;
  }

  .keypad-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .keypad-btn-tall {
    flex: 1;
    height: auto;
    min-height: 0;
  }

  .keypad-btn-zero {
    font-size: 17px;
  }

  .keypad-btn-delete {
    background: #fef2f2;
    border-color: #fecaca;
    color: #dc2626;
  }

  .keypad-btn-delete:hover:not(:disabled) {
    background: #fee2e2;
    border-color: #fca5a5;
    color: #b91c1c;
  }

  .keypad-btn-delete:active:not(:disabled) {
    background: #fecaca;
  }

  .keypad-del-text {
    font-size: 13px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.2px;
  }

  .field-input.field-keypad-active {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
    background: #ffffff;
  }

  .mobile-section-cue {
    display: none;
  }

  .two-col-inputs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .field-label {
    display: block;
    font-size: 11.5px;
    font-weight: 800;
    color: #334155;
    letter-spacing: 0.3px;
    margin-bottom: 4px;
  }

  .input-lock-wrap {
    width: 100%;
  }

  .field-input {
    width: 100%;
    padding: 9px 11px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    background: #ffffff;
    color: #0f172a;
    font-size: 14px;
    font-weight: 700;
    box-sizing: border-box;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    -moz-appearance: textfield;
  }

  .field-input::-webkit-outer-spin-button,
  .field-input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .field-input:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
  }

  .inicio-input-wrap {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
  }

  .inicio-lock-icon {
    position: absolute;
    right: 9px;
    top: 50%;
    transform: translateY(-50%);
    width: 15px;
    height: 15px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #64748b;
    pointer-events: none;
    user-select: none;
    z-index: 2;
  }

  .inicio-lock-icon svg {
    width: 14px;
    height: 14px;
    display: block;
  }

  .field-input.has-lock-icon {
    padding-right: 32px;
  }

  .field-input.field-locked {
    background: #e2e8f0;
    color: #475569;
    cursor: not-allowed;
    border-style: dashed;
  }

  .field-input.field-locked-unlockable {
    cursor: pointer;
  }

  .field-select {
    cursor: pointer;
  }

  .valor-locked-display {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    padding: 9px 11px;
    border: 1px dashed #cbd5e1;
    border-radius: 6px;
    background: #e2e8f0;
    color: #334155;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    user-select: none;
    box-sizing: border-box;
    transition: all 0.15s ease;
  }

  .valor-locked-display:hover {
    border-color: #94a3b8;
    background: #dbeafe;
    color: #1e3a8a;
  }

  .valor-locked-text {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .valor-inline-color-dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid #ffffff;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
    flex-shrink: 0;
  }

  .valor-other-sala-tag {
    display: inline-block;
    margin-left: 6px;
    padding: 1px 6px;
    border-radius: 4px;
    background: #fef3c7;
    color: #92400e;
    font-size: 10px;
    font-weight: 800;
  }

  .valor-locked-caret {
    font-size: 11px;
    color: #64748b;
    flex-shrink: 0;
  }

  .rangos-radio-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .radio-option {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 11px;
    border: 1.5px solid #e2e8f0;
    border-radius: 8px;
    background: #ffffff;
    color: #1e293b;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
    user-select: none;
    box-sizing: border-box;
    min-width: 0;
  }

  .radio-option:hover:not(.disabled) {
    border-color: #cbd5e1;
    background: #f8fafc;
  }

  .radio-option.selected {
    border-color: #2563eb;
    background: #eff6ff;
    color: #2563eb;
    font-weight: 700;
    box-shadow: 0 1px 3px rgba(37, 99, 235, 0.12);
  }

  .radio-option.disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .radio-option input[type="radio"] {
    margin: 0;
    width: 15px;
    height: 15px;
    accent-color: #2563eb;
    cursor: pointer;
    flex-shrink: 0;
  }

  .radio-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .range-status-slot {
    height: 34px;
    min-height: 34px;
    max-height: 34px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    font-size: 12px;
    line-height: 1;
    color: #64748b;
    overflow: hidden;
    white-space: nowrap;
  }

  .range-status-slot.is-valid {
    color: #334155;
    background: #eff6ff;
    border-color: #bfdbfe;
  }

  .range-status-slot.is-error,
  .range-status-slot.is-notice-error {
    color: #dc2626;
    background: #fef2f2;
    border-color: #fecaca;
    font-weight: 700;
  }

  .range-status-slot.is-notice {
    justify-content: center;
    text-align: center;
    font-weight: 700;
  }

  .range-status-slot.is-notice-success {
    color: #15803d;
    background: #f0fdf4;
    border-color: #bbf7d0;
  }

  .range-status-slot.is-notice-warning {
    color: #b45309;
    background: #fffbeb;
    border-color: #fde68a;
  }

  .range-status-slot.is-notice-info {
    color: #1d4ed8;
    background: #eff6ff;
    border-color: #bfdbfe;
  }

  .range-status-notice-text,
  .range-status-error-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .range-status-metric {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .range-status-series {
    flex-shrink: 1;
    min-width: 0;
  }

  .range-status-metric.is-muted {
    color: #94a3b8;
  }

  .no-rangos-hint {
    font-size: 12px;
    color: #92400e;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 6px;
    padding: 8px 10px;
    line-height: 1.4;
  }

  .form-actions {
    display: flex;
    align-items: stretch;
    gap: 8px;
  }

  .btn-primary-save {
    flex: 1 1 0;
    min-width: 0;
    padding: 10px 14px;
    border: none;
    border-radius: 8px;
    background: #2563eb;
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 3px 6px rgba(37, 99, 235, 0.22);
    transition: background 0.15s ease;
    white-space: nowrap;
  }

  .btn-primary-save:hover:not(:disabled) {
    background: #1d4ed8;
  }

  .btn-primary-save:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-cierre-dark {
    flex: 1 1 0;
    min-width: 0;
    padding: 10px 14px;
    border: none;
    border-radius: 8px;
    background: #0f172a;
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    box-shadow: 0 3px 6px rgba(15, 23, 42, 0.22);
    transition: background 0.15s ease;
  }

  .btn-cierre-dark:hover:not(:disabled) {
    background: #1e293b;
  }

  .btn-cierre-dark:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-secondary-cancel {
    padding: 10px 14px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #ffffff;
    color: #475569;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  /* Columna Derecha */
  .right-column {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }

  .cierre-help-strip {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
  }

  .color-legend-items {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .color-legend-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 8px 2px 5px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    font-size: 11px;
    font-weight: 600;
    color: #1e293b;
  }

  .color-legend-dot {
    width: 11px;
    height: 11px;
    border-radius: 999px;
    border: 1px solid rgba(15, 23, 42, 0.2);
    flex-shrink: 0;
  }

  .totals-top-strip {
    display: grid;
    grid-template-columns: auto auto repeat(3, minmax(0, 1fr));
    align-items: center;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 14px 8px 8px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
    gap: 12px;
  }

  .btn-sort-order {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 40px;
    height: 40px;
    padding: 4px 6px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    background: #f8fafc;
    color: #334155;
    cursor: pointer;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.08s ease;
    user-select: none;
  }

  .btn-sort-order:hover {
    background: #eff6ff;
    border-color: #93c5fd;
    color: #1d4ed8;
  }

  .btn-sort-order:active {
    transform: translateY(1px);
  }

  .btn-sort-order.is-desc {
    background: #eff6ff;
    border-color: #3b82f6;
    color: #1d4ed8;
  }

  .sort-order-icon {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
  }

  .sort-order-tag {
    font-size: 9.5px;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .totals-top-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-left: 12px;
    border-left: 1px solid #e2e8f0;
    min-width: 0;
  }

  .totals-top-item.totals-top-partidas {
    padding-left: 12px;
    padding-right: 4px;
    border-left: 1px solid #e2e8f0;
    align-items: center;
    min-width: 64px;
  }

  .totals-top-item.totals-top-final {
    align-items: flex-end;
    text-align: right;
  }

  .totals-top-label {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #64748b;
    white-space: nowrap;
  }

  .totals-top-val-row {
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 1.15;
  }

  .totals-top-item.totals-top-final .totals-top-val-row {
    align-items: flex-end;
  }

  .totals-top-val {
    font-size: 14px;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  @media (max-width: 720px) {
    .totals-top-strip {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .totals-top-item,
    .totals-top-item.totals-top-partidas,
    .totals-top-item.totals-top-final {
      border-left: none;
      padding-left: 0;
      align-items: flex-start;
      text-align: left;
    }

    .totals-top-item.totals-top-final .totals-top-val-row {
      align-items: flex-start;
    }
  }

  .card-table-datos {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  }

  /* Tarjeta destacada de Última Partida (1 clic para editar) */
  .last-partida-card {
    background: #ffffff;
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .last-partida-card.last-partida-clickable {
    cursor: pointer;
  }

  .last-partida-card.last-partida-clickable:hover {
    border-color: #2563eb;
    box-shadow: 0 4px 14px rgba(37, 99, 235, 0.14);
  }

  .last-partida-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 12px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
  }

  .last-partida-title-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .last-partida-label {
    font-size: 10.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.45px;
    color: #334155;
  }

  .last-partida-valor-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 1px 8px 1px 5px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    font-size: 10.5px;
    font-weight: 700;
    color: #0f172a;
  }

  .last-partida-edit-hint {
    font-size: 10.5px;
    font-weight: 700;
    color: #2563eb;
    white-space: nowrap;
  }

  .last-partida-table .last-partida-row {
    border-bottom: none;
  }

  .last-partida-card.last-partida-clickable:hover .last-partida-row {
    background: #eff6ff;
  }

  .table-wrapper {
    overflow-x: auto;
    width: 100%;
  }

  .datos-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
    text-align: left;
  }

  .datos-table thead tr {
    background: #2b3544;
    color: #ffffff;
  }

  .datos-table th {
    padding: 11px 10px;
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.2px;
    white-space: nowrap;
    background: #2b3544;
    color: #ffffff;
  }

  .th-center { text-align: center; }
  .th-left { text-align: left; }
  .th-right { text-align: right; }
  .th-num {
    width: 58px;
    min-width: 58px;
    max-width: 58px;
    box-sizing: border-box;
  }

  .datos-row {
    border-bottom: 1px solid #f1f5f9;
    transition: background 0.15s ease;
  }

  .datos-row:hover {
    background: #f8fafc;
  }

  .datos-row.row-editing {
    background: #eff6ff;
  }

  .td-center { text-align: center; padding: 9px 10px; }
  .td-left { text-align: left; padding: 9px 10px; }
  .td-right { text-align: right; padding: 9px 10px; }

  .td-index {
    font-weight: 700;
    color: #64748b;
    width: 58px;
    min-width: 58px;
    max-width: 58px;
    box-sizing: border-box;
  }

  .td-index.td-index-colored {
    color: #000000;
  }

  .td-index.td-index-colored .row-num-val {
    color: #000000;
    font-weight: 800;
  }

  .td-index.td-index-colored .row-time-tiny {
    color: #000000;
    font-weight: 700;
    opacity: 0.85;
  }

  .td-index.td-index-last-valor {
    box-shadow: inset 0 0 0 1.25px rgba(15, 23, 42, 0.55);
  }

  .td-index.td-index-clickable {
    padding: 0 !important;
  }

  .index-cell-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    min-height: 44px;
    padding: 4px 2px;
    margin: 0;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
    box-sizing: border-box;
    transition: background-color 0.14s ease, filter 0.14s ease;
  }

  .td-index-quick-edit .index-cell-btn:hover {
    filter: brightness(0.92);
  }

  /* Modal de Edición Rápida Cronológica */
  .qe-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.52);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 1200;
    animation: fadeIn 0.12s ease-out;
  }

  .qe-modal-card {
    width: 100%;
    max-width: 460px;
    background: #ffffff;
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 20px 45px rgba(15, 23, 42, 0.24);
    overflow: hidden;
  }

  .qe-modal-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 20px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
  }

  .qe-header-info {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .qe-title-line {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .qe-color-dot {
    width: 14px;
    height: 14px;
    border-radius: 999px;
    border: 1.5px solid #000000;
    flex: 0 0 14px;
  }

  .qe-modal-title {
    margin: 0;
    font-size: 15.5px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.2px;
  }

  .qe-meta-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .qe-pill-valor,
  .qe-pill-rango,
  .qe-pill-time {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 6px;
  }

  .qe-pill-valor {
    background: #e2e8f0;
    color: #0f172a;
  }

  .qe-pill-rango {
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  }

  .qe-pill-time {
    background: #f1f5f9;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }

  .qe-close-btn {
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #475569;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s ease;
  }

  .qe-close-btn:hover {
    background: #f1f5f9;
    color: #0f172a;
  }

  .qe-modal-body {
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .qe-section {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .qe-section-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .qe-section-head-between {
    justify-content: space-between;
  }

  .qe-section-head-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .qe-step-badge {
    width: 20px;
    height: 20px;
    border-radius: 999px;
    background: #1d4ed8;
    color: #ffffff;
    font-size: 11px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .qe-step-badge.qe-step-amber {
    background: #b45309;
  }

  .qe-section-title {
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #1e293b;
  }

  .qe-clear-cierre-btn {
    padding: 3px 8px;
    border-radius: 6px;
    border: 1px solid #fecaca;
    background: #fef2f2;
    color: #dc2626;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .qe-clear-cierre-btn:hover {
    background: #fee2e2;
  }

  .qe-grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .qe-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .qe-label {
    font-size: 11px;
    font-weight: 700;
    color: #475569;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  .qe-input {
    width: 100%;
    padding: 9px 11px;
    border-radius: 8px;
    border: 1.5px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    box-sizing: border-box;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    -moz-appearance: textfield;
  }

  .qe-input::-webkit-outer-spin-button,
  .qe-input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .qe-input:focus,
  .qe-input.qe-input-keypad-active {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
  }

  .qe-keypad-box {
    display: none;
  }

  .qe-input.qe-input-locked {
    background: #e2e8f0;
    color: #475569;
    border-color: #cbd5e1;
    cursor: not-allowed;
  }

  .qe-input.qe-input-error {
    border-color: #dc2626;
    background: #fef2f2;
  }

  .qe-field-hint {
    font-size: 10.5px;
    font-weight: 600;
    color: #64748b;
  }

  .qe-feedback {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 600;
  }

  .qe-feedback-blue {
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  }

  .qe-feedback-amber {
    background: #fffbeb;
    color: #b45309;
    border: 1px solid #fde68a;
  }

  .qe-feedback-error {
    background: #fef2f2;
    color: #b91c1c;
    border: 1px solid #fecaca;
    font-weight: 700;
  }

  .qe-feedback-muted {
    background: #f1f5f9;
    color: #64748b;
    font-size: 11px;
  }

  .qe-feedback-sub {
    font-size: 11px;
    font-weight: 700;
    opacity: 0.9;
  }

  .qe-total-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    border-radius: 10px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
  }

  .qe-total-label {
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #065f46;
  }

  .qe-total-right {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .qe-total-num {
    font-size: 17px;
    font-weight: 900;
    color: #047857;
    font-variant-numeric: tabular-nums;
  }

  .qe-total-sub {
    font-size: 11.5px;
    font-weight: 700;
    color: #065f46;
  }

  .qe-modal-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-top: 4px;
  }

  .qe-footer-left,
  .qe-footer-right {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .qe-btn-delete {
    padding: 9px 16px;
    border-radius: 8px;
    border: 1px solid #fecaca;
    background: #fef2f2;
    color: #dc2626;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .qe-btn-delete:hover:not(:disabled) {
    background: #fee2e2;
    border-color: #f87171;
  }

  .qe-btn-delete:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .qe-btn-cancel {
    padding: 9px 16px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .qe-btn-cancel:hover {
    background: #f1f5f9;
  }

  .qe-btn-save {
    padding: 9px 18px;
    border-radius: 8px;
    border: none;
    background: #2563eb;
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .qe-btn-save:hover:not(:disabled) {
    background: #1d4ed8;
  }

  .qe-btn-save:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .num-time-stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    line-height: 1.1;
  }

  .row-time-tiny {
    font-size: 9.5px;
    font-weight: 600;
    color: #94a3b8;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.1px;
    white-space: nowrap;
  }
  .td-bold { font-weight: 700; color: #0f172a; }
  .td-num { font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; white-space: nowrap; }

  /* Campo único Inicios y Finales: celda diagonal Inicio/Fin + Total Cartones */
  .th-inicios-group {
    min-width: 245px;
    border-left: 1px solid rgba(255, 255, 255, 0.14);
    border-right: 1px solid rgba(255, 255, 255, 0.14);
  }

  .td-inicios-group {
    padding: 0 10px 0 0 !important;
    border-left: 1px solid #e2e8f0;
    border-right: 1px solid #e2e8f0;
  }

  .inicios-combined-box {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
  }

  .diag-cell {
    position: relative;
    height: 44px;
    box-sizing: border-box;
    overflow: hidden;
  }

  .diag-cell.diag-box-inline {
    width: 118px;
    min-width: 118px;
    max-width: 118px;
    flex: 0 0 118px;
    border-right: 1px solid #e2e8f0;
  }

  .inicios-cartones-meta {
    flex: 1 1 auto;
    min-width: 115px;
    padding: 4px 0;
    white-space: nowrap;
  }

  .diag-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .diag-top-left {
    position: absolute;
    top: 4px;
    left: 8px;
    line-height: 1.1;
    font-size: 12px;
  }

  .diag-bottom-right {
    position: absolute;
    bottom: 4px;
    right: 8px;
    line-height: 1.1;
    font-size: 12px;
  }
  .td-accent-blue { color: #1d4ed8; }
  .td-accent-amber { color: #b45309; }
  .td-accent-green { color: #047857; }

  .cartones-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    line-height: 1.2;
    gap: 2px;
  }

  .cartones-stack-center {
    align-items: center;
  }

  .cartones-stack-right {
    align-items: flex-end;
  }

  .series-sub {
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
  }

  .td-empty {
    text-align: center;
    padding: 28px 16px;
    color: #64748b;
    font-size: 13.5px;
  }

  /* Campo único Cierre: diagonal [Cierre Inicio / Cierre Fin] | [Total Cartones Cierre] */
  .th-cierre-group {
    min-width: 245px;
    border-left: 1px solid rgba(255, 255, 255, 0.14);
    border-right: 1px solid rgba(255, 255, 255, 0.14);
  }

  .td-cierre-group {
    padding: 0 10px 0 0 !important;
    border-left: 1px solid #e2e8f0;
    border-right: 1px solid #e2e8f0;
  }

  .cierre-triple-box {
    display: flex;
    align-items: stretch;
    gap: 10px;
    width: 100%;
  }

  .cierre-meta-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    min-width: 112px;
    gap: 2px;
    line-height: 1.2;
    margin-left: 4px;
  }

  .cierre-total-badge {
    font-size: 12.5px;
    font-weight: 700;
    color: #94a3b8;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .cierre-total-badge.has-val {
    color: #b45309;
  }

  .totals-row {
    background: #f8fafc;
    border-top: 2px solid #cbd5e1;
    font-weight: 800;
    color: #0f172a;
  }

  /* Pestaña Resumen */
  .resumen-wrapper {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .td-accent-indigo { color: #4338ca; }
  .td-muted-num { color: #475569; font-weight: 600; }

  .card-table-total {
    border-color: #cbd5e1;
    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.08);
  }

  .cuadre-header-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
  }

  .cuadre-header-total {
    background: #f1f5f9;
  }

  .cuadre-header-left {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .cuadre-title {
    margin: 0;
    font-size: 13.5px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .cuadre-right-label {
    font-size: 12px;
    font-weight: 800;
    color: #475569;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .cuadre-desc-cell {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .cuadre-color-dot {
    width: 12px;
    height: 12px;
    border-radius: 999px;
    border: 1px solid rgba(15, 23, 42, 0.22);
    flex-shrink: 0;
  }

  .cuadre-row-alt {
    background: #f8fafc;
  }

  .cuadre-totals-label {
    font-size: 12.5px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: 0.4px;
  }

  .state-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 28px;
    text-align: center;
    color: #475569;
  }

  .state-card.error {
    border-color: #fecaca;
    background: #fef2f2;
    color: #b91c1c;
  }

  .btn-retry {
    margin-top: 10px;
    padding: 8px 16px;
    border-radius: 8px;
    border: none;
    background: #2563eb;
    color: #ffffff;
    font-weight: 700;
    cursor: pointer;
  }

  @page {
    size: letter portrait;
    margin: 10mm;
  }

  /* =====================================================================
     MODO INMERSIVO MÓVIL (100dvh x 100vw + Scroll-Snap entre Formulario y Tabla)
     ===================================================================== */
  @media screen and (max-width: 768px) {
    .bingo-trabajo-container:not(.is-public-report) {
      flex: 1;
      min-height: 0;
      height: 100%;
      width: 100%;
      gap: 0;
      overflow: hidden;
      background: #f4f6f9;
      animation: none;
    }

    .bingo-trabajo-container:not(.is-public-report) .bingo-report-header {
      flex-shrink: 0;
      padding: 7px 12px;
      border-radius: 0;
      border-left: none;
      border-right: none;
      border-top: none;
      gap: 8px;
      flex-wrap: nowrap;
      box-shadow: none;
    }

    .bingo-trabajo-container:not(.is-public-report) .nav-left {
      min-width: 0;
      flex: 1;
      gap: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .header-titles {
      min-width: 0;
    }

    .bingo-trabajo-container:not(.is-public-report) .title-row {
      gap: 6px;
      flex-wrap: nowrap;
      overflow: hidden;
    }

    .bingo-trabajo-container:not(.is-public-report) .main-title {
      font-size: 14.5px;
      white-space: nowrap;
    }

    .bingo-trabajo-container:not(.is-public-report) .badge-sala {
      font-size: 10.5px;
      padding: 2px 7px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 135px;
    }

    .bingo-trabajo-container:not(.is-public-report) .subtitle,
    .bingo-trabajo-container:not(.is-public-report) .badge-id,
    .bingo-trabajo-container:not(.is-public-report) .badge-live-ws {
      display: none;
    }

    .bingo-trabajo-container:not(.is-public-report) .btn-back {
      padding: 5px 10px;
      font-size: 12px;
      white-space: nowrap;
    }

    .bingo-trabajo-container:not(.is-public-report) .btn-back-extra {
      display: none;
    }

    .bingo-trabajo-container:not(.is-public-report) .subvistas-tabs-wrapper {
      flex-shrink: 0;
      flex-direction: column;
      align-items: stretch;
      border-radius: 0;
      border-left: none;
      border-right: none;
      border-top: none;
      padding: 6px 10px;
      gap: 6px;
      box-shadow: none;
      background: #ffffff;
      overflow: visible;
    }

    .bingo-trabajo-container:not(.is-public-report) .subvistas-tabs {
      width: 100%;
      flex: none;
      min-width: 0;
      gap: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .subvista-tab-btn {
      flex: 1 1 0;
      min-width: 0;
      flex-direction: row;
      gap: 6px;
      padding: 7px 10px;
    }

    .bingo-trabajo-container:not(.is-public-report) .resumen-bar-actions {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .bingo-trabajo-container:not(.is-public-report) .tab-label {
      font-size: 13px;
    }

    .bingo-trabajo-container:not(.is-public-report) .tab-category-badge {
      font-size: 8.5px;
      padding: 1px 5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .btn-resumen-action {
      width: 100%;
      padding: 8px 10px;
      font-size: 12.5px;
    }

    /* Contenedor Scroll-Snap 100% alto restante para Sube y Baja */
    .bingo-trabajo-container:not(.is-public-report) .datos-grid {
      flex: 1;
      min-height: 0;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 0;
      overflow-y: auto;
      overflow-x: hidden;
      scroll-snap-type: y mandatory;
      scroll-behavior: smooth;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-y: contain;
    }

    /* Slide 1: Formulario + Teclado numérico adaptado a 100% del viewport disponible */
    .bingo-trabajo-container:not(.is-public-report) .card-form-datos {
      flex: 0 0 100%;
      height: 100%;
      min-height: 100%;
      max-height: 100%;
      width: 100%;
      scroll-snap-align: start;
      scroll-snap-stop: always;
      border-radius: 0;
      border: none;
      box-shadow: none;
      padding: 8px 10px 8px;
      gap: 0;
      overflow: hidden;
      background: #ffffff;
    }

    .bingo-trabajo-container:not(.is-public-report) .card-title-box {
      display: none;
    }

    .bingo-trabajo-container:not(.is-public-report) .datos-form {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      gap: 7px;
      overflow: hidden;
    }

    .bingo-trabajo-container:not(.is-public-report) .form-section-box {
      padding: 8px 10px;
      gap: 5px;
      flex-shrink: 0;
      border-radius: 9px;
    }

    .bingo-trabajo-container:not(.is-public-report) .field-label {
      font-size: 10.5px;
      margin-bottom: 3px;
    }

    .bingo-trabajo-container:not(.is-public-report) .valor-locked-display {
      padding: 8px 10px;
      font-size: 13px;
    }

    .bingo-trabajo-container:not(.is-public-report) .two-col-inputs {
      gap: 8px;
    }

    .bingo-trabajo-container:not(.is-public-report) .field-input {
      padding: 8px 11px;
      font-size: 16px;
      font-weight: 800;
      touch-action: manipulation;
    }

    .bingo-trabajo-container:not(.is-public-report) .field-input.has-lock-icon {
      padding-right: 34px;
    }

    .bingo-trabajo-container:not(.is-public-report) .inicio-lock-icon {
      right: 10px;
      width: 16px;
      height: 16px;
    }

    .bingo-trabajo-container:not(.is-public-report) .range-status-slot {
      height: 32px;
      min-height: 32px;
      max-height: 32px;
      font-size: 11.5px;
      padding: 0 10px;
    }

    /* Botonera se adapta exactamente al espacio restante sin salirse de su caja */
    .bingo-trabajo-container:not(.is-public-report) .keypad-section-box {
      flex: 1 1 0;
      min-height: 0;
      padding: 7px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-sizing: border-box;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-layout {
      flex: 1 1 0;
      min-height: 0;
      height: 100%;
      gap: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-digits-grid {
      min-height: 0;
      height: 100%;
      grid-template-rows: repeat(3, minmax(0, 1fr));
      gap: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-side-col {
      min-height: 0;
      height: 100%;
      gap: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-btn {
      height: 100%;
      min-height: 0;
      font-size: 19px;
      border-radius: 9px;
      touch-action: manipulation;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-btn-tall {
      flex: 1 1 0;
      min-height: 0;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-btn-zero {
      font-size: 20px;
    }

    .bingo-trabajo-container:not(.is-public-report) .keypad-del-text {
      font-size: 13.5px;
    }

    /* Rango Bingo compacto en fila horizontal */
    .bingo-trabajo-container:not(.is-public-report) .rangos-radio-grid {
      display: flex;
      flex-wrap: nowrap;
      overflow-x: auto;
      gap: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .radio-option {
      flex: 1 0 auto;
      justify-content: center;
      padding: 6px 10px;
      font-size: 12.5px;
      border-radius: 8px;
    }

    .bingo-trabajo-container:not(.is-public-report) .form-actions {
      flex-shrink: 0;
      gap: 8px;
    }

    .bingo-trabajo-container:not(.is-public-report) .btn-primary-save,
    .bingo-trabajo-container:not(.is-public-report) .btn-cierre-dark {
      min-height: 46px;
      padding: 10px 12px;
      font-size: 14.5px;
      border-radius: 10px;
      touch-action: manipulation;
    }

    .mobile-section-cue {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      flex-shrink: 0;
      padding: 4px 10px;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
      color: #475569;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
    }

    .mobile-section-cue:active {
      background: #e2e8f0;
    }

    .mobile-section-cue-up {
      background: #eff6ff;
      border-color: #bfdbfe;
      color: #1d4ed8;
    }

    /* Slide 2: Tabla de partidas + Última partida + Totales en 100% del viewport */
    .bingo-trabajo-container:not(.is-public-report) .right-column {
      flex: 0 0 100%;
      height: 100%;
      min-height: 100%;
      max-height: 100%;
      width: 100%;
      scroll-snap-align: start;
      scroll-snap-stop: always;
      padding: 8px;
      gap: 7px;
      overflow: hidden;
      box-sizing: border-box;
      background: #f4f6f9;
    }

    .bingo-trabajo-container:not(.is-public-report) .cierre-help-strip {
      flex-shrink: 0;
      padding: 5px 8px;
    }

    .bingo-trabajo-container:not(.is-public-report) .color-legend-items {
      flex-wrap: nowrap;
      overflow-x: auto;
      width: 100%;
      padding-bottom: 1px;
    }

    .bingo-trabajo-container:not(.is-public-report) .color-legend-chip {
      flex-shrink: 0;
      font-size: 10.5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-strip {
      flex-shrink: 0;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr);
      padding: 7px 10px;
      gap: 6px 10px;
      align-items: center;
    }

    .bingo-trabajo-container:not(.is-public-report) .btn-sort-order {
      grid-column: 1;
      grid-row: 1;
      min-width: 38px;
      height: 36px;
      padding: 3px 5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item {
      padding-left: 0;
      border-left: none;
      align-items: flex-start;
      text-align: left;
      min-width: 0;
      overflow: hidden;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item.totals-top-partidas {
      grid-column: 2;
      grid-row: 1;
      min-width: 0;
      padding-left: 8px;
      padding-right: 0;
      border-left: 1px solid #e2e8f0;
      align-items: flex-start;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item.totals-top-final {
      grid-column: 3;
      grid-row: 1;
      align-items: flex-end;
      text-align: right;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item.totals-top-final .totals-top-val-row {
      align-items: flex-end;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item.totals-top-inicios {
      grid-column: 1 / 3;
      grid-row: 2;
      border-top: 1px solid #f1f5f9;
      padding-top: 5px;
      align-items: flex-start;
      text-align: left;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item.totals-top-cierre {
      grid-column: 3;
      grid-row: 2;
      border-top: 1px solid #f1f5f9;
      padding-top: 5px;
      align-items: flex-end;
      text-align: right;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-item.totals-top-cierre .totals-top-val-row {
      align-items: flex-end;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-val-row {
      max-width: 100%;
      overflow: hidden;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-label {
      font-size: 9px;
      letter-spacing: 0.2px;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-val {
      font-size: 13px;
    }

    .bingo-trabajo-container:not(.is-public-report) .totals-top-strip .series-sub {
      font-size: 9.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }

    .bingo-trabajo-container:not(.is-public-report) .last-partida-card {
      flex-shrink: 0;
    }

    .bingo-trabajo-container:not(.is-public-report) .last-partida-header {
      padding: 5px 10px;
    }

    .bingo-trabajo-container:not(.is-public-report) .right-column .card-table-datos {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .bingo-trabajo-container:not(.is-public-report) .right-column .card-table-datos .table-wrapper {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .bingo-trabajo-container:not(.is-public-report) .resumen-wrapper .card-table-datos {
      flex: none;
      height: auto;
      overflow: visible;
    }

    .bingo-trabajo-container:not(.is-public-report) .resumen-wrapper .card-table-datos .table-wrapper {
      overflow-x: auto;
      overflow-y: visible;
      -webkit-overflow-scrolling: touch;
    }

    .bingo-trabajo-container:not(.is-public-report) .right-column .datos-table {
      border-collapse: separate;
      border-spacing: 0;
    }

    .bingo-trabajo-container:not(.is-public-report) .right-column .datos-table tbody td {
      border-bottom: 1px solid #f1f5f9;
    }

    .bingo-trabajo-container:not(.is-public-report) .datos-table thead th {
      position: sticky;
      top: 0;
      z-index: 5;
      background: #2b3544;
      color: #ffffff;
      padding: 8px 6px;
      font-size: 11px;
    }

    .bingo-trabajo-container:not(.is-public-report) .th-num {
      width: 44px;
      min-width: 44px;
      max-width: 44px;
      padding: 8px 2px;
    }

    .bingo-trabajo-container:not(.is-public-report) .td-index {
      width: 44px;
      min-width: 44px;
      max-width: 44px;
      padding: 4px 2px;
    }

    .bingo-trabajo-container:not(.is-public-report) .row-num-val {
      font-size: 12.5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .row-time-tiny {
      font-size: 9px;
    }

    .bingo-trabajo-container:not(.is-public-report) .diag-cell.diag-box-inline {
      width: 72px;
      min-width: 72px;
      max-width: 72px;
      flex: 0 0 72px;
      height: 38px;
    }

    .bingo-trabajo-container:not(.is-public-report) .diag-top-left,
    .bingo-trabajo-container:not(.is-public-report) .diag-bottom-right {
      font-size: 10.5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .inicios-combined-box,
    .bingo-trabajo-container:not(.is-public-report) .cierre-triple-box {
      gap: 5px;
      padding-right: 6px;
    }

    .bingo-trabajo-container:not(.is-public-report) .td-num,
    .bingo-trabajo-container:not(.is-public-report) .cierre-total-badge {
      font-size: 11.5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .series-sub {
      font-size: 9.5px;
    }

    .bingo-trabajo-container:not(.is-public-report) .td-right {
      padding: 6px 8px;
    }

    /* Pestaña Resumen scrolleable en móvil dentro del viewport inmersivo */
    .bingo-trabajo-container:not(.is-public-report) .resumen-wrapper {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 10px;
      -webkit-overflow-scrolling: touch;
    }

    /* =====================================================================
       MODAL DE EDICIÓN RÁPIDA EN MÓVIL (100dvh x 100vw + Botonera 3-3-3-2)
       ===================================================================== */
    .qe-modal-backdrop {
      padding: 0;
      align-items: stretch;
      justify-content: stretch;
      background: #ffffff;
      backdrop-filter: none;
    }

    .qe-modal-card {
      width: 100vw;
      max-width: 100vw;
      height: 100vh;
      height: 100dvh;
      max-height: 100dvh;
      border-radius: 0;
      border: none;
      box-shadow: none;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      padding-top: env(safe-area-inset-top, 0px);
      padding-bottom: env(safe-area-inset-bottom, 0px);
      box-sizing: border-box;
    }

    .qe-modal-header {
      flex-shrink: 0;
      padding: 10px 12px;
      gap: 8px;
      align-items: center;
    }

    .qe-header-info {
      gap: 4px;
      min-width: 0;
    }

    .qe-modal-title {
      font-size: 14.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .qe-meta-pills {
      gap: 5px;
    }

    .qe-pill-valor,
    .qe-pill-rango,
    .qe-pill-time {
      font-size: 10px;
      padding: 2px 6px;
    }

    .qe-modal-body {
      flex: 1;
      min-height: 0;
      padding: 8px 10px 10px;
      gap: 7px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .qe-section {
      flex-shrink: 0;
      padding: 8px 10px;
      gap: 6px;
      border-radius: 9px;
    }

    .qe-step-badge {
      width: 18px;
      height: 18px;
      font-size: 10px;
    }

    .qe-section-title {
      font-size: 11px;
    }

    .qe-grid-2 {
      gap: 8px;
    }

    .qe-field {
      gap: 3px;
    }

    .qe-label {
      font-size: 10px;
    }

    .qe-input {
      padding: 7px 10px;
      font-size: 16px;
      font-weight: 800;
      touch-action: manipulation;
    }

    .qe-field-hint {
      display: none;
    }

    .qe-feedback {
      height: 26px;
      min-height: 26px;
      max-height: 26px;
      padding: 0 9px;
      font-size: 11px;
      box-sizing: border-box;
      overflow: hidden;
      white-space: nowrap;
    }

    .qe-feedback-sub,
    .qe-feedback-muted-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .qe-total-bar {
      flex-shrink: 0;
      padding: 7px 12px;
      border-radius: 9px;
    }

    .qe-total-label {
      font-size: 11px;
    }

    .qe-total-num {
      font-size: 15.5px;
    }

    .qe-total-sub {
      font-size: 11px;
    }

    .qe-keypad-box {
      display: flex;
      flex-direction: column;
      flex: 1 1 0;
      min-height: 0;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 9px;
      padding: 7px;
      overflow: hidden;
      box-sizing: border-box;
    }

    .qe-keypad-box .keypad-layout {
      flex: 1 1 0;
      min-height: 0;
      height: 100%;
      gap: 6px;
    }

    .qe-keypad-box .keypad-digits-grid {
      min-height: 0;
      height: 100%;
      grid-template-rows: repeat(3, minmax(0, 1fr));
      gap: 6px;
    }

    .qe-keypad-box .keypad-side-col {
      min-height: 0;
      height: 100%;
      gap: 6px;
    }

    .qe-keypad-box .keypad-btn {
      height: 100%;
      min-height: 0;
      font-size: 19px;
      border-radius: 9px;
      touch-action: manipulation;
    }

    .qe-keypad-box .keypad-btn-tall {
      flex: 1 1 0;
      min-height: 0;
    }

    .qe-keypad-box .keypad-btn-zero {
      font-size: 20px;
    }

    .qe-keypad-box .keypad-del-text {
      font-size: 13.5px;
    }

    .qe-modal-footer {
      flex-shrink: 0;
      padding-top: 2px;
      gap: 8px;
    }

    .qe-footer-left,
    .qe-footer-right {
      gap: 8px;
    }

    .qe-footer-right {
      flex: 1;
      justify-content: flex-end;
    }

    .qe-btn-delete,
    .qe-btn-cancel,
    .qe-btn-save {
      min-height: 44px;
      padding: 9px 12px;
      font-size: 13px;
      border-radius: 9px;
      white-space: nowrap;
      touch-action: manipulation;
    }

    .qe-btn-save {
      flex: 1;
    }
  }

  @media print {
    :global(html),
    :global(body) {
      background: #ffffff !important;
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      overflow: visible !important;
    }

    :global(#app),
    :global(.standalone-public-report),
    :global(.app-layout),
    :global(.main-wrapper),
    :global(.content-body) {
      display: block !important;
      position: static !important;
      width: 100% !important;
      max-width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      overflow: visible !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      box-shadow: none !important;
      border: none !important;
      transform: none !important;
    }

    :global(.sidebar),
    :global(.sidebar-container),
    :global(.sidebar-backdrop),
    :global(.top-navbar),
    :global(.navbar),
    :global(.page-header),
    :global(.offline-banner),
    :global(footer),
    .no-print,
    .qe-modal-backdrop {
      display: none !important;
      visibility: hidden !important;
    }

    .bingo-trabajo-container,
    .bingo-trabajo-container.is-public-report {
      display: block !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      animation: none !important;
    }

    .bingo-trabajo-container,
    .bingo-trabajo-container * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .bingo-report-header {
      display: flex !important;
      visibility: visible !important;
      height: auto !important;
      width: 100% !important;
      box-sizing: border-box !important;
      padding: 10px 16px !important;
      margin-bottom: 12px !important;
      border-radius: 10px !important;
      border: 1px solid #cbd5e1 !important;
      background: #ffffff !important;
      box-shadow: none !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
      break-after: avoid !important;
      page-break-after: avoid !important;
    }

    .main-title {
      font-size: 17px !important;
    }

    .subtitle {
      font-size: 11px !important;
    }

    .resumen-wrapper {
      display: block !important;
    }

    .card-table-datos {
      overflow: visible !important;
      box-shadow: none !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 8px !important;
      margin-bottom: 14px !important;
    }

    .card-table-total {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }

    .card-resumen-syb {
      break-inside: auto !important;
      page-break-inside: auto !important;
    }

    .cuadre-header-bar {
      padding: 8px 12px !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
      break-after: avoid !important;
      page-break-after: avoid !important;
    }

    .table-wrapper {
      overflow: visible !important;
      width: 100% !important;
    }

    .datos-table {
      width: 100% !important;
      border-collapse: collapse !important;
    }

    .datos-table thead {
      display: table-header-group !important;
    }

    .datos-table tfoot {
      display: table-row-group !important;
    }

    .datos-table tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }

    /* Compactar Cuadre de Cartones (9 columnas) para encajar limpio en hoja vertical */
    .cuadre-table th {
      padding: 7px 5px !important;
      font-size: 10px !important;
    }

    .cuadre-table td {
      padding: 6px 5px !important;
      font-size: 10.5px !important;
    }

    .cuadre-table .series-sub {
      font-size: 9.5px !important;
    }

    /* Compactar Sube y Baja para paginar sin cortar filas ni diagonales */
    .resumen-syb-table th {
      padding: 8px 8px !important;
      font-size: 10.5px !important;
    }

    .resumen-syb-table .td-index {
      width: 50px !important;
      min-width: 50px !important;
      max-width: 50px !important;
      padding: 4px 2px !important;
    }

    .resumen-syb-table .diag-cell {
      height: 38px !important;
    }

    .resumen-syb-table .diag-cell.diag-box-inline {
      width: 104px !important;
      min-width: 104px !important;
      max-width: 104px !important;
      flex: 0 0 104px !important;
    }

    .resumen-syb-table .diag-top-left,
    .resumen-syb-table .diag-bottom-right {
      font-size: 11px !important;
    }

    .resumen-syb-table .td-num,
    .resumen-syb-table .cierre-total-badge {
      font-size: 11.5px !important;
    }

    .resumen-syb-table .series-sub {
      font-size: 10px !important;
    }
  }
</style>
