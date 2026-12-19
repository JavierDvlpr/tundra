<script lang="ts">
  import { t, type Key } from "../i18n.svelte";
  import Knob from "../controls/Knob.svelte";
  import VSlider from "../controls/VSlider.svelte";
  import { mixer, type Band, type Deck } from "./engine.svelte";
  import Meter from "./Meter.svelte";

  const BANDS: { key: Band; label: Key }[] = [
    { key: "high", label: "mix.high" },
    { key: "mid", label: "mix.mid" },
    { key: "low", label: "mix.low" },
  ];
  const db = (v: number) => (v <= -25.5 ? "kill" : `${v > 0 ? "+" : ""}${v.toFixed(0)} dB`);
  const filt = (v: number) => (Math.abs(v) < 0.03 ? "—" : v < 0 ? t("mix.filterLow") : t("mix.filterHigh"));

  let xfEl: HTMLDivElement;
  let xfDrag = false;
  function xfAt(e: PointerEvent) {
    const r = xfEl.getBoundingClientRect();
    mixer.setCrossfader(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)));
  }
</script>

{#snippet strip(d: Deck)}
  <div class="strip">
    <span class="ch">{d.id}</span>
    <Knob label={t("mix.trim")} value={d.trim} min={-12} max={12} def={0} size={34} format={db} onchange={(v) => d.setTrim(v)} />
    {#each BANDS as b}
      <div class="band">
        <Knob label={t(b.label)} value={d.eq[b.key]} min={-26} max={6} def={0} size={34} format={db} onchange={(v) => d.setEq(b.key, v)} />
        <button class="kill" class:on={d.kill[b.key]} onclick={() => d.toggleKill(b.key)} title={t("mix.kill", { band: t(b.label).toLowerCase() })}>K</button>
      </div>
    {/each}
    <Knob label={t("mix.filter")} value={d.filter} min={-1} max={1} def={0} size={34} format={filt} onchange={(v) => d.setFilter(v)} />
    <Knob label={t("mix.echo")} value={d.echo} min={0} max={1} def={0} size={34} bipolar={false} format={(v) => `${Math.round(v * 100)}%`} onchange={(v) => d.setEcho(v)} />
    <div class="fader">
      <VSlider value={d.fader} min={0} max={1} def={1} height={85} onchange={(v) => d.setFader(v)} />
      <Meter analyser={d.meter} height={85} />
    </div>
  </div>
{/snippet}

<section class="mixer">
  <div class="strips">
    {@render strip(mixer.a)}
    <div class="master">
      <Knob label={t("mix.master")} value={mixer.master} min={0} max={1} def={0.9} size={38} bipolar={false} format={(v) => `${Math.round(v * 100)}%`} onchange={(v) => mixer.setMaster(v)} />
      <Meter analyser={mixer.masterMeter} height={232} />
    </div>
    {@render strip(mixer.b)}
  </div>

  <div class="xf-wrap">
    <span>A</span>
    <div
      class="xf"
      bind:this={xfEl}
      role="slider"
      tabindex="-1"
      aria-valuenow={mixer.crossfader}
      title={t("mix.xfade")}
      onpointerdown={(e) => {
        xfDrag = true;
        xfEl.setPointerCapture(e.pointerId);
        xfAt(e);
      }}
      onpointermove={(e) => xfDrag && xfAt(e)}
      onpointerup={() => (xfDrag = false)}
      ondblclick={() => mixer.setCrossfader(0)}
    >
      <div class="rail"></div>
      <div class="mark"></div>
      <div class="cap" style:left="{((mixer.crossfader + 1) / 2) * 100}%"></div>
    </div>
    <span>B</span>
  </div>
</section>

<style>
  .mixer {
    background: var(--surface);
    border-radius: var(--radius);
    padding: 10px 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .strips {
    display: flex;
    justify-content: space-between;
    gap: 6px;
  }
  .strip {
    display:grid;
    grid-template-columns: repeat(2, 58px);
    align-items:center;
    justify-items:center;
    gap: 4px 6px;
  }
  .strip .ch,.strip .fader {grid-column:1/-1}
  .strip .kill {right:-10px}
  .strip:last-child {--accent:#ffae74}
  .strip .ch {color:var(--accent)}
  @media(max-width:1100px){
    .strip {grid-template-columns:repeat(2,48px);gap:4px}
    .strip .kill {right:-4px}
  }
  .ch {
    font-weight: 800;
    font-size: 12px;
    color: var(--muted);
  }
  .band {
    position: relative;
  }
  .kill {
    position: absolute;
    top: 0;
    right: -14px;
    width: 16px;
    height: 16px;
    border-radius: 3px;
    font-size: 9px;
    font-weight: 800;
    background: var(--hover);
    color: var(--muted);
  }
  .kill.on {
    background: #d26a6a;
    color: #fff;
  }
  .fader {
    display: flex;
    gap: 4px;
    align-items: flex-end;
    margin-top: 4px;
  }
  .master {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 0 6px;
    border-left: 1px solid var(--line);
    border-right: 1px solid var(--line);
  }
  .xf-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 800;
    font-size: 12px;
    color: var(--muted);
    padding: 0 6px;
  }
  .xf {
    position: relative;
    flex: 1;
    height: 30px;
    cursor: ew-resize;
    touch-action: none;
  }
  .rail {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 4px;
    margin-top: -2px;
    background: var(--line);
    border-radius: 2px;
  }
  .mark {
    position: absolute;
    left: 50%;
    top: 6px;
    bottom: 6px;
    width: 1px;
    background: var(--muted);
  }
  .cap {
    position: absolute;
    top: 50%;
    width: 16px;
    height: 28px;
    transform: translate(-50%, -50%);
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 3px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  }
  .cap::after {
    content: "";
    position: absolute;
    top: 4px;
    bottom: 4px;
    left: 50%;
    width: 2px;
    margin-left: -1px;
    background: var(--text);
  }
</style>
