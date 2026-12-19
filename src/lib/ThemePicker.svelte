<script lang="ts">
  import { THEMES, themes, type Theme } from "./themes.svelte";
  import { t, type Key } from "./i18n.svelte";
  import { prefs } from "./prefs.svelte";
  import { nav } from "./nav.svelte";
  import { local as l } from "./locale";
  import Toggle from "./controls/Toggle.svelte";
  let filter = $state<"all" | "dark" | "light">("all");
  const auto = $derived(THEMES.find((t) => t.id === (themes.systemDark ? "hielo-noche" : "hielo"))!);
</script>


{#snippet tile(id: string, name: string, th: Theme)}
  <button class="tile" data-theme={id} aria-pressed={themes.chosen === id} class:on={themes.chosen === id} onclick={() => themes.set(id)} title={name}>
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

<div class="view appearance">
  <header>
    <h1 style="margin-right:auto" class="view-title">{t("look.title")}</h1>
    <button class="btn studio" onclick={()=>nav.go({name:"studio"})}>{l("Estudio de temas","Theme studio")} ↗</button>
    <button class="btn" onclick={() => {themes.reset(); prefs.dynamicColors = false; filter = "all";}}>{t("look.reset")}</button>
  </header>
  <div class="controls">
    <div>{t("settings.dynamic")}<Toggle checked={prefs.dynamicColors} label={t("settings.dynamic")} onchange={v => prefs.dynamicColors = v}/></div>
    <div>{t("look.compact")}<Toggle checked={themes.compact} label={t("look.compact")} onchange={v => themes.layout(v,themes.radius)}/></div>
    <label>{t("look.radius")} <input type="range" min="0" max="20" step="2" value={themes.radius} oninput={e => themes.layout(themes.compact,e.currentTarget.valueAsNumber)}/> {themes.radius}px</label>
  </div>
  <header>
    <h2>{t("look.theme")}</h2>
    <nav>
      {#each ["all","light","dark"] as mode}
        <button aria-pressed={filter === mode} onclick={() => filter = mode as typeof filter}>{t(`look.${mode}` as Key)}</button>
      {/each}
    </nav>
  </header>

  <div class="grid">
    {#if filter === "all"}{@render tile("auto", t("theme.auto"), auto)}{/if}
    {#if themes.design.custom}{@render tile("custom", themes.design.custom.name, themes.design.custom)}{/if}
    {#each THEMES.filter(th => filter === "all" || th.dark === (filter === "dark")) as th (th.id)}
      {@render tile(th.id, t(`theme.${th.id}` as Key), th)}
    {/each}
  </div>
  <p class="hint">{t("look.autoHint")}</p>
</div>

<style>
  .appearance button.studio {background:var(--play-bg);color:var(--play-fg);padding:9px 16px}
  .appearance button.studio:hover {background:var(--play-bg);filter:brightness(1.13)}
  .tile[data-theme=crystal] .pre {background:linear-gradient(135deg,#95c0fc,#8aeee8,#c0b5ff)!important}
  .tile[data-theme=crystal] .pre div {background:#ffffff64!important;box-shadow:inset 0 1px 1px white;border-radius:9px}
  .tile[data-theme=immersive] .pre {background:linear-gradient(135deg,#84468e,#302054,#26798b)!important}
  .tile[data-theme=immersive] .pre div {background:#23174766!important}

  header,.controls,.controls div,label { display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap; }
  .controls { padding:16px 0; border-block:1px solid var(--line); margin-bottom:22px; }
  input { accent-color:var(--accent-strong); width:100px; }
  h2 { font-size:17px; }
  nav { background:var(--bg); padding:3px; border-radius:8px; }
  nav button { padding:5px 12px; font-size:13px; border-radius:6px; }
  nav button[aria-pressed="true"] { background:var(--surface-2); box-shadow:0 1px 3px #0002; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(154px,1fr)); gap:12px; margin-top:16px; }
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
    height: 85px;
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
    padding: 10px;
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
    font-size: 13px;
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
