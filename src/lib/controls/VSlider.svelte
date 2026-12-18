<script lang="ts">
  /** Slider vertical (faders y bandas del ecualizador). Doble clic = valor por defecto. */
  let {
    value,
    min = 0,
    max = 1,
    def = min,
    height = 120,
    bipolar = false,
    onchange,
  }: {
    value: number;
    min?: number;
    max?: number;
    def?: number;
    height?: number;
    bipolar?: boolean;
    onchange: (v: number) => void;
  } = $props();

  let el: HTMLDivElement;
  let dragging = false;
  const pct = $derived(((value - min) / (max - min)) * 100);
  const mid = $derived(((def - min) / (max - min)) * 100);

  function at(e: PointerEvent) {
    const r = el.getBoundingClientRect();
    const t = 1 - Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
    return min + t * (max - min);
  }
</script>

<div
  class="vs"
  style:height="{height}px"
  bind:this={el}
  role="slider"
  tabindex="-1"
  aria-valuenow={value}
  onpointerdown={(e) => {
    dragging = true;
    el.setPointerCapture(e.pointerId);
    onchange(at(e));
  }}
  onpointermove={(e) => dragging && onchange(at(e))}
  onpointerup={() => (dragging = false)}
  onpointercancel={() => (dragging = false)}
  ondblclick={() => onchange(def)}
  onwheel={(e) => {
    e.preventDefault();
    onchange(Math.min(max, Math.max(min, value - Math.sign(e.deltaY) * (max - min) * 0.04)));
  }}
>
  <div class="rail"></div>
  {#if bipolar}
    <div class="fill" style:bottom="{Math.min(pct, mid)}%" style:height="{Math.abs(pct - mid)}%"></div>
    <div class="tick" style:bottom="{mid}%"></div>
  {:else}
    <div class="fill" style:bottom="0" style:height="{pct}%"></div>
  {/if}
  <div class="thumb" style:bottom="{pct}%"></div>
</div>

<style>
  .vs {
    position: relative;
    width: 28px;
    cursor: ns-resize;
    touch-action: none;
  }
  .rail {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 4px;
    transform: translateX(-50%);
    background: var(--line);
    border-radius: 2px;
  }
  .fill {
    position: absolute;
    left: 50%;
    width: 4px;
    transform: translateX(-50%);
    background: var(--accent);
    border-radius: 2px;
  }
  .tick {
    position: absolute;
    left: 4px;
    right: 4px;
    height: 1px;
    background: var(--muted);
  }
  .thumb {
    position: absolute;
    left: 50%;
    width: 24px;
    height: 12px;
    transform: translate(-50%, 50%);
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 3px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  }
  .thumb::after {
    content: "";
    position: absolute;
    left: 4px;
    right: 4px;
    top: 50%;
    height: 2px;
    margin-top: -1px;
    background: var(--text);
    border-radius: 1px;
  }
</style>
