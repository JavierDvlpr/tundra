<script lang="ts">
  /** Perilla: arrastra arriba/abajo, rueda del mouse, doble clic = valor por defecto. */
  let {
    value,
    min = -1,
    max = 1,
    def = 0,
    label = "",
    size = 44,
    bipolar = true,
    format,
    onchange,
  }: {
    value: number;
    min?: number;
    max?: number;
    def?: number;
    label?: string;
    size?: number;
    bipolar?: boolean;
    format?: (v: number) => string;
    onchange: (v: number) => void;
  } = $props();

  let drag: { y: number; v: number } | null = null;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const norm = $derived((value - min) / (max - min));
  const angle = $derived(-135 + norm * 270);
  const R = 17;
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => {
      const r = ((a - 90) * Math.PI) / 180;
      return `${20 + R * Math.cos(r)} ${20 + R * Math.sin(r)}`;
    };
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    const sweep = a1 > a0 ? 1 : 0;
    return `M ${p(a0)} A ${R} ${R} 0 ${large} ${sweep} ${p(a1)}`;
  };
  const center = $derived(bipolar ? -135 + ((def - min) / (max - min)) * 270 : -135);

  function down(e: PointerEvent) {
    drag = { y: e.clientY, v: value };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    const fine = e.shiftKey ? 0.25 : 1;
    onchange(clamp(drag.v + ((drag.y - e.clientY) / 160) * (max - min) * fine));
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    onchange(clamp(value - Math.sign(e.deltaY) * (max - min) * 0.03));
  }
</script>

<div class="knob" style:--s="{size}px">
  <svg
    viewBox="0 0 40 40"
    role="slider"
    tabindex="-1"
    aria-label={label}
    aria-valuenow={value}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={() => (drag = null)}
    onpointercancel={() => (drag = null)}
    ondblclick={() => onchange(def)}
    onwheel={wheel}
  >
    <path d={arc(-135, 135)} class="bg" />
    {#if Math.abs(angle - center) > 0.5}
      <path d={angle > center ? arc(center, angle) : arc(angle, center)} class="fg" />
    {/if}
    <circle cx="20" cy="20" r="12" class="cap" />
    <line x1="20" y1="20" x2="20" y2="10" class="ptr" transform="rotate({angle} 20 20)" />
  </svg>
  {#if label}<span class="lbl">{label}</span>{/if}
  {#if format}<span class="val">{format(value)}</span>{/if}
</div>

<style>
  .knob {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: calc(var(--s) + 10px);
  }
  svg {
    width: var(--s);
    height: var(--s);
    cursor: ns-resize;
    touch-action: none;
  }
  .bg {
    fill: none;
    stroke: var(--line);
    stroke-width: 3;
    stroke-linecap: round;
  }
  .fg {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
  }
  .cap {
    fill: var(--surface-2);
    stroke: var(--line);
  }
  .ptr {
    stroke: var(--text);
    stroke-width: 2.2;
    stroke-linecap: round;
  }
  .lbl {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--text-2);
    text-transform: uppercase;
  }
  .val {
    font-size: 10px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
</style>
