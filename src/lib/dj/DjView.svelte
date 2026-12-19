<script lang="ts">
  import { local as l } from "../locale";
  let shapeOpen=$state(false);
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
  import MidiPanel from "./MidiPanel.svelte";
  import { midi } from "./midi.svelte";
  import { save } from "@tauri-apps/plugin-dialog";
  import { fmtTime } from "../api";
  import { library } from "../library.svelte";
  import { player } from "../player.svelte";
  import { DEMO } from "../demo";
  import { autodj, styles } from "./autodj.svelte";

  let midiOpen = $state(false);
  let cueOpen = $state(false);

  // Si ya se asignaron controles MIDI antes, conectarse solo.
  $effect(() => {
    if (Object.keys(midi.map).length) midi.start();
  });

  async function toggleRec() {
    if (mixer.recording) {
      const bytes = await mixer.stopRecording();
      player.flash(t("dj.recSaved", { mb: (bytes / 1048576).toFixed(1) }));
      return;
    }
    if (DEMO) return player.flash(t("dj.recDemo"));
    const d = new Date();
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
    const path = await save({
      defaultPath: `${library.musicDir ?? ""}\\Tundra mix ${stamp}.wav`.replace(/^\\/, ""),
      filters: [{ name: "WAV", extensions: ["wav"] }],
    });
    if (!path) return;
    try {
      await mixer.startRecording(path);
    } catch (e) {
      player.flash(String(e));
    }
  }

  function openCue() {
    cueOpen = !cueOpen;
    if (cueOpen) mixer.listDevices();
  }

  let guide = $state(!localStorage.getItem("tundra.djGuideSeen"));
  onMount(() => mixer.attach());

  function onKey(e: KeyboardEvent) {
    if (guide || (e.target as HTMLElement)?.matches("input,select,textarea")) return;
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
    <h1>{t("dj.title")}</h1>
    <span class="keys">{t("dj.keys")}</span>
    <div class="tools">
      <button class="tool" class:on={shapeOpen} onclick={()=>shapeOpen=!shapeOpen}>{l("Curvas","Curves")}</button>
      <select class="source" aria-label={t("autodj.source")} title={t("autodj.source")} disabled={autodj.on} bind:value={autodj.source}>
        {#if autodj.selection.length}<option value="selection">{t("nav.genres")} · {autodj.selection.length}</option>{/if}
        <option value="all">{t("settings.library")}</option>
        <option value="liked">{t("nav.favorites")}</option>
        {#each library.playlists as pl (pl.id)}
          <option value={String(pl.id)}>{pl.name}</option>
        {/each}
      </select>
      <button class="tool" class:on={autodj.on} onclick={() => autodj.toggle()} title={t("autodj.title")}>
        <Icon name="sparkle" size={15} /> Auto-DJ
      </button>
      <button class="tool rec" class:on={mixer.recording} onclick={toggleRec} disabled={!mixer.canRecord && !DEMO} title={t("dj.recTitle")}>
        <Icon name={mixer.recording ? "stop" : "record"} size={15} />
        {mixer.recording ? fmtTime(mixer.recSecs) : t("dj.rec")}
      </button>
      <div class="cue-wrap">
        <button class="tool" class:on={!!mixer.cueDevice} onclick={openCue} title={t("dj.cueTitleBtn")}>
          <Icon name="headphones" size={15} /> {t("dj.headphones")}
        </button>
        {#if cueOpen}
          <div class="pop">
            <label>
              {t("dj.cueDevice")}
              <select value={mixer.cueDevice} onchange={(e) => mixer.setCueDevice((e.target as HTMLSelectElement).value)}>
                <option value="">{t("dj.cueNone")}</option>
                {#each mixer.cueDevices as d (d.id)}<option value={d.id}>{d.label}</option>{/each}
              </select>
            </label>
            {#if mixer.cueDevices.length && mixer.cueDevices.every((d) => d.label.startsWith(t("dj.output")))}
              <button class="link-btn" onclick={() => mixer.listDevices(true)}>{t("dj.cueNames")}</button>
            {/if}
            <label>
              {t("dj.cueMix")}
              <input type="range" min="0" max="1" step="0.01" value={mixer.cueMix} oninput={(e) => mixer.setCueMix(Number((e.target as HTMLInputElement).value))} />
              <span class="ends"><span>{t("dj.cueOnly")}</span><span>{t("dj.masterOnly")}</span></span>
            </label>
            <p class="hint">{t("dj.cueHint")}</p>
            {#if mixer.cueError}<p class="err">{mixer.cueError}</p>{/if}
          </div>
        {/if}
      </div>
      <button class="tool" class:on={midi.devices.length > 0} onclick={() => (midiOpen = true)} title={t("midi.title")}>
        <Icon name="midi" size={15} /> MIDI
      </button>
    </div>
    <button class="help" onclick={() => (guide = true)}>? {t("dj.help")}</button>
  </header>

  {#if autodj.on}
    <div class="automation">
      <select aria-label={t("autodj.style")} value={autodj.style} onchange={e => autodj.configure(styles[e.currentTarget.selectedIndex], autodj.bars, autodj.cycle)}>
        {#each styles as style}<option value={style}>{t(`autodj.${style}` as const)}</option>{/each}
      </select>
      <select aria-label={t("autodj.bars")} disabled={autodj.style === "quick"} value={autodj.bars} onchange={e => autodj.configure(autodj.style, Number(e.currentTarget.value), autodj.cycle)}>
        {#each [2,4,8,16,32] as count}<option value={count}>{count} {t("autodj.bars")}</option>{/each}
      </select>
      <label><input type="checkbox" checked={autodj.cycle} onchange={e => autodj.configure(autodj.style, autodj.bars, e.currentTarget.checked)} /> {t("autodj.cycle")}</label>
      <span class="adj-next">
        {#if autodj.phase === "mix"}{t("autodj.mixing")} {Math.round(autodj.progress * 100)}%
        {:else if autodj.upcoming}{t("autodj.next")} <b>{autodj.upcoming.title}</b> · {autodj.upcoming.artist}
        {:else}{t("autodj.ready")}{/if}
      </span>
      <button class="tool" disabled={!autodj.upcoming || autodj.phase === "mix"} onclick={() => autodj.replaceNext()} title={t("autodj.skip")} aria-label={t("autodj.skip")}><Icon name="refresh" size={15}/></button>
      <button class="tool" disabled={!autodj.upcoming || autodj.phase === "mix"} onclick={() => autodj.mixNow()}>{t("autodj.now")}</button>
      <i style:width={autodj.progress * 100 + "%"}></i>
    </div>
  {/if}
  <div class="waves">
    {#if shapeOpen}
      <div class="curves">
        <svg viewBox="0 0 400 68" preserveAspectRatio="none" aria-label={l("Curvas de volumen","Volume curves")}>
          {#each [false,true] as incoming}
            <polyline fill="none" stroke={incoming?"var(--channel-b)":"var(--channel-a)"} stroke-width="2" points={Array.from({length:101},(_,i)=>{
              const value=autodj.curve(i/100);
              return [i*4,64-60*Math.sin((incoming?value:1-value)*Math.PI/2)].join(",");
            }).join(" ")}/>
          {/each}
          <path stroke="var(--text)" stroke-dasharray="3 4" d={"M"+autodj.bassAt*400+" 0v68"}/>
        </svg>
        <label>{l("Cruce","Crossing")} {Math.round(autodj.midpoint*100)}%
          <input type="range" min=".2" max=".8" step=".01" disabled={autodj.phase==="mix"} value={autodj.midpoint} oninput={e=>autodj.shape(e.currentTarget.valueAsNumber,autodj.bassAt)}/></label>
        <label>{l("Intercambio de graves","Bass swap")} {Math.round(autodj.bassAt*100)}%
          <input type="range" min=".2" max=".8" step=".01" disabled={autodj.phase==="mix"} value={autodj.bassAt} oninput={e=>autodj.shape(autodj.midpoint,e.currentTarget.valueAsNumber)}/></label>
        <button class="tool" disabled={autodj.phase==="mix"} onclick={()=>autodj.shape(.5,.5)}>Reset</button>
      </div>
    {/if}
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
{#if midiOpen}<MidiPanel onclose={() => (midiOpen = false)} />{/if}

<style>
  .curves {display:flex;align-items:center;gap:20px;padding:6px 14px;font-size:12px}
  .curves svg {flex:1;min-width:100px;height:68px;background:repeating-linear-gradient(90deg,var(--active) 0 1px,transparent 1px 10%)}
  .curves input {display:block;accent-color:var(--accent)}
  .tools {flex-wrap:wrap}

  .dj:has(.automation) { grid-template-rows: auto auto auto auto minmax(140px, 1fr); }
  .automation {
    position: relative;
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 6px 10px;
    font-size: 12px;
    background: var(--surface);
    border-radius: var(--radius);
    overflow: hidden;
  }
  .source { max-width: 140px; }
  .source, .automation select { font: inherit; color: inherit; background: var(--surface-2); border: 1px solid var(--line); padding: 5px; border-radius: 5px; }
  .automation i { position:absolute; left:0; bottom:0; height:3px; background:var(--accent-strong); }
  .automation button:disabled { opacity:.45; }
  .automation label { display:flex; align-items:center; }
  .adj-next {
    flex: 1;
    min-width: 0;
    font-size: 12px;
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .adj-next b {
    color: var(--text);
    font-weight: 600;
  }
  .dj {
    color:var(--text);
    font-variant-numeric:tabular-nums;
    --channel-a:var(--accent-strong);
    --channel-b:color-mix(in srgb,var(--wave-high) 65%,var(--text));
    --deck-cue:var(--channel-b);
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
  @media (max-width: 1380px) { .keys { display:none; } .tools { margin-left:auto; } .top { gap:6px; flex-wrap:wrap; } }
  .tools {
    display: flex;
    gap: 6px;
  }
  .tool {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    padding: 6px 12px;
    border-radius: 16px;
    background: var(--surface);
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
  }
  .tool:hover {
    color: var(--text);
  }
  .tool.on {
    color: var(--accent);
  }
  .tool.rec.on {
    background: #e5484d;
    color: #fff;
  }
  .cue-wrap {
    position: relative;
  }
  .pop {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 50;
    width: 280px;
    padding: 14px;
    border-radius: 10px;
    background: var(--surface-2);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .pop label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: var(--text-2);
  }
  .pop select {
    height: 32px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    padding: 0 6px;
  }
  .pop input {
    accent-color: var(--accent);
  }
  .ends {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--muted);
  }
  .hint {
    margin: 0;
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.45;
  }
  .err {
    margin: 0;
    font-size: 12px;
    color: #e5484d;
  }
  .link-btn {
    align-self: flex-start;
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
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
