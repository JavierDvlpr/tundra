<script lang="ts">
  import type { Snippet } from "svelte";

  /** Un "módulo" de Ajustes: como una pieza de un equipo de audio, con su pantallita. */
  let {
    span = 3,
    kicker,
    title,
    desc,
    screen,
    control,
  }: { span?: number; kicker: string; title: string; desc?: string; screen?: Snippet; control?: Snippet } = $props();
</script>

<section class="module" style="grid-column: span {span}">
  <header>
    <div class="txt">
      <span class="kicker">{kicker}</span>
      <h2>{title}</h2>
    </div>
    {#if control}<div class="ctl">{@render control()}</div>{/if}
  </header>
  {#if screen}
    <div class="screen">{@render screen()}</div>
  {/if}
  {#if desc}<p>{desc}</p>{/if}
</section>

<style>
  .module {
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 14px 16px 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  header {
    display: flex;
    align-items: flex-start;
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
    color: var(--muted);
    margin-bottom: 3px;
  }
  h2 {
    font-size: 15.5px;
    margin: 0;
    line-height: 1.25;
  }
  .ctl {
    flex: none;
  }
  .screen {
    position: relative;
    background: var(--deck-screen, #16181d);
    border-radius: 10px;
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
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--text-2);
  }
</style>
