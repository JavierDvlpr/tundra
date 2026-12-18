<script lang="ts">
  let {
    value,
    max = 1,
    onchange,
    oninput,
  }: { value: number; max?: number; onchange: (v: number) => void; oninput?: (v: number) => void } = $props();

  let el: HTMLDivElement;
  let dragging = $state(false);
  let dragValue = $state(0);
  const shown = $derived(dragging ? dragValue : value);
  const pct = $derived(max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0);

  function at(e: PointerEvent) {
    const r = el.getBoundingClientRect();
    return (Math.min(Math.max(e.clientX - r.left, 0), r.width) / r.width) * max;
  }
  function down(e: PointerEvent) {
    dragging = true;
    dragValue = at(e);
    oninput?.(dragValue);
    el.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!dragging) return;
    dragValue = at(e);
    oninput?.(dragValue);
  }
  function up() {
    if (!dragging) return;
    dragging = false;
    onchange(dragValue);
  }
</script>

<div
  class="slider"
  class:dragging
  bind:this={el}
  role="slider"
  tabindex="-1"
  aria-valuenow={shown}
  aria-valuemax={max}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
>
  <div class="track"><div class="fill" style:width="{pct}%"></div></div>
  <div class="knob" style:left="{pct}%"></div>
</div>

<style>
  .slider {
    position: relative;
    height: 16px;
    display: flex;
    align-items: center;
    cursor: pointer;
    flex: 1;
    touch-action: none;
  }
  .track {
    width: 100%;
    height: 4px;
    border-radius: 2px;
    background: var(--line);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--text-2);
  }
  .slider:hover .fill,
  .dragging .fill {
    background: var(--accent);
  }
  .knob {
    position: absolute;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--text);
    transform: translateX(-50%);
    opacity: 0;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  }
  .slider:hover .knob,
  .dragging .knob {
    opacity: 1;
  }
</style>
