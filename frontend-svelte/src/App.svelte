<script>
  import { onMount } from "svelte";
  import Sidebar from "./components/Sidebar.svelte";
  import Navbar from "./components/Navbar.svelte";
  import Toast from "./components/Toast.svelte";
  import OfflineBanner from "./components/OfflineBanner.svelte";

  // Import Standard Views
  import DashboardView from "./views/DashboardView.svelte";
  import DataTableView from "./views/DataTableView.svelte";
  import AnalyticsView from "./views/AnalyticsView.svelte";
  import SettingsView from "./views/SettingsView.svelte";
  import AuthView from "./views/AuthView.svelte";
  import MasterAdminView from "./views/MasterAdminView.svelte";
  import GlobalPhotoModal from "./components/common/GlobalPhotoModal.svelte";
  import SyncBiometricosModal from "./components/modals/SyncBiometricosModal.svelte";
  import VersionUpdateModal from "./components/modals/VersionUpdateModal.svelte";
  import { initVersionChecker, checkAppVersionOnStartup, isVersionModalOpenStore, availableUpdateStore } from "./controllers/version.store.js";
  import { isTauriWindows } from "./services/tauriIsapi.service.js";
  import PwaInstallPrompt from "./components/common/PwaInstallPrompt.svelte";
  import { openPhotoModal, updatePhotoModalItems, handleRealtimeAttlogInPhotoModal, openPhotoModalForAttlog } from "./controllers/globalModal.store.js";

  // Import Feature Views
  import ProductsView from "./components/ProductsView.svelte";
  import CompaniesView from "./components/CompaniesView.svelte";
  import InvoiceView from "./components/InvoiceView.svelte";
  import VectorMapsView from "./components/VectorMapsView.svelte";
  import DragView from "./components/DragView.svelte";
  import ProfileView from "./components/ProfileView.svelte";
  import ComponentsView from "./components/ComponentsView.svelte";
  import HerramientasView from "./views/HerramientasView.svelte";
  import ScoreboardBaccarat from "./components/ScoreboardBaccarat.svelte";
  import BaccaratMesasView from "./views/BaccaratMesasView.svelte";
  import BaccaratSessionButton from "./components/BaccaratSessionButton.svelte";

  // Import CECOM Views
  import LibroView from "./views/cecom/LibroView.svelte";
  import LibroTrabajoView from "./views/cecom/LibroTrabajoView.svelte";
  import LibroResumenView from "./views/cecom/LibroResumenView.svelte";
  import ClientesView from "./views/cecom/ClientesView.svelte";
  import LlavesView from "./views/cecom/LlavesView.svelte";
  import LlavesBorradasView from "./views/cecom/LlavesBorradasView.svelte";
  import DescargaVideoView from "./views/cecom/DescargaVideoView.svelte";
  import IaTiempoRealView from "./views/cecom/IaTiempoRealView.svelte";
  import IaNovedadesView from "./views/cecom/IaNovedadesView.svelte";
  import CecomIaMesasView from "./views/cecom/CecomIaMesasView.svelte";

  // Import RRHH Views
  import MarcajesView, { persistentMarcajesFilters, forceReloadMarcajesStore } from "./views/rrhh/MarcajesView.svelte";
  import EmpleadosView from "./views/rrhh/EmpleadosView.svelte";
  import CargosView from "./views/rrhh/CargosView.svelte";
  import CicloDeHorarioView from "./views/rrhh/CicloDeHorarioView.svelte";
  import AreasView from "./views/rrhh/AreasView.svelte";
  import DepartamentosView from "./views/rrhh/DepartamentosView.svelte";
  import ReportesView from "./views/rrhh/ReportesView.svelte";
  import DesincorporadosView from "./views/rrhh/DesincorporadosView.svelte";
  import CarnetView from "./views/rrhh/CarnetView.svelte";
  import HorariosView from "./views/rrhh/HorariosView.svelte";
  import CumpleanosView from "./views/rrhh/CumpleanosView.svelte";
  import CalendarioView from "./views/rrhh/CalendarioView.svelte";
  import CortesView from "./views/rrhh/CortesView.svelte";
  import CortesCalculosView from "./views/rrhh/CortesCalculosView.svelte";

  // Import MAQUINAS Views
  import MaquinasView from "./views/maquinas/MaquinasView.svelte";
  import EstadosView from "./views/maquinas/EstadosView.svelte";
  import SociedadesView from "./views/maquinas/SociedadesView.svelte";
  import ValoresView from "./views/maquinas/ValoresView.svelte";
  import MaquinasJuegosView from "./views/maquinas/JuegosView.svelte";
  import MarcasView from "./views/maquinas/MarcasView.svelte";
  import ModelosView from "./views/maquinas/ModelosView.svelte";
  import TiposView from "./views/maquinas/TiposView.svelte";
  import ModosView from "./views/maquinas/ModosView.svelte";
  import LegalView from "./views/maquinas/LegalView.svelte";
  import ExcepcionesConfigView from "./views/rrhh/ExcepcionesConfigView.svelte";
  import FechasPatriasConfigView from "./views/rrhh/FechasPatriasConfigView.svelte";
  import TipoClientesView from "./views/configuracion/TipoClientesView.svelte";
  import MetodosPagoView from "./views/configuracion/MetodosPagoView.svelte";
  import TipoIncidenciasView from "./views/configuracion/TipoIncidenciasView.svelte";
  import RangosView from "./views/configuracion/RangosView.svelte";
  import MaquinasReporteView from "./views/maquinas/MaquinasReporteView.svelte";

  // Import MESAS EN VIVO Views
  import MesasView from "./views/mesas-en-vivo/MesasView.svelte";
  import MesasJuegosView from "./views/mesas-en-vivo/JuegosView.svelte";
  import MesasBorradasView from "./views/mesas-en-vivo/MesasBorradasView.svelte";

  // Import ESTADISTICA Views
  import ContadoresView from "./views/estadistica/ContadoresView.svelte";

  // Import ERP Views (Administrativo, Contabilidad, Nómina)
  import AdministrativoView from "./views/administrativo/AdministrativoView.svelte";
  import ContabilidadView from "./views/contabilidad/ContabilidadView.svelte";
  import NominaView from "./views/nomina/NominaView.svelte";

  // Import BINGO Views
  import ConfiguracionBingoView from "./views/bingo/ConfiguracionBingoView.svelte";
  import OperacionBingoView from "./views/bingo/OperacionBingoView.svelte";
  import OperacionBingoTrabajoView from "./views/bingo/OperacionBingoTrabajoView.svelte";

  // Import Modal & Model Stores / Controllers
  import ItemModal from "./components/modals/ItemModal.svelte";
  import DeleteModal from "./components/modals/DeleteModal.svelte";
  import {
    itemsStore,
    addNewItem,
    updateExistingItem,
    toggleItemCompleted,
    removeSingleItem,
  } from "./controllers/item.store.js";

  import {
    navMenuStore,
    loadUserSession,
    isAuthenticatedStore,
  } from "./controllers/auth.store.js";
  import {
    currentRouteStore,
    initRouter,
    isPublicRoute,
    navigateToRoute,
    isHerramientasRoute,
    isDashboardRoute,
  } from "./controllers/router.store.js";
  import {
    loadMasterStoresFromBackend,
    userSalasStore as masterUserSalasStore,
    currentRoutePermissionsStore,
  } from "./controllers/master.store.js";
  import {
    currentUserStore,
    userSalasStore as authUserSalasStore,
  } from "./controllers/auth.store.js";
  import { getCloudBaseUrl, toBackendUrl } from "./config/api.config.js";
  import { onDestroy } from "svelte";
  import {
    initWebSocketConnection,
    closeWebSocketConnection,
  } from "./controllers/websocket.store.js";

  import {
    activeTabStore,
    isSidebarOpenStore,
    isModalOpenStore,
    editingItemStore,
    isDeleteModalOpenStore,
    itemToDeleteStore,
    toastMessageStore,
    toastTypeStore,
    toastVisibleStore,
    triggerToast,
    openCreateModalUI,
    triggerGlobalBatchCreateModal,
    openEditModalUI,
    closeModalUI,
    openDeleteModalUI,
    closeDeleteModalUI,
  } from "./controllers/ui.store.js";

  import { fetchHealthModel } from "./models/health.model.js";
  import { initPushNotifications } from "./services/push.service.js";

  // Registrar Notificaciones Push nativas cuando el usuario está autenticado en Android
  $: if ($isAuthenticatedStore && ($currentUserStore?.uuid || $currentUserStore?.id)) {
    if ($currentUserStore?.recibe_notificaciones !== false) {
      initPushNotifications($currentUserStore.uuid || $currentUserStore.id);
    }
  }

  $: assignedSalaIds = (function () {
    const user = $currentUserStore;
    const userId = user?.uuid || user?.id || '';

    if (user && Array.isArray(user.salas) && user.salas.length > 0) {
      return user.salas
        .map((s) => (typeof s === "object" ? String(s.uuid || s.id) : String(s)))
        .filter(Boolean);
    }

    const masterMap = $masterUserSalasStore;
    if (
      masterMap &&
      typeof masterMap === "object" &&
      !Array.isArray(masterMap)
    ) {
      const userList = masterMap[userId] || masterMap[String(userId)] || (user?.id ? masterMap[user.id] : null);
      if (Array.isArray(userList)) {
        return userList
          .map((s) => (typeof s === "object" ? String(s.uuid || s.id) : String(s)))
          .filter(Boolean);
      }
    }

    const authSalas = $authUserSalasStore;
    if (Array.isArray(authSalas) && authSalas.length > 0) {
      return authSalas
        .map((s) => (typeof s === "object" ? String(s.uuid || s.id) : String(s)))
        .filter(Boolean);
    }

    return [];
  })();

  let isSyncBiometricosModalOpen = false;
  $: if (!$isAuthenticatedStore) {
    isSyncBiometricosModalOpen = false;
  }
  let globalMarcajeAlert = null;
  let globalMarcajeAlertTimer = null;

  // Second toast: for undefined / other status events
  let globalMarcajeAlertOther = null;
  let globalMarcajeAlertOtherTimer = null;

  function toTitleCase(str) {
    if (!str || typeof str !== "string") return str;
    return str
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
      .join(" ");
  }

  function formatEventTime(val) {
    if (!val) return "";
    let str = String(val).trim().replace("T", " ");
    if (str.includes("+")) str = str.split("+")[0];
    if (str.endsWith("Z")) str = str.substring(0, str.length - 1);
    if (str.includes(".")) str = str.split(".")[0];
    return str;
  }

  function getInitials(nombre, empNo) {
    if (nombre && typeof nombre === "string") {
      const parts = nombre.trim().split(/\s+/);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      if (parts.length === 1 && parts[0].length > 0)
        return parts[0].substring(0, 2).toUpperCase();
    }
    return String(empNo || "US").substring(0, 2).toUpperCase();
  }

  function formatVerifyMode(mode) {
    if (!mode && mode !== 0) return null;
    const raw = String(mode).trim();
    const str = raw.toLowerCase();
    if (str === "face") {
      return { icon: "👤", label: "Face", color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" };
    }
    if (str === "card") {
      return { icon: "💳", label: "Card", color: "#059669", bg: "#ecfdf5", border: "#a7f3d0" };
    }
    if (str === "faceorcard" || str === "cardorface") {
      return { icon: "👤💳", label: "Face / Card", color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" };
    }
    if (str.includes("finger")) {
      return { icon: "👆", label: "Fingerprint", color: "#d97706", bg: "#fffbeb", border: "#fde68a" };
    }
    if (str.includes("pw") || str.includes("pass")) {
      return { icon: "🔢", label: "Password", color: "#db2777", bg: "#fdf2f8", border: "#fbcfe8" };
    }
    return { icon: "🔑", label: raw, color: "#475569", bg: "#f8fafc", border: "#e2e8f0" };
  }

  let latestKnownRealtimeTimeMs = null;

  function handleAttlogNotificationClick(recId, rec) {
    try {
      if (typeof window !== 'undefined') {
        window.focus();
      }
    } catch (e) {}

    // 1. Resetear filtros persistentes de marcajes a página 1 y sin búsqueda restrictiva
    try {
      persistentMarcajesFilters.update(f => ({
        ...f,
        currentPage: 1,
        searchQuery: ''
      }));
      forceReloadMarcajesStore.update(n => n + 1);
    } catch (e) {}

    // 2. Redirigir de inmediato a la vista de marcajes
    navigateToRoute('rrhh/marcajes');

    // 3. Abrir modal con la foto y detalle del marcaje
    if (recId || rec) {
      openPhotoModalForAttlog(recId || rec?.id, rec);
    }
  }

  function openAttlogModalFromAlert(alertData) {
    if (!alertData) return;
    const rec = alertData.rawRecord || alertData;
    handleAttlogNotificationClick(rec?.id, rec);
  }

  let audioCtx = null;
  let userHasInteracted = false;

  if (typeof window !== "undefined") {
    const unlockAudio = () => {
      userHasInteracted = true;
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    };
    window.addEventListener("click", unlockAudio, { passive: true, once: true });
    window.addEventListener("keydown", unlockAudio, { passive: true, once: true });
    window.addEventListener("touchstart", unlockAudio, { passive: true, once: true });
  }

  function getAudioContext() {
    if (!userHasInteracted) return null;
    if (!audioCtx && typeof window !== "undefined") {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  // Sonido de Entrada (Check-In): Tono ascendente nítido y agradable (C5 -> E5 -> G5)
  function playCheckInSound() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Nota 1 (C5 - 523.25 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(523.25, now);
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.16);

      // Nota 2 (E5 - 659.25 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(659.25, now + 0.08);
      gain2.gain.setValueAtTime(0.18, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.26);

      // Nota 3 (G5 - 783.99 Hz)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.type = "sine";
      osc3.frequency.setValueAtTime(783.99, now + 0.16);
      gain3.gain.setValueAtTime(0.22, now + 0.16);
      gain3.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc3.connect(gain3);
      gain3.connect(ctx.destination);
      osc3.start(now + 0.16);
      osc3.stop(now + 0.45);
    } catch (e) {
      console.warn("No se pudo reproducir sonido de checkin:", e);
    }
  }

  // Sonido de Salida (Check-Out): Tono suave descendente (G5 -> D5)
  function playCheckOutSound() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Nota 1 (G5 - 783.99 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(783.99, now);
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.16);

      // Nota 2 (D5 - 587.33 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(587.33, now + 0.09);
      gain2.gain.setValueAtTime(0.20, now + 0.09);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.40);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.09);
      osc2.stop(now + 0.40);
    } catch (e) {
      console.warn("No se pudo reproducir sonido de checkout:", e);
    }
  }

  // Si el usuario entra a /herramientas o cualquier subruta, cerrar inmediatamente alerta de marcaje
  $: if (isHerramientasRoute($currentRouteStore)) {
    if (globalMarcajeAlert) {
      if (globalMarcajeAlertTimer) clearTimeout(globalMarcajeAlertTimer);
      globalMarcajeAlert = null;
    }
  }

  // Alerta única global (Top-Right): Entrada, Salida o Puerta / Otros
  function triggerGlobalMarcajeToast(rec, base, isSync = false) {
    // Silenciar por completo las notificaciones de marcaje en /herramientas y sus subrutas
    if (isHerramientasRoute($currentRouteStore)) return;

    // Respetar si el usuario tiene desactivadas las notificaciones de marcaje
    if ($currentUserStore && $currentUserStore.recibe_notificaciones === false) return;

    const empFoto = rec.empleado_foto || rec.foto || (rec.empleado_id ? `/empleados/${rec.empleado_id}.jpg` : null);
    globalMarcajeAlert = {
      id: rec.id,
      nombre: toTitleCase(rec.nombre),
      cedula: rec.employee_no || rec.cedula || "",
      sala: rec.sala_nombre || "Sala",
      cargo: rec.cargo_nombre || rec.cargo || "",
      dispositivo: rec.dispositivo_nombre || "Dispositivo",
      time: formatEventTime(rec.event_time),
      photo: toBackendUrl(`/attlogs/${rec.id}.jpg`, { thumb: true }),
      empPhoto: empFoto ? toBackendUrl(empFoto, { thumb: true }) : null,
      attendancestatus: rec.attendancestatus,
      currentverifymode: rec.currentverifymode || rec.currentverifymode_status || rec.currentVerifyMode,
      isSync: Boolean(isSync),
      rawRecord: rec,
    };
    if (globalMarcajeAlertTimer) clearTimeout(globalMarcajeAlertTimer);
    globalMarcajeAlertTimer = setTimeout(() => { globalMarcajeAlert = null; }, 10000);

    // Reproducir sonido para todos los marcajes (incluyendo SYNC), respetando Entrada o Salida
    const status = String(rec.attendancestatus || "").toLowerCase().trim();
    if (status === "checkin" || status === "entrada") {
      playCheckInSound();
    } else if (status === "checkout" || status === "salida") {
      playCheckOutSound();
    }
  }

  let healthStatus = {
    status: "loading",
    database: { connected: false, mode: "Comprobando..." },
  };

  const builtInTabs = [
    "dashboard",
    "analytics",
    "products",
    "companies",
    "invoice",
    "components",
    "vector-maps",
    "drag",
    "profile",
    "auth",
    "settings",
    "rrhh/marcajes",
    "rrhh/registros",
    "cecom/llaves-borradas",
    "mesas-en-vivo/mesas-borradas",
    "rrhh/desincorporados",
    "rrhh/asignaciones",
    "rrhh/carnet",
    "carnet",
    "rrhh/cortes",
    "cortes",
    "rrhh/cortes/calculos",
    "cortes/calculos",
    "cecom/ia-tiempo-real",
    "ia-tiempo-real",
    "cecom/ia-novedades",
    "ia-novedades",
    "cecom/ia-mesas",
    "ia-mesas",
    "cecom/descargas-video",
    "descargas-video",
    "herramientas",
    "herramientas/scoreboard-baccarat",
    "otros/herramientas",
  ];

  $: activeTabStore.set($currentRouteStore);

  function isBuiltInTab(route) {
    const clean = String(route || '').split('?')[0].trim().replace(/^\//, '');
    if (clean.startsWith('cecom/libro/') || clean.startsWith('libro/')) return true;
    if (clean.startsWith('herramientas') || clean === 'otros/herramientas') return true;
    return builtInTabs.includes(clean) || builtInTabs.includes(route);
  }

  function getNewRecordButtonLabel(tab) {
    return "Nuevo Registro";
  }

  function getTabTitle(tab) {
    const clean = String(tab || '').trim().replace(/^\//, '');
    if (clean.startsWith("herramientas/scoreboard-baccarat")) {
      const parts = clean.split('/').filter(Boolean);
      if (parts.length >= 4) return "SCOREBOARD BACCARAT";
      return "MESAS DE BACCARAT";
    }
    if (clean === "herramientas" || clean === "otros/herramientas") return "HERRAMIENTAS";
    if (String(tab || '').startsWith("cecom/libro/") || String(tab || '').startsWith("libro/")) return "Libro";
    if (tab === "dashboard") return "RRHH";
    if (tab === "datatable") return "Tabla de Datos y Modal (Data Table)";
    if (tab === "analytics") return "Analítica y Métricas";
    if (tab === "products") return "Catálogo de Productos";
    if (tab === "companies") return "Empresas y Aliados";
    if (tab === "invoice") return "Documento de Facturación";
    if (tab === "components") return "Galería de Componentes UI";
    if (tab === "vector-maps") return "Mapas Vectoriales";
    if (tab === "drag") return "Lista Arrastrar y Soltar";
    if (tab === "profile") return "Perfil de Usuario";
    if (tab === "auth") return "Autenticación";
    if (tab === "settings") return "Diagnóstico del Sistema";
    if (tab === "cecom/descargas-video" || tab === "descargas-video") return "DESCARGAS DE VIDEO";
    if (tab === "cecom/ia-tiempo-real" || tab === "ia-tiempo-real") return "IA TIEMPO REAL";
    if (tab === "cecom/ia-novedades" || tab === "ia-novedades") return "IA NOVEDADES";
    if (tab === "cecom/ia-mesas" || tab === "ia-mesas") return "AUDITOR IA - MESAS EN VIVO";
    if (tab === "cecom/clientes" || tab === "clientes") return "CLIENTES";
    if (tab === "configuracion/tipo-clientes" || tab === "tipo-clientes") return "TIPO CLIENTES";
    if (tab === "configuracion/metodos-pago" || tab === "metodos-pago") return "MÉTODOS DE PAGO";
    if (tab === "configuracion/tipo-incidencias" || tab === "tipo-incidencias" || tab === "cecom/tipo-incidencias") return "TIPO INCIDENCIAS";
    if (tab === "configuracion/rangos" || tab === "rangos" || tab === "cecom/rangos" || tab === "maquinas/rangos") return "RANGOS";
    if (tab === "rrhh/marcajes" || tab === "marcajes") return "Marcajes";
    if (tab === "rrhh/cortes" || tab === "cortes") return "Cortes";
    if (tab === "rrhh/cortes/calculos" || tab === "cortes/calculos" || String(tab || '').startsWith("rrhh/cortes/calculos")) return "Reportes";
    if (clean === "bingo/configuracion" || clean === "bingo/configuracionbingo" || clean === "configuracionbingo") return "Configuracion";
    if (clean === "bingo/operacion" || clean.startsWith("bingo/operacion/") || clean === "bingo/operacionbingo" || clean === "operacionbingo") return "Operacion";

    if ($navMenuStore && Array.isArray($navMenuStore)) {
      for (const page of $navMenuStore) {
        if (page.modulos && Array.isArray(page.modulos)) {
          for (const modulo of page.modulos) {
            const $currentRouteStore = modulo.ruta
              ? modulo.ruta.replace(/^\//, "")
              : "";
            if ($currentRouteStore === tab) {
              return `${modulo.nombre}`;
            }
          }
        }
      }
    }

    return tab.split("/").pop().replace(/-/g, " ").toUpperCase();
  }

  async function refreshData() {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      healthStatus = await fetchHealthModel();
      await loadMasterStoresFromBackend(true);
    } catch (err) {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        console.warn("Aviso al refrescar estado del servidor:", err);
      }
    }
  }

  function handleGlobalKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
      e.preventDefault();
      if ($currentRoutePermissionsStore && $currentRoutePermissionsStore.canAdd) {
        openCreateModalUI();
      }
    }
  }

  onMount(async () => {
    initRouter();
    await checkAppVersionOnStartup();
    await loadUserSession();
    await refreshData();
    initVersionChecker();

    // Fetch last event time from backend to detect delayed / historical SYNC marcajes
    async function initLatestEventTime() {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      try {
        const backendUrl = getCloudBaseUrl();
        const base = backendUrl.endsWith('/api') ? backendUrl : `${backendUrl}/api`;
        const res = await fetch(`${base}/attlogs/last-event-time`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.last_event_time) {
            const dt = new Date(String(json.last_event_time).replace(' ', 'T')).getTime();
            if (!isNaN(dt)) {
              latestKnownRealtimeTimeMs = dt;
            }
          }
        }
      } catch (e) {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          console.warn("No se pudo obtener último event_time:", e);
        }
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        refreshData();
        initLatestEventTime();
      });
    }

    async function getTauriNotificationPlugin() {
      if (typeof window === 'undefined' || !window.__TAURI_INTERNALS__) return null;
      try {
        const dynamicImport = new Function('mod', 'return import(mod)');
        return await dynamicImport('@tauri-apps/plugin-notification');
      } catch (e) {
        return null;
      }
    }

    initLatestEventTime();

    // Solicitar permiso para notificaciones nativas de escritorio (Windows / Navegador / PWA / Tauri)
    // Se enlaza a la primera interacción del usuario para evitar que Chrome/Edge lo bloqueen al cargar la página
    if (typeof window !== 'undefined') {
      const requestNativeNotifPermission = async () => {
        try {
          const tauriNotif = await getTauriNotificationPlugin();
          if (tauriNotif) {
            let granted = await tauriNotif.isPermissionGranted();
            if (!granted) {
              await tauriNotif.requestPermission();
            }
          } else if ('Notification' in window && Notification.permission === 'default') {
            await Notification.requestPermission();
          }
        } catch (e) {}
      };

      const handleUserGestureForNotif = () => {
        requestNativeNotifPermission();
        window.removeEventListener('click', handleUserGestureForNotif);
        window.removeEventListener('keydown', handleUserGestureForNotif);
      };
      window.addEventListener('click', handleUserGestureForNotif, { once: true });
      window.addEventListener('keydown', handleUserGestureForNotif, { once: true });
    }

    // Connect WebSocket for real-time live attendance notifications (NO HTTP POLLING!)
    initWebSocketConnection((rec) => {
      if (!$isAuthenticatedStore) return;
      const currentTab = String($currentRouteStore || '').toLowerCase();
      if (
        currentTab === 'willinthontech' ||
        currentTab === 'master' ||
        currentTab.includes('willinthontech') ||
        isHerramientasRoute($currentRouteStore)
      ) return;

      // --- Filtro estricto de sala: solo mostrar si el usuario tiene asignada la sala del marcaje ---
      if (!assignedSalaIds || assignedSalaIds.length === 0) return;
      const recSalaId = String(rec.sala_id || rec.sala_uuid || '');
      if (!recSalaId || !assignedSalaIds.some(id => String(id) === recSalaId)) return;

      const backendUrl = getCloudBaseUrl();
      const base = backendUrl.endsWith('/api') ? backendUrl : `${backendUrl}/api`;

      // Detect if record is SYNC (inferior a la hora del último registro en tiempo real)
      let isSync = false;
      if (rec.event_time) {
        const recTimeMs = new Date(String(rec.event_time).replace(' ', 'T')).getTime();
        if (!isNaN(recTimeMs)) {
          if (latestKnownRealtimeTimeMs !== null && recTimeMs < latestKnownRealtimeTimeMs) {
            isSync = true;
          } else {
            latestKnownRealtimeTimeMs = Math.max(latestKnownRealtimeTimeMs || 0, recTimeMs);
          }
        }
      }

      // Alerta única superior: Entrada, Salida o Puerta / Otros
      triggerGlobalMarcajeToast(rec, base, isSync);

      // Notificación nativa del Sistema Operativo (Windows / Escritorio / PWA / Tauri)
      // Permite recibir la alerta aunque el usuario esté en otra ventana o app
      const triggerDesktopNotification = async () => {
        const empName = rec.nombre || `Empleado ${rec.employee_no || ''}`;
        
        const rawStatus = String(rec.attendancestatus || rec.tipo_evento || rec.status || '').toLowerCase().trim();
        let statusBadge = '🚪 PUERTA / OTROS';
        if (rawStatus === 'checkin' || rawStatus === 'entrada') {
          statusBadge = '🟢 ENTRADA';
        } else if (rawStatus === 'checkout' || rawStatus === 'salida') {
          statusBadge = '🔴 SALIDA';
        }

        const cargoName = rec.cargo_nombre || rec.cargo || '';
        const salaName = rec.sala_nombre || 'Sala';
        const timeStr = rec.hora || (rec.event_time ? String(rec.event_time).split(' ')[1] : '');

        const prefix = isSync ? '[SYNC] ' : '';
        const title = `${prefix}${statusBadge} • ${empName}`;
        const bodyLines = [
          `🕒 Hora: ${timeStr}`,
          `📍 Sala: ${salaName}`,
          `💼 Cargo: ${cargoName || 'Sin cargo asignado'}`
        ];
        const body = bodyLines.join('\n');
        const photoUrl = rec.id ? toBackendUrl(`/api/attlogs/${rec.id}.jpg`, { thumb: true }) : (rec.foto ? toBackendUrl(rec.foto, { thumb: true }) : '/favicon.png');

        // 1. Si corre en Tauri nativo en Windows
        const tauriNotif = await getTauriNotificationPlugin();
        if (tauriNotif) {
          try {
            let hasPerm = await tauriNotif.isPermissionGranted();
            if (!hasPerm) {
              const perm = await tauriNotif.requestPermission();
              hasPerm = perm === 'granted';
            }
            if (hasPerm) {
              if (typeof window !== 'undefined' && !window.__tauriNotifActionRegistered && typeof tauriNotif.onAction === 'function') {
                window.__tauriNotifActionRegistered = true;
                tauriNotif.onAction((actionData) => {
                  const extra = actionData?.extra || actionData?.notification?.extra || {};
                  const clickedRec = extra.rec;
                  const clickedId = extra.attlog_id || clickedRec?.id;
                  handleAttlogNotificationClick(clickedId, clickedRec);
                });
              }
              tauriNotif.sendNotification({
                title,
                body,
                icon: 'icons/128x128.png',
                extra: { attlog_id: rec.id, rec }
              });
              return;
            }
          } catch (tErr) {}
        }

        // 2. Si corre en Navegador Web / PWA en Windows
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            const sysNotif = new Notification(title, {
              body,
              icon: photoUrl,
              image: photoUrl,
              badge: '/favicon.png',
              tag: `attlog-${rec.id || Date.now()}`,
              renotify: true
            });
            sysNotif.onclick = (e) => {
              if (e && typeof e.preventDefault === 'function') e.preventDefault();
              try { sysNotif.close(); } catch (err) {}
              handleAttlogNotificationClick(rec.id, rec);
            };
          } catch (e) {}
        }
      };

      triggerDesktopNotification();

      // Actualizar modal si está abierto
      handleRealtimeAttlogInPhotoModal(rec);
    });

    if (window.innerWidth < 1024) {
      isSidebarOpenStore.set(false);
    }
  });

  onDestroy(() => {
    closeWebSocketConnection();
    if (globalMarcajeAlertTimer) clearTimeout(globalMarcajeAlertTimer);
    if (globalMarcajeAlertOtherTimer) clearTimeout(globalMarcajeAlertOtherTimer);
  });

  async function handleSaveItem(event) {
    const { id, title, description, category, priority } = event.detail;
    try {
      if (id) {
        await updateExistingItem(id, {
          title,
          description,
          category,
          priority,
        });
        triggerToast("Elemento actualizado", "success");
      } else {
        await addNewItem({ title, description, category, priority });
        triggerToast("Nuevo elemento creado", "success");
      }
      closeModalUI();
      await refreshData();
    } catch (err) {
      triggerToast(err.message || "Error al guardar elemento", "error");
    }
  }

  async function handleSaveInline(event) {
    const item = event.detail;
    try {
      await updateExistingItem(item.id, {
        title: item.title,
        description: item.description,
        category: item.category,
        priority: item.priority,
        completed: item.completed,
      });
      triggerToast("Cambios guardados en línea", "success");
      await refreshData();
    } catch (err) {
      triggerToast(err.message || "Error al guardar cambios", "error");
    }
  }

  async function handleToggle(event) {
    const itemId = event.detail;
    try {
      await toggleItemCompleted(itemId);
      await refreshData();
    } catch (err) {
      triggerToast("Error al cambiar estado", "error");
    }
  }

  function handleDeleteRequest(event) {
    const itemOrId = event.detail;
    const targetItem =
      typeof itemOrId === "object"
        ? itemOrId
        : $itemsStore.find((i) => i.id === itemOrId) || { id: itemOrId };
    openDeleteModalUI(targetItem);
  }

  async function handleConfirmDelete(event) {
    const itemId = event.detail;
    try {
      await removeSingleItem(itemId);
      triggerToast("Elemento eliminado correctamente", "info");
      closeDeleteModalUI();
      await refreshData();
    } catch (err) {
      triggerToast("Error al eliminar elemento", "error");
    }
  }

  function getPublicCorteId(route) {
    const clean = route ? String(route).replace(/^#\/?/, '').replace(/^\//, '').trim() : '';
    const match = clean.match(/reportes\/rrhh\/corte\/([a-zA-Z0-9_-]+)/i);
    return match ? match[1] : null;
  }

  function getPublicLibroId(route) {
    const clean = route ? String(route).replace(/^#\/?/, '').replace(/^\//, '').trim() : '';
    const match = clean.match(/reportes\/cecom\/(?:libro|ibro)\/([a-zA-Z0-9_-]+)/i);
    return match ? match[1] : null;
  }

  function getPublicBingoReporteId(route) {
    const clean = route ? String(route).replace(/^#\/?/, '').replace(/^\//, '').split('?')[0].trim() : '';
    const match = clean.match(/(?:bingo\/reporte|reportes\/bingo(?:\/libro)?)\/([a-zA-Z0-9_-]+)/i);
    return match ? match[1] : null;
  }

  function getPublicMaquinaReporteId(route) {
    const raw = route ? String(route).replace(/^#\/?/, '').replace(/^\//, '').trim() : '';
    const clean = raw.split('?')[0];

    // 1. Prioridad: reportes/maquinas/shared/:uuid
    const sharedMatch = clean.match(/reportes\/maquinas\/shared\/([a-zA-Z0-9_-]+)/i);
    if (sharedMatch) return sharedMatch[1];

    // 2. reportes/maquinas/:uuid (si no es 'vista' ni 'shared')
    const parts = clean.split('/').filter(Boolean);
    if (parts.length >= 3 && parts[0] === 'reportes' && parts[1] === 'maquinas' && parts[2] !== 'vista' && parts[2] !== 'shared') {
      return parts[2];
    }

    // 3. Fallback: parámetro maquinas_reportes en query string
    if (raw.includes('?')) {
      const qs = raw.substring(raw.indexOf('?') + 1);
      const sp = new URLSearchParams(qs);
      const qVal = sp.get('maquinas_reportes') || sp.get('masquinas_reportes') || sp.get('reporte_uuid');
      if (qVal) return qVal;
    }

    return null;
  }

  $: cleanPublicRoute = $currentRouteStore ? String($currentRouteStore).replace(/^#\/?/, '').replace(/^\//, '').trim() : '';
  $: isCortePublicRoute = cleanPublicRoute.startsWith('reportes/rrhh/corte/');
  $: publicCorteId = getPublicCorteId(cleanPublicRoute);
  $: isLibroPublicRoute = cleanPublicRoute.startsWith('reportes/cecom/libro/') || cleanPublicRoute.startsWith('reportes/cecom/ibro/');
  $: publicLibroId = getPublicLibroId(cleanPublicRoute);
  $: isMaquinasPublicRoute = cleanPublicRoute.startsWith('reportes/maquinas');
  $: publicMaquinaReporteId = getPublicMaquinaReporteId(cleanPublicRoute);
  $: isBingoPublicRoute = cleanPublicRoute.startsWith('bingo/reporte/') || cleanPublicRoute.startsWith('reportes/bingo/');
  $: publicBingoLibroId = getPublicBingoReporteId(cleanPublicRoute);

  $: isStandaloneScoreboard = (() => {
    const raw = String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '').split('?')[0];
    return raw.startsWith('herramientas/scoreboard-baccarat');
  })();

  $: standaloneScoreboardParams = (() => {
    if (!isStandaloneScoreboard) return { salaId: null, mesaId: null, modo: null, isMonitor: false };
    const rawWithQuery = String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '');
    const [rawPath, rawQuery] = rawWithQuery.split('?');
    const parts = (rawPath || '').split('/').filter(Boolean);
    const sp = new URLSearchParams(rawQuery || (typeof window !== 'undefined' ? (window.location.search || window.location.hash.split('?')[1] || '') : ''));
    
    const isMonitor = parts.includes('monitor') || sp.get('monitor') === 'true' || sp.get('modo') === 'monitor';
    const meaningfulSegments = parts.slice(2).filter(p => p.toLowerCase() !== 'monitor');

    return { 
      salaId: meaningfulSegments[0] || sp.get('sala') || null, 
      mesaId: meaningfulSegments[1] || sp.get('mesa') || null,
      modo: sp.get('modo') || sp.get('mode') || null,
      isMonitor
    };
  })();
</script>

<svelte:window on:keydown={handleGlobalKeydown} />

{#if isPublicRoute($currentRouteStore)}
  {#if $currentRouteStore === "willinthontech"}
    <!-- Standalone Secret Master Admin Panel (No Login Required) -->
    <MasterAdminView />
  {:else if isCortePublicRoute}
    <!-- Standalone Public Report View (No Sidebar, No Navbar, No Page Title) -->
    <div class="standalone-public-report">
      <CortesCalculosView isPublic={true} corteId={publicCorteId} />
    </div>
  {:else if isLibroPublicRoute}
    <!-- Standalone Public CECOM Daily Book Report View -->
    <div class="standalone-public-report">
      <LibroResumenView isPublic={true} libroId={publicLibroId} />
    </div>
  {:else if isMaquinasPublicRoute}
    <!-- Standalone Public Maquinas Report View -->
    <div class="standalone-public-report">
      <MaquinasReporteView isPublic={true} reporteUuid={publicMaquinaReporteId} />
    </div>
  {:else if isBingoPublicRoute}
    <!-- Standalone Public Bingo Report View (No Sidebar, No Navbar, No Login Required) -->
    <div class="standalone-public-report">
      <OperacionBingoTrabajoView isPublic={true} libroBingoId={publicBingoLibroId} />
    </div>
  {/if}
{:else if $isAuthenticatedStore}
  {#if isStandaloneScoreboard}
    <!-- Standalone Fullscreen Live Casino Scoreboard View (Abre completa, sin barras ni menús) -->
    <div class="standalone-scoreboard-wrapper" style="position: fixed; inset: 0; width: 100vw; width: 100dvw; height: 100vh; height: 100dvh; z-index: 999999; background: transparent; overflow: hidden;">
      <ScoreboardBaccarat 
        salaId={standaloneScoreboardParams.salaId} 
        mesaId={standaloneScoreboardParams.mesaId} 
        modo={standaloneScoreboardParams.modo}
        initialMonitorMode={standaloneScoreboardParams.isMonitor}
        on:close={() => navigateToRoute('herramientas')} 
      />
    </div>
  {:else}
    <!-- Main Application Layout when Authenticated -->
    <div
      class="app-layout {$isSidebarOpenStore
        ? 'sidebar-expanded'
        : 'sidebar-collapsed'}"
      class:bingo-trabajo-mobile-layout={String($currentRouteStore || '').startsWith('bingo/operacion/')}
    >
      <!-- Left Navy Sidebar -->
    <Sidebar
      activeTab={$currentRouteStore}
      isOpen={$isSidebarOpenStore}
      on:closeMobile={() => isSidebarOpenStore.set(false)}
    />

    <!-- Main Wrapper -->
    <div class="main-wrapper">
      <!-- Top Header -->
      <Navbar on:toggleSidebar={() => isSidebarOpenStore.update((v) => !v)} />

      <OfflineBanner />

      <!-- Content Body -->
      <main
        class="content-body"
        class:bingo-trabajo-mobile-body={String($currentRouteStore || '').startsWith('bingo/operacion/')}
        class:corte-view-fluid={String($currentRouteStore || '').startsWith('rrhh/cortes/calculos') || String($currentRouteStore || '').startsWith('maquinas/maquinas/vista') || String($currentRouteStore || '').startsWith('maquinas/vista') || String($currentRouteStore || '').startsWith('erp') || String($currentRouteStore || '').startsWith('administrativo') || String($currentRouteStore || '').startsWith('contabilidad') || String($currentRouteStore || '').startsWith('contable') || String($currentRouteStore || '').startsWith('nomina')}
      >
        <!-- Page Title Header without breadcrumbs -->
        {#if !String($currentRouteStore || '').startsWith('rrhh/cortes/calculos') && $currentRouteStore !== 'cortes/calculos' && !String($currentRouteStore || '').startsWith('cecom/libro/') && !String($currentRouteStore || '').startsWith('libro/') && !String($currentRouteStore || '').startsWith('bingo/operacion/') && !String($currentRouteStore || '').startsWith('maquinas/maquinas/vista') && !String($currentRouteStore || '').startsWith('maquinas/vista') && !String($currentRouteStore || '').startsWith('erp') && !String($currentRouteStore || '').startsWith('administrativo') && !String($currentRouteStore || '').startsWith('contabilidad') && !String($currentRouteStore || '').startsWith('contable') && !String($currentRouteStore || '').startsWith('nomina')}
          {@const currentTitle = getTabTitle($currentRouteStore)}
          {@const isConfM = String(currentTitle || '').toUpperCase().includes('CONF.M:') || String(currentTitle || '').toUpperCase().includes('CONF.M')}
          <div
            class="page-header"
            style="display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;"
          >
            <div>
              <h1 class="page-title" style="margin: 0; {isConfM ? 'color: #ef4444 !important;' : ''}">
                {currentTitle}
              </h1>
            </div>

            <div style="display: flex; align-items: center; gap: 10px;">
              {#if $currentRouteStore === 'rrhh/empleados' || $currentRouteStore === 'empleados'}
                {#if isTauriWindows()}
                  <button
                    on:click={() => (isSyncBiometricosModalOpen = true)}
                    type="button"
                    class="btn-flow"
                    style="padding: 10px 18px; font-weight: 700; font-size: 13.5px; border-radius: 8px; background: #0284c7; color: #fff; box-shadow: 0 4px 6px -1px rgba(2, 132, 199, 0.3); white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; border: none;"
                    title="Auditar y Sincronizar Biométricos y Paneles en red local"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
                    </svg>
                    Sync
                  </button>
                {:else}
                  <button
                    type="button"
                    disabled
                    on:click={() => triggerToast('La sincronización de biométricos requiere la aplicación de escritorio en Windows conectada a la red local de la sala.', 'warning')}
                    class="btn-flow"
                    style="padding: 10px 18px; font-weight: 700; font-size: 13.5px; border-radius: 8px; background: #475569; color: #94a3b8; opacity: 0.65; cursor: not-allowed; white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; border: 1px dashed rgba(148, 163, 184, 0.4);"
                    title="Función deshabilitada: Debe acceder desde la aplicación de escritorio en Windows conectada a la red local de la sala"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
                    </svg>
                    Sync (Solo Windows)
                  </button>
                {/if}
              {/if}

              {#if $currentRouteStore === 'herramientas' || $currentRouteStore === 'otros/herramientas' || $currentRouteStore.startsWith('herramientas/scoreboard-baccarat')}
                <BaccaratSessionButton />
              {/if}

              {#if !isBuiltInTab($currentRouteStore) && !$currentRouteStore.startsWith('herramientas') && $currentRouteStore !== 'otros/herramientas' && $currentRouteStore !== 'bingo/configuracion' && $currentRouteStore !== 'bingo/configuracionbingo' && $currentRouteStore !== 'configuracionbingo' && !String($currentRouteStore || '').startsWith('bingo/operacion/') && $currentRoutePermissionsStore.canAdd}
                {#if $currentRouteStore === 'configuracion/maquinas' || $currentRouteStore === 'maquinas' || $currentRouteStore === 'maquinas/maquinas'}
                  <button
                    on:click={triggerGlobalBatchCreateModal}
                    type="button"
                    class="btn-flow-batch-red"
                    style="padding: 10px 18px; font-weight: 800; font-size: 13.5px; border-radius: 8px; background: #ffffff; color: #ef4444; border: 1.5px solid #ef4444; margin-right: 10px; cursor: pointer; transition: all 0.2s; white-space: nowrap; display: inline-flex; align-items: center; gap: 7px; box-shadow: 0 1px 3px rgba(239, 68, 68, 0.1);"
                    title="Registrar múltiples máquinas simultáneamente separadas por coma"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                    </svg>
                    REGISTRO MASIVO
                  </button>
                {/if}
                <button
                  on:click={openCreateModalUI}
                  type="button"
                  class="btn-flow"
                  style="padding: 10px 18px; font-weight: 700; font-size: 13.5px; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.3); white-space: nowrap;"
                >
                  {getNewRecordButtonLabel($currentRouteStore)}
                </button>
              {/if}
            </div>
          </div>
        {/if}

        <!-- Hash Router Views -->

        {#if !isBuiltInTab($currentRouteStore) && !$currentRoutePermissionsStore.canView}
          <div style="background: #ffffff; border: 1px solid #fecaca; border-radius: 14px; padding: 48px 24px; text-align: center; max-width: 520px; margin: 40px auto; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05);">
            <div style="width: 58px; height: 58px; border-radius: 50%; background: #fee2e2; color: #dc2626; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px auto;">
              <span class="material-icons" style="font-size: 32px;">lock</span>
            </div>
            <h2 style="margin: 0 0 8px 0; font-size: 19px; font-weight: 800; color: #991b1b;">Acceso Restringido</h2>
            <p style="margin: 0 0 22px 0; font-size: 13.5px; color: #64748b; line-height: 1.6;">
              No tienes permiso asignado para visualizar este módulo (<b>{currentTitle}</b>). Si requieres acceso, solicita la asignación del permiso <b>VER</b> al administrador del sistema.
            </p>
            <button
              type="button"
              on:click={() => navigateToRoute('dashboard')}
              class="btn-flow"
              style="padding: 10px 22px; font-size: 13.5px; font-weight: 700; border-radius: 8px; cursor: pointer; border: none;"
            >
              Volver al Inicio
            </button>
          </div>
        {:else if $currentRouteStore === "dashboard"}
          <DashboardView items={$itemsStore} />
        {:else if $currentRouteStore === "analytics"}
          <AnalyticsView items={$itemsStore} />
        {:else if $currentRouteStore === "products"}
          <ProductsView />
        {:else if $currentRouteStore === "companies"}
          <CompaniesView />
        {:else if $currentRouteStore === "invoice"}
          <InvoiceView />
        {:else if $currentRouteStore === "components"}
          <ComponentsView />
        {:else if $currentRouteStore === "vector-maps"}
          <VectorMapsView />
        {:else if $currentRouteStore === "drag"}
          <DragView />
        {:else if $currentRouteStore === "profile"}
          <ProfileView {healthStatus} />
        {:else if $currentRouteStore === "auth"}
          <AuthView />
        {:else if $currentRouteStore === "settings"}
          <SettingsView {healthStatus} />

          <!-- CECOM Module Views -->
        {:else if String($currentRouteStore || '').startsWith('cecom/libro/') || String($currentRouteStore || '').startsWith('libro/') || /^\d+\//.test(String($currentRouteStore || ''))}
          <LibroTrabajoView />
        {:else if $currentRouteStore === "cecom/libro" || $currentRouteStore === "libro" || $currentRouteStore === "libros"}
          <LibroView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "cecom/clientes" || $currentRouteStore === "clientes"}
          <ClientesView />
        {:else if $currentRouteStore === "cecom/llaves" || $currentRouteStore === "llaves"}
          <LlavesView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "cecom/llaves-borradas" || $currentRouteStore === "llaves-borradas"}
          <LlavesBorradasView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "cecom/descargas-video" || $currentRouteStore === "descargas-video"}
          <DescargaVideoView />
        {:else if $currentRouteStore === "cecom/ia-tiempo-real" || $currentRouteStore === "ia-tiempo-real" || $currentRouteStore === "cecom/ia-novedades" || $currentRouteStore === "ia-novedades"}
          <IaTiempoRealView />
        {:else if $currentRouteStore === "cecom/ia-mesas" || $currentRouteStore === "ia-mesas"}
          <CecomIaMesasView />

          <!-- RRHH Module Views -->
        {:else if $currentRouteStore === "rrhh/marcajes" || $currentRouteStore === "marcajes"}
          <MarcajesView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/empleados" || $currentRouteStore === "empleados"}
          <EmpleadosView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/cargos" || $currentRouteStore === "cargos"}
          <CargosView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/asignaciones" || $currentRouteStore === "asignaciones"}
          <CicloDeHorarioView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/areas" || $currentRouteStore === "areas"}
          <AreasView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/departamentos" || $currentRouteStore === "departamentos"}
          <DepartamentosView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/registros" || $currentRouteStore === "registros"}
          <ReportesView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/desincorporados" || $currentRouteStore === "desincorporados"}
          <DesincorporadosView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/carnet" || $currentRouteStore === "carnet"}
          <CarnetView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "configuracion/horarios" || $currentRouteStore === "horarios" || $currentRouteStore === "rrhh/horarios" || $currentRouteStore === "configuracion/plantillas" || $currentRouteStore === "rrhh/plantillas" || $currentRouteStore === "plantillas"}
          <HorariosView />
        {:else if $currentRouteStore === "rrhh/cumpleanos" || $currentRouteStore === "cumpleanos"}
          <CumpleanosView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "rrhh/calendario" || $currentRouteStore === "calendario"}
          <CalendarioView />
        {:else if $currentRouteStore === "rrhh/cortes" || $currentRouteStore === "cortes"}
          <CortesView />
        {:else if $currentRouteStore === "rrhh/cortes/calculos" || $currentRouteStore === "cortes/calculos" || String($currentRouteStore || '').startsWith("rrhh/cortes/calculos")}
          <CortesCalculosView />

          <!-- MAQUINAS Module Views -->
        {:else if String($currentRouteStore || '').startsWith("maquinas/maquinas/vista") || String($currentRouteStore || '').startsWith("maquinas/vista")}
          <MaquinasReporteView isPublic={false} />
        {:else if $currentRouteStore === "configuracion/maquinas" || $currentRouteStore === "maquinas" || $currentRouteStore === "maquinas/maquinas"}
          <MaquinasView />
        {:else if $currentRouteStore === "configuracion/estados" || $currentRouteStore === "estados"}
          <EstadosView />
        {:else if $currentRouteStore === "configuracion/sociedades" || $currentRouteStore === "sociedades"}
          <SociedadesView />
        {:else if $currentRouteStore === "configuracion/valores" || $currentRouteStore === "valores"}
          <ValoresView />
        {:else if $currentRouteStore === "configuracion/juegos-maquinas" || $currentRouteStore === "maquinas/juegos" || $currentRouteStore === "juegos-maquinas"}
          <MaquinasJuegosView />
        {:else if $currentRouteStore === "configuracion/marcas" || $currentRouteStore === "marcas"}
          <MarcasView />
        {:else if $currentRouteStore === "configuracion/modelos" || $currentRouteStore === "modelos"}
          <ModelosView />
        {:else if $currentRouteStore === "configuracion/tipos" || $currentRouteStore === "tipos"}
          <TiposView />
        {:else if $currentRouteStore === "configuracion/modos" || $currentRouteStore === "modos"}
          <ModosView />
        {:else if $currentRouteStore === "configuracion/legal" || $currentRouteStore === "legal"}
          <LegalView />
        {:else if $currentRouteStore === "configuracion/excepciones" || $currentRouteStore === "excepciones"}
          <ExcepcionesConfigView />
        {:else if $currentRouteStore === "configuracion/fechas-patrias" || $currentRouteStore === "fechas-patrias"}
          <FechasPatriasConfigView />
        {:else if $currentRouteStore === "configuracion/tipo-clientes" || $currentRouteStore === "tipo-clientes"}
          <TipoClientesView />
        {:else if $currentRouteStore === "configuracion/metodos-pago" || $currentRouteStore === "metodos-pago"}
          <MetodosPagoView />
        {:else if $currentRouteStore === "configuracion/tipo-incidencias" || $currentRouteStore === "tipo-incidencias" || $currentRouteStore === "cecom/tipo-incidencias"}
          <TipoIncidenciasView />
        {:else if $currentRouteStore === "configuracion/rangos" || $currentRouteStore === "rangos" || $currentRouteStore === "cecom/rangos" || $currentRouteStore === "maquinas/rangos"}
          <RangosView />

          <!-- MESAS EN VIVO Module Views -->
        {:else if $currentRouteStore === "mesas-en-vivo/mesas" || $currentRouteStore === "mesas"}
          <MesasView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore === "configuracion/juegos" || $currentRouteStore === "mesas-en-vivo/juegos" || $currentRouteStore === "mesas/juegos"}
          <MesasJuegosView />
        {:else if $currentRouteStore === "mesas-en-vivo/mesas-borradas"}
          <MesasBorradasView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />

          <!-- ESTADISTICA Module Views -->
        {:else if $currentRouteStore === "estadistica/contadores" || $currentRouteStore === "contadores"}
          <ContadoresView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {:else if $currentRouteStore.startsWith("herramientas/scoreboard-baccarat") || $currentRouteStore.startsWith("/herramientas/scoreboard-baccarat")}
          {@const cleanRoute = $currentRouteStore.replace(/^#\/?/, '').replace(/^\//, '').split('?')[0]}
          {@const parts = cleanRoute.split('/').filter(Boolean)}
          {@const routeSalaId = parts[2] || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search || window.location.hash.split('?')[1] || '').get('sala') : null)}
          {#if routeSalaId}
            <BaccaratMesasView salaId={routeSalaId} />
          {:else}
            <HerramientasView />
          {/if}
        {:else if $currentRouteStore === "herramientas" || $currentRouteStore === "otros/herramientas" || $currentRouteStore === "/herramientas"}
          <HerramientasView />
        {:else if String($currentRouteStore || '').startsWith("erp/administrativo") || String($currentRouteStore || '').startsWith("/erp/administrativo") || String($currentRouteStore || '').startsWith("administrativo") || String($currentRouteStore || '').startsWith("/administrativo")}
          <AdministrativoView />
        {:else if String($currentRouteStore || '').startsWith("erp/contab") || String($currentRouteStore || '').startsWith("/erp/contab") || String($currentRouteStore || '').startsWith("contabilidad") || String($currentRouteStore || '').startsWith("/contabilidad") || String($currentRouteStore || '').startsWith("contable") || String($currentRouteStore || '').startsWith("/contable")}
          <ContabilidadView />
        {:else if String($currentRouteStore || '').startsWith("erp/nomina") || String($currentRouteStore || '').startsWith("/erp/nomina") || String($currentRouteStore || '').startsWith("nomina") || String($currentRouteStore || '').startsWith("/nomina")}
          <NominaView />
        {:else if String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "erp"}
          <AdministrativoView />

          <!-- BINGO Module Views -->
        {:else if String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "bingo/configuracion" || String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "bingo/configuracionbingo" || String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "configuracionbingo"}
          <ConfiguracionBingoView />
        {:else if String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '').startsWith("bingo/operacion/")}
          <OperacionBingoTrabajoView />
        {:else if String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "bingo/operacion" || String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "bingo/operacionbingo" || String($currentRouteStore || '').replace(/^#\/?/, '').replace(/^\//, '') === "operacionbingo"}
          <OperacionBingoView />
        {:else}
          <!-- Generic Fallback DataTableView -->
          <DataTableView
            items={$itemsStore}
            on:toggle={handleToggle}
            on:edit={(e) => openEditModalUI(e.detail)}
            on:delete={handleDeleteRequest}
            on:openModal={openCreateModalUI}
            on:saveInline={handleSaveInline}
          />
        {/if}
      </main>
    </div>

    <!-- Reusable Non-Overflowing Item Modal -->
    <ItemModal
      isOpen={$isModalOpenStore}
      editItem={$editingItemStore}
      on:save={handleSaveItem}
      on:close={closeModalUI}
    />

    <!-- Styled Delete Confirmation Modal -->
    <DeleteModal
      isOpen={$isDeleteModalOpenStore}
      item={$itemToDeleteStore}
      on:confirm={handleConfirmDelete}
      on:close={closeDeleteModalUI}
    />
  </div>
  {/if}
{:else}
  <!-- Centered Standalone Login Screen when Unauthenticated -->
  <div
    style="min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #0f172a, #1e1b4b); padding: 24px;"
  >
    <div style="width: 100%; max-width: 520px;">
      <AuthView />
    </div>
  </div>
{/if}

<!-- Toast Notification -->
<Toast
  message={$toastMessageStore}
  type={$toastTypeStore}
  visible={$toastVisibleStore}
/>

<!-- Alerta flotante superior única: Último Marcaje (Entrada, Salida o Puerta / Otros) -->
{#if globalMarcajeAlert && $isAuthenticatedStore && !isHerramientasRoute($currentRouteStore)}
  <div class="global-marcaje-alert-toast-container">
    <div
      class="global-marcaje-alert-card"
      class:global-marcaje-alert-card-checkin={(globalMarcajeAlert.attendancestatus || '').toLowerCase() === "checkin"}
      class:global-marcaje-alert-card-checkout={(globalMarcajeAlert.attendancestatus || '').toLowerCase() === "checkout"}
      class:global-marcaje-alert-card-undefined={(globalMarcajeAlert.attendancestatus || '').toLowerCase() !== "checkin" && (globalMarcajeAlert.attendancestatus || '').toLowerCase() !== "checkout"}
      on:click={() => openAttlogModalFromAlert(globalMarcajeAlert)}
      role="button"
      tabindex="0"
      style="cursor: pointer;"
    >
      <!-- Botón para cerrar la alerta -->
      <button
        type="button"
        class="global-marcaje-close-btn"
        on:click|stopPropagation={() => {
          if (globalMarcajeAlertTimer) clearTimeout(globalMarcajeAlertTimer);
          globalMarcajeAlert = null;
        }}
        title="Cerrar notificación"
        aria-label="Cerrar notificación"
      >
        ✕
      </button>

      <div
        class="global-marcaje-avatar-ring"
        class:global-marcaje-avatar-ring-checkin={(globalMarcajeAlert.attendancestatus || '').toLowerCase() === "checkin"}
        class:global-marcaje-avatar-ring-checkout={(globalMarcajeAlert.attendancestatus || '').toLowerCase() === "checkout"}
        class:global-marcaje-avatar-ring-undefined={(globalMarcajeAlert.attendancestatus || '').toLowerCase() !== "checkin" && (globalMarcajeAlert.attendancestatus || '').toLowerCase() !== "checkout"}
      >
        <img
          src={globalMarcajeAlert.photo}
          alt="Marcaje"
          class="global-marcaje-avatar-img"
          on:error={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.triedEmp && globalMarcajeAlert.empPhoto && img.src !== globalMarcajeAlert.empPhoto && !img.src.endsWith(globalMarcajeAlert.empPhoto)) {
              img.dataset.triedEmp = "true";
              img.src = globalMarcajeAlert.empPhoto;
            } else {
              img.style.display = "none";
              if (img.nextElementSibling) img.nextElementSibling.style.display = "flex";
            }
          }}
        />
        <div class="global-marcaje-avatar-fallback">
          {getInitials(globalMarcajeAlert.nombre, globalMarcajeAlert.cedula)}
        </div>
      </div>
      <div class="global-marcaje-alert-content">
        <div class="global-marcaje-alert-header" style="display: flex; align-items: center; gap: 6px;">
          {#if globalMarcajeAlert.isSync}
            <span
              style="background: #2563eb; color: #ffffff; padding: 2px 7px; border-radius: 5px; font-size: 10px; font-weight: 900; letter-spacing: 0.8px; box-shadow: 0 2px 5px rgba(37,99,235,0.3); display: inline-flex; align-items: center; gap: 3px;"
              title="Registro sincronizado fuera de tiempo real"
            >
              SYNC
            </span>
          {/if}
          {#if (globalMarcajeAlert.attendancestatus || '').toLowerCase() === "checkin"}
            <span class="global-marcaje-pulse-dot-checkin"></span>
            <span class="global-marcaje-alert-tag-checkin">Entrada</span>
          {:else if (globalMarcajeAlert.attendancestatus || '').toLowerCase() === "checkout"}
            <span class="global-marcaje-pulse-dot-checkout"></span>
            <span class="global-marcaje-alert-tag-checkout">Salida</span>
          {:else}
            <span class="global-marcaje-pulse-dot-undefined"></span>
            <span class="global-marcaje-alert-tag-undefined">Puerta / Otros</span>
          {/if}
        </div>
        <div class="global-marcaje-alert-name">{globalMarcajeAlert.nombre}</div>
        {#if globalMarcajeAlert.sala}
          <div class="global-marcaje-alert-meta"><span>📍 {globalMarcajeAlert.sala}</span></div>
        {/if}
        {#if globalMarcajeAlert.cargo}
          <div class="global-marcaje-alert-meta"><span>💼 {globalMarcajeAlert.cargo}</span></div>
        {/if}
        <div class="global-marcaje-alert-meta"><span>🕒 {globalMarcajeAlert.time}</span></div>
        <div class="global-marcaje-alert-meta"><span>📟 {globalMarcajeAlert.dispositivo}</span></div>
        <div class="global-marcaje-alert-meta" style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 4px;">
          <button
            type="button"
            on:click|stopPropagation={() => openAttlogModalFromAlert(globalMarcajeAlert)}
            style="background: transparent; border: none; padding: 0; margin: 0; font-family: monospace; font-size: 11.5px; font-weight: 800; color: #2563eb; text-decoration: underline; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;"
            title="Abrir modal con la lista global de marcajes"
          >
            #{globalMarcajeAlert.id}
          </button>
          {#if globalMarcajeAlert.currentverifymode}
            {@const vMode = formatVerifyMode(globalMarcajeAlert.currentverifymode)}
            {#if vMode}
              <span
                style="display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 800; background: {vMode.bg}; color: {vMode.color}; border: 1px solid {vMode.border}; box-shadow: 0 1px 2px rgba(0,0,0,0.04);"
                title="Método de verificación: {globalMarcajeAlert.currentverifymode}"
              >
                <span>{vMode.icon}</span>
                <span>{vMode.label}</span>
              </span>
            {/if}
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<!-- Modal Global Unificado de Fotografías y Fichas -->
<GlobalPhotoModal />

<!-- Modal Informativo de Actualización de Versión Multiplataforma (Únicamente en /dashboard) -->
{#if isDashboardRoute($currentRouteStore)}
  <VersionUpdateModal />
{/if}

<!-- Modal de Auditoría y Sincronización de Biométricos -->
{#if $isAuthenticatedStore}
  <SyncBiometricosModal bind:isOpen={isSyncBiometricosModalOpen} {assignedSalaIds} />
{/if}

<style>
  :global(*::-webkit-scrollbar) {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
  :global(*) {
    -ms-overflow-style: none !important;
    scrollbar-width: none !important;
  }
  /* Toast 1 — checkIn / checkOut: slides in from the right, top-right corner */
  .global-marcaje-alert-toast-container {
    position: fixed;
    top: 75px;
    right: 24px;
    z-index: 10000000;
    pointer-events: none;
    animation: globalMarcajeSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  }

  /* Toast 2 — undefined / other: slides up from the bottom-right corner */
  .global-marcaje-alert-other-toast-container {
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 10000000;
    pointer-events: none;
    animation: globalMarcajeSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes globalMarcajeSlideUp {
    from {
      transform: translateY(80%) scale(0.9);
      opacity: 0;
    }
    to {
      transform: translateY(0) scale(1);
      opacity: 1;
    }
  }
  @keyframes globalMarcajeSlideIn {
    from {
      transform: translateX(120%) scale(0.9);
      opacity: 0;
    }
    to {
      transform: translateX(0) scale(1);
      opacity: 1;
    }
  }
  .global-marcaje-alert-card {
    position: relative;
    background: linear-gradient(135deg, #ffffff, #ffffff);
    border-radius: 14px;
    padding: 12px 30px 12px 18px;
    display: flex;
    align-items: center;
    gap: 14px;
    max-width: 380px;
    backdrop-filter: blur(8px);
    pointer-events: auto;
  }
  .global-marcaje-close-btn {
    position: absolute;
    top: 7px;
    right: 7px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #64748b;
    font-size: 11px;
    font-weight: 800;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    z-index: 10;
    padding: 0;
    transition: all 0.15s ease;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  .global-marcaje-close-btn:hover {
    background: #fee2e2;
    color: #dc2626;
    border-color: #fca5a5;
    transform: scale(1.1);
  }
  .global-marcaje-alert-card-undefined {
    border: 1.5px solid #f97316;
  }
  .global-marcaje-alert-card-checkin {
    border: 1.5px solid #22c55e;
  }
  .global-marcaje-alert-card-checkout {
    border: 1.5px solid #c94145;
  }

  .global-marcaje-avatar-ring {
    position: relative;
    width: 100px;
    height: 100px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    /*box-shadow: 0 0 10px rgba(34, 197, 94, 0.4);*/
  }

  .global-marcaje-avatar-ring-undefined {
    border: 2px solid #f97316;
    background: #ea580c;
  }
  .global-marcaje-avatar-ring-checkin {
    border: 2px solid #22c55e;
    background: #22c55e;
  }
  .global-marcaje-avatar-ring-checkout {
    border: 2px solid #c94145;
    background: #c94145;
  }

  .global-marcaje-avatar-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .global-marcaje-avatar-fallback {
    display: none;
    width: 100%;
    height: 100%;
    background: #16a34a;
    color: #ffffff;
    font-weight: 800;
    align-items: center;
    justify-content: center;
    font-size: 14px;
  }
  .global-marcaje-alert-content {
    flex: 1;
    min-width: 0;
  }
  .global-marcaje-alert-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 2px;
  }
  @keyframes globalMarcajePulse {
    from {
      transform: scale(0.8);
      opacity: 0.7;
    }
    to {
      transform: scale(1.3);
      opacity: 1;
    }
  }
  .global-marcaje-alert-tag-undefined {
    font-size: 10.5px;
    font-weight: 800;
    color: #ea580c;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .global-marcaje-alert-tag-checkin {
    font-size: 10.5px;
    font-weight: 800;
    color: #22c55e;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .global-marcaje-alert-tag-checkout {
    font-size: 10.5px;
    font-weight: 800;
    color: #c94145;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .global-marcaje-pulse-dot-undefined {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #f97316;
    box-shadow: 0 0 8px #f97316;
    animation: globalMarcajePulse 1s infinite alternate;
  }
  .global-marcaje-pulse-dot-checkin {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #22c55e;
    box-shadow: 0 0 8px #22c55e;
    animation: globalMarcajePulse 1s infinite alternate;
  }
  .global-marcaje-pulse-dot-checkout {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #c94145;
    box-shadow: 0 0 8px #c94145;
    animation: globalMarcajePulse 1s infinite alternate;
  }
  .global-marcaje-alert-name {
    font-size: 14px;
    font-weight: 800;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .global-marcaje-alert-meta {
    font-size: 11.5px;
    font-weight: 600;
    color: #475569;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 2px;
  }
  /* ───────────────────────────────────────────────────────────
     Toast 2 — Dedicated styles (brownish/gray palette)
     Completely separate from Toast 1 green/red classes
  ─────────────────────────────────────────────────────────── */
  .toast2-card {
    background: linear-gradient(135deg, #ffffff, #fdfaf7);
    border: 1.5px solid #92756b;
    border-radius: 14px;
    padding: 12px 18px;
    display: flex;
    align-items: center;
    gap: 14px;
    max-width: 380px;
    backdrop-filter: blur(8px);
    pointer-events: auto;
    box-shadow: 0 4px 16px rgba(92, 75, 60, 0.15);
  }
  .toast2-avatar-ring {
    position: relative;
    width: 100px;
    height: 100px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid #92756b;
    background: #92756b;
  }
  .toast2-avatar-fallback {
    display: none;
    width: 100%;
    height: 100%;
    background: #92756b;
    color: #ffffff;
    font-weight: 800;
    align-items: center;
    justify-content: center;
    font-size: 14px;
  }
  .toast2-pulse-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #92756b;
    box-shadow: 0 0 8px #92756b;
    animation: globalMarcajePulse 1s infinite alternate;
  }
  .toast2-tag {
    font-size: 10.5px;
    font-weight: 800;
    color: #92756b;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .standalone-public-report {
    min-height: 100vh;
    width: 100%;
    background: #f8fafc;
    padding: 16px 20px;
    box-sizing: border-box;
  }
</style>
