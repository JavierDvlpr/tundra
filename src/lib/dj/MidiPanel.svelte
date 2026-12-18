<script lang="ts">
  import { t } from "../i18n.svelte";
  import Modal from "../Modal.svelte";
  import { midi, MIDI_ACTIONS } from "./midi.svelte";

  let { onclose }: { onclose: () => void } = $props();
  $effect(() => {
    midi.start();
    return () => (midi.learning = null);
  });
  const groups = [
    { title: t("midi.deckA"), items: MIDI_ACTIONS.filter((a) => a.deck === "A") },
    { title: t("midi.deckB"), items: MIDI_ACTIONS.filter((a) => a.deck === "B") },
    { title: t("midi.mixer"), items: MIDI_ACTIONS.filter((a) => !a.deck) },
  ];
  const recent = $derived(Date.now() - midi.lastSignal < 400);
</script>

<Modal title={t("midi.title")} width={820} {onclose}>
  <p class="intro">{t("midi.intro")}</p>
  <div class="devices">
    <span class="dot" class:on={recent}></span>
    {#if !midi.supported}
      {t("midi.unsupported")}
    {:else if midi.error}
      {midi.error}
    {:else if midi.devices.length}
      {midi.devices.join(" · ")}
    {:else}
      {t("midi.noDevices")}
    {/if}
  </div>
  <div class="cols">
    {#each groups as g (g.title)}
      <section>
        <h3>{g.title}</h3>
        {#each g.items as a (a.id)}
          {@const b = midi.binding(a.id)}
          <div class="act">
            <span class="name">{t(a.label)}</span>
            <button
              class="assign"
              class:learning={midi.learning === a.id}
              class:set={!!b}
              onclick={() => (midi.learning = midi.learning === a.id ? null : a.id)}
              oncontextmenu={(e) => {
                e.preventDefault();
                midi.clear(a.id);
              }}
              title={t("midi.assignTitle")}
            >
              {midi.learning === a.id ? t("midi.waiting") : (b ?? t("midi.assign"))}
            </button>
          </div>
        {/each}
      </section>
    {/each}
  </div>
  {#snippet footer()}
    <button class="btn" onclick={() => midi.clear()}>{t("midi.clearAll")}</button>
    <button class="btn primary" onclick={onclose}>{t("common.done")}</button>
  {/snippet}
</Modal>

<style>
  .intro {
    margin: 0 0 12px;
    color: var(--text-2);
    font-size: 13.5px;
    line-height: 1.5;
  }
  .devices {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    padding: 8px 12px;
    border-radius: 8px;
    background: var(--surface);
    margin-bottom: 16px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--muted);
    transition: background 0.1s;
  }
  .dot.on {
    background: var(--accent);
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }
  h3 {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    margin: 0 0 6px;
  }
  .act {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 0;
  }
  .name {
    font-size: 13px;
  }
  .assign {
    font-size: 11.5px;
    padding: 4px 10px;
    border-radius: 12px;
    background: var(--hover);
    color: var(--text-2);
    white-space: nowrap;
  }
  .assign.set {
    color: var(--text);
  }
  .assign.learning {
    background: var(--accent);
    color: var(--bg);
    animation: blink 1s infinite;
  }
  @keyframes blink {
    50% {
      opacity: 0.6;
    }
  }
</style>
