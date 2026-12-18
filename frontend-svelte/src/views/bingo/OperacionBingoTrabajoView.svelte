<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import { currentRouteStore, navigateToRoute } from '../../controllers/router.store.js';
  import { currentRoutePermissionsStore } from '../../controllers/master.store.js';
  import { subscribeToLibroUpdates, isWsConnectedStore } from '../../controllers/websocket.store.js';
  import { triggerToast } from '../../controllers/ui.store.js';
  import { toBackendUrl } from '../../config/api.config.js';

  export let libroBingoId = null;

  const SUBVISTAS = [
    { id: 'sube-y-baja', label: 'Sube y Baja', category: 'BINGO', categoryKey: 'libro' },
    { id: 'resumen', label: 'Resumen', category: 'LIBRO', categoryKey: 'mesas' }
  ];

  let activeSubvista = 'sube-y-baja';

  let libro = null;
  let isLoadingLibro = true;
  let loadError = null;

  let rangosSala = [];
  let rows = [];
  let isLoadingRows = false;

  // Permisos heredados de bingo/operacion
  $: canAdd = Boolean($currentRoutePermissionsStore?.canAdd);
  $: canEdit = Boolean($currentRoutePermissionsStore?.canEdit);
  $: canDelete = Boolean($currentRoutePermissionsStore?.canDelete);

  // Estado del formulario Sube y Baja
  let formInicio = '';
  let formFin = '';
  let formRangoUuid = '';
  let isInicioLocked = false;
  let editingRowUuid = null;
  let savingForm = false;
  let deletingRowUuid = null;
  let inicioInputEl = null;
  let finInputEl = null;

  // Estado local por fila para Cierre Inicio / Cierre Fin
  // { [rowUuid]: { cierre_inicio: string, cierre_fin: string, manualUnlocked: boolean, saving: boolean } }
  let cierreState = {};
  const clickTimers = new Map();

  let unsubRoute = null;
  let unsubWs = null;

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

  function formatSeries(totalCartones) {
    const val = Number(totalCartones || 0) / 6;
    if (!Number.isFinite(val)) return '0';
    if (Number.isInteger(val)) return String(val);
    return val.toFixed(2);
  }

  function formatInt(val) {
    const n = Number(val ?? 0);
    if (!Number.isFinite(n)) return '0';
    return Math.trunc(n).toLocaleString('en-US');
  }

  function calcTotalCartones(row) {
    const ini = Number(row?.inicio ?? 0);
    const fin = Number(row?.fin ?? 0);
    if (!Number.isFinite(ini) || !Number.isFinite(fin)) return 0;
    return Math.max(0, fin - ini);
  }

  function calcTotalCartonesCierre(row, draft) {
    const ciRaw = draft ? draft.cierre_inicio : row?.cierre_inicio;
    const cfRaw = draft ? draft.cierre_fin : row?.cierre_fin;
    if (ciRaw === null || ciRaw === undefined || String(ciRaw).trim() === '') return 0;
    if (cfRaw === null || cfRaw === undefined || String(cfRaw).trim() === '') return 0;
    const ci = Number(ciRaw);
    const cf = Number(cfRaw);
    if (!Number.isFinite(ci) || !Number.isFinite(cf) || cf < ci) return 0;
    return cf - ci;
  }

  function syncCierreStateFromRows(list) {
    const next = {};
    for (const r of list) {
      const id = String(r.uuid || r.id);
      const prev = cierreState[id];
      const ciStr = (r.cierre_inicio !== null && r.cierre_inicio !== undefined) ? String(r.cierre_inicio) : '';
      const cfStr = (r.cierre_fin !== null && r.cierre_fin !== undefined) ? String(r.cierre_fin) : '';
      next[id] = {
        cierre_inicio: ciStr,
        cierre_fin: cfStr,
        manualUnlocked: prev?.manualUnlocked && ciStr === '' ? true : false,
        saving: false
      };
    }
    cierreState = next;
  }

  function applySequentialInicioForNew(list) {
    if (editingRowUuid) return;
    if (Array.isArray(list) && list.length > 0) {
      const lastRow = list[list.length - 1];
      formInicio = (lastRow.fin !== null && lastRow.fin !== undefined) ? String(lastRow.fin) : '';
      isInicioLocked = formInicio !== '';
    } else {
      formInicio = '';
      isInicioLocked = false;
    }
  }

  async function loadLibroBingo(id) {
    if (!id) return;
    isLoadingLibro = true;
    loadError = null;
    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${id}`));
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'No se pudo cargar el libro de bingo');
      }
      libro = json.data;

      await Promise.all([
        loadRangosDeSala(libro?.sala_uuid || libro?.sala_id),
        loadSubeYBajaRows(id, true)
      ]);
    } catch (err) {
      loadError = err.message || 'Error cargando libro de bingo';
      libro = null;
    } finally {
      isLoadingLibro = false;
    }
  }

  async function loadRangosDeSala(salaUuid) {
    if (!salaUuid) {
      rangosSala = [];
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/rangos-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await res.json();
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

  async function loadSubeYBajaRows(id = libroBingoId, resetNewInicio = false) {
    if (!id) return;
    isLoadingRows = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${id}/sube-y-baja`));
      const json = await res.json();
      if (res.ok && json?.success) {
        rows = json.data || [];
        syncCierreStateFromRows(rows);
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
  $: previewTotalCartones = hasBothBounds && !isFormRangeInvalid ? (previewFinNum - previewInicioNum) : null;

  async function unlockInicioOnDblClick() {
    if (!isInicioLocked) return;
    if (!canAdd && !editingRowUuid) return;
    isInicioLocked = false;
    await tick();
    if (inicioInputEl) {
      inicioInputEl.focus();
      inicioInputEl.select();
    }
  }

  async function handleSubmitForm() {
    if (!libroBingoId) return;
    if (editingRowUuid && !canEdit) {
      triggerToast('No tienes permiso para editar registros', 'warning');
      return;
    }
    if (!editingRowUuid && !canAdd) {
      triggerToast('No tienes permiso para agregar registros', 'warning');
      return;
    }

    if (String(formInicio).trim() === '' || String(formFin).trim() === '') {
      triggerToast('Debe completar los campos Inicio y Fin', 'warning');
      return;
    }

    const iniNum = Math.trunc(Number(formInicio));
    const finNum = Math.trunc(Number(formFin));
    if (Number.isNaN(iniNum) || Number.isNaN(finNum)) {
      triggerToast('Inicio y Fin deben ser números válidos', 'warning');
      return;
    }
    if (iniNum > finNum) {
      triggerToast('Inicio no puede ser mayor a Fin', 'error');
      return;
    }
    if (rangosSala.length > 0 && !formRangoUuid) {
      triggerToast('Debe seleccionar un rango de bingo', 'warning');
      return;
    }

    savingForm = true;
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
          rango_bingo_uuid: formRangoUuid || null
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Error al guardar registro');
      }

      triggerToast(editingRowUuid ? 'Registro actualizado' : 'Registro guardado', 'success');
      editingRowUuid = null;
      formFin = '';
      await loadSubeYBajaRows(libroBingoId, true);
      await tick();
      if (finInputEl) finInputEl.focus();
    } catch (err) {
      triggerToast(err.message || 'Error al guardar registro', 'error');
    } finally {
      savingForm = false;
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
      const json = await res.json();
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

  // --- INTERACCIÓN ESPECIAL DE CIERRE INICIO (DOBLE CLIC / TRIPLE CLIC) Y CIERRE FIN ---
  async function persistRowCierre(row, nextCierreInicioStr, nextCierreFinStr, keepManualUnlocked = false) {
    const id = String(row.uuid || row.id);
    const hasCI = String(nextCierreInicioStr ?? '').trim() !== '';
    const hasCF = String(nextCierreFinStr ?? '').trim() !== '';

    const ciNum = hasCI ? Math.trunc(Number(nextCierreInicioStr)) : null;
    const cfNum = hasCI && hasCF ? Math.trunc(Number(nextCierreFinStr)) : null;

    if ((hasCI && Number.isNaN(ciNum)) || (hasCI && hasCF && Number.isNaN(cfNum))) {
      triggerToast('Los valores de cierre deben ser números válidos', 'warning');
      syncCierreStateFromRows(rows);
      return false;
    }

    if (ciNum !== null && cfNum !== null && ciNum > cfNum) {
      triggerToast('Cierre Inicio no puede ser mayor a Cierre Fin', 'error');
      // Revertir al último valor válido guardado en el servidor
      syncCierreStateFromRows(rows);
      return false;
    }

    cierreState = {
      ...cierreState,
      [id]: {
        ...(cierreState[id] || {}),
        cierre_inicio: ciNum !== null ? String(ciNum) : '',
        cierre_fin: cfNum !== null ? String(cfNum) : '',
        manualUnlocked: keepManualUnlocked,
        saving: true
      }
    };

    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${libroBingoId}/sube-y-baja/${id}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cierre_inicio: ciNum,
          cierre_fin: cfNum
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Error guardando cierre');
      }

      rows = rows.map((r) => (String(r.uuid || r.id) === id ? { ...r, ...json.data } : r));
      cierreState = {
        ...cierreState,
        [id]: {
          cierre_inicio: json.data.cierre_inicio !== null && json.data.cierre_inicio !== undefined ? String(json.data.cierre_inicio) : '',
          cierre_fin: json.data.cierre_fin !== null && json.data.cierre_fin !== undefined ? String(json.data.cierre_fin) : '',
          manualUnlocked: keepManualUnlocked,
          saving: false
        }
      };
      return true;
    } catch (err) {
      triggerToast(err.message || 'Error al guardar cierre', 'error');
      syncCierreStateFromRows(rows);
      return false;
    }
  }

  function handleCierreInicioClick(row, event) {
    if (!canEdit) return;
    const id = String(row.uuid || row.id);

    if (event.detail === 2) {
      // Esperar breve ventana por si llega un 3er clic (triple clic)
      if (clickTimers.has(id)) clearTimeout(clickTimers.get(id));
      const timer = setTimeout(async () => {
        clickTimers.delete(id);
        // DOBLE CLIC: copiar valor del campo Fin a Cierre Inicio (bloqueado) y habilitar Cierre Fin
        const currentCF = cierreState[id]?.cierre_fin ?? '';
        // Si había un cierre_fin menor al nuevo fin, lo limpiamos para no violar cierre_inicio <= cierre_fin
        const safeCF = (currentCF !== '' && Number(currentCF) < Number(row.fin)) ? '' : currentCF;
        const ok = await persistRowCierre(row, String(row.fin), safeCF, false);
        if (ok) {
          await tick();
          const cfEl = document.getElementById(`cierre-fin-${id}`);
          if (cfEl) {
            cfEl.focus();
            cfEl.select();
          }
        }
      }, 260);
      clickTimers.set(id, timer);
    } else if (event.detail >= 3) {
      // TRIPLE CLIC: cancelar doble clic, limpiar Cierre Inicio a blanco y habilitar edición manual
      if (clickTimers.has(id)) {
        clearTimeout(clickTimers.get(id));
        clickTimers.delete(id);
      }
      cierreState = {
        ...cierreState,
        [id]: {
          cierre_inicio: '',
          cierre_fin: '',
          manualUnlocked: true,
          saving: false
        }
      };
      // Persistir limpieza en DB si ya había datos previos
      if (row.cierre_inicio !== null || row.cierre_fin !== null) {
        persistRowCierre(row, '', '', true);
      }
      tick().then(() => {
        const ciEl = document.getElementById(`cierre-inicio-${id}`);
        if (ciEl) ciEl.focus();
      });
    }
  }

  async function handleCierreInicioCommit(row) {
    const id = String(row.uuid || row.id);
    const st = cierreState[id];
    if (!st || !st.manualUnlocked) return;
    const ciVal = String(st.cierre_inicio ?? '').trim();
    const cfVal = ciVal === '' ? '' : String(st.cierre_fin ?? '').trim();
    const ok = await persistRowCierre(row, ciVal, cfVal, false);
    if (ok && ciVal !== '') {
      await tick();
      const cfEl = document.getElementById(`cierre-fin-${id}`);
      if (cfEl) cfEl.focus();
    }
  }

  async function handleCierreFinCommit(row) {
    const id = String(row.uuid || row.id);
    const st = cierreState[id];
    if (!st) return;
    const ciVal = String(st.cierre_inicio ?? '').trim();
    if (!ciVal) return;
    const cfVal = String(st.cierre_fin ?? '').trim();
    const prevSaved = (row.cierre_fin !== null && row.cierre_fin !== undefined) ? String(row.cierre_fin) : '';
    if (cfVal === prevSaved) return;
    await persistRowCierre(row, ciVal, cfVal, false);
  }

  // Totales reactivos para footer y pestaña Resumen
  $: totals = rows.reduce(
    (acc, r) => {
      const id = String(r.uuid || r.id);
      const tc = calcTotalCartones(r);
      const tcc = calcTotalCartonesCierre(r, cierreState[id]);
      acc.totalCartones += tc;
      acc.totalCartonesCierre += tcc;
      acc.totalPartidas += tc + tcc;
      return acc;
    },
    { totalCartones: 0, totalCartonesCierre: 0, totalPartidas: 0 }
  );

  $: resumenPorRango = (() => {
    const map = new Map();
    for (const r of rows) {
      const id = String(r.uuid || r.id);
      const key = r.rango_nombre || 'Sin Rango';
      if (!map.has(key)) {
        map.set(key, {
          rango: key,
          registros: 0,
          totalCartones: 0,
          totalCartonesCierre: 0,
          totalPartidas: 0
        });
      }
      const g = map.get(key);
      const tc = calcTotalCartones(r);
      const tcc = calcTotalCartonesCierre(r, cierreState[id]);
      g.registros += 1;
      g.totalCartones += tc;
      g.totalCartonesCierre += tcc;
      g.totalPartidas += tc + tcc;
    }
    return Array.from(map.values());
  })();

  function parseRoute(routeStr) {
    if (!routeStr) return;
    const clean = String(routeStr).replace(/^#\/?/, '').replace(/^\//, '').split('?')[0].trim();
    const parts = clean.split('/').filter(Boolean);
    if (parts[0] === 'bingo' && parts[1] === 'operacion' && parts[2]) {
      const parsedId = parts[2];
      if (parsedId !== libroBingoId) {
        libroBingoId = parsedId;
        editingRowUuid = null;
        formFin = '';
        loadLibroBingo(libroBingoId);
        setupWs(libroBingoId);
      }
      if (parts[3] === 'resumen') {
        activeSubvista = 'resumen';
      } else if (parts[3] === 'sube-y-baja') {
        activeSubvista = 'sube-y-baja';
      }
    }
  }

  function setupWs(id) {
    if (unsubWs) {
      unsubWs();
      unsubWs = null;
    }
    if (!id) return;
    unsubWs = subscribeToLibroUpdates(id, ['sube_y_baja_bingo'], () => {
      loadSubeYBajaRows(id, false);
    });
  }

  onMount(() => {
    unsubRoute = currentRouteStore.subscribe((r) => parseRoute(r));
    if (libroBingoId && !libro) {
      loadLibroBingo(libroBingoId);
      setupWs(libroBingoId);
    }
  });

  onDestroy(() => {
    if (unsubRoute) unsubRoute();
    if (unsubWs) unsubWs();
    for (const t of clickTimers.values()) clearTimeout(t);
    clickTimers.clear();
  });
</script>

<div class="bingo-trabajo-container">
  <!-- Top Header Bar -->
  <div class="top-nav-bar">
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
          {#if $isWsConnectedStore}
            <span class="badge-live-ws" title="Sincronización en tiempo real activa">Socket ON</span>
          {/if}
        </div>
        <p class="subtitle">
          Operación Bingo • {SUBVISTAS.find((s) => s.id === activeSubvista)?.label || 'Sube y Baja'}
        </p>
      </div>
    </div>

    <div class="nav-right">
      <button
        type="button"
        class="btn-back"
        on:click={() => navigateToRoute('bingo/operacion')}
      >
        <span class="icon">‹</span>
        <span>Volver a Operacion</span>
      </button>
    </div>
  </div>

  <!-- Subviews Tab Bar (estilo ConfiguracionBingo / LibroTrabajo) -->
  <div class="subvistas-tabs-wrapper">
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
  </div>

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
      <div class="datos-grid">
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
            <!-- Inicio & Fin -->
            <div class="form-section-box">
              <div class="two-col-inputs">
                <div>
                  <div class="label-with-hint">
                    <label class="field-label" for="syb-inicio">INICIO</label>
                    {#if isInicioLocked}
                      <span class="lock-hint" title="Doble clic en el campo para desbloquear y editar">🔒 2x clic</span>
                    {/if}
                  </div>
                  <div
                    class="input-lock-wrap"
                    on:dblclick={unlockInicioOnDblClick}
                    title={isInicioLocked ? 'Doble clic para desbloquear y editar Inicio' : ''}
                  >
                    <input
                      bind:this={inicioInputEl}
                      id="syb-inicio"
                      type="number"
                      step="1"
                      class="field-input"
                      class:field-locked={isInicioLocked}
                      readonly={isInicioLocked}
                      placeholder="Ej. 1000"
                      bind:value={formInicio}
                      disabled={savingForm || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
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
                    class="field-input"
                    placeholder="Ej. 1060"
                    bind:value={formFin}
                    disabled={savingForm || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
                  />
                </div>
              </div>

              {#if isFormRangeInvalid}
                <div class="inline-error">Inicio no puede ser mayor a Fin.</div>
              {:else if previewTotalCartones !== null}
                <div class="calc-preview-row">
                  <span>Total Cartones: <b>{formatInt(previewTotalCartones)}</b></span>
                  <span>Series: <b>{formatSeries(previewTotalCartones)}</b></span>
                </div>
              {/if}
            </div>

            <!-- Selector de Rango Bingo de esta sala -->
            <div class="form-section-box">
              <label class="field-label" for="syb-rango">RANGO BINGO ({libro.sala_nombre || 'SALA'})</label>
              {#if rangosSala.length > 0}
                <select
                  id="syb-rango"
                  class="field-input field-select"
                  bind:value={formRangoUuid}
                  disabled={savingForm || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
                >
                  {#each rangosSala as r (r.uuid || r.id)}
                    <option value={String(r.uuid || r.id)}>{r.nombre}</option>
                  {/each}
                </select>
              {:else}
                <div class="no-rangos-hint">
                  No hay rangos configurados para esta sala. Créalos en <b>Bingo → Configuracion → Rangos</b>.
                </div>
              {/if}
            </div>

            <div class="form-actions">
              <button
                type="submit"
                class="btn-primary-save"
                disabled={savingForm || isFormRangeInvalid || (!canAdd && !editingRowUuid) || (editingRowUuid && !canEdit)}
              >
                {savingForm ? 'Guardando...' : editingRowUuid ? 'Actualizar' : 'Guardar Registro'}
              </button>
              {#if editingRowUuid}
                <button type="button" class="btn-secondary-cancel" on:click={cancelEditRow}>
                  Cancelar
                </button>
              {/if}
            </div>
          </form>
        </div>

        <!-- Columna Derecha: Resumen Header + Tabla Sube y Baja -->
        <div class="right-column">
          <div class="top-summary-bar">
            <div class="top-bar-content">
              <span class="top-bar-title">
                {libro.sala_nombre || 'Sala'} — {formatDateDisplay(libro.descripcion)} — Sube y Baja
              </span>
              <span class="badge-status {rows.length > 0 ? 'complete' : 'pending'}">
                {rows.length} {rows.length === 1 ? 'Registro' : 'Registros'}
              </span>
            </div>
          </div>

          <div class="cierre-help-strip">
            <span><b>Cierre Inicio:</b> Doble clic para copiar <b>Fin</b> · Triple clic para limpiar y escribir manualmente.</span>
            <span><b>Cierre Fin:</b> Se habilita cuando hay dato en Cierre Inicio.</span>
          </div>

          <div class="card-table-datos">
            <div class="table-wrapper">
              <table class="datos-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-right">Inicio</th>
                    <th class="th-right">Fin</th>
                    <th class="th-right">Total Cartones</th>
                    <th class="th-right">Series</th>
                    <th class="th-left">Rango</th>
                    <th class="th-center th-cierre">Cierre Inicio</th>
                    <th class="th-center th-cierre">Cierre Fin</th>
                    <th class="th-right">Total Cartones Cierre</th>
                    <th class="th-right">Total Partidas</th>
                    <th class="th-center th-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {#if isLoadingRows && rows.length === 0}
                    <tr>
                      <td colspan="11" class="td-empty">Cargando registros de Sube y Baja...</td>
                    </tr>
                  {:else if rows.length === 0}
                    <tr>
                      <td colspan="11" class="td-empty">
                        No hay registros de Sube y Baja para este libro todavía.
                      </td>
                    </tr>
                  {:else}
                    {#each rows as row, idx (row.uuid || row.id)}
                      {@const rowId = String(row.uuid || row.id)}
                      {@const draft = cierreState[rowId] || { cierre_inicio: '', cierre_fin: '', manualUnlocked: false, saving: false }}
                      {@const totalCartones = calcTotalCartones(row)}
                      {@const totalCierre = calcTotalCartonesCierre(row, draft)}
                      {@const totalPartidas = totalCartones + totalCierre}
                      {@const hasCierreInicio = String(draft.cierre_inicio ?? '').trim() !== ''}
                      <tr class="datos-row" class:row-editing={editingRowUuid === rowId}>
                        <td class="td-center td-index">{idx + 1}</td>
                        <td class="td-right td-num">{formatInt(row.inicio)}</td>
                        <td class="td-right td-num">{formatInt(row.fin)}</td>
                        <td class="td-right td-num td-accent-blue">{formatInt(totalCartones)}</td>
                        <td class="td-right td-num">{formatSeries(totalCartones)}</td>
                        <td class="td-left">
                          <span class="rango-chip">{row.rango_nombre || '—'}</span>
                        </td>

                        <!-- Cierre Inicio: bloqueado por defecto; 2x clic copia Fin; 3x clic limpia y habilita manual -->
                        <td class="td-center">
                          <input
                            id="cierre-inicio-{rowId}"
                            type="number"
                            step="1"
                            class="inline-cierre-input"
                            class:cierre-locked={!draft.manualUnlocked}
                            class:cierre-filled={hasCierreInicio && !draft.manualUnlocked}
                            readonly={!draft.manualUnlocked}
                            placeholder="—"
                            title="Doble clic: copiar Fin ({row.fin}) | Triple clic: limpiar y editar manual"
                            value={draft.cierre_inicio}
                            on:click={(e) => handleCierreInicioClick(row, e)}
                            on:input={(e) => {
                              if (!draft.manualUnlocked) return;
                              cierreState = {
                                ...cierreState,
                                [rowId]: { ...draft, cierre_inicio: e.currentTarget.value }
                              };
                            }}
                            on:blur={() => handleCierreInicioCommit(row)}
                            on:keydown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCierreInicioCommit(row);
                              } else if (e.key === 'Escape') {
                                syncCierreStateFromRows(rows);
                              }
                            }}
                          />
                        </td>

                        <!-- Cierre Fin: deshabilitado hasta que haya data en Cierre Inicio -->
                        <td class="td-center">
                          <input
                            id="cierre-fin-{rowId}"
                            type="number"
                            step="1"
                            class="inline-cierre-input"
                            class:cierre-disabled={!hasCierreInicio}
                            disabled={!hasCierreInicio || !canEdit || draft.saving}
                            placeholder="—"
                            title={hasCierreInicio ? 'Ingrese Cierre Fin (Enter o salir para guardar)' : 'Primero ingrese Cierre Inicio'}
                            value={draft.cierre_fin}
                            on:input={(e) => {
                              cierreState = {
                                ...cierreState,
                                [rowId]: { ...draft, cierre_fin: e.currentTarget.value }
                              };
                            }}
                            on:blur={() => handleCierreFinCommit(row)}
                            on:keydown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCierreFinCommit(row);
                              } else if (e.key === 'Escape') {
                                syncCierreStateFromRows(rows);
                              }
                            }}
                          />
                        </td>

                        <td class="td-right td-num td-accent-amber">{formatInt(totalCierre)}</td>
                        <td class="td-right td-num td-accent-green">{formatInt(totalPartidas)}</td>

                        <td class="td-center">
                          <div class="row-actions">
                            {#if deletingRowUuid === rowId}
                              <button
                                type="button"
                                class="btn-row btn-confirm-del"
                                on:click={() => confirmDeleteRow(rowId)}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                class="btn-row btn-cancel-del"
                                on:click={() => (deletingRowUuid = null)}
                              >
                                No
                              </button>
                            {:else}
                              {#if canEdit}
                                <button
                                  type="button"
                                  class="btn-row btn-edit"
                                  on:click={() => startEditRow(row)}
                                >
                                  Editar
                                </button>
                              {/if}
                              {#if canDelete}
                                <button
                                  type="button"
                                  class="btn-row btn-delete"
                                  on:click={() => (deletingRowUuid = rowId)}
                                >
                                  Eliminar
                                </button>
                              {/if}
                            {/if}
                          </div>
                        </td>
                      </tr>
                    {/each}
                  {/if}
                </tbody>
                {#if rows.length > 0}
                  <tfoot>
                    <tr class="totals-row">
                      <td colspan="3" class="td-left">TOTALES ({rows.length})</td>
                      <td class="td-right td-num">{formatInt(totals.totalCartones)}</td>
                      <td class="td-right td-num">{formatSeries(totals.totalCartones)}</td>
                      <td colspan="3"></td>
                      <td class="td-right td-num">{formatInt(totals.totalCartonesCierre)}</td>
                      <td class="td-right td-num">{formatInt(totals.totalPartidas)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                {/if}
              </table>
            </div>
          </div>
        </div>
      </div>
    {:else if activeSubvista === 'resumen'}
      <!-- Pestaña Resumen -->
      <div class="resumen-wrapper">
        <div class="top-summary-bar">
          <div class="top-bar-content">
            <span class="top-bar-title">
              {libro.sala_nombre || 'Sala'} — {formatDateDisplay(libro.descripcion)} — Resumen de Operación Bingo
            </span>
            <span class="badge-status {rows.length > 0 ? 'complete' : 'pending'}">
              {rows.length} {rows.length === 1 ? 'Registro' : 'Registros'}
            </span>
          </div>
        </div>

        <div class="metrics-cards-grid">
          <div class="metric-card">
            <span class="mc-title">Total Cartones</span>
            <span class="mc-value accent-blue">{formatInt(totals.totalCartones)}</span>
          </div>
          <div class="metric-card">
            <span class="mc-title">Series (Total / 6)</span>
            <span class="mc-value">{formatSeries(totals.totalCartones)}</span>
          </div>
          <div class="metric-card">
            <span class="mc-title">Total Cartones Cierre</span>
            <span class="mc-value accent-amber">{formatInt(totals.totalCartonesCierre)}</span>
          </div>
          <div class="metric-card">
            <span class="mc-title">Total Partidas</span>
            <span class="mc-value accent-green">{formatInt(totals.totalPartidas)}</span>
          </div>
        </div>

        <div class="card-table-datos">
          <div class="table-wrapper">
            <table class="datos-table">
              <thead>
                <tr>
                  <th class="th-center th-num">N°</th>
                  <th class="th-left">Rango</th>
                  <th class="th-center">Registros</th>
                  <th class="th-right">Total Cartones</th>
                  <th class="th-right">Series</th>
                  <th class="th-right">Total Cartones Cierre</th>
                  <th class="th-right">Total Partidas</th>
                </tr>
              </thead>
              <tbody>
                {#if resumenPorRango.length === 0}
                  <tr>
                    <td colspan="7" class="td-empty">Aún no hay movimientos registrados en Sube y Baja.</td>
                  </tr>
                {:else}
                  {#each resumenPorRango as g, idx (g.rango)}
                    <tr class="datos-row">
                      <td class="td-center td-index">{idx + 1}</td>
                      <td class="td-left td-bold">{g.rango}</td>
                      <td class="td-center td-num">{g.registros}</td>
                      <td class="td-right td-num td-accent-blue">{formatInt(g.totalCartones)}</td>
                      <td class="td-right td-num">{formatSeries(g.totalCartones)}</td>
                      <td class="td-right td-num td-accent-amber">{formatInt(g.totalCartonesCierre)}</td>
                      <td class="td-right td-num td-accent-green">{formatInt(g.totalPartidas)}</td>
                    </tr>
                  {/each}
                {/if}
              </tbody>
              {#if resumenPorRango.length > 0}
                <tfoot>
                  <tr class="totals-row">
                    <td colspan="2" class="td-left">TOTAL GENERAL</td>
                    <td class="td-center td-num">{rows.length}</td>
                    <td class="td-right td-num">{formatInt(totals.totalCartones)}</td>
                    <td class="td-right td-num">{formatSeries(totals.totalCartones)}</td>
                    <td class="td-right td-num">{formatInt(totals.totalCartonesCierre)}</td>
                    <td class="td-right td-num">{formatInt(totals.totalPartidas)}</td>
                  </tr>
                </tfoot>
              {/if}
            </table>
          </div>
        </div>
      </div>
    {/if}
  {/if}
</div>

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
  .top-nav-bar {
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
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 6px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
    overflow-x: auto;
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

  .two-col-inputs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .label-with-hint {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }

  .lock-hint {
    font-size: 10px;
    font-weight: 700;
    color: #64748b;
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
    border-radius: 6px;
    background: #ffffff;
    color: #0f172a;
    font-size: 13.5px;
    font-weight: 600;
    box-sizing: border-box;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .field-input:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
  }

  .field-input.field-locked {
    background: #e2e8f0;
    color: #475569;
    cursor: pointer;
    border-style: dashed;
  }

  .field-select {
    cursor: pointer;
  }

  .inline-error {
    font-size: 12px;
    font-weight: 700;
    color: #dc2626;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 6px;
    padding: 6px 10px;
  }

  .calc-preview-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    color: #334155;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 6px;
    padding: 6px 10px;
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
    align-items: center;
    gap: 8px;
  }

  .btn-primary-save {
    flex: 1;
    padding: 10px 16px;
    border: none;
    border-radius: 8px;
    background: #2563eb;
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 3px 6px rgba(37, 99, 235, 0.22);
    transition: background 0.15s ease;
  }

  .btn-primary-save:hover:not(:disabled) {
    background: #1d4ed8;
  }

  .btn-primary-save:disabled {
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

  .top-summary-bar {
    background: #54626f;
    color: #ffffff;
    border-radius: 8px;
    padding: 12px 18px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
  }

  .top-bar-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .top-bar-title {
    font-size: 14.5px;
    font-weight: 700;
    letter-spacing: 0.3px;
  }

  .badge-status {
    font-size: 11.5px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 12px;
  }

  .badge-status.complete {
    background: #10b981;
    color: #ffffff;
  }

  .badge-status.pending {
    background: #64748b;
    color: #ffffff;
  }

  .cierre-help-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    font-size: 11.5px;
    color: #475569;
  }

  .card-table-datos {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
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
  }

  .th-center { text-align: center; }
  .th-left { text-align: left; }
  .th-right { text-align: right; }
  .th-num { width: 42px; }
  .th-cierre { width: 108px; }
  .th-actions { width: 145px; }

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

  .td-index { font-weight: 700; color: #64748b; }
  .td-bold { font-weight: 700; color: #0f172a; }
  .td-num { font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .td-accent-blue { color: #1d4ed8; }
  .td-accent-amber { color: #b45309; }
  .td-accent-green { color: #047857; }

  .td-empty {
    text-align: center;
    padding: 28px 16px;
    color: #64748b;
    font-size: 13.5px;
  }

  .rango-chip {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 6px;
    background: #f3e8ff;
    color: #6b21a8;
    font-size: 11.5px;
    font-weight: 700;
    white-space: nowrap;
  }

  /* Inputs inline de Cierre Inicio y Cierre Fin */
  .inline-cierre-input {
    width: 92px;
    padding: 5px 8px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    color: #0f172a;
    font-size: 12.5px;
    font-weight: 700;
    text-align: right;
    font-variant-numeric: tabular-nums;
    box-sizing: border-box;
    transition: all 0.15s ease;
  }

  .inline-cierre-input:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.18);
  }

  .inline-cierre-input.cierre-locked {
    background: #f1f5f9;
    color: #64748b;
    border-style: dashed;
    cursor: pointer;
    user-select: none;
  }

  .inline-cierre-input.cierre-locked.cierre-filled {
    background: #eff6ff;
    color: #1d4ed8;
    border-color: #93c5fd;
  }

  .inline-cierre-input.cierre-disabled,
  .inline-cierre-input:disabled {
    background: #f1f5f9;
    color: #94a3b8;
    border-color: #e2e8f0;
    cursor: not-allowed;
  }

  .totals-row {
    background: #f8fafc;
    border-top: 2px solid #cbd5e1;
    font-weight: 800;
    color: #0f172a;
  }

  .row-actions {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }

  .btn-row {
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .btn-edit {
    background: #ffffff;
    color: #2563eb;
    border: 1px solid #bfdbfe;
  }

  .btn-edit:hover { background: #eff6ff; }

  .btn-delete {
    background: #ffffff;
    color: #dc2626;
    border: 1px solid #fecaca;
  }

  .btn-delete:hover { background: #fef2f2; }

  .btn-confirm-del {
    background: #dc2626;
    color: #ffffff;
    border: 1px solid #dc2626;
  }

  .btn-cancel-del {
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #cbd5e1;
  }

  /* Pestaña Resumen */
  .resumen-wrapper {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .metrics-cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 12px;
  }

  .metric-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 16px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .mc-title {
    font-size: 11.5px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
  }

  .mc-value {
    font-size: 22px;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }

  .mc-value.accent-blue { color: #1d4ed8; }
  .mc-value.accent-amber { color: #b45309; }
  .mc-value.accent-green { color: #047857; }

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
</style>
