<script lang="ts">
  import { t, type Key } from "./i18n.svelte";
  import { EQ_PRESETS, PRESET_LABELS, player, type EqBand } from "./player.svelte";
  import VSlider from "./controls/VSlider.svelte";
  import Toggle from "./controls/Toggle.svelte";
  import { outputEq } from "./audio/outputs.svelte";
  import { local as l } from "./locale";

  let { open = $bindable(false) }: { open?: boolean } = $props();
  let el = $state<HTMLDivElement>();

  const bands: { key: EqBand; label: Key; hz: string }[] = [
    { key: "bass", label: "eq.bass" as const, hz: "120 Hz" },
    { key: "mid", label: "eq.mid" as const, hz: "1 kHz" },
    { key: "treble", label: "eq.treble" as const, hz: "6 kHz" },
  ];

  const activePreset = $derived(
    Object.entries(EQ_PRESETS).find(([, p]) => p.bass === player.eq.bass && p.mid === player.eq.mid && p.treble === player.eq.treble)?.[0] ?? null,
  );
  const fmt = (v: number) => (v > 0 ? `+${v}` : `${v}`);
</script>

<svelte:window onpointerdown={(e) => { if (open && el && !el.contains(e.target as Node) && !(e.target as Element).closest?.(".eq-toggle")) open = false; }} />

{#if open}
  <div class="eq" bind:this={el}>
    <div class="head">
      <h3>{t("eq.title")}</h3>
      <span class="hint">{t("eq.hint")}</span>
    </div>
    <div class="bands">
      {#each bands as b}
        <div class="band">
          <span class="db">{fmt(player.eq[b.key])} dB</span>
          <VSlider value={player.eq[b.key]} min={-12} max={12} def={0} height={140} bipolar onchange={(v) => player.setEq(b.key, v)} />
          <span class="name">{t(b.label)}</span>
          <span class="hz">{b.hz}</span>
        </div>
      {/each}
    </div>
    <div class="presets">
      {#each Object.keys(EQ_PRESETS) as name}
        <button class="chip" class:on={activePreset === name} onclick={() => player.usePreset(name)}>{t(PRESET_LABELS[name])}</button>
      {/each}
    </div>
    <div class="per-output">
      <div class="po-row">
        <div class="po-txt">
          <b>{l("Un ajuste por salida", "One setting per output")}</b>
          <small>{l("Recuerda un ecualizador para los audífonos y otro para los parlantes, y cambia solo.", "Remembers one EQ for headphones and another for speakers, and switches on its own.")}</small>
        </div>
        <Toggle checked={outputEq.on} label={l("Ecualizador por salida", "EQ per output")} onchange={(v) => outputEq.setOn(v)} />
      </div>
      {#if outputEq.on}
        {#if outputEq.current}
          <p class="po-now">
            <span class="dot"></span>{l("Ahora:", "Now:")} <b>{outputEq.current}</b>
            <small>· {Object.keys(outputEq.saved).length} {l("salidas guardadas", "outputs saved")}</small>
          </p>
        {:else if outputEq.hidden}
          <p class="po-now">
            {l("Windows oculta el nombre de la salida.", "Windows hides the output name.")}
            <button class="link" onclick={() => outputEq.revealNames()}>{l("Mostrar nombres", "Show names")}</button>
          </p>
        {:else}
          <p class="po-now">{l("No se detecta la salida de audio.", "Can't detect the audio output.")}</p>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<style>
  .per-output {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .po-row {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .po-txt {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .po-txt b {
    font-size: 13px;
  }
  .po-txt small {
    font-size: 11.5px;
    color: var(--text-2);
    line-height: 1.4;
  }
  .po-now {
    margin: 10px 0 0;
    font-size: 12px;
    color: var(--text-2);
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .po-now b {
    color: var(--text);
  }
  .po-now .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }
  .po-now .link {
    color: var(--accent);
    text-decoration: underline;
    font-size: 12px;
  }
  .eq {
    position: fixed;
    right: 16px;
    bottom: 92px;
    width: 300px;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: var(--shadow);
    padding: 16px 18px 18px;
    z-index: 50;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  h3 {
    font-size: 16px;
  }
  .hint {
    font-size: 11px;
    color: var(--muted);
  }
  .bands {
    display: flex;
    justify-content: space-around;
    padding: 16px 0 8px;
  }
  .band {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .db {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--text-2);
    min-width: 48px;
    text-align: center;
  }
  .name {
    font-weight: 600;
    font-size: 13px;
  }
  .hz {
    font-size: 11px;
    color: var(--muted);
    margin-top: -4px;
  }
  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .chip {
    font-size: 12px;
    padding: 5px 10px;
    border-radius: 14px;
    background: var(--hover);
  }
  .chip:hover {
    background: var(--active);
  }
  .chip.on {
    background: var(--accent);
    color: var(--surface);
    font-weight: 600;
  }
</style>
