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
    { id: "general", label: "General", category: "CONFIG", categoryKey: "config" },
    { id: "rangos", label: "Rangos", category: "BINGO", categoryKey: "libro" },
    { id: "series", label: "Longitud de Serie", category: "SERIES", categoryKey: "series" },
    { id: "precios", label: "Precios", category: "BINGO", categoryKey: "precios" },
    { id: "valores", label: "Valores", category: "CARTONES", categoryKey: "mesas" }
  ];

  let activeSubvista = "general";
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
    if (event.key === "Escape") {
      if (isCantidadesModalOpen) isCantidadesModalOpen = false;
      if (isSalaDropdownOpen) isSalaDropdownOpen = false;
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

  function getDefaultCantidadesTipoBingo(tipo = "acumulados", cantidad = 3) {
    const isReservas = String(tipo || "").toLowerCase() === "reservas";
    const count = Math.min(50, Math.max(1, Math.trunc(Number(cantidad) || 3)));
    const reservaDefaults = ["Reserva", "Prima", "Diario"];
    const items = [];
    for (let i = 1; i <= count; i++) {
      items.push({
        posicion: i,
        nombre: isReservas ? (reservaDefaults[i - 1] || `Reserva ${i}`) : `Acumulado ${i}`
      });
    }
    return {
      cantidad: count,
      global: isReservas ? "Gran Reserva" : "Total Acumulado",
      items
    };
  }

  function normalizeCantidadesTipoBingo(rawVal, tipo = "acumulados") {
    let parsed = rawVal;
    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        parsed = null;
      }
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return getDefaultCantidadesTipoBingo(tipo, 3);
    }
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const rawCount = parsed.cantidad !== undefined && parsed.cantidad !== null
      ? Math.trunc(Number(parsed.cantidad))
      : (rawItems.length > 0 ? rawItems.length : 3);
    const count = Math.min(50, Math.max(1, Number.isNaN(rawCount) ? 3 : rawCount));
    const defaults = getDefaultCantidadesTipoBingo(tipo, count);
    const items = [];
    for (let i = 0; i < count; i++) {
      const src = rawItems[i];
      const srcName = typeof src === "string" ? src.trim() : String(src?.nombre ?? "").trim();
      items.push({
        posicion: i + 1,
        nombre: srcName || defaults.items[i].nombre
      });
    }
    return {
      cantidad: count,
      global: String(parsed.global ?? "").trim() || defaults.global,
      items
    };
  }

  const MODOS_BINGO = [
    { value: "1_linea_bingo", label: "1 Línea, Bingo" },
    { value: "1_linea_doble_linea_bingo", label: "1 Línea, Doble Línea, Bingo" },
    { value: "solo_bingo", label: "Solo Bingo" }
  ];

  function normalizeModoBingo(rawVal) {
    const clean = String(rawVal || "1_linea_bingo").trim().toLowerCase();
    return MODOS_BINGO.some((m) => m.value === clean) ? clean : "1_linea_bingo";
  }

  // Estado Configuración General de Bingo (por sala)
  let configGeneral = {
    tipo_bingo: "acumulados",
    cantidades_tipo_bingo: getDefaultCantidadesTipoBingo("acumulados", 3),
    modo_bingo: "1_linea_bingo",
    cartones_por_serie: 6,
    decimales_visuales: 2,
    permitir_precio_cero: true
  };
  let loadingConfig = false;
  let savingConfig = false;
  let formTipoBingo = "acumulados";
  let formCantidadTipoBingo = "3";
  let formCantidadesTipoBingo = getDefaultCantidadesTipoBingo("acumulados", 3);
  let formModoBingo = "1_linea_bingo";
  let formCartonesPorSerie = "6";
  let formDecimalesVisuales = "2";
  let formPermitirPrecioCero = true;

  // Modal de definición de nombres (Global + posiciones 1..N)
  let isCantidadesModalOpen = false;
  let modalCantidadInput = "3";
  let modalGlobalNombre = "Total Acumulado";
  let modalItemsDraft = [];

  function syncCantidadesCount(newCount, tipo = formTipoBingo, baseObj = formCantidadesTipoBingo) {
    const count = Math.min(50, Math.max(1, Math.trunc(Number(newCount) || 1)));
    const defaults = getDefaultCantidadesTipoBingo(tipo, count);
    const prevItems = Array.isArray(baseObj?.items) ? baseObj.items : [];
    const items = [];
    for (let i = 0; i < count; i++) {
      const existingName = String(prevItems[i]?.nombre ?? "").trim();
      items.push({
        posicion: i + 1,
        nombre: existingName || defaults.items[i].nombre
      });
    }
    return {
      cantidad: count,
      global: String(baseObj?.global ?? "").trim() || defaults.global,
      items
    };
  }

  function handleTipoBingoSelectChange() {
    const nextTipo = formTipoBingo === "reservas" ? "reservas" : "acumulados";
    const count = Math.min(50, Math.max(1, Math.trunc(Number(formCantidadTipoBingo) || 3)));
    // Si coincide con lo ya guardado en BD para este tipo, restaurar; si no, cargar nombres por defecto del nuevo tipo
    if (configGeneral?.tipo_bingo === nextTipo && configGeneral?.cantidades_tipo_bingo) {
      const restored = normalizeCantidadesTipoBingo(configGeneral.cantidades_tipo_bingo, nextTipo);
      formCantidadesTipoBingo = restored;
      formCantidadTipoBingo = String(restored.cantidad);
    } else {
      const nextDefaults = getDefaultCantidadesTipoBingo(nextTipo, count);
      formCantidadesTipoBingo = nextDefaults;
      formCantidadTipoBingo = String(nextDefaults.cantidad);
    }
  }

  function handleCantidadTipoInput() {
    const parsed = Math.trunc(Number(formCantidadTipoBingo));
    if (Number.isNaN(parsed) || parsed < 1) return;
    const clamped = Math.min(50, Math.max(1, parsed));
    formCantidadesTipoBingo = syncCantidadesCount(clamped, formTipoBingo, formCantidadesTipoBingo);
  }

  function openCantidadesModal() {
    const count = Math.min(50, Math.max(1, Math.trunc(Number(formCantidadTipoBingo) || formCantidadesTipoBingo?.cantidad || 3)));
    const synced = syncCantidadesCount(count, formTipoBingo, formCantidadesTipoBingo);
    modalCantidadInput = String(synced.cantidad);
    modalGlobalNombre = synced.global;
    modalItemsDraft = synced.items.map((it) => ({ posicion: it.posicion, nombre: it.nombre }));
    isCantidadesModalOpen = true;
  }

  function closeCantidadesModal() {
    isCantidadesModalOpen = false;
  }

  function handleModalCantidadChange() {
    const parsed = Math.trunc(Number(modalCantidadInput));
    if (Number.isNaN(parsed) || parsed < 1) return;
    const count = Math.min(50, Math.max(1, parsed));
    const defaults = getDefaultCantidadesTipoBingo(formTipoBingo, count);
    const nextItems = [];
    for (let i = 0; i < count; i++) {
      const cur = modalItemsDraft[i];
      nextItems.push({
        posicion: i + 1,
        nombre: cur !== undefined ? cur.nombre : defaults.items[i].nombre
      });
    }
    modalItemsDraft = nextItems;
  }

  async function applyCantidadesModal() {
    const count = Math.min(50, Math.max(1, Math.trunc(Number(modalCantidadInput) || modalItemsDraft.length || 1)));
    const defaults = getDefaultCantidadesTipoBingo(formTipoBingo, count);
    const finalGlobal = String(modalGlobalNombre || "").trim() || defaults.global;
    const finalItems = [];
    for (let i = 0; i < count; i++) {
      const val = String(modalItemsDraft[i]?.nombre ?? "").trim();
      finalItems.push({
        posicion: i + 1,
        nombre: val || defaults.items[i].nombre
      });
    }
    formCantidadTipoBingo = String(count);
    formCantidadesTipoBingo = {
      cantidad: count,
      global: finalGlobal,
      items: finalItems
    };
    isCantidadesModalOpen = false;
    await handleSubmitConfigGeneral();
  }

  // Estado Longitudes de Series (tabla longitudes_series_bingo — código y longitud por sala)
  let series = [];
  let loadingSeries = false;
  let savingSerie = false;
  let serieCodigo = "";
  let serieLongitud = "";
  let editingSerieUuid = null;
  let deletingSerieUuid = null;

  // Estado Precios de Bingo (tabla precios_bingo — catálogo maestro de precios por sala)
  let precios = [];
  let loadingPrecios = false;
  let savingPrecio = false;
  let precioInput = "";
  let editingPrecioUuid = null;
  let deletingPrecioUuid = null;

  // Estado Valores de Cartones (tabla valores_cartones — jala precios desde precios_bingo)
  const COLOR_PRESETS = [
    // Colores claros / pastel (ideales para texto negro en Sube y Baja)
    "#dbeafe",
    "#93c5fd",
    "#bae6fd",
    "#a5f3fc",
    "#99f6e4",
    "#bbf7d0",
    "#86efac",
    "#d9f99d",
    "#fef08a",
    "#fde68a",
    "#fed7aa",
    "#fecaca",
    "#fbcfe8",
    "#f5d0fe",
    "#ddd6fe",
    "#e2e8f0",
    // Colores vivos / medios
    "#3b82f6",
    "#10b981",
    "#f59e0b",
    "#f97316",
    "#ef4444",
    "#8b5cf6",
    "#ec4899",
    "#06b6d4"
  ];

  function isLightColor(colorStr) {
    if (!colorStr) return false;
    const str = String(colorStr).trim().toLowerCase();
    if (!str.startsWith("#")) return false;
    let hex = str.slice(1);
    if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
    if (hex.length < 6) return false;
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    return (r * 299 + g * 587 + b * 114) / 1000 >= 155;
  }
  let valores = [];
  let loadingValores = false;
  let savingValor = false;
  let valorNombre = "";
  let valorPrecioRealUuid = "";
  let valorAlk0 = false;
  let valorColor = "#3b82f6";
  let valorCartonesReutilizables = false;
  let editingValorUuid = null;
  let deletingValorUuid = null;

  $: tipoBingo = ["reservas", "reserva"].includes(String(configGeneral?.tipo_bingo || "acumulados").toLowerCase()) ? "reservas" : "acumulados";
  $: tipoBingoLabel = tipoBingo === "reservas" ? "Reservas" : "Acumulados";
  $: savedCantidadesTipo = normalizeCantidadesTipoBingo(configGeneral?.cantidades_tipo_bingo, tipoBingo);
  $: modoBingo = normalizeModoBingo(configGeneral?.modo_bingo);
  $: modoBingoLabel = MODOS_BINGO.find((m) => m.value === modoBingo)?.label || "1 Línea, Bingo";
  $: cartonesPorSerie = Math.max(1, Math.trunc(Number(configGeneral?.cartones_por_serie || 6)));
  $: decimalesVisuales = Math.min(6, Math.max(0, Math.trunc(Number(configGeneral?.decimales_visuales ?? 2))));
  $: permitirPrecioCero = configGeneral?.permitir_precio_cero !== false;

  // Otros precios exactos (múltiplos de 0.50 mayores a 0) desde (cartonesPorSerie - 1) hasta 1
  function getOtrosPreciosList(unitPrice, cps = cartonesPorSerie, dec = decimalesVisuales) {
    const unit = Number(unitPrice ?? 0);
    if (!Number.isFinite(unit) || unit <= 0) return [];
    const maxK = Math.min(20, Math.max(1, Math.trunc(Number(cps || 6)))) - 1;
    const list = [];
    for (let k = maxK; k >= 1; k--) {
      const total = unit * k;
      if (!Number.isFinite(total) || total <= 0) continue;
      const doubled = total * 2;
      if (Math.abs(doubled - Math.round(doubled)) <= 1e-6) {
        const cleanVal = Math.round(doubled) / 2;
        list.push({
          qty: k,
          amount: formatMoney(cleanVal, dec)
        });
      }
    }
    return list;
  }

  // Cálculo exacto en vivo para el formulario de Precios (siempre desde precio de serie, sin truncar decimales)
  $: hasPrecioInputValue = precioInput !== "" && precioInput !== null && String(precioInput).trim() !== "";
  $: rawPrecioInputNum = hasPrecioInputValue ? Number(precioInput) : NaN;
  $: computedPrecioPerCarton = Number.isNaN(rawPrecioInputNum)
    ? NaN
    : rawPrecioInputNum / cartonesPorSerie;
  $: isZeroPrecioBlocked =
    !permitirPrecioCero &&
    hasPrecioInputValue &&
    !Number.isNaN(computedPrecioPerCarton) &&
    computedPrecioPerCarton <= 0;

  // Ejemplo en vivo para la vista General
  $: previewGeneralCartones = Math.max(1, Math.trunc(Number(formCartonesPorSerie || 6)));
  $: previewGeneralDecimales = Math.min(6, Math.max(0, Math.trunc(Number(formDecimalesVisuales ?? 2))));
  $: previewGeneralEjemploPorCarton = 7 / previewGeneralCartones;

  function formatExactDecimal(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "0";
    return String(n);
  }

  function formatSerieFromCarton(perCartonVal, cps) {
    const n = Number(perCartonVal ?? 0) * Math.max(1, Number(cps || 6));
    if (!Number.isFinite(n)) return "0";
    const cleaned = Number(n.toPrecision(12));
    return String(cleaned);
  }

  function formatPrecioOptionLabel(p, dec = decimalesVisuales) {
    if (!p) return "—";
    return formatMoney(p.precio, dec);
  }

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
    serieCodigo = "";
    serieLongitud = "";
    editingSerieUuid = null;
    deletingSerieUuid = null;
    precioInput = "";
    editingPrecioUuid = null;
    deletingPrecioUuid = null;
    valorNombre = "";
    valorPrecioRealUuid = "";
    valorAlk0 = false;
    valorColor = "#3b82f6";
    valorCartonesReutilizables = false;
    editingValorUuid = null;
    deletingValorUuid = null;
  }

  async function loadSalaConfig(salaUuid) {
    if (!salaUuid) return;
    await Promise.all([
      loadConfigGeneral(salaUuid),
      loadRangos(salaUuid),
      loadPrecios(salaUuid),
      loadValores(salaUuid),
      loadSeries(salaUuid)
    ]);
  }

  async function loadSeries(salaUuid = selectedSalaUuid) {
    if (!salaUuid) return;
    loadingSeries = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/longitudes-series-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await res.json();
      if (res.ok && json?.success) {
        series = json.data || [];
      } else {
        series = [];
      }
    } catch (err) {
      console.warn("Error cargando longitudes_series_bingo:", err);
      series = [];
    } finally {
      loadingSeries = false;
    }
  }

  async function loadPrecios(salaUuid = selectedSalaUuid) {
    if (!salaUuid) return;
    loadingPrecios = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/precios-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await res.json();
      if (res.ok && json?.success) {
        precios = json.data || [];
      } else {
        precios = [];
      }
    } catch (err) {
      console.warn("Error cargando precios_bingo:", err);
      precios = [];
    } finally {
      loadingPrecios = false;
    }
  }

  async function loadConfigGeneral(salaUuid = selectedSalaUuid) {
    if (!salaUuid) return;
    loadingConfig = true;
    try {
      const res = await fetch(toBackendUrl(`/api/master/configuracion-bingo?sala_uuid=${encodeURIComponent(salaUuid)}`));
      const json = await res.json();
      const d = (res.ok && json?.success && json?.data) ? json.data : null;
      const resolvedTipo = ["reservas", "reserva"].includes(String(d?.tipo_bingo || "acumulados").toLowerCase()) ? "reservas" : "acumulados";
      const resolvedCantidades = normalizeCantidadesTipoBingo(d?.cantidades_tipo_bingo, resolvedTipo);
      const resolvedModo = normalizeModoBingo(d?.modo_bingo);
      configGeneral = {
        tipo_bingo: resolvedTipo,
        cantidades_tipo_bingo: resolvedCantidades,
        modo_bingo: resolvedModo,
        cartones_por_serie: Math.max(1, Math.trunc(Number(d?.cartones_por_serie ?? 6))),
        decimales_visuales: Math.min(6, Math.max(0, Math.trunc(Number(d?.decimales_visuales ?? 2)))),
        permitir_precio_cero: d?.permitir_precio_cero !== undefined ? Boolean(d.permitir_precio_cero) : true
      };
    } catch (err) {
      console.warn("Error cargando configuracion_bingo:", err);
      configGeneral = {
        tipo_bingo: "acumulados",
        cantidades_tipo_bingo: getDefaultCantidadesTipoBingo("acumulados", 3),
        modo_bingo: "1_linea_bingo",
        cartones_por_serie: 6,
        decimales_visuales: 2,
        permitir_precio_cero: true
      };
    } finally {
      formTipoBingo = configGeneral.tipo_bingo;
      formCantidadesTipoBingo = normalizeCantidadesTipoBingo(configGeneral.cantidades_tipo_bingo, configGeneral.tipo_bingo);
      formCantidadTipoBingo = String(formCantidadesTipoBingo.cantidad);
      formModoBingo = normalizeModoBingo(configGeneral.modo_bingo);
      formCartonesPorSerie = String(configGeneral.cartones_por_serie);
      formDecimalesVisuales = String(configGeneral.decimales_visuales);
      formPermitirPrecioCero = Boolean(configGeneral.permitir_precio_cero);
      loadingConfig = false;
    }
  }

  async function handleSubmitConfigGeneral() {
    if (!selectedSalaUuid) {
      triggerToast("Seleccione una sala primero", "warning");
      return;
    }
    if (!canAdd && !canEdit) {
      triggerToast("No tienes permiso para modificar la configuración", "warning");
      return;
    }
    const cps = Math.trunc(Number(formCartonesPorSerie));
    const dec = Math.trunc(Number(formDecimalesVisuales));
    const cantNum = Math.trunc(Number(formCantidadTipoBingo));
    if (Number.isNaN(cantNum) || cantNum < 1 || cantNum > 50) {
      triggerToast(`La cantidad de ${formTipoBingo === "reservas" ? "reservas" : "acumulados"} debe estar entre 1 y 50`, "warning");
      return;
    }
    if (Number.isNaN(cps) || cps < 1 || cps > 1000) {
      triggerToast("La cantidad de cartones por serie debe ser un entero mayor o igual a 1", "warning");
      return;
    }
    if (Number.isNaN(dec) || dec < 0 || dec > 6) {
      triggerToast("Los decimales visuales deben estar entre 0 y 6", "warning");
      return;
    }
    const nextTipoBingo = ["reservas", "reserva"].includes(String(formTipoBingo || "acumulados").toLowerCase()) ? "reservas" : "acumulados";
    const syncedCantidades = syncCantidadesCount(cantNum, nextTipoBingo, formCantidadesTipoBingo);
    const nextModoBingo = normalizeModoBingo(formModoBingo);

    savingConfig = true;
    try {
      const res = await fetch(toBackendUrl("/api/master/configuracion-bingo"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sala_uuid: selectedSalaUuid,
          tipo_bingo: nextTipoBingo,
          cantidades_tipo_bingo: syncedCantidades,
          modo_bingo: nextModoBingo,
          cartones_por_serie: cps,
          decimales_visuales: dec,
          permitir_precio_cero: Boolean(formPermitirPrecioCero)
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "No se pudo guardar la configuración general");
      }
      const savedTipo = ["reservas", "reserva"].includes(String(json.data?.tipo_bingo || nextTipoBingo).toLowerCase()) ? "reservas" : "acumulados";
      const savedCantidades = normalizeCantidadesTipoBingo(json.data?.cantidades_tipo_bingo || syncedCantidades, savedTipo);
      const savedModo = normalizeModoBingo(json.data?.modo_bingo || nextModoBingo);
      configGeneral = {
        tipo_bingo: savedTipo,
        cantidades_tipo_bingo: savedCantidades,
        modo_bingo: savedModo,
        cartones_por_serie: Number(json.data?.cartones_por_serie ?? cps),
        decimales_visuales: Number(json.data?.decimales_visuales ?? dec),
        permitir_precio_cero: json.data?.permitir_precio_cero !== undefined ? Boolean(json.data.permitir_precio_cero) : Boolean(formPermitirPrecioCero)
      };
      formTipoBingo = configGeneral.tipo_bingo;
      formCantidadesTipoBingo = savedCantidades;
      formCantidadTipoBingo = String(savedCantidades.cantidad);
      formModoBingo = savedModo;
      formCartonesPorSerie = String(configGeneral.cartones_por_serie);
      formDecimalesVisuales = String(configGeneral.decimales_visuales);
      formPermitirPrecioCero = Boolean(configGeneral.permitir_precio_cero);
      triggerToast("Configuración general guardada", "success");
    } catch (err) {
      triggerToast(err.message || "Error al guardar configuración general", "error");
    } finally {
      savingConfig = false;
    }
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

  // --- CRUD LONGITUDES DE SERIES (longitudes_series_bingo) ---
  async function handleSubmitSerie() {
    if (!selectedSalaUuid) {
      triggerToast("Seleccione una sala primero", "warning");
      return;
    }
    const cleanCodigo = (serieCodigo || "").trim().toUpperCase();
    if (!cleanCodigo) {
      triggerToast("Ingrese el código de la serie (ej. AA, AB, AL...)", "warning");
      return;
    }
    const hasLong = serieLongitud !== "" && serieLongitud !== null && String(serieLongitud).trim() !== "";
    const parsedLong = hasLong ? Number(serieLongitud) : NaN;
    if (!Number.isFinite(parsedLong) || !Number.isInteger(parsedLong) || parsedLong < 0) {
      triggerToast("Ingrese una longitud válida (entero mayor o igual a 0)", "warning");
      return;
    }
    if (editingSerieUuid && !canEdit) {
      triggerToast("No tienes permiso para editar", "warning");
      return;
    }
    if (!editingSerieUuid && !canAdd) {
      triggerToast("No tienes permiso para agregar", "warning");
      return;
    }

    savingSerie = true;
    try {
      const url = editingSerieUuid
        ? toBackendUrl(`/api/master/longitudes-series-bingo/${editingSerieUuid}`)
        : toBackendUrl("/api/master/longitudes-series-bingo");
      const method = editingSerieUuid ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: cleanCodigo,
          longitud: parsedLong,
          sala_uuid: selectedSalaUuid
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "No se pudo guardar la serie");
      }

      triggerToast(editingSerieUuid ? "Longitud de serie actualizada" : "Longitud de serie registrada", "success");
      serieCodigo = "";
      serieLongitud = "";
      editingSerieUuid = null;
      await loadSeries(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al guardar longitud de serie", "error");
    } finally {
      savingSerie = false;
    }
  }

  function startEditSerie(item) {
    editingSerieUuid = item.uuid || item.id;
    serieCodigo = String(item.codigo || "").toUpperCase();
    serieLongitud = String(item.longitud ?? 0);
    deletingSerieUuid = null;
  }

  function cancelEditSerie() {
    editingSerieUuid = null;
    serieCodigo = "";
    serieLongitud = "";
  }

  async function confirmDeleteSerie(uuid) {
    if (!canDelete) {
      triggerToast("No tienes permiso para eliminar", "warning");
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/longitudes-series-bingo/${uuid}`), { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || json?.message || "No se pudo eliminar la serie");
      }
      triggerToast("Longitud de serie eliminada", "success");
      if (editingSerieUuid === uuid) cancelEditSerie();
      deletingSerieUuid = null;
      await loadSeries(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al eliminar longitud de serie", "error");
    }
  }

  // --- CRUD PRECIOS DE BINGO (precios_bingo) ---
  async function handleSubmitPrecio() {
    if (!selectedSalaUuid) {
      triggerToast("Seleccione una sala primero", "warning");
      return;
    }
    if (!hasPrecioInputValue || Number.isNaN(computedPrecioPerCarton) || computedPrecioPerCarton < 0) {
      triggerToast("Ingrese un precio válido", "warning");
      return;
    }
    if (!permitirPrecioCero && computedPrecioPerCarton <= 0) {
      triggerToast("El precio 0 no está permitido en la configuración general de esta sala", "warning");
      return;
    }
    if (editingPrecioUuid && !canEdit) {
      triggerToast("No tienes permiso para editar", "warning");
      return;
    }
    if (!editingPrecioUuid && !canAdd) {
      triggerToast("No tienes permiso para agregar", "warning");
      return;
    }

    // Conservar todos los decimales exactos sin redondear (precio serie / cartones por serie)
    const exactPrecioStr = String(computedPrecioPerCarton);

    savingPrecio = true;
    try {
      const url = editingPrecioUuid
        ? toBackendUrl(`/api/master/precios-bingo/${editingPrecioUuid}`)
        : toBackendUrl("/api/master/precios-bingo");
      const method = editingPrecioUuid ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          precio: exactPrecioStr,
          modo_precio: "serie",
          sala_uuid: selectedSalaUuid
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "No se pudo guardar el precio");
      }

      triggerToast(editingPrecioUuid ? "Precio actualizado" : "Precio registrado", "success");
      precioInput = "";
      editingPrecioUuid = null;
      await Promise.all([loadPrecios(selectedSalaUuid), loadValores(selectedSalaUuid)]);
    } catch (err) {
      triggerToast(err.message || "Error al guardar precio", "error");
    } finally {
      savingPrecio = false;
    }
  }

  function startEditPrecio(item) {
    editingPrecioUuid = item.uuid || item.id;
    precioInput = formatSerieFromCarton(item.precio, cartonesPorSerie);
    deletingPrecioUuid = null;
  }

  function cancelEditPrecio() {
    editingPrecioUuid = null;
    precioInput = "";
  }

  async function confirmDeletePrecio(uuid) {
    if (!canDelete) {
      triggerToast("No tienes permiso para eliminar", "warning");
      return;
    }
    try {
      const res = await fetch(toBackendUrl(`/api/master/precios-bingo/${uuid}`), { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || json?.message || "No se pudo eliminar el precio");
      }
      triggerToast("Precio eliminado", "success");
      if (editingPrecioUuid === uuid) cancelEditPrecio();
      deletingPrecioUuid = null;
      await Promise.all([loadPrecios(selectedSalaUuid), loadValores(selectedSalaUuid)]);
    } catch (err) {
      triggerToast(err.message || "Error al eliminar precio", "error");
    }
  }

  // --- CRUD VALORES DE CARTONES (valores_cartones — selecciona desde precios_bingo) ---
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
    if (!valorPrecioRealUuid) {
      triggerToast("Seleccione el Precio desde la lista de Precios", "warning");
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

    const matchedReal = precios.find((p) => String(p.uuid || p.id) === String(valorPrecioRealUuid));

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
          precio_real_uuid: valorPrecioRealUuid,
          valor_real: matchedReal ? String(matchedReal.precio) : "0",
          alk0: Boolean(valorAlk0),
          color: valorColor || "#3b82f6",
          cartones_reutilizables: Boolean(valorCartonesReutilizables),
          sala_uuid: selectedSalaUuid
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "No se pudo guardar el valor");
      }

      triggerToast(editingValorUuid ? "Valor actualizado" : "Valor registrado", "success");
      valorNombre = "";
      valorPrecioRealUuid = "";
      valorAlk0 = false;
      valorColor = "#3b82f6";
      valorCartonesReutilizables = false;
      editingValorUuid = null;
      await loadValores(selectedSalaUuid);
    } catch (err) {
      triggerToast(err.message || "Error al guardar valor", "error");
    } finally {
      savingValor = false;
    }
  }

  function findMatchingPrecioUuid(directUuid, numericVal) {
    if (directUuid && precios.some((p) => String(p.uuid || p.id) === String(directUuid))) {
      return String(directUuid);
    }
    const targetNum = Number(numericVal);
    if (!Number.isFinite(targetNum)) return "";
    const matched = precios.find((p) => Math.abs(Number(p.precio) - targetNum) < 1e-9);
    return matched ? String(matched.uuid || matched.id) : "";
  }

  function startEditValor(item) {
    editingValorUuid = item.uuid || item.id;
    valorNombre = item.nombre || "";
    valorPrecioRealUuid = findMatchingPrecioUuid(item.precio_real_uuid, item.valor_real);
    valorAlk0 = Boolean(item.alk0);
    valorColor = item.color || "#3b82f6";
    valorCartonesReutilizables = Boolean(
      item.cartones_reutilizables !== undefined ? item.cartones_reutilizables : item.inicio_editable
    );
    deletingValorUuid = null;
  }

  function cancelEditValor() {
    editingValorUuid = null;
    valorNombre = "";
    valorPrecioRealUuid = "";
    valorAlk0 = false;
    valorColor = "#3b82f6";
    valorCartonesReutilizables = false;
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

  function formatMoney(val, dec = decimalesVisuales) {
    const n = Number(val ?? 0);
    if (Number.isNaN(n)) return (0).toFixed(dec);
    const d = Math.min(6, Math.max(0, Math.trunc(Number(dec ?? 2))));
    return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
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
    {:else if activeSubvista === "precios"}
      <div class="datos-grid">
        <!-- Tarjeta Izquierda: Formulario de Precios (solo precio + radio modo) -->
        <div class="card-form-datos">
          <div class="card-title-box">
            <div class="card-title-row">
              <h2 class="card-title">{editingPrecioUuid ? "Editar Precio" : "Precios"}</h2>
              {#if editingPrecioUuid}
                <span class="editing-pill">Editando</span>
              {/if}
            </div>
            <div class="title-underline"></div>
          </div>

          <form class="datos-form" on:submit|preventDefault={handleSubmitPrecio}>
            <div class="form-section-box">
              <label class="field-label" for="precio-bingo-input">
                PRECIO DE SERIE ({cartonesPorSerie} {cartonesPorSerie === 1 ? "CARTÓN" : "CARTONES"})
              </label>
              <input
                id="precio-bingo-input"
                type="number"
                step="any"
                min="0"
                class="field-input"
                placeholder="Ej. 7.00"
                bind:value={precioInput}
                disabled={savingPrecio || (!canAdd && !editingPrecioUuid) || (editingPrecioUuid && !canEdit)}
              />

              {#if hasPrecioInputValue && !Number.isNaN(rawPrecioInputNum) && rawPrecioInputNum >= 0}
                <div class="serie-calc-preview">
                  <div class="serie-calc-row">
                    <span class="serie-calc-k">Precio / cartón (guardado exacto):</span>
                    <span class="serie-calc-v">{formatExactDecimal(computedPrecioPerCarton)}</span>
                  </div>
                  <div class="serie-calc-row">
                    <span class="serie-calc-k">Visual ({decimalesVisuales} dec.):</span>
                    <span class="serie-calc-v accent-blue">{formatMoney(computedPrecioPerCarton, decimalesVisuales)}</span>
                  </div>
                  <div class="serie-calc-row">
                    <span class="serie-calc-k">1 Serie ({cartonesPorSerie} × cartón):</span>
                    <span class="serie-calc-v accent-green">{formatMoney(computedPrecioPerCarton * cartonesPorSerie, decimalesVisuales)}</span>
                  </div>
                </div>
              {/if}

              {#if isZeroPrecioBlocked}
                <div class="zero-price-alert">
                  Precio 0 bloqueado: activa <b>Permitir precio cero</b> en la pestaña <b>General</b> para registrar precios en 0.
                </div>
              {/if}
            </div>

            <div class="form-actions">
              <button
                type="submit"
                class="btn-primary-save"
                disabled={savingPrecio || !hasPrecioInputValue || isZeroPrecioBlocked || (!canAdd && !editingPrecioUuid) || (editingPrecioUuid && !canEdit)}
              >
                {savingPrecio ? "Guardando..." : editingPrecioUuid ? "Actualizar Precio" : "Guardar Precio"}
              </button>
              {#if editingPrecioUuid}
                <button type="button" class="btn-secondary-cancel" on:click={cancelEditPrecio}>
                  Cancelar
                </button>
              {/if}
            </div>
          </form>
        </div>

        <!-- Columna Derecha: Resumen + Tabla de Precios -->
        <div class="right-column">
          <div class="top-summary-bar">
            <div class="top-bar-content">
              <span class="top-bar-title">{selectedSala.nombre} — Precios</span>
              <span class="badge-status {precios.length > 0 ? 'complete' : 'pending'}">
                {precios.length} {precios.length === 1 ? "Precio" : "Precios"}
              </span>
            </div>
          </div>

          <div class="card-table-datos">
            <div class="table-wrapper">
              <table class="datos-table precios-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-right">Precio Cartón</th>
                    <th class="th-right">Serie</th>
                    <th class="th-left">Otros Precios</th>
                    <th class="th-center th-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {#if loadingPrecios}
                    <tr>
                      <td colspan="5" class="td-empty">Cargando precios...</td>
                    </tr>
                  {:else if precios.length === 0}
                    <tr>
                      <td colspan="5" class="td-empty">
                        No hay precios registrados para <b>{selectedSala.nombre}</b>.
                      </td>
                    </tr>
                  {:else}
                    {#each precios as item, idx (item.uuid || item.id)}
                      {@const itemId = item.uuid || item.id}
                      {@const otrosPrecios = getOtrosPreciosList(item.precio, cartonesPorSerie, decimalesVisuales)}
                      <tr class="datos-row" class:row-editing={editingPrecioUuid === itemId}>
                        <td class="td-center td-index">{idx + 1}</td>
                        <td
                          class="td-right td-num"
                          title="Guardado exacto en BD: {formatExactDecimal(item.precio)}"
                        >
                          {formatMoney(item.precio, decimalesVisuales)}
                        </td>
                        <td class="td-right td-num td-serie-col">
                          {formatMoney(Number(item.precio) * cartonesPorSerie, decimalesVisuales)}
                        </td>
                        <td class="td-left td-otros-precios">
                          {#if otrosPrecios.length > 0}
                            <div class="otros-precios-chips">
                              {#each otrosPrecios as op (op.qty)}
                                <span class="otro-precio-chip">
                                  <span class="otro-precio-qty">{op.qty}x</span>
                                  <span class="otro-precio-val">{op.amount}</span>
                                </span>
                              {/each}
                            </div>
                          {:else}
                            <span class="td-mult-empty">—</span>
                          {/if}
                        </td>
                        <td class="td-center">
                          <div class="row-actions">
                            {#if deletingPrecioUuid === itemId}
                              <button
                                type="button"
                                class="btn-row btn-confirm-del"
                                on:click={() => confirmDeletePrecio(itemId)}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                class="btn-row btn-cancel-del"
                                on:click={() => (deletingPrecioUuid = null)}
                              >
                                No
                              </button>
                            {:else}
                              {#if canEdit}
                                <button
                                  type="button"
                                  class="btn-row btn-edit"
                                  on:click={() => startEditPrecio(item)}
                                >
                                  Editar
                                </button>
                              {/if}
                              {#if canDelete}
                                <button
                                  type="button"
                                  class="btn-row btn-delete"
                                  on:click={() => (deletingPrecioUuid = itemId)}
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
        <!-- Tarjeta Izquierda: Formulario de Valores de Cartones (jala precios desde Precios) -->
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
                placeholder="Ej. Cartón Regular, Especial 2$..."
                bind:value={valorNombre}
                disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
              />
            </div>

            <div class="form-section-box">
              {#if precios.length === 0}
                <div class="no-precios-banner">
                  <span>No hay precios registrados para esta sala.</span>
                  <button
                    type="button"
                    class="btn-go-precios"
                    on:click={() => (activeSubvista = "precios")}
                  >
                    Crear Precios
                  </button>
                </div>
              {:else}
                <div>
                  <label class="field-label" for="valor-carton-real">PRECIO</label>
                  <select
                    id="valor-carton-real"
                    class="field-input field-select"
                    bind:value={valorPrecioRealUuid}
                    disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                  >
                    <option value="">Seleccionar...</option>
                    {#each precios as p (p.uuid || p.id)}
                      <option value={String(p.uuid || p.id)}>
                        {formatPrecioOptionLabel(p, decimalesVisuales)}
                      </option>
                    {/each}
                  </select>
                </div>
              {/if}
            </div>

            <div class="form-section-box">
              <label class="checkbox-field-row" for="valor-cartones-reutilizables">
                <input
                  id="valor-cartones-reutilizables"
                  type="checkbox"
                  class="checkbox-native"
                  bind:checked={valorCartonesReutilizables}
                  disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                />
                <span class="checkbox-text-stack">
                  <span class="checkbox-title">CARTONES REUTILIZABLES</span>
                </span>
              </label>
            </div>

            <div class="form-section-box">
              <label class="checkbox-field-row" for="valor-alk0">
                <input
                  id="valor-alk0"
                  type="checkbox"
                  class="checkbox-native"
                  bind:checked={valorAlk0}
                  disabled={savingValor || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
                />
                <span class="checkbox-text-stack">
                  <span class="checkbox-title">ALK0</span>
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
                  class:light-bg={isLightColor(valorColor)}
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
                disabled={savingValor || precios.length === 0 || (!canAdd && !editingValorUuid) || (editingValorUuid && !canEdit)}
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
                    <th class="th-right">Precio</th>
                    <th class="th-center">Alk0</th>
                    <th class="th-center">Cartones Reutilizables</th>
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
                            class:light-bg={isLightColor(item.color || '#3b82f6')}
                            style="background-color: {item.color || '#3b82f6'};"
                            title={item.color || '#3b82f6'}
                          >
                            {getInitialChar(item.nombre)}
                          </span>
                        </td>
                        <td class="td-left td-bold">{item.nombre}</td>
                        <td
                          class="td-right td-num"
                          title="Exacto guardado: {formatExactDecimal(item.valor_real)} · 1 Serie ({cartonesPorSerie}): {formatSerieFromCarton(item.valor_real, cartonesPorSerie)}"
                        >
                          {formatMoney(item.valor_real, decimalesVisuales)}
                        </td>
                        <td
                          class="td-center"
                          title="Precio Alt + K aplicado: {item.alk0 ? formatMoney(0, decimalesVisuales) : formatMoney(item.valor_real, decimalesVisuales)}"
                        >
                          {#if item.alk0}
                            <span class="editable-pill yes">Sí</span>
                          {:else}
                            <span class="editable-pill no">No</span>
                          {/if}
                        </td>
                        <td class="td-center">
                          {#if item.cartones_reutilizables ?? item.inicio_editable}
                            <span class="editable-pill yes">Sí</span>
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
    {:else if activeSubvista === "series"}
      <div class="datos-grid">
        <!-- Tarjeta Izquierda: Formulario Longitud de Serie -->
        <div class="card-form-datos">
          <div class="card-title-box">
            <div class="card-title-row">
              <h2 class="card-title">{editingSerieUuid ? "Editar Serie" : "Longitud de Serie"}</h2>
              {#if editingSerieUuid}
                <span class="editing-pill">Editando</span>
              {/if}
            </div>
            <div class="title-underline"></div>
          </div>

          <form class="datos-form" on:submit|preventDefault={handleSubmitSerie}>
            <div class="form-section-box">
              <div class="two-col-inputs">
                <div>
                  <label class="field-label" for="serie-bingo-codigo">CÓDIGO</label>
                  <input
                    id="serie-bingo-codigo"
                    type="text"
                    maxlength="20"
                    class="field-input field-input-uppercase"
                    placeholder="Ej. AA, AB, AL..."
                    bind:value={serieCodigo}
                    on:input={(e) => (serieCodigo = String(e.currentTarget.value || "").toUpperCase())}
                    disabled={savingSerie || (!canAdd && !editingSerieUuid) || (editingSerieUuid && !canEdit)}
                  />
                </div>
                <div>
                  <label class="field-label" for="serie-bingo-longitud">LONGITUD</label>
                  <input
                    id="serie-bingo-longitud"
                    type="number"
                    step="1"
                    min="0"
                    class="field-input"
                    placeholder="Ej. 3888"
                    bind:value={serieLongitud}
                    disabled={savingSerie || (!canAdd && !editingSerieUuid) || (editingSerieUuid && !canEdit)}
                  />
                </div>
              </div>
              <span class="field-sub-hint">
                Define el código de la serie y su longitud (cantidad de cartones/unidades) para <b>{selectedSala.nombre}</b>.
              </span>
            </div>

            <div class="form-actions">
              <button
                type="submit"
                class="btn-primary-save"
                disabled={savingSerie || (!canAdd && !editingSerieUuid) || (editingSerieUuid && !canEdit)}
              >
                {savingSerie ? "Guardando..." : editingSerieUuid ? "Actualizar Serie" : "Guardar Serie"}
              </button>
              {#if editingSerieUuid}
                <button type="button" class="btn-secondary-cancel" on:click={cancelEditSerie}>
                  Cancelar
                </button>
              {/if}
            </div>
          </form>
        </div>

        <!-- Columna Derecha: Resumen + Tabla de Longitudes de Series -->
        <div class="right-column">
          <div class="top-summary-bar">
            <div class="top-bar-content">
              <span class="top-bar-title">{selectedSala.nombre} — Longitudes de Series</span>
              <span class="badge-status {series.length > 0 ? 'complete' : 'pending'}">
                {series.length} {series.length === 1 ? "Serie" : "Series"}
              </span>
            </div>
          </div>

          <div class="card-table-datos">
            <div class="table-wrapper">
              <table class="datos-table">
                <thead>
                  <tr>
                    <th class="th-center th-num">N°</th>
                    <th class="th-center">Código</th>
                    <th class="th-right">Longitud</th>
                    <th class="th-center th-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {#if loadingSeries}
                    <tr>
                      <td colspan="4" class="td-empty">Cargando longitudes de series...</td>
                    </tr>
                  {:else if series.length === 0}
                    <tr>
                      <td colspan="4" class="td-empty">
                        No hay longitudes de series registradas para <b>{selectedSala.nombre}</b>.
                      </td>
                    </tr>
                  {:else}
                    {#each series as item, idx (item.uuid || item.id)}
                      {@const itemId = item.uuid || item.id}
                      <tr class="datos-row" class:row-editing={editingSerieUuid === itemId}>
                        <td class="td-center td-index">{idx + 1}</td>
                        <td class="td-center">
                          <span class="serie-codigo-badge">{item.codigo}</span>
                        </td>
                        <td class="td-right td-num">{Number(item.longitud ?? 0)}</td>
                        <td class="td-center">
                          <div class="row-actions">
                            {#if deletingSerieUuid === itemId}
                              <button
                                type="button"
                                class="btn-row btn-confirm-del"
                                on:click={() => confirmDeleteSerie(itemId)}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                class="btn-row btn-cancel-del"
                                on:click={() => (deletingSerieUuid = null)}
                              >
                                No
                              </button>
                            {:else}
                              {#if canEdit}
                                <button
                                  type="button"
                                  class="btn-row btn-edit"
                                  on:click={() => startEditSerie(item)}
                                >
                                  Editar
                                </button>
                              {/if}
                              {#if canDelete}
                                <button
                                  type="button"
                                  class="btn-row btn-delete"
                                  on:click={() => (deletingSerieUuid = itemId)}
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
    {:else if activeSubvista === "general"}
      <div class="datos-grid">
        <!-- Tarjeta Izquierda: Formulario Configuración General de Bingo -->
        <div class="card-form-datos">
          <div class="card-title-box">
            <div class="card-title-row">
              <h2 class="card-title">General</h2>
            </div>
            <div class="title-underline"></div>
          </div>

          <form class="datos-form" on:submit|preventDefault={handleSubmitConfigGeneral}>
            <div class="form-section-box">
              <label class="field-label" for="cfg-tipo-bingo">TIPO DE BINGO</label>
              <select
                id="cfg-tipo-bingo"
                class="field-input field-select"
                bind:value={formTipoBingo}
                on:change={handleTipoBingoSelectChange}
                disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
              >
                <option value="acumulados">Acumulados</option>
                <option value="reservas">Reservas</option>
              </select>
            </div>

            <div class="form-section-box">
              <label class="field-label" for="cfg-cantidad-tipo-bingo">
                {formTipoBingo === "reservas" ? "CANTIDAD DE RESERVAS" : "CANTIDAD DE ACUMULADOS"}
              </label>
              <div class="cantidad-modal-row">
                <input
                  id="cfg-cantidad-tipo-bingo"
                  type="number"
                  step="1"
                  min="1"
                  max="50"
                  class="field-input"
                  placeholder="3"
                  bind:value={formCantidadTipoBingo}
                  on:input={handleCantidadTipoInput}
                  disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
                />
                <button
                  type="button"
                  class="btn-open-cantidades-modal"
                  on:click={openCantidadesModal}
                  disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
                >
                  Definir
                </button>
              </div>
            </div>

            <div class="form-section-box">
              <label class="field-label" for="cfg-modo-bingo">MODO BINGO</label>
              <select
                id="cfg-modo-bingo"
                class="field-input field-select"
                bind:value={formModoBingo}
                disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
              >
                {#each MODOS_BINGO as modo (modo.value)}
                  <option value={modo.value}>{modo.label}</option>
                {/each}
              </select>
            </div>

            <div class="form-section-box">
              <label class="field-label" for="cfg-cartones-por-serie">CANTIDAD DE CARTONES POR SERIE</label>
              <input
                id="cfg-cartones-por-serie"
                type="number"
                step="1"
                min="1"
                max="1000"
                class="field-input"
                placeholder="6"
                bind:value={formCartonesPorSerie}
                disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
              />
            </div>

            <div class="form-section-box">
              <label class="field-label" for="cfg-decimales-visuales">DECIMALES VISUALES</label>
              <input
                id="cfg-decimales-visuales"
                type="number"
                step="1"
                min="0"
                max="6"
                class="field-input"
                placeholder="2"
                bind:value={formDecimalesVisuales}
                disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
              />
            </div>

            <div class="form-section-box">
              <label class="checkbox-field-row" for="cfg-permitir-cero">
                <input
                  id="cfg-permitir-cero"
                  type="checkbox"
                  class="checkbox-native"
                  bind:checked={formPermitirPrecioCero}
                  disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
                />
                <span class="checkbox-text-stack">
                  <span class="checkbox-title">PERMITIR PRECIO CERO</span>
                </span>
              </label>
            </div>

            <div class="form-actions">
              <button
                type="submit"
                class="btn-primary-save"
                disabled={loadingConfig || savingConfig || (!canAdd && !canEdit)}
              >
                {savingConfig ? "Guardando..." : "Guardar Configuración"}
              </button>
            </div>
          </form>
        </div>

        <!-- Columna Derecha: Resumen -->
        <div class="right-column">
          <div class="top-summary-bar">
            <div class="top-bar-content">
              <span class="top-bar-title">{selectedSala.nombre} — Configuración General</span>
              <span class="badge-status complete">Activa</span>
            </div>
          </div>

          <div class="card-general-summary">
            <div class="general-kpi-grid">
              <div class="general-kpi-box">
                <span class="general-kpi-label">Tipo de Bingo</span>
                <span class="general-kpi-val accent-purple">{tipoBingoLabel}</span>
              </div>
              <div class="general-kpi-box">
                <span class="general-kpi-label">Modo Bingo</span>
                <span class="general-kpi-val general-kpi-val-sm accent-teal">{modoBingoLabel}</span>
              </div>
              <div class="general-kpi-box">
                <span class="general-kpi-label">Cartones por Serie</span>
                <span class="general-kpi-val accent-blue">{cartonesPorSerie}</span>
              </div>
              <div class="general-kpi-box">
                <span class="general-kpi-label">Decimales Visuales</span>
                <span class="general-kpi-val">{decimalesVisuales}</span>
              </div>
              <div class="general-kpi-box">
                <span class="general-kpi-label">Permitir Precio Cero</span>
                <span class="general-kpi-val" class:accent-green={permitirPrecioCero} class:accent-red={!permitirPrecioCero}>
                  {permitirPrecioCero ? "Sí" : "No"}
                </span>
              </div>
            </div>

            <div class="general-cantidades-summary">
              <div class="general-cantidades-header">
                <span class="general-cantidades-global-label">
                  Global: <strong>{savedCantidadesTipo.global}</strong>
                </span>
                <span class="general-cantidades-count-pill">
                  {savedCantidadesTipo.cantidad} {tipoBingo === "reservas" ? (savedCantidadesTipo.cantidad === 1 ? "Reserva" : "Reservas") : (savedCantidadesTipo.cantidad === 1 ? "Acumulado" : "Acumulados")}
                </span>
              </div>
              <div class="general-cantidades-pills">
                {#each savedCantidadesTipo.items as it (it.posicion)}
                  <span class="general-cantidad-pill">
                    <span class="pill-pos">{it.posicion}</span>
                    <span class="pill-name">{it.nombre}</span>
                  </span>
                {/each}
              </div>
            </div>
          </div>
        </div>
      </div>
    {/if}
  {/if}
</div>

{#if isCantidadesModalOpen}
  <div
    class="cantidades-modal-backdrop"
    role="presentation"
    on:click|self={closeCantidadesModal}
  >
    <div
      class="cantidades-modal-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cantidades-modal-title"
    >
      <div class="cantidades-modal-header">
        <h3 id="cantidades-modal-title" class="cantidades-modal-title">
          {formTipoBingo === "reservas" ? "Definir Reservas" : "Definir Acumulados"}
        </h3>
        <button
          type="button"
          class="cantidades-modal-close"
          aria-label="Cerrar"
          on:click={closeCantidadesModal}
        >
          ✕
        </button>
      </div>

      <form class="cantidades-modal-body" on:submit|preventDefault={applyCantidadesModal}>
        <div class="cantidades-modal-top-grid">
          <div class="form-section-box">
            <label class="field-label" for="modal-global-nombre">NOMBRE GLOBAL</label>
            <input
              id="modal-global-nombre"
              type="text"
              class="field-input"
              placeholder={formTipoBingo === "reservas" ? "Ej. Gran Reserva" : "Ej. Total Acumulado"}
              bind:value={modalGlobalNombre}
            />
          </div>

          <div class="form-section-box">
            <label class="field-label" for="modal-cantidad-num">CANTIDAD</label>
            <input
              id="modal-cantidad-num"
              type="number"
              step="1"
              min="1"
              max="50"
              class="field-input"
              bind:value={modalCantidadInput}
              on:input={handleModalCantidadChange}
            />
          </div>
        </div>

        <div class="cantidades-modal-list">
          {#each modalItemsDraft as item, idx (item.posicion)}
            <div class="cantidades-modal-item-row">
              <span class="cantidades-item-pos">{idx + 1}</span>
              <input
                type="text"
                class="field-input"
                aria-label="Nombre posición {idx + 1}"
                placeholder={formTipoBingo === "reservas" ? `Reserva ${idx + 1}` : `Acumulado ${idx + 1}`}
                bind:value={modalItemsDraft[idx].nombre}
              />
            </div>
          {/each}
        </div>

        <div class="cantidades-modal-footer">
          <button type="button" class="btn-secondary-cancel" on:click={closeCantidadesModal}>
            Cancelar
          </button>
          <button type="submit" class="btn-primary-save" disabled={savingConfig}>
            {savingConfig ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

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

  .tab-category-badge.cat-precios {
    background: #fef3c7;
    color: #b45309;
    border: 1px solid #fde68a;
  }

  .tab-category-badge.cat-mesas {
    background: #dcfce7;
    color: #15803d;
    border: 1px solid #bbf7d0;
  }

  .tab-category-badge.cat-config {
    background: #dbeafe;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  }

  .tab-category-badge.cat-series {
    background: #cffafe;
    color: #0e7490;
    border: 1px solid #a5f3fc;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-libro {
    background: #9333ea;
    color: #ffffff;
    border: 1px solid #a855f7;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-precios {
    background: #d97706;
    color: #ffffff;
    border: 1px solid #f59e0b;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-mesas {
    background: #16a34a;
    color: #ffffff;
    border: 1px solid #22c55e;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-config {
    background: #2563eb;
    color: #ffffff;
    border: 1px solid #3b82f6;
  }

  .subvista-tab-btn.active .tab-category-badge.cat-series {
    background: #0891b2;
    color: #ffffff;
    border: 1px solid #06b6d4;
  }

  .field-input-uppercase {
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .serie-codigo-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    padding: 3px 10px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #0f172a;
    border: 1px solid #cbd5e1;
    font-size: 12.5px;
    font-weight: 800;
    letter-spacing: 0.6px;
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

  .color-circle-input-wrap.light-bg {
    border-color: rgba(15, 23, 42, 0.35);
  }

  .color-circle-input-wrap.light-bg .color-circle-letter {
    color: #0f172a;
    text-shadow: none;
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
    border: 1.5px solid rgba(15, 23, 42, 0.24);
    box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.7), 0 1px 3px rgba(15, 23, 42, 0.14);
    cursor: pointer;
    padding: 0;
    transition: transform 0.12s ease, box-shadow 0.12s ease;
  }

  .color-preset-dot:hover:not(:disabled) {
    transform: scale(1.14);
  }

  .color-preset-dot.selected {
    border-color: #0f172a;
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

  .valor-color-badge.light-bg {
    border-color: rgba(15, 23, 42, 0.35);
    color: #0f172a;
    text-shadow: none;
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

  /* Preview de cálculo exacto por serie */
  .serie-calc-preview {
    margin-top: 10px;
    padding: 9px 11px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #dbeafe;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .serie-calc-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11.5px;
  }

  .serie-calc-k {
    color: #475569;
    font-weight: 600;
  }

  .serie-calc-v {
    color: #0f172a;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  .serie-calc-v.accent-blue { color: #1d4ed8; }
  .serie-calc-v.accent-green { color: #047857; }

  .zero-price-alert {
    margin-top: 8px;
    padding: 8px 10px;
    border-radius: 7px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.35;
  }

  .td-serie-col {
    color: #1d4ed8;
    font-weight: 800;
  }

  .td-otros-precios {
    padding: 9px 12px;
  }

  .otros-precios-chips {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .otro-precio-chip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .otro-precio-qty {
    font-weight: 800;
    color: #065f46;
  }

  .otro-precio-val {
    font-weight: 700;
    color: #047857;
  }

  .td-mult-empty {
    color: #cbd5e1;
    font-weight: 500;
  }

  .field-select {
    cursor: pointer;
    background-color: #ffffff;
  }

  .no-precios-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    font-size: 12px;
    font-weight: 600;
  }

  .btn-go-precios {
    padding: 5px 10px;
    border-radius: 6px;
    border: 1px solid #d97706;
    background: #d97706;
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
  }

  .btn-go-precios:hover {
    background: #b45309;
  }

  .field-sub-hint {
    display: block;
    margin-top: 6px;
    font-size: 11.5px;
    font-weight: 500;
    color: #64748b;
    line-height: 1.35;
  }

  /* Resumen pestaña General */
  .card-general-summary {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 18px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .general-kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
  }

  .general-kpi-val-sm {
    font-size: 16px;
    line-height: 1.25;
  }

  .general-kpi-val.accent-teal { color: #0f766e; }

  .general-kpi-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .general-kpi-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: #64748b;
  }

  .general-kpi-val {
    font-size: 22px;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }

  .general-kpi-val.accent-blue { color: #1d4ed8; }
  .general-kpi-val.accent-purple { color: #7c3aed; }
  .general-kpi-val.accent-green { color: #047857; }
  .general-kpi-val.accent-red { color: #dc2626; }

  .cantidad-modal-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .btn-open-cantidades-modal {
    flex-shrink: 0;
    padding: 9px 14px;
    border-radius: 6px;
    border: 1px solid #1e293b;
    background: #0f172a;
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s ease, transform 0.12s ease;
  }

  .btn-open-cantidades-modal:hover:not(:disabled) {
    background: #1e293b;
  }

  .btn-open-cantidades-modal:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .general-cantidades-summary {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .general-cantidades-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .general-cantidades-global-label {
    font-size: 12.5px;
    color: #475569;
  }

  .general-cantidades-global-label strong {
    color: #0f172a;
    font-weight: 800;
  }

  .general-cantidades-count-pill {
    font-size: 11px;
    font-weight: 800;
    padding: 2px 9px;
    border-radius: 999px;
    background: #ede9fe;
    color: #6d28d9;
    border: 1px solid #ddd6fe;
  }

  .general-cantidades-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .general-cantidad-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px 4px 5px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
  }

  .general-cantidad-pill .pill-pos {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #0f172a;
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 800;
  }

  /* Modal Definir Acumulados / Reservas */
  .cantidades-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 950;
    background: rgba(15, 23, 42, 0.55);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  .cantidades-modal-card {
    width: 100%;
    max-width: 480px;
    max-height: 88vh;
    background: #ffffff;
    border-radius: 12px;
    border: 1px solid #cbd5e1;
    box-shadow: 0 20px 40px rgba(15, 23, 42, 0.25);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .cantidades-modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    background: #0f172a;
    color: #ffffff;
  }

  .cantidades-modal-title {
    margin: 0;
    font-size: 15px;
    font-weight: 800;
  }

  .cantidades-modal-close {
    border: none;
    background: rgba(255, 255, 255, 0.14);
    color: #ffffff;
    width: 28px;
    height: 28px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .cantidades-modal-close:hover {
    background: rgba(255, 255, 255, 0.24);
  }

  .cantidades-modal-body {
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    overflow: hidden;
  }

  .cantidades-modal-top-grid {
    display: grid;
    grid-template-columns: 1fr 110px;
    gap: 10px;
  }

  .cantidades-modal-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 44vh;
    overflow-y: auto;
    padding-right: 4px;
  }

  .cantidades-modal-item-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .cantidades-item-pos {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: #e2e8f0;
    color: #0f172a;
    font-size: 12px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .cantidades-modal-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid #e2e8f0;
  }
</style>
