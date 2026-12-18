<script lang="ts">
  import { t } from "../i18n.svelte";
  import { onMount } from "svelte";
  import Icon from "../Icon.svelte";
  import { nav } from "../nav.svelte";
  import { mixer } from "./engine.svelte";
  import Waveform from "./Waveform.svelte";
  import DeckPanel from "./DeckPanel.svelte";
  import MixerPanel from "./MixerPanel.svelte";
  import Browser from "./Browser.svelte";
  import DjGuide from "./DjGuide.svelte";

  let guide = $state(!localStorage.getItem("tundra.djGuideSeen"));
  onMount(() => mixer.attach());

  function onKey(e: KeyboardEvent) {
    if (guide || (e.target as HTMLElement)?.tagName === "INPUT") return;
    const k = e.key.toLowerCase();
    const map: Record<string, () => void> = {
      z: () => mixer.a.toggle(),
      x: () => mixer.a.cuePress(),
      m: () => mixer.b.toggle(),
      n: () => mixer.b.cuePress(),
    };
    if (map[k]) {
      e.preventDefault();
      e.stopPropagation();
      map[k]();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="dj">
  <header class="top">
    <button class="exit" onclick={() => nav.goBack()} title={t("dj.exitTitle")}>
      <Icon name="left" size={16} /> {t("dj.exit")}
    </button>
    <h1><Icon name="dj" size={20} /> {t("dj.title")}</h1>
    <span class="keys">{t("dj.keys")}</span>
    <button class="help" onclick={() => (guide = true)}>? {t("dj.help")}</button>
  </header>

  <div class="waves">
    <div class="wv"><span class="tag">A</span><Waveform deck={mixer.a} height={70} /></div>
    <div class="wv"><span class="tag">B</span><Waveform deck={mixer.b} height={70} /></div>
  </div>

  <div class="console">
    <DeckPanel deck={mixer.a} />
    <MixerPanel />
    <DeckPanel deck={mixer.b} />
  </div>

  <Browser />
</div>

<DjGuide bind:open={guide} />

<style>
  .dj {
    height: 100%;
    display: grid;
    grid-template-rows: auto auto auto minmax(140px, 1fr);
    gap: 8px;
    padding: 8px;
    overflow: auto;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 2px 6px;
  }
  .exit {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-2);
    padding: 6px 10px;
    border-radius: 16px;
    background: var(--surface);
  }
  .exit:hover {
    color: var(--text);
  }
  h1 {
    font-size: 17px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .keys {
    margin-left: auto;
    font-size: 12px;
    color: var(--muted);
  }
  .keys b {
    color: var(--text-2);
  }
  .help {
    font-size: 13px;
    font-weight: 600;
    padding: 6px 12px;
    border-radius: 16px;
    background: var(--accent);
    color: var(--surface);
  }
  .waves {
    display: flex;
    flex-direction: column;
    gap: 4px;
    background: var(--deck-screen, #16181d);
    border-radius: var(--radius);
    padding: 6px;
  }
  .wv {
    position: relative;
  }
  .tag {
    position: absolute;
    left: 6px;
    top: 4px;
    z-index: 1;
    font-size: 11px;
    font-weight: 800;
    color: var(--wave-high, #fff);
    opacity: 0.7;
    pointer-events: none;
  }
  .console {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 8px;
    align-items: start;
  }
</style>
