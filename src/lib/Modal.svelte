<script lang="ts">
  import type { Snippet } from "svelte";
  import { t } from "./i18n.svelte";
  import Icon from "./Icon.svelte";

  let { title, width = 560, onclose, children, footer }: { title: string; width?: number; onclose: () => void; children: Snippet; footer?: Snippet } = $props();
  let el: HTMLDivElement | undefined = $state();

  /** Escape cierra solo la ventana de más arriba. */
  function onKey(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    const all = document.querySelectorAll(".modal-backdrop");
    if (all[all.length - 1] === el) onclose();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="backdrop modal-backdrop" bind:this={el} role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={title} style="width: min({width}px, 100%)">
    <header>
      <h2>{title}</h2>
      <button class="icon-btn" onclick={onclose} title={t("common.close")}><Icon name="x" size={18} /></button>
    </header>
    <div class="body">{@render children()}</div>
    {#if footer}<footer>{@render footer()}</footer>{/if}
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    display: grid;
    place-items: center;
    z-index: 300;
    padding: 24px;
  }
  .modal {
    max-height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 14px;
    box-shadow: var(--shadow);
    animation: pop 0.15s ease-out;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px 6px 24px;
  }
  h2 {
    font-size: 19px;
  }
  .body {
    padding: 10px 24px 18px;
    overflow-y: auto;
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 12px 24px 20px;
  }
  footer :global(.btn) {
    padding: 9px 18px;
    border-radius: 20px;
    font-weight: 600;
    font-size: 13.5px;
    background: var(--hover);
  }
  footer :global(.btn.primary) {
    background: var(--play-bg);
    color: var(--play-fg);
  }
  footer :global(.btn:disabled) {
    opacity: 0.5;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.97);
    }
  }
</style>
