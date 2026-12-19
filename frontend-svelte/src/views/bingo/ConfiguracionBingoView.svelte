<script>
  import { onMount } from "svelte";
  import { currentUserStore, userSalasStore as authUserSalasStore } from "../../controllers/auth.store.js";
  import {
    masterSalasStore,
    userSalasStore as masterUserSalasStore,
    currentRoutePermissionsStore,
    loadMasterStoresFromBackend
  } from "../../controllers/master.store.js";
  import { triggerToast } from "../../controllers/ui.store.js";
  import { toBackendUrl } from "../../config/api.config.js";

  const SUBVISTAS = [
    { id: "rangos", label: "Rangos", category: "BINGO", categoryKey: "libro" },
    { id: "valores", label: "Valores", category: "CARTONES", categoryKey: "mesas" }
  ];

  let activeSubvista = "rangos";
  let selectedSalaUuid = "";
  let isSalaDropdownOpen = false;
  let salaSearch = "";
  let salaDropdownRef = null;

  function toggleSalaDropdown() {
    isSalaDropdownOpen = !isSalaDropdownOpen;
    if (isSalaDropdownOpen) salaSearch = "";
  }

  function selectSala(sId) {
    selectedSalaUuid = String(sId);
    isSalaDropdownOpen = false;
    salaSearch = "";
  }

  function handleDocClick(event) {
    if (isSalaDropdownOpen && salaDropdownRef && !salaDropdownRef.contains(event.target)) {
      isSalaDropdownOpen = false;
    }
  }

  function handleDocKeydown(event) {
    if (event.key === "Escape" && isSalaDropdownOpen) {
      isSalaDropdownOpen = false;
    }
  }

  // Filtro estricto: únicamente salas tipo SALA (excluye galpones / depósitos / almacenes)
  function isTipo1Sala(sala) {
    if (!sala) return false;

    const galponGrupoUuids = [
      "51a3d9bc-76d3-4f08-8dd9-97c7f79ea0e3",
      "55d65e8b-09b2-4164-8491-efbdd50433b6"
    ];
    const gUuid = sala.grupo_uuid ? String(sala.grupo_uuid).toLowerCase().trim() : "";
    if (gUuid && galponGrupoUuids.includes(gUuid)) return false;

    if (sala.grupo_nombre) {
      const gn = String(sala.grupo_nombre).toLowerCase().trim();
      if (gn.includes("galpon") || gn.includes("galpón") || gn.includes("deposito") || gn.includes("depósito")) {
        return false;
      }
    }

    const nom = String(sala.nombre || sala.nombre_comercial || sala.name || "").toLowerCase().trim();
    if (
      nom.includes("galpon") ||
      nom.includes("galpón") ||
      nom.includes("deposito") ||
      nom.includes("depósito") ||
      nom.includes("sótano") ||
      nom.includes("sotano") ||
      nom.includes("almacen") ||
      nom.includes("almacén") ||
      nom === "gainer" ||
      nom.startsWith("darien")
    ) {
      return false;
    }

    if (sala.grupo_id !== undefined && sala.grupo_id !== null && !isNaN(Number(sala.grupo_id))) {
      if (Number(sala.grupo_id) === 2) return false;
    }
    if (sala.tipo_id !== undefined && sala.tipo_id !== null && !isNaN(Number(sala.tipo_id))) {
      if (Number(sala.tipo_id) === 2) return false;
    }
    if (sala.tipo !== undefined && sala.tipo !== null && !isNaN(Number(sala.tipo))) {
      if (Number(sala.tipo) === 2) return false;
    }

    return true;
  }

  $: assignedSalaUuids = (() => {
    const user = $currentUserStore;
    if (!user) return [];
    const uUuid = user.uuid ? String(user.uuid) : null;
    if (uUuid && $masterUserSalasStore && Array.isArray($masterUserSalasStore[uUuid]) && $masterUserSalasStore[uUuid].length > 0) {
      return $masterUserSalasStore[uUuid].map((s) => String(typeof s === "object" ? s.uuid || s.id : s)).filter(Boolean);
    }
    if (Array.isArray(user.salas) && user.salas.length > 0) {
      return user.salas.map((s) => String(typeof s === "object" ? s.uuid || s.id : s)).filter(Boolean);
    }
    if (Array.isArray($authUserSalasStore) && $authUserSalasStore.length > 0) {
      return $authUserSalasStore.map((s) => String(typeof s === "object" ? s.uuid || s.id : s)).filter(Boolean);
    }
    return [];
  })();

  $: availableSalas = ($masterSalasStore || [])
    .filter((s) => {
      if (!isTipo1Sala(s)) return false;
      if (assignedSalaUuids.length === 0) return true;
      return assignedSalaUuids.includes(String(s.uuid || s.id));
    })
    .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || "")));

  $: if (availableSalas.length > 0 && !availableSalas.some((s) => String(s.uuid || s.id) === String(selectedSalaUuid))) {
    selectedSalaUuid = String(availableSalas[0].uuid || availableSalas[0].id || "");
  }

  $: selectedSala = availableSalas.find((s) => String(s.uuid || s.id) === String(selectedSalaUuid)) || null;

  $: filteredDropdownSalas = availableSalas.filter((s) => {
    const q = (salaSearch || "").trim().toLowerCase();
    if (!q) return true;
    return String(s.nombre || s.name || "").toLowerCase().includes(q);
  });

  $: canAdd = Boolean($currentRoutePermissionsStore?.canAdd);
  $: canEdit = Boolean($currentRoutePermissionsStore?.canEdit);
  $: canDelete = Boolean($currentRoutePermissionsStore?.canDelete);

  // Estado Rangos de Bingo
  let rangos = [];
  let loadingRangos = false;
  let savingRango = false;
  let rangoNombre = "";
  let editingRangoUuid = null;
  let deletingRangoUuid = null;

  // Estado Valores de Cartones
  const COLOR_PRESETS = [
    "#3b82f6",
    "#1d4ed8",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#ec4899",
    "#06b6d4",
    "#334155"
  ];
  let valores = [];
  let loadingValores = false;
  let savingValor = false;
  let valorNombre = "";
  let valorReal = "";
  let valorAlka = "";
  let valorColor = "#3b82f6";
  let valorInicioEditable = false;
  let editingValorUuid = null;
  let deletingValorUuid = null;

  function getInitialChar(name) {
    const clean = String(name || "").trim();
    return clean ? clean.charAt(0).toUpperCase() : "V";
  }

  let lastLoadedSala = "";
  $: if (selectedSalaUuid && selectedSalaUuid !== lastLoadedSala) {
    lastLoadedSala = selectedSalaUuid;
    resetForms();
    loadSalaConfig(selectedSalaUuid);
  }

  onMount(() => {
    document.addEventListener("click", handleDocClick);
    document.addEventListener("keydown", handleDocKeydown);

    (async () => {
      await loadMasterStoresFromBackend();
      if (selectedSalaUuid) {
        lastLoadedSala = selectedSalaUuid;
        await loadSalaConfig(selectedSalaUuid);
      }
    })();

    return () => {
      document.removeEventListener("click", handleDocClick);
      document.removeEventListener("keydown", handleDocKeydown);
    };
  });

  function resetForms() {
    rangoNombre = "";
    editingRangoUuid = null;
    deletingRangoUuid = null;
    valorNombre = "";
    valorReal = "";
    valorAlka = "";
    valorColor = "#3b82f6";
    valorInicioEditable = false;
    editingValorUuid = null;
    deletingValorUuid = null;
  }

  async function loadSalaConfig(salaUuid) {
    if (!salaUuid) return;
    await Promise.all([loadRangos(salaUuid), loadValores(salaUuid)]);
  }

  async function loadRangos(salaUuid = selectedSalaUuid) {
    if (!salaUuid) return;
    loadingRangos = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/rangos-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await res.json();
      if (res.ok && json?.success) {
        rangos = json.data || [];
      } else {
        rangos = [];
      }
    } catch (err) {
      console.warn("Error cargando rangos_bingo:", err);
      rangos = [];
    } finally {
      loadingRangos = false;
    }
  }

  async function loadValores(salaUuid = selectedSalaUuid) {
    if (!salaUuid) return;
    loadingValores = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/valores-cartones?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await res.json();
      if (res.ok && json?.success) {
        valores = json.data || [];
      } else {
        valores = [];
      }
    } catch (err) {
      console.warn("Error cargando valores_cartones:", err);
      valores = [];
    } finally {
      loadingValores = false;
    }
  }

  // --- CRUD RANGOS DE BINGO ---
  async function handleSubmitRango() {
    if (!selectedSalaUuid) {
      triggerToast("Seleccione una sala primero", "warning");
      return;
    }
    const clean = (rangoNombre || "").trim();
    if (!clean) {
      triggerToast("Ingrese el nombre del rango", "warning");
      return;
    }
    if (editingRangoUuid && !canEdit) {
      triggerToast("No tienes permiso para editar", "warning");
      return;
    }
    if (!editingRangoUuid && !canAdd) {
      triggerToast("No tienes permiso para agregar", "warning");
      return;
    }

    savingRango = true;
    try {
      const url = editingRangoUuid
        ? toBackendUrl(`/api/master/rangos-bingo/${editingRangoUuid}`)
        : toBackendUrl("/api/master/rangos-bingo");
      const method = editingRangoUuid ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: clean, sala_uuid: selectedSalaUuid })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "No se pudo guardar el rango");
      }

      triggerToast(editingRangoUuid ? "Rango actualizado" : "Rango registrado", "success");
      rangoNombre = "";
      editingRangoUuid = null;
      await loadRangos(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al guardar rango", "error");
    } finally {
      savingRango = false;
    }
  }

  function startEditRango(item) {
    editingRangoUuid = item.uuid || item.id;
    rangoNombre = item.nombre || "";
    deletingRangoUuid = null;
  }

  function cancelEditRango() {
    editingRangoUuid = null;
    rangoNombre = "";
  }

  async function confirmDeleteRango(uuid) {
    if (!canDelete) {
      triggerToast("No tienes permiso para eliminar", "warning");
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/rangos-bingo/${uuid}`), { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || json?.message || "No se pudo eliminar el rango");
      }
      triggerToast("Rango eliminado", "success");
      if (editingRangoUuid === uuid) cancelEditRango();
      deletingRangoUuid = null;
      await loadRangos(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al eliminar rango", "error");
    }
  }

  // --- CRUD VALORES DE CARTONES ---
  async function handleSubmitValor() {
    if (!selectedSalaUuid) {
      triggerToast("Seleccione una sala primero", "warning");
      return;
    }
    const clean = (valorNombre || "").trim();
    if (!clean) {
      triggerToast("Ingrese el nombre del cartón / valor", "warning");
      return;
    }
    const numReal = valorReal === "" || valorReal === null ? 0 : Number(valorReal);
    const numAlka = valorAlka === "" || valorAlka === null ? 0 : Number(valorAlka);
    if (Number.isNaN(numReal) || numReal < 0) {
      triggerToast("El Valor Real debe ser un número válido", "warning");
      return;
    }
    if (Number.isNaN(numAlka) || numAlka < 0) {
      triggerToast("El Valor Alt + K debe ser un número válido", "warning");
      return;
    }
    if (editingValorUuid && !canEdit) {
      triggerToast("No tienes permiso para editar", "warning");
      return;
    }
    if (!editingValorUuid && !canAdd) {
      triggerToast("No tienes permiso para agregar", "warning");
      return;
    }

    savingValor = true;
    try {
      const url = editingValorUuid
        ? toBackendUrl(`/api/master/valores-cartones/${editingValorUuid}`)
        : toBackendUrl("/api/master/valores-cartones");
      const method = editingValorUuid ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: clean,
          valor_real: numReal,
          valor_alka: numAlka,
          color: valorColor || "#3b82f6",
          inicio_editable: Boolean(valorInicioEditable),
          sala_uuid: selectedSalaUuid
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "No se pudo guardar el valor");
      }

      triggerToast(editingValorUuid ? "Valor actualizado" : "Valor registrado", "success");
      valorNombre = "";
      valorReal = "";
      valorAlka = "";
      valorColor = "#3b82f6";
      valorInicioEditable = false;
      editingValorUuid = null;
      await loadValores(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al guardar valor", "error");
    } finally {
      savingValor = false;
    }
  }

  function startEditValor(item) {
    editingValorUuid = item.uuid || item.id;
    valorNombre = item.nombre || "";
    valorReal = item.valor_real !== undefined && item.valor_real !== null ? String(item.valor_real) : "0";
    valorAlka = item.valor_alka !== undefined && item.valor_alka !== null ? String(item.valor_alka) : "0";
    valorColor = item.color || "#3b82f6";
    valorInicioEditable = Boolean(item.inicio_editable);
    deletingValorUuid = null;
  }

  function cancelEditValor() {
    editingValorUuid = null;
    valorNombre = "";
    valorReal = "";
    valorAlka = "";
    valorColor = "#3b82f6";
    valorInicioEditable = false;
  }

  async function confirmDeleteValor(uuid) {
    if (!canDelete) {
      triggerToast("No tienes permiso para eliminar", "warning");
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/valores-cartones/${uuid}`), { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || json?.message || "No se pudo eliminar el valor");
      }
      triggerToast("Valor eliminado", "success");
      if (editingValorUuid === uuid) cancelEditValor();
      deletingValorUuid = null;
      await loadValores(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al eliminar valor", "error");
    }
  }

  function formatMoney(val) {
    const n = Number(val ?? 0);
    if (Number.isNaN(n)) return "0.00";
    return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
</script>

<div class="config-bingo-container">
  <!-- Barra 1: Selección de Sala (estilo desplegable SmartSelect, solo salas tipo SALA) -->
  <div class="sala-selector-card">
    {#if availableSalas.length > 0}
      <div class="sala-dropdown-wrapper" bind:this={salaDropdownRef}>
        <button
          type="button"
          class="sala-dropdown-trigger"
          class:open={isSalaDropdownOpen}
          aria-haspopup="listbox"
          aria-expanded={isSalaDropdownOpen}
          on:click={toggleSalaDropdown}
        >
          <span class="sala-trigger-left">
            <span class="sala-trigger-prefix">Salas</span>
            {#if selectedSala}
              <span class="sala-trigger-sep">·</span>
              <span class="sala-trigger-value">{selectedSala.nombre || selectedSala.name}</span>
            {/if}
          </span>
          <span class="sala-trigger-caret">{isSalaDropdownOpen ? "▴" : "▾"}</span>
        </button>

        {#if isSalaDropdownOpen}
          <div class="sala-dropdown-menu" role="listbox" aria-label="Seleccionar sala">
            <div class="sala-dropdown-search-box">
              <span class="sala-search-icon">🔍</span>
              <input
                type="text"
                class="sala-dropdown-search-input"
                placeholder="Buscar sala..."
                bind:value={salaSearch}
              />
              {#if salaSearch}
                <button
                  type="button"
                  class="sala-clear-search"
                  on:click={() => (salaSearch = "")}
                  aria-label="Limpiar búsqueda"
                >
                  ✕
                </button>
              {/if}
            </div>

            <div class="sala-dropdown-list">
              {#if filteredDropdownSalas.length === 0}
                <div class="sala-dropdown-empty">No se encontraron salas</div>
              {:else}
                {#each filteredDropdownSalas as sala (sala.uuid || sala.id)}
                  {@const sId = String(sala.uuid || sala.id)}
                  {@const isSelected = selectedSalaUuid === sId}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    class="sala-dropdown-option"
                    class:selected={isSelected}
                    on:click={() => selectSala(sId)}
                  >
                    <span class="sala-option-name">{sala.nombre || sala.name}</span>
                    {#if isSelected}
                      <span class="sala-option-check">✓</span>
                    {/if}
                  </button>
                {/each}
              {/if}
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <div class="empty-salas-bar">No hay salas asignadas disponibles para configurar.</div>
    {/if}
  </div>

  <!-- Barra 2: Opciones de Configuración (Rangos / Valores) -->
  <div class="subvistas-tabs-wrapper main-subvistas-wrapper">
    <div class="subvistas-tabs config-subvistas-row" role="tablist" aria-label="Secciones de configuración de Bingo">
      {#each SUBVISTAS as sub (sub.id)}
        <button
          type="button"
          role="tab"
          aria-selected={activeSubvista === sub.id}
          class="subvista-tab-btn config-tab-btn"
          class:active={activeSubvista === sub.id}
          on:click={() => (activeSubvista = sub.id)}
        >
          <span class="tab-label">{sub.label}</span>
          <span class="tab-category-badge cat-{sub.categoryKey}">{sub.category}</span>
        </button>
      {/each}
    </div>
  </div>

  <!-- Área Principal (2 columnas estilo LibroDatosView) -->
  {#if selectedSala}
    {#if activeSubvista === "rangos"}
      <div class="datos-grid">
        <!-- Tarjeta Izquierda: Formulario de Rangos -->
        <div class="card-form-datos">
          <div class="card-title-box">
            <div class="card-title-row">
              <h2 class="card-title">{editingRangoUuid ? "Editar Rango" : "Rangos"}</h2>
              {#if editingRangoUuid}
                <span class="editing-pill">Editando</span>
              {/if}
            </div>
            <div class="title-underline"></div>
          </div>

          <form class="datos-form" on:submit|preventDefault={handleSubmitRango}>
            <div class="form-section-box">
              <label class="field-label" for="rango-bingo-nombre">NOMBRE DEL RANGO</label>
              <input
                id="rango-bingo-nombre"
                type="text"
                class="field-input"
                placeholder="Ej. Rango 1, 1 - 100, Serie A..."
                bind:value={rangoNombre}
                disabled={savingRango || (!canAdd && !editingRangoUuid) || (editingRangoUuid && !canEdit)}
              />
            </div>

            <div class="form-actions">
              <button
                type="submit"
                class="btn-primary-save"
                disabled={savingRango || (!canAdd && !editingRangoUuid) || (editingRangoUuid && !canEdit)}
              >
                {savingRango ? "Guardando..." : editingRangoUuid ? "Actualizar Rango" : "Guardar Rango"}
              </button>
              {#if editingRangoUuid}
                <button type="button" class="btn-secondary-cancel" on:click={cancelEditRango}>
                  Cancelar
                </button>
              {/if}
            </div>
          </form>
        </div>

        <!-- Columna Derecha: Resumen + Tabla de Rangos -->
        <div class="right-column">
          <div class="top-summary-bar">
            <div class="top-bar-content">
              <span class="top-bar-title">{selectedSala.nombre} — Rangos de Bingo</span>
              <span class="badge-status {rangos.length > 0 ? 'complete' : 'pending'}">
                {rangos.length} {rangos.length === 1 ? "Rango" : "Rangos"}
              </span>
            </div>
          </div>

          <div class="card-table-datos">
            <div class="table-wrapper">
              <table class="datos-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-left">Nombre</th>
                    <th class="th-center th-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {#if loadingRangos}
                    <tr>
                      <td colspan="3" class="td-empty">Cargando rangos de bingo...</td>
                    </tr>
                  {:else if rangos.length === 0}
                    <tr>
                      <td colspan="3" class="td-empty">
                        No hay rangos registrados para <b>{selectedSala.nombre}</b>.
                      </td>
                    </tr>
                  {:else}
                    {#each rangos as item, idx (item.uuid || item.id)}
                      {@const itemId = item.uuid || item.id}
                      <tr class="datos-row" class:row-editing={editingRangoUuid === itemId}>
                        <td class="td-center td-index">{idx + 1}</td>
                        <td class="td-left td-bold">{item.nombre}</td>
                        <td class="td-center">
                          <div class="row-actions">
                            {#if deletingRangoUuid === itemId}
                              <button
                                type="button"
                                class="btn-row btn-confirm-del"
                                on:click={() => confirmDeleteRango(itemId)}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                class="btn-row btn-cancel-del"
                                on:click={() => (deletingRangoUuid = null)}
                              >
                                No
                              </button>
                            {:else}
                              {#if canEdit}
                                <button
                                  type="button"
                                  class="btn-row btn-edit"
                                  on:click={() => startEditRango(item)}
                                >
                                  Editar
                                </button>
                              {/if}
                              {#if canDelete}
                                <button
                                  type="button"
                                  class="btn-row btn-delete"
                                  on:click={() => (deletingRangoUuid = itemId)}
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
              </table>
            </div>
          </div>
        </div>
      </div>
    {:else if activeSubvista === "valores"}
      <div class="datos-grid">
        <!-- Tarjeta Izquierda: Formulario de Valores de Cartones -->
        <div class="card-form-datos">
          <div class="card-title-box">
            <div class="card-title-row">
              <h2 class="card-title">{editingValorUuid ? "Editar Valor" : "Valores"}</h2>
              {#if editingValorUuid}
                <span class="editing-pill">Editando</span>
              {/if}
            </div>
            <div class="title-underline"></div>
          </div>

          <form class="datos-form" on:submit|preventDefault={handleSubmitValor}>
            <div class="form-section-box">
              <label class="field-label" for="valor-carton-nombre">NOMBRE</label>
              <input
                id="valor-carton-nombre"
                type="text"
                class="field-input"
                placeholder="Ej. Cartón Regular, Serie 6..."
                bind:value={valorNombre}
                disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
              />
            </div>

            <div class="form-section-box">
              <div class="two-col-inputs">
                <div>
                  <label class="field-label" for="valor-carton-real">VALOR REAL</label>
                  <input
                    id="valor-carton-real"
                    type="number"
                    step="0.01"
                    min="0"
                    class="field-input"
                    placeholder="0.00"
                    bind:value={valorReal}
                    disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                  />
                </div>
                <div>
                  <label class="field-label" for="valor-carton-alka">VALOR ALT + K</label>
                  <input
                    id="valor-carton-alka"
                    type="number"
                    step="0.01"
                    min="0"
                    class="field-input"
                    placeholder="0.00"
                    bind:value={valorAlka}
                    disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                  />
                </div>
              </div>
            </div>

            <div class="form-section-box">
              <label class="checkbox-field-row" for="valor-inicio-editable">
                <input
                  id="valor-inicio-editable"
                  type="checkbox"
                  class="checkbox-native"
                  bind:checked={valorInicioEditable}
                  disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                />
                <span class="checkbox-text-stack">
                  <span class="checkbox-title">INICIO EDITABLE</span>
                  <span class="checkbox-hint">Permite editar el Inicio con doble clic en Sube y Baja</span>
                </span>
              </label>
            </div>

            <div class="form-section-box">
              <div class="color-label-row">
                <label class="field-label" for="valor-carton-color">COLOR</label>
                <span class="color-hex-tag">{valorColor.toUpperCase()}</span>
              </div>
              <div class="color-picker-row">
                <label
                  class="color-circle-input-wrap"
                  style="background-color: {valorColor};"
                  title="Haz clic para elegir cualquier color"
                >
                  <input
                    id="valor-carton-color"
                    type="color"
                    class="color-native-hidden"
                    bind:value={valorColor}
                    disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                  />
                  <span class="color-circle-letter">{getInitialChar(valorNombre)}</span>
                </label>

                <div class="color-presets-list">
                  {#each COLOR_PRESETS as preset}
                    <button
                      type="button"
                      class="color-preset-dot"
                      class:selected={valorColor.toLowerCase() === preset.toLowerCase()}
                      style="background-color: {preset};"
                      title={preset}
                      aria-label="Seleccionar color {preset}"
                      disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                      on:click={() => (valorColor = preset)}
                    ></button>
                  {/each}
                </div>
              </div>
            </div>

            <div class="form-actions">
              <button
                type="submit"
                class="btn-primary-save"
                disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
              >
                {savingValor ? "Guardando..." : editingValorUuid ? "Actualizar Valor" : "Guardar Valor"}
              </button>
              {#if editingValorUuid}
                <button type="button" class="btn-secondary-cancel" on:click={cancelEditValor}>
                  Cancelar
                </button>
              {/if}
            </div>
          </form>
        </div>

        <!-- Columna Derecha: Resumen + Tabla de Valores de Cartones -->
        <div class="right-column">
          <div class="top-summary-bar">
            <div class="top-bar-content">
              <span class="top-bar-title">{selectedSala.nombre} — Valores de Cartones</span>
              <span class="badge-status {valores.length > 0 ? 'complete' : 'pending'}">
                {valores.length} {valores.length === 1 ? "Valor" : "Valores"}
              </span>
            </div>
          </div>

          <div class="card-table-datos">
            <div class="table-wrapper">
              <table class="datos-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-center th-color">Color</th>
                    <th class="th-left">Nombre</th>
                    <th class="th-right">Valor Real</th>
                    <th class="th-right">Valor Alt + K</th>
                    <th class="th-center">Inicio Editable</th>
                    <th class="th-center th-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {#if loadingValores}
                    <tr>
                      <td colspan="7" class="td-empty">Cargando valores de cartones...</td>
                    </tr>
                  {:else if valores.length === 0}
                    <tr>
                      <td colspan="7" class="td-empty">
                        No hay valores de cartones registrados para <b>{selectedSala.nombre}</b>.
                      </td>
                    </tr>
                  {:else}
                    {#each valores as item, idx (item.uuid || item.id)}
                      {@const itemId = item.uuid || item.id}
                      <tr class="datos-row" class:row-editing={editingValorUuid === itemId}>
                        <td class="td-center td-index">{idx + 1}</td>
                        <td class="td-center">
                          <span
                            class="valor-color-badge"
                            style="background-color: {item.color || '#3b82f6'};"
                            title={item.color || '#3b82f6'}
                          >
                            {getInitialChar(item.nombre)}
                          </span>
                        </td>
                        <td class="td-left td-bold">{item.nombre}</td>
                        <td class="td-right td-num">{formatMoney(item.valor_real)}</td>
                        <td class="td-right td-num">{formatMoney(item.valor_alka)}</td>
                        <td class="td-center">
                          {#if item.inicio_editable}
                            <span class="editable-pill yes">🔒 Sí</span>
                          {:else}
                            <span class="editable-pill no">No</span>
                          {/if}
                        </td>
                        <td class="td-center">
                          <div class="row-actions">
                            {#if deletingValorUuid === itemId}
                              <button
                                type="button"
                                class="btn-row btn-confirm-del"
                                on:click={() => confirmDeleteValor(itemId)}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                class="btn-row btn-cancel-del"
                                on:click={() => (deletingValorUuid = null)}
                              >
                                No
                              </button>
                            {:else}
                              {#if canEdit}
                                <button
                                  type="button"
                                  class="btn-row btn-edit"
                                  on:click={() => startEditValor(item)}
                                >
                                  Editar
                                </button>
                              {/if}
                              {#if canDelete}
                                <button
                                  type="button"
                                  class="btn-row btn-delete"
                                  on:click={() => (deletingValorUuid = itemId)}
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
              </table>
            </div>
          </div>
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .config-bingo-container {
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

  /* Selector desplegable de Sala (estilo SmartMultiSelect) */
  .sala-selector-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  }

  .sala-dropdown-wrapper {
    position: relative;
    width: 100%;
  }

  .sala-dropdown-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    height: 38px;
    padding: 0 12px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
    cursor: pointer;
    transition: all 0.15s ease;
    user-select: none;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    box-sizing: border-box;
  }

  .sala-dropdown-trigger:hover {
    border-color: #94a3b8;
    background: #f8fafc;
  }

  .sala-dropdown-trigger.open {
    border-color: #2563eb;
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.18);
  }

  .sala-trigger-left {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sala-trigger-prefix {
    font-weight: 700;
    color: #0f172a;
  }

  .sala-trigger-sep {
    color: #94a3b8;
    font-weight: 700;
  }

  .sala-trigger-value {
    font-weight: 700;
    color: #1d4ed8;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sala-trigger-caret {
    font-size: 11px;
    color: #64748b;
    flex-shrink: 0;
    margin-left: 8px;
  }

  .sala-dropdown-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    box-shadow: 0 15px 35px -5px rgba(15, 23, 42, 0.18), 0 4px 10px rgba(0, 0, 0, 0.05);
    z-index: 999;
    overflow: hidden;
  }

  .sala-dropdown-search-box {
    position: relative;
    display: flex;
    align-items: center;
    padding: 10px 12px;
    border-bottom: 1px solid #f1f5f9;
    background: #f8fafc;
  }

  .sala-search-icon {
    position: absolute;
    left: 21px;
    font-size: 12px;
    color: #94a3b8;
    pointer-events: none;
  }

  .sala-dropdown-search-input {
    width: 100%;
    height: 34px;
    padding: 0 30px 0 30px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    font-size: 12.5px;
    color: #0f172a;
    background: #ffffff;
    outline: none;
    box-sizing: border-box;
  }

  .sala-dropdown-search-input:focus {
    border-color: #2563eb;
  }

  .sala-clear-search {
    position: absolute;
    right: 20px;
    border: none;
    background: none;
    font-size: 11px;
    color: #94a3b8;
    cursor: pointer;
    padding: 2px 4px;
  }

  .sala-clear-search:hover {
    color: #0f172a;
  }

  .sala-dropdown-list {
    max-height: 260px;
    overflow-y: auto;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .sala-dropdown-option {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 9px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #334155;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
    transition: background 0.12s ease, color 0.12s ease;
  }

  .sala-dropdown-option:hover {
    background: #f1f5f9;
    color: #0f172a;
  }

  .sala-dropdown-option.selected {
    background: #eff6ff;
    color: #1d4ed8;
    font-weight: 700;
  }

  .sala-option-check {
    font-size: 13px;
    font-weight: 800;
    color: #2563eb;
  }

  .sala-dropdown-empty {
    padding: 16px;
    text-align: center;
    font-size: 12.5px;
    color: #94a3b8;
  }

  /* Barras de pestañas estilo LibroTrabajoView */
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
    gap: 6px;
    min-width: max-content;
  }

  .config-subvistas-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .subvista-tab-btn {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 7px 18px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.15s ease;
    white-space: nowrap;
  }

  .config-tab-btn {
    min-width: 130px;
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
    letter-spacing: -0.15px;
    line-height: 1.2;
    transition: color 0.15s ease;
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
    transition: all 0.15s ease;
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

  .empty-salas-bar {
    padding: 10px 14px;
    font-size: 13px;
    color: #64748b;
  }

  /* Layout 2 columnas estilo LibroDatosView */
  .datos-grid {
    display: grid;
    grid-template-columns: 360px 1fr;
    gap: 24px;
    align-items: flex-start;
    width: 100%;
    box-sizing: border-box;
  }

  @media (max-width: 1024px) {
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

  .field-label {
    display: block;
    font-size: 11.5px;
    font-weight: 800;
    color: #334155;
    letter-spacing: 0.3px;
    margin-bottom: 4px;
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

  .btn-secondary-cancel:hover {
    background: #f8fafc;
  }

  /* Columna Derecha */
  .right-column {
    display: flex;
    flex-direction: column;
    gap: 14px;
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
    font-size: 13px;
    text-align: left;
  }

  .datos-table thead tr {
    background: #2b3544;
    color: #ffffff;
  }

  .datos-table th {
    padding: 12px 14px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.2px;
    white-space: nowrap;
  }

  .th-center { text-align: center; }
  .th-left { text-align: left; }
  .th-right { text-align: right; }
  .th-num { width: 55px; }
  .th-color { width: 68px; }
  .th-actions { width: 175px; }

  /* Selector circular de color (estilo círculo con borde blanco y sombra) */
  .color-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .color-hex-tag {
    font-family: monospace;
    font-size: 11px;
    font-weight: 700;
    color: #475569;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    padding: 1px 7px;
    border-radius: 5px;
  }

  .color-picker-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .color-circle-input-wrap {
    position: relative;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 2.5px solid #ffffff;
    box-shadow: 0 2px 7px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(15, 23, 42, 0.08);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }

  .color-circle-input-wrap:hover {
    transform: scale(1.06);
    box-shadow: 0 4px 10px rgba(15, 23, 42, 0.28), 0 0 0 1.5px #3b82f6;
  }

  .color-native-hidden {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .color-circle-letter {
    color: #ffffff;
    font-size: 15px;
    font-weight: 900;
    line-height: 1;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    pointer-events: none;
  }

  .color-presets-list {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .color-preset-dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2px solid #ffffff;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.22);
    cursor: pointer;
    padding: 0;
    transition: transform 0.12s ease, box-shadow 0.12s ease;
  }

  .color-preset-dot:hover:not(:disabled) {
    transform: scale(1.14);
  }

  .color-preset-dot.selected {
    box-shadow: 0 0 0 2px #0f172a, 0 2px 6px rgba(15, 23, 42, 0.28);
    transform: scale(1.1);
  }

  .valor-color-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 2.5px solid #ffffff;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(15, 23, 42, 0.08);
    color: #ffffff;
    font-size: 13px;
    font-weight: 900;
    line-height: 1;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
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

  .td-center { text-align: center; padding: 11px 14px; }
  .td-left { text-align: left; padding: 11px 14px; }
  .td-right { text-align: right; padding: 11px 14px; }

  .td-index {
    font-weight: 700;
    color: #64748b;
  }

  .td-bold {
    font-weight: 700;
    color: #0f172a;
  }

  .td-num {
    font-weight: 700;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }

  .td-empty {
    text-align: center;
    padding: 28px 16px;
    color: #64748b;
    font-size: 13.5px;
  }

  .row-actions {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }

  .btn-row {
    padding: 5px 11px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .btn-edit {
    background: #ffffff;
    color: #2563eb;
    border: 1px solid #bfdbfe;
  }

  .btn-edit:hover {
    background: #eff6ff;
  }

  .btn-delete {
    background: #ffffff;
    color: #dc2626;
    border: 1px solid #fecaca;
  }

  .btn-delete:hover {
    background: #fef2f2;
  }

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

  .checkbox-field-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    cursor: pointer;
    user-select: none;
  }

  .checkbox-native {
    width: 17px;
    height: 17px;
    margin-top: 1px;
    accent-color: #2563eb;
    cursor: pointer;
    flex-shrink: 0;
  }

  .checkbox-text-stack {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .checkbox-title {
    font-size: 11.5px;
    font-weight: 800;
    color: #334155;
    letter-spacing: 0.3px;
  }

  .checkbox-hint {
    font-size: 11px;
    font-weight: 500;
    color: #64748b;
    line-height: 1.3;
  }

  .editable-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 700;
  }

  .editable-pill.yes {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fde68a;
  }

  .editable-pill.no {
    background: #f1f5f9;
    color: #64748b;
  }
</style>
