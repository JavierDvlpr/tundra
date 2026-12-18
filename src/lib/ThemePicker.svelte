<script lang="ts">
  import { THEMES, themes, type Theme } from "./themes.svelte";
  import { LANGS, i18n, t, type Key } from "./i18n.svelte";
  import Icon from "./Icon.svelte";

  let open = $state(false);
  let el = $state<HTMLDivElement>();
  const auto = $derived(THEMES.find((t) => t.id === (themes.systemDark ? "hielo-noche" : "hielo"))!);
</script>

<svelte:window onpointerdown={(e) => { if (open && el && !el.contains(e.target as Node)) open = false; }} />

{#snippet tile(id: string, name: string, th: Theme)}
  <button class="tile" class:on={themes.choice === id} onclick={() => themes.set(id)} title={name}>
    <div class="pre" style:background={th.bg}>
      <div class="side" style:background={th.surface}></div>
      <div class="body" style:background={th.surface}>
        <i style:background={th.text}></i>
        <i style:background={th.text2} style:width="60%"></i>
        <b style:background={th.playBg}></b>
        <span style:background="linear-gradient(90deg, {th.wave[0]}, {th.wave[1]}, {th.wave[2]})"></span>
      </div>
    </div>
    <span class="nm">{name}</span>
  </button>
{/snippet}

<div class="wrap" bind:this={el}>
  <button class="icon-btn" class:on={open} onclick={() => (open = !open)} title={t("look.title")}><Icon name="palette" size={16} /></button>
  {#if open}
    <div class="pop">
      <h3>{t("look.language")}</h3>
      <div class="langs">
        {#each LANGS as l (l.id)}
          <button class:on={i18n.lang === l.id} onclick={() => i18n.set(l.id)}>{l.name}</button>
        {/each}
      </div>
      <h3>{t("look.theme")}</h3>
      <div class="grid">
        {@render tile("auto", t("theme.auto"), auto)}
        {#each THEMES as th (th.id)}
          {@render tile(th.id, t(`theme.${th.id}` as Key), th)}
        {/each}
      </div>
      <p class="hint">{t("look.autoHint")}</p>
    </div>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
  }
  .pop {
    position: absolute;
    left: -8px;
    bottom: 40px;
    width: 400px;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: var(--shadow);
    padding: 14px;
    z-index: 60;
  }
  h3 {
    font-size: 15px;
    margin-bottom: 10px;
  }
  .langs {
    display: flex;
    gap: 6px;
    margin-bottom: 16px;
  }
  .langs button {
    padding: 6px 14px;
    border-radius: 16px;
    background: var(--hover);
    font-size: 13px;
  }
  .langs button.on {
    background: var(--accent);
    color: var(--surface);
    font-weight: 600;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .tile {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 4px;
    border-radius: 8px;
    border: 2px solid transparent;
  }
  .tile:hover {
    background: var(--hover);
  }
  .tile.on {
    border-color: var(--accent);
  }
  .pre {
    height: 52px;
    border-radius: 5px;
    padding: 4px;
    display: flex;
    gap: 3px;
    border: 1px solid rgba(128, 128, 128, 0.25);
  }
  .side {
    width: 22%;
    border-radius: 3px;
  }
  .body {
    flex: 1;
    border-radius: 3px;
    padding: 5px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    position: relative;
  }
  .body i {
    display: block;
    height: 3px;
    width: 80%;
    border-radius: 2px;
    opacity: 0.85;
  }
  .body b {
    position: absolute;
    right: 5px;
    bottom: 5px;
    width: 11px;
    height: 11px;
    border-radius: 50%;
  }
  .body span {
    position: absolute;
    left: 5px;
    bottom: 8px;
    width: 55%;
    height: 4px;
    border-radius: 2px;
  }
  .nm {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-2);
    text-align: center;
  }
  .tile.on .nm {
    color: var(--text);
  }
  .hint {
    font-size: 11.5px;
    color: var(--muted);
    margin: 10px 2px 0;
    line-height: 1.5;
  }
</style>
