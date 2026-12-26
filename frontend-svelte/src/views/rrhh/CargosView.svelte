<script context="module">
  import { writable } from "svelte/store";

  // Persistent Filter State across view navigations
  export const persistentCargosFilters = writable({
    selectedSalas: [],
    selectedDepartamentos: [],
    selectedAreas: [],
    searchQuery: ""
  });
</script>

<script>
  import { onMount } from 'svelte';
  import PaginatedDataTable from '../../components/common/PaginatedDataTable.svelte';
  import SmartMultiSelect from '../../components/common/SmartMultiSelect.svelte';
  import { masterCargosActions, masterCargosStore, masterAreasStore, loadMasterStoresFromBackend } from '../../controllers/master.store.js';
  import { userSalasStore as masterUserSalasStore } from '../../controllers/master.store.js';
  import { currentUserStore, userSalasStore as authUserSalasStore } from '../../controllers/auth.store.js';
  import { getLocalItems, saveLocalItems } from '../../services/localDb.service.js';
  import { triggerToast } from '../../controllers/ui.store.js';

  $: userSalasMap = $masterUserSalasStore || {};
  $: currentUserId = $currentUserStore?.uuid || $currentUserStore?.id;
  $: currentUserSalas = currentUserId ? (userSalasMap[currentUserId] || userSalasMap[String(currentUserId)] || (userSalasMap[$currentUserStore.id] || [])) : [];
  $: assignedSalaIds = ((currentUserSalas.length > 0)
    ? currentUserSalas.map(s => typeof s === 'object' ? (s.uuid || s.id) : s)
    : ($authUserSalasStore && $authUserSalasStore.length > 0 ? $authUserSalasStore.map(s => typeof s === 'object' ? (s.uuid || s.id) : s) : [])).filter(Boolean).map(String);

  // Initialize from persistent store so filters survive page and route transitions
  let initial = {};
  const unsubInit = persistentCargosFilters.subscribe((val) => {
    initial = val || {};
  });
  unsubInit();

  // Smart Multiselect Filters State
  let selectedSalas = initial.selectedSalas || [];
  let selectedDepartamentos = initial.selectedDepartamentos || [];
  let selectedAreas = initial.selectedAreas || [];
  let searchQuery = initial.searchQuery || "";

  // Sync back to persistent store whenever any filter parameter changes
  $: {
    persistentCargosFilters.set({
      selectedSalas,
      selectedDepartamentos,
      selectedAreas,
      searchQuery
    });
  }

  // Cascading Facet Options from Backend
  let filterOptions = {
    salas: [],
    departamentos: [],
    areas: []
  };

  $: hasActiveFilters = Boolean(
    (searchQuery || "").trim() ||
    selectedSalas.length > 0 ||
    selectedDepartamentos.length > 0 ||
    selectedAreas.length > 0
  );

  $: totalFilters = ((searchQuery || "").trim() ? 1 : 0) +
    selectedSalas.length +
    selectedDepartamentos.length +
    selectedAreas.length;

  let items = [];
  $: allCargos = $masterCargosStore || [];
  let totalCount = 0;
  let currentPage = 1;
  let pageSize = 10;
  let isLoading = true;

  let currentParams = {
    page: 1,
    limit: 10,
    search: '',
    sortBy: 'id',
    sortDir: 'desc'
  };

  onMount(async () => {
    isLoading = true;
    await Promise.all([
      loadMasterStoresFromBackend(),
      fetchFilterOptions(),
      loadServerData(currentParams)
    ]);
  });

  // Fetch filter options ONLY when active filters, user assigned salas or search change
  let lastFilterKey = "";
  $: filterKey = `${(assignedSalaIds || []).join(",")}_${selectedSalas.join(",")}_${selectedDepartamentos.join(",")}_${selectedAreas.join(",")}_${(searchQuery || "").trim()}`;
  $: if (filterKey !== lastFilterKey) {
    lastFilterKey = filterKey;
    fetchFilterOptions();
  }

  async function fetchFilterOptions() {
    try {
      const q = new URLSearchParams();
      if (assignedSalaIds.length > 0) q.set("user_sala_ids", assignedSalaIds.join(","));
      if (selectedSalas.length > 0) q.set("sala_ids", selectedSalas.join(","));
      if (selectedDepartamentos.length > 0) q.set("departamento_ids", selectedDepartamentos.join(","));
      if (selectedAreas.length > 0) q.set("area_ids", selectedAreas.join(","));
      if ((searchQuery || "").trim()) q.set("search", searchQuery.trim());

      const res = await fetch(`/api/master/cargos/filter-options?${q.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json && json.success && json.data) {
          filterOptions = json.data;
        }
      }
    } catch (e) {
      console.warn("Error fetching filter options from backend:", e);
    }
  }

  async function loadServerData(params = {}) {
    currentParams = { ...currentParams, ...params };
    try {
      const q = new URLSearchParams({
        page: currentParams.page,
        limit: currentParams.limit,
        search: currentParams.search || '',
        sortBy: currentParams.sortBy || 'id',
        sortDir: currentParams.sortDir || 'desc'
      });
      if (assignedSalaIds && assignedSalaIds.length > 0) {
        q.set('user_sala_ids', assignedSalaIds.join(','));
      }
      if (selectedSalas.length > 0) {
        q.set('sala_ids', selectedSalas.join(','));
      }
      if (selectedDepartamentos.length > 0) {
        q.set('departamento_ids', selectedDepartamentos.join(','));
      }
      if (selectedAreas.length > 0) {
        q.set('area_ids', selectedAreas.join(','));
      }

      const res = await fetch(`/api/master/cargos?${q.toString()}`);
      const json = await res.json();
      if (json && json.success) {
        items = json.data || [];
        totalCount = json.total || 0;
        currentPage = json.page || 1;
        pageSize = json.limit || 10;
      }
    } catch (err) {
      console.warn('Fallback local IndexedDB para cargos:', err);
      const local = await getLocalItems('cargos', null, 'created_at', 'desc');
      const source = (Array.isArray(local) && local.length > 0) ? local : ($masterCargosStore || []);
      const q = (currentParams.search || '').trim().toLowerCase();
      const filtered = q ? source.filter(x => (x.nombre || '').toLowerCase().includes(q)) : source;
      totalCount = filtered.length;
      const start = ((currentParams.page || 1) - 1) * (currentParams.limit || 10);
      items = filtered.slice(start, start + (currentParams.limit || 10));
    } finally {
      isLoading = false;
    }
  }

  function clearAllFilters() {
    searchQuery = "";
    selectedSalas = [];
    selectedDepartamentos = [];
    selectedAreas = [];
    loadServerData({ page: 1, search: "" });
  }

  $: filteredAreasStore = ($masterAreasStore || []).filter(a => {
    if (!assignedSalaIds || assignedSalaIds.length === 0) return true;
    const aSala = a.sala_uuid || a.sala_id;
    return !aSala || assignedSalaIds.includes(String(aSala));
  });

  function resolveCargoSalaUuid(draft, currentItem) {
    const areaId = draft?.area_uuid || draft?.area_id || currentItem?.area_uuid || currentItem?.area_id;
    if (areaId) {
      const area = ($masterAreasStore || []).find(a => String(a.uuid || a.id) === String(areaId));
      if (area && (area.sala_uuid || area.sala_id)) return area.sala_uuid || area.sala_id;
    }
    return draft?.sala_uuid || draft?.sala_id || currentItem?.sala_uuid || currentItem?.sala_id || null;
  }

  $: columns = [
    { key: 'uuid', label: 'ID', type: 'id', sortable: true, editable: false },
    { key: 'nombre', label: 'Nombre del Cargo', bold: true, sortable: true, editable: true },
    { key: 'area_nombre', keyId: 'area_uuid', label: 'Área Asignada', sortable: true, editable: true, options: filteredAreasStore },
    { key: 'departamento_nombre', label: 'Departamento Asignado', sortable: true, editable: false },
    { key: 'sala_nombre', label: 'Sala Asignada', sortable: true, editable: false }
  ];

  $: createFields = [
    { key: 'nombre', label: 'Nombre del Cargo', type: 'text', placeholder: 'Ej. Analista de Selección', required: true },
    { key: 'area_uuid', label: 'Área Asignada', type: 'select', options: filteredAreasStore, required: true }
  ];

  async function handleCreate(event) {
    const draft = event.detail;
    const payload = { ...draft };
    if (payload.area_uuid && !payload.area_id) payload.area_id = payload.area_uuid;
    try {
      const created = await masterCargosActions.add(payload);
      triggerToast('Cargo creado exitosamente', 'success');
      if (created) {
        items = [created, ...items.filter(x => String(x.uuid || x.id) !== String(created.uuid || created.id))];
        totalCount++;
      }
      loadServerData().catch(() => {});
    } catch (err) {
      triggerToast(`Error al crear cargo: ${err.message}`, 'error');
    }
  }

  async function handleSaveInline(event) {
    const { id, draft } = event.detail;
    const payload = { ...draft };
    if (payload.area_uuid && !payload.area_id) payload.area_id = payload.area_uuid;
    const targetUuid = id;
    try {
      await masterCargosActions.update(targetUuid, payload);
      triggerToast('Cargo actualizado exitosamente', 'success');
      items = items.map(x => (String(x.uuid || x.id) === String(targetUuid)) ? { ...x, ...payload } : x);
      loadServerData().catch(() => {});
    } catch (err) {
      triggerToast(`Error al actualizar cargo: ${err.message}`, 'error');
    }
  }

  async function handleDelete(event) {
    const { id, item, onResult } = event.detail;
    const targetUuid = item?.uuid || id || item?.id;
    try {
      const res = await masterCargosActions.delete(targetUuid);
      if (res && res.blocked) {
        if (onResult) {
          onResult(res);
        } else {
          triggerToast(res.message || 'No se puede eliminar porque tiene elementos asociados.', 'warning');
        }
      } else {
        triggerToast('Cargo eliminado exitosamente', 'success');
        items = items.filter(x => String(x.uuid || x.id) !== String(targetUuid));
        totalCount = Math.max(0, totalCount - 1);
        if (onResult) onResult({ success: true });
        loadServerData().catch(() => {});
      }
    } catch (err) {
      triggerToast(`Error al eliminar cargo: ${err.message}`, 'error');
    }
  }

  async function handleBatchDelete(event) {
    const { ids, onResult } = event.detail;
    const deleted = [];
    const blocked = [];
    const errors = [];

    for (const id of ids) {
      try {
        const res = await masterCargosActions.delete(id);
        if (res && res.blocked) {
          blocked.push({
            id,
            name: res.entityName || `ID: ${id}`,
            reason: res.message || 'Tiene elementos asociados en la base de datos',
            dependencies: res.dependencies || []
          });
        } else if (res && (res.success || res.id)) {
          deleted.push({ id });
        } else {
          blocked.push({
            id,
            name: `ID: ${id}`,
            reason: res?.error || 'No se pudo eliminar por restricciones de datos',
            dependencies: []
          });
        }
      } catch (err) {
        errors.push({ id, error: err.message });
      }
    }

    await loadServerData();

    if (onResult) {
      onResult({
        deleted,
        blocked,
        errors,
        total: ids.length,
        entityType: 'cargo'
      });
    }
  }
</script>

<PaginatedDataTable 
  {isLoading}
  {items}
  existingItems={allCargos}
  {totalCount}
  {currentPage}
  {pageSize}
  isServerSide={true}
  {columns}
  {createFields}
  bind:searchQuery
  searchPlaceholder="Buscar cargos por nombre, área o ID..."
  entityType="cargo"
  uniqueByField="sala_uuid"
  resolveScopeValue={resolveCargoSalaUuid}
  on:fetchServerData={(e) => loadServerData(e.detail)}
  on:create={handleCreate}
  on:saveInline={handleSaveInline}
  on:delete={handleDelete}
  on:batchDelete={handleBatchDelete}
>
  <div slot="filters" class="smart-filters-grid">
    <SmartMultiSelect
      id="filter-cargos-salas"
      label="Salas"
      options={filterOptions.salas}
      bind:selectedValues={selectedSalas}
      on:change={(e) => {
        selectedSalas = e.detail;
        loadServerData({ page: 1 });
      }}
    />

    <SmartMultiSelect
      id="filter-cargos-departamentos"
      label="Departamento"
      options={filterOptions.departamentos}
      groupBy="sala_nombre"
      bind:selectedValues={selectedDepartamentos}
      on:change={(e) => {
        selectedDepartamentos = e.detail;
        loadServerData({ page: 1 });
      }}
    />

    <SmartMultiSelect
      id="filter-cargos-areas"
      label="Área"
      options={filterOptions.areas}
      groupParentBy="sala_nombre"
      groupBy="departamento_nombre"
      bind:selectedValues={selectedAreas}
      on:change={(e) => {
        selectedAreas = e.detail;
        loadServerData({ page: 1 });
      }}
    />
  </div>

  <div slot="search-actions">
    {#if hasActiveFilters}
      <button
        type="button"
        on:click={clearAllFilters}
        style="padding: 7px 14px; font-size: 12px; font-weight: 700; color: #ef4444; border: 1px solid #fca5a5; border-radius: 8px; background: #fef2f2; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: all 0.15s ease; box-shadow: 0 1px 2px rgba(0,0,0,0.04); white-space: nowrap;"
        title="Restablecer búsqueda y todos los filtros"
      >
        <span>✕</span> Limpiar Filtros ({totalFilters})
      </button>
    {/if}
  </div>
</PaginatedDataTable>

<style>
  .smart-filters-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    width: 100%;
    align-items: center;
  }

  @media (max-width: 768px) {
    .smart-filters-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
