<script context="module">
  import { writable } from "svelte/store";

  // Persistent Filter State across view navigations
  export const persistentDesincorporadosFilters = writable({
    selectedSalas: [],
    selectedDepartamentos: [],
    selectedAreas: [],
    selectedCargos: [],
    selectedSexo: [],
    searchQuery: ""
  });
</script>

<script>
  import { onMount } from 'svelte';
  import PaginatedDataTable from '../../components/common/PaginatedDataTable.svelte';
  import SmartMultiSelect from '../../components/common/SmartMultiSelect.svelte';
  import { masterCargosStore, userSalasStore as masterUserSalasStore, masterEmpleadosActions, loadMasterStoresFromBackend } from '../../controllers/master.store.js';
  import { currentUserStore, userSalasStore as authUserSalasStore } from '../../controllers/auth.store.js';
  import { triggerToast } from '../../controllers/ui.store.js';

  import { getLocalItems, saveLocalItems } from '../../services/localDb.service.js';

  // Extract assigned sala IDs strictly for the logged-in user
  $: assignedSalaIds = (function () {
    const user = $currentUserStore;
    const userId = user?.uuid || user?.id;

    if (user && Array.isArray(user.salas) && user.salas.length > 0) {
      return user.salas
        .map((s) => String(typeof s === "object" ? (s.uuid || s.id || s.sala_uuid || s.sala_id) : s))
        .filter(Boolean);
    }

    const authSalas = $authUserSalasStore;
    if (Array.isArray(authSalas) && authSalas.length > 0) {
      return authSalas
        .map((s) => String(typeof s === "object" ? (s.uuid || s.id || s.sala_uuid || s.sala_id) : s))
        .filter(Boolean);
    }

    const masterMap = $masterUserSalasStore;
    if (masterMap && typeof masterMap === "object" && !Array.isArray(masterMap)) {
      const userList = masterMap[userId] || (userId ? masterMap[String(userId)] : null);
      if (Array.isArray(userList)) {
        return userList
          .map((s) => String(typeof s === "object" ? (s.uuid || s.id || s.sala_uuid || s.sala_id) : s))
          .filter(Boolean);
      }
    }

    return [];
  })();

  // Initialize from persistent store so filters survive page and route transitions
  let initial = {};
  const unsubInit = persistentDesincorporadosFilters.subscribe((val) => {
    initial = val || {};
  });
  unsubInit();

  // Smart Multiselect Filters State
  let selectedSalas = initial.selectedSalas || [];
  let selectedDepartamentos = initial.selectedDepartamentos || [];
  let selectedAreas = initial.selectedAreas || [];
  let selectedCargos = initial.selectedCargos || [];
  let selectedSexo = initial.selectedSexo || [];
  let searchQuery = initial.searchQuery || "";

  // Sync back to persistent store whenever any filter parameter changes
  $: {
    persistentDesincorporadosFilters.set({
      selectedSalas,
      selectedDepartamentos,
      selectedAreas,
      selectedCargos,
      selectedSexo,
      searchQuery
    });
  }

  // Cascading Facet Options from Backend
  let filterOptions = {
    salas: [],
    departamentos: [],
    areas: [],
    cargos: [],
    sexo: []
  };

  $: preparedCargos = (filterOptions.cargos || []).map(c => ({
    ...c,
    subgroup_label: c.departamento_nombre && c.area_nombre
      ? `${c.departamento_nombre} › ${c.area_nombre}`
      : (c.area_nombre || c.departamento_nombre || 'Sin Área')
  }));

  $: hasActiveFilters = Boolean(
    (searchQuery || "").trim() ||
    selectedSalas.length > 0 ||
    selectedDepartamentos.length > 0 ||
    selectedAreas.length > 0 ||
    selectedCargos.length > 0 ||
    selectedSexo.length > 0
  );

  $: totalFilters = ((searchQuery || "").trim() ? 1 : 0) +
    selectedSalas.length +
    selectedDepartamentos.length +
    selectedAreas.length +
    selectedCargos.length +
    selectedSexo.length;

  let items = [];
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
      loadServerData(currentParams)
    ]);
  });

  // Fetch filter options ONLY when active filters or search change (all salas without user restriction)
  let lastFilterKey = "";
  $: filterKey = `${selectedSalas.join(",")}_${selectedDepartamentos.join(",")}_${selectedAreas.join(",")}_${selectedCargos.join(",")}_${selectedSexo.join(",")}_${(searchQuery || "").trim()}`;
  $: if (filterKey !== lastFilterKey) {
    lastFilterKey = filterKey;
    fetchFilterOptions();
  }

  async function fetchFilterOptions() {
    try {
      const q = new URLSearchParams();
      q.set("activo", "false");
      // Note: No se envia user_sala_ids para que todas las salas y registros esten disponibles sin restriccion
      if (selectedSalas.length > 0) q.set("sala_ids", selectedSalas.join(","));
      if (selectedDepartamentos.length > 0) q.set("departamento_ids", selectedDepartamentos.join(","));
      if (selectedAreas.length > 0) q.set("area_ids", selectedAreas.join(","));
      if (selectedCargos.length > 0) q.set("cargo_ids", selectedCargos.join(","));
      if (selectedSexo.length > 0) q.set("sexo", selectedSexo.join(","));
      if ((searchQuery || "").trim()) q.set("search", searchQuery.trim());

      const res = await fetch(`/api/master/empleados/filter-options?${q.toString()}`);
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
    isLoading = true;
    currentParams = { ...currentParams, ...params };
    try {
      const q = new URLSearchParams({
        page: currentParams.page,
        limit: currentParams.limit,
        search: currentParams.search || '',
        sortBy: currentParams.sortBy || 'id',
        sortDir: currentParams.sortDir || 'desc',
        activo: 'false'
      });
      // Sin restriccion de salas de usuario para desincorporados
      if (selectedSalas.length > 0) {
        q.set('sala_ids', selectedSalas.join(','));
      }
      if (selectedDepartamentos.length > 0) {
        q.set('departamento_ids', selectedDepartamentos.join(','));
      }
      if (selectedAreas.length > 0) {
        q.set('area_ids', selectedAreas.join(','));
      }
      if (selectedCargos.length > 0) {
        q.set('cargo_ids', selectedCargos.join(','));
      }
      if (selectedSexo.length > 0) {
        q.set('sexo', selectedSexo.join(','));
      }

      const res = await fetch(`/api/master/empleados?${q.toString()}`);
      const json = await res.json();
      if (json && json.success) {
        items = json.data || [];
        totalCount = json.total || 0;
        currentPage = json.page || 1;
        pageSize = json.limit || 10;
      }
    } catch (err) {
      console.warn('Fallback local IndexedDB para desincorporados:', err);
      const local = await getLocalItems('empleados', null, 'created_at', 'desc');
      // Mostrar todos los inactivos sin restriccion de salas asignadas
      let inactive = (Array.isArray(local) ? local : []).filter(e => e.activo === false || e.activo === 0 || e.activo === '0');
      const q = (currentParams.search || '').trim().toLowerCase();
      const filtered = q ? inactive.filter(x => (x.nombre || '').toLowerCase().includes(q) || (x.cedula || '').toLowerCase().includes(q)) : inactive;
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
    selectedCargos = [];
    selectedSexo = [];
    loadServerData({ page: 1, search: "" });
  }

  $: filteredCargosStore = ($masterCargosStore || []).filter(c => {
    if (!c) return false;
    const gName = String(c.grupo_nombre || c.grupo_sala_nombre || '').toLowerCase();
    if (gName.includes('galpon') || gName.includes('galpón') || gName.includes('deposito') || gName.includes('depósito')) return false;
    if (!assignedSalaIds || assignedSalaIds.length === 0) return true;
    const cSala = c.sala_uuid || c.sala_id;
    return cSala && assignedSalaIds.includes(String(cSala));
  });

  $: columns = [
    { key: 'foto', label: 'Foto', type: 'photo', sortable: false, editable: false },
    { key: 'uuid', label: 'ID', type: 'id', sortable: true, editable: false },
    { key: 'nombre', label: 'Empleado', bold: true, sortable: true, editable: true },
    { key: 'cedula', label: 'Cédula', sortable: true, editable: true },
    { key: 'fecha_nacimiento', label: 'Fecha de Nacimiento', type: 'fecha_nacimiento', sortable: true, editable: true },
    { key: 'fecha_ingreso', label: 'Fecha de Ingreso', type: 'fecha_ingreso', sortable: true, editable: true },
    { key: 'fecha_egreso', label: 'Fecha de Egreso', type: 'fecha_egreso', sortable: true, editable: true },
    { key: 'cargo_nombre', keyId: 'cargo_uuid', label: 'Cargo', sortable: true, editable: true, options: filteredCargosStore },
    { key: 'sala_nombre', label: 'Sala', sortable: true, editable: false }
  ];

  async function handleSaveInline(event) {
    const { id, draft } = event.detail;
    const targetUuid = id;
    const payload = { ...draft };
    if (payload.cargo_uuid && !payload.cargo_id) payload.cargo_id = payload.cargo_uuid;
    try {
      await masterEmpleadosActions.update(targetUuid, payload);
      triggerToast('Empleado actualizado exitosamente', 'success');
      items = items.map(x => (String(x.uuid || x.id) === String(targetUuid)) ? { ...x, ...payload } : x);
      loadServerData().catch(() => {});
    } catch (err) {
      triggerToast(`Error al actualizar empleado: ${err.message}`, 'error');
    }
  }

  async function handleReincorporate(event) {
    const detail = event.detail || {};
    const item = detail.item || (detail.id ? detail : {});
    const targetUuid = detail.uuid || item.uuid || detail.id || item.id;
    const cargoUuid = detail.cargo_uuid || detail.cargo_id;
    const empName = item.nombre || 'seleccionado';

    try {
      await masterEmpleadosActions.update(targetUuid, {
        cargo_uuid: cargoUuid ? String(cargoUuid) : undefined,
        cargo_id: cargoUuid ? String(cargoUuid) : undefined,
        fecha_ingreso: detail.fecha_ingreso || undefined,
        fecha_egreso: null,
        activo: true,
        motivo_desincorporacion: null
      });
      triggerToast(`Empleado "${empName}" reincorporado exitosamente`, 'success');
      items = items.filter(x => String(x.uuid || x.id) !== String(targetUuid));
      totalCount = Math.max(0, totalCount - 1);
      loadServerData().catch(() => {});
    } catch (err) {
      triggerToast(`Error al reincorporar empleado: ${err.message}`, 'error');
    }
  }

  async function handleBatchReincorporate(event) {
    const ids = event.detail;
    let count = 0;
    for (const id of ids) {
      try {
        await masterEmpleadosActions.update(id, { activo: true, fecha_egreso: null, motivo_desincorporacion: null });
        count++;
      } catch (e) {
        console.error(e);
      }
    }
    triggerToast(`${count} empleados reincorporados masivamente`, 'success');
    items = items.filter(x => !ids.some(id => String(id) === String(x.id) || String(id) === String(x.uuid)));
    totalCount = Math.max(0, totalCount - count);
    loadServerData().catch(() => {});
  }
</script>

<PaginatedDataTable 
  {isLoading}
  bind:items
  bind:totalCount
  bind:currentPage
  bind:pageSize
  isServerSide={true}
  {columns}
  cargosOptions={filteredCargosStore}
  bind:searchQuery
  searchPlaceholder="Buscar desincorporados por nombre, cédula, cargo, sala o ID..."
  entityType="desincorporado"
  actions={{ edit: false, delete: false, reincorporate: true }}
  on:fetchServerData={(e) => loadServerData(e.detail)}
  on:saveInline={handleSaveInline}
  on:reincorporate={handleReincorporate}
  on:batchReincorporate={handleBatchReincorporate}
>
  <div slot="filters" class="smart-filters-grid">
    <SmartMultiSelect
      id="filter-desincorporados-salas"
      label="Salas"
      options={filterOptions.salas}
      bind:selectedValues={selectedSalas}
      on:change={(e) => {
        selectedSalas = e.detail;
        loadServerData({ page: 1 });
      }}
    />

    <SmartMultiSelect
      id="filter-desincorporados-departamentos"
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
      id="filter-desincorporados-areas"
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

    <SmartMultiSelect
      id="filter-desincorporados-cargos"
      label="Cargo"
      options={preparedCargos}
      groupParentBy="sala_nombre"
      groupBy="subgroup_label"
      bind:selectedValues={selectedCargos}
      on:change={(e) => {
        selectedCargos = e.detail;
        loadServerData({ page: 1 });
      }}
    />

    <SmartMultiSelect
      id="filter-desincorporados-sexo"
      label="Sexo"
      options={filterOptions.sexo}
      bind:selectedValues={selectedSexo}
      on:change={(e) => {
        selectedSexo = e.detail;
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
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
    width: 100%;
    align-items: center;
  }

  @media (max-width: 1280px) {
    .smart-filters-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (max-width: 768px) {
    .smart-filters-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 480px) {
    .smart-filters-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
