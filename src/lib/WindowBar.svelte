<script lang="ts">
  import { onMount } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { DEMO } from "./demo";
  import { t } from "./i18n.svelte";
  import Icon from "./Icon.svelte";

  // Barra de título propia: la ventana no tiene la de Windows (decorations: false).
  let maximized = $state(false);
  let fullscreen = $state(false);
  const win = DEMO ? null : getCurrentWindow();

  async function sync() {
    if (!win) return;
    maximized = await win.isMaximized().catch(() => false);
    fullscreen = await win.isFullscreen().catch(() => false);
  }

  onMount(() => {
    sync();
    const off = win?.onResized(sync);
    return () => void off?.then((f) => f());
  });

  const minimize = () => win?.minimize();
  const toggle = () => win?.toggleMaximize();
  const close = () => win?.close();
</script>

{#if !fullscreen}
  <div class="winbar" data-tauri-drag-region>
    <div class="brand" data-tauri-drag-region><Icon name="logo" size={14} /><span data-tauri-drag-region>Tundra</span></div>
    <div class="ctrls">
      <button onclick={minimize} title={t("win.minimize")} aria-label={t("win.minimize")}>
        <svg viewBox="0 0 10 10"><path d="M0 5.5h10" /></svg>
      </button>
      <button onclick={toggle} title={maximized ? t("win.restore") : t("win.maximize")} aria-label={maximized ? t("win.restore") : t("win.maximize")}>
        {#if maximized}
          <svg viewBox="0 0 10 10"><path d="M2.5 2.5V.5h7v7h-2" /><rect x=".5" y="2.5" width="7" height="7" rx="1" /></svg>
        {:else}
          <svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1.5" /></svg>
        {/if}
      </button>
      <button class="close" onclick={close} title={t("win.close")} aria-label={t("win.close")}>
        <svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9" /></svg>
      </button>
    </div>
  </div>
{/if}

<style>
  .winbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: var(--winbar-h);
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--text-2);
    user-select: none;
    -webkit-user-select: none;
  }
  :global(body:has(.np, .big)) .winbar {
    color: rgba(255, 255, 255, 0.8);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 7px;
    padding-left: 14px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    opacity: 0.75;
  }
  .ctrls {
    display: flex;
    height: 100%;
  }
  button {
    width: 46px;
    height: 100%;
    display: grid;
    place-items: center;
    color: inherit;
    background: transparent;
    border: 0;
    border-radius: 0;
    transition: background-color 0.12s, color 0.12s;
  }
  button:hover {
    background: color-mix(in srgb, currentColor 14%, transparent);
    color: var(--text);
  }
  :global(body:has(.np, .big)) button:hover {
    color: #fff;
  }
  button.close:hover {
    background: #c42b1c;
    color: #fff;
  }
  button:active {
    opacity: 0.8;
  }
  svg {
    width: 10px;
    height: 10px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1;
    shape-rendering: geometricPrecision;
  }
</style>
