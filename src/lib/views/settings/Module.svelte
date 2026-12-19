<script lang="ts">
  import type { Snippet } from "svelte";

  /** Un "módulo" de Ajustes: como una pieza de un equipo de audio, con su pantallita. */
  let {
    kicker,
    title,
    desc,
    screen,
    control,
  }: { kicker?: string; title: string; desc?: string; screen?: Snippet; control?: Snippet } = $props();
</script>

<section class="module">
  <header>
    <div class="txt">
      {#if kicker}<span class="kicker">{kicker}</span>{/if}
      <h2>{title}</h2>
    </div>
    {#if control}<div class="ctl">{@render control()}</div>{/if}
  </header>
  {#if desc}<p>{desc}</p>{/if}
  {#if screen}
    <div class="screen">{@render screen()}</div>
  {/if}
</section>

<style>
  .module {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, .85fr);
    grid-template-rows: auto auto;
    gap: 5px 24px;
    padding: 18px 0;
    border-bottom: 1px solid var(--line);
  }
  header { align-self: end; flex-wrap: wrap; }
  .screen { grid-column: 2; grid-row: 1 / 3; }
  @container (max-width: 630px) {
    .module { display: flex; flex-direction: column; gap: 12px; }
    header { align-self: stretch; }
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .txt {
    min-width: 0;
  }
  .kicker {
    display: block;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--accent-strong);
    margin-bottom: 3px;
  }
  h2 {
    font-size: 16px;
    margin: 0;
    line-height: 1.25;
  }
  .ctl {
    max-width: 100%;
  }
  .screen {
    position: relative;
    background: var(--deck-screen, #16181d);
    border-radius: 6px;
    padding: 10px 12px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), inset 0 0 0 1px rgba(0, 0, 0, 0.25);
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  p {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: var(--text-2);
  }
</style>
