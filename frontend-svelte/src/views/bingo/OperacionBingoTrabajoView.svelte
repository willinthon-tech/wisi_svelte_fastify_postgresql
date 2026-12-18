<script>
  import { onMount, onDestroy } from 'svelte';
  import { currentRouteStore, navigateToRoute } from '../../controllers/router.store.js';
  import { toBackendUrl } from '../../config/api.config.js';

  export let libroBingoId = null;

  let libro = null;
  let isLoading = true;
  let loadError = null;
  let unsubRoute = null;

  function formatDateDisplay(val) {
    if (!val) return '-';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      const [y, m, d] = str.slice(0, 10).split('-');
      return `${d}/${m}/${y}`;
    }
    return str;
  }

  async function loadLibroBingo(id) {
    if (!id) return;
    isLoading = true;
    loadError = null;
    try {
      const res = await fetch(toBackendUrl(`/api/master/libros-bingo/${id}`));
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'No se pudo cargar el libro de bingo');
      }
      libro = json.data;
    } catch (err) {
      loadError = err.message || 'Error cargando libro de bingo';
      libro = null;
    } finally {
      isLoading = false;
    }
  }

  function parseRoute(routeStr) {
    if (!routeStr) return;
    const clean = String(routeStr).replace(/^#\/?/, '').replace(/^\//, '').split('?')[0].trim();
    const parts = clean.split('/').filter(Boolean);
    if (parts[0] === 'bingo' && parts[1] === 'operacion' && parts[2]) {
      if (parts[2] !== libroBingoId) {
        libroBingoId = parts[2];
        loadLibroBingo(libroBingoId);
      }
    }
  }

  onMount(() => {
    unsubRoute = currentRouteStore.subscribe((r) => parseRoute(r));
    if (libroBingoId && !libro) {
      loadLibroBingo(libroBingoId);
    }
  });

  onDestroy(() => {
    if (unsubRoute) unsubRoute();
  });
</script>

<div class="bingo-work-container">
  <div class="bingo-work-header">
    <div class="bingo-work-header-left">
      <button
        type="button"
        class="btn-back"
        on:click={() => navigateToRoute('bingo/operacion')}
      >
        ← Volver a Operacion
      </button>

      {#if libro}
        <div class="bingo-work-meta">
          <h1>Operacion</h1>
          <div class="bingo-work-badges">
            <span class="badge-id">#{String(libro.uuid || libro.id || '').slice(0, 8)}</span>
            <span class="badge-date">{formatDateDisplay(libro.descripcion)}</span>
            {#if libro.sala_nombre}
              <span class="badge-sala">{libro.sala_nombre}</span>
            {/if}
          </div>
        </div>
      {:else}
        <div class="bingo-work-meta">
          <h1>Operacion</h1>
        </div>
      {/if}
    </div>
  </div>

  {#if isLoading}
    <div class="bingo-work-card">
      <p style="margin: 0; color: #64748b; font-size: 14px;">Cargando libro de bingo...</p>
    </div>
  {:else if loadError}
    <div class="bingo-work-card error">
      <p style="margin: 0; color: #b91c1c; font-weight: 700;">{loadError}</p>
    </div>
  {:else if libro}
    <div class="bingo-work-card">
      <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 800; color: #0f172a;">
        Jornada de Bingo lista para trabajar
      </h3>
      <p style="margin: 0; font-size: 13.5px; color: #64748b;">
        Libro <b>#{String(libro.uuid).slice(0, 8)}</b> — Fecha: <b>{formatDateDisplay(libro.descripcion)}</b> — Sala: <b>{libro.sala_nombre || 'Sin sala'}</b>.
      </p>
    </div>
  {/if}
</div>

<style>
  .bingo-work-container {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .bingo-work-header {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 16px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  }

  .bingo-work-header-left {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .btn-back {
    padding: 8px 14px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #0f172a;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .btn-back:hover {
    background: #f1f5f9;
  }

  .bingo-work-meta h1 {
    margin: 0 0 4px 0;
    font-size: 19px;
    font-weight: 800;
    color: #0f172a;
  }

  .bingo-work-badges {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .badge-id {
    font-family: monospace;
    font-size: 12px;
    font-weight: 800;
    padding: 3px 8px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #334155;
  }

  .badge-date {
    font-size: 12.5px;
    font-weight: 800;
    padding: 3px 10px;
    border-radius: 6px;
    background: #eff6ff;
    color: #1d4ed8;
  }

  .badge-sala {
    font-size: 12.5px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 6px;
    background: #ecfdf5;
    color: #047857;
  }

  .bingo-work-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 24px;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  }

  .bingo-work-card.error {
    border-color: #fecaca;
    background: #fef2f2;
  }
</style>

