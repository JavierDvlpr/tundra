<script lang="ts">
  import { t } from "./i18n.svelte";
  import { sleep } from "./sleep.svelte";
  import { player } from "./player.svelte";
  import Icon from "./Icon.svelte";

  let open = $state(false);
  const label = $derived(
    !sleep.mode
      ? ""
      : sleep.mode.kind === "min"
        ? `${Math.floor(sleep.left / 60)}:${String(sleep.left % 60).padStart(2, "0")}`
        : sleep.mode.kind === "track"
          ? t("sleep.trackShort")
          : t("sleep.albumShort"),
  );
  function pick(m: number | "track" | "album") {
    sleep.set(m);
    open = false;
  }
</script>

<svelte:window onclick={() => (open = false)} />

<div class="wrap">
  <button class="icon-btn" class:on={!!sleep.mode} onclick={(e) => { e.stopPropagation(); open = !open; }} title={t("sleep.title")}>
    <Icon name="moon" size={18} />
    {#if label}<span class="badge">{label}</span>{/if}
  </button>
  {#if open}
    <div class="menu" role="menu" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
      <p class="h">{t("sleep.title")}</p>
      {#each [15, 30, 45, 60, 90] as m (m)}
        <button onclick={() => pick(m)}>{t("sleep.minutes", { n: m })}</button>
      {/each}
      <button onclick={() => pick("track")} disabled={!player.current}>{t("sleep.track")}</button>
      <button onclick={() => pick("album")} disabled={!player.current}>{t("sleep.album")}</button>
      {#if sleep.mode}
        <div class="sep"></div>
        <button class="off" onclick={() => { sleep.cancel(); open = false; }}>{t("sleep.cancel")}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
  }
  .icon-btn {
    position: relative;
  }
  .badge {
    position: absolute;
    bottom: -6px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 9.5px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: var(--accent);
  }
  .menu {
    position: absolute;
    bottom: calc(100% + 14px);
    right: -40px;
    width: 210px;
    background: var(--surface-3, var(--surface-2));
    border-radius: 8px;
    box-shadow: var(--shadow);
    padding: 6px;
    z-index: 60;
    display: flex;
    flex-direction: column;
  }
  .h {
    margin: 4px 10px 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .menu button {
    text-align: left;
    padding: 8px 10px;
    border-radius: 4px;
    font-size: 13.5px;
  }
  .menu button:hover:not(:disabled) {
    background: var(--hover);
  }
  .menu button:disabled {
    opacity: 0.4;
  }
  .sep {
    height: 1px;
    background: var(--line);
    margin: 4px 6px;
  }
  .off {
    color: var(--accent);
  }
</style>
