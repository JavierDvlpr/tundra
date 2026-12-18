<script lang="ts">
  import { t, type Key } from "./i18n.svelte";
  import { EQ_PRESETS, PRESET_LABELS, player, type EqBand } from "./player.svelte";
  import VSlider from "./controls/VSlider.svelte";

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
  </div>
{/if}

<style>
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
