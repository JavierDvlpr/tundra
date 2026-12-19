<script lang="ts">
  import { t } from "../i18n.svelte";
  import { onMount } from "svelte";
  import type { Deck } from "./engine.svelte";
  import { waveColors } from "./colors";

  let { deck, height = 72 }: { deck: Deck; height?: number } = $props();
  let canvas: HTMLCanvasElement;
  let span = $state(8); // segundos visibles
  let drag: { x: number; pos: number } | null = null;

  onMount(() => {
    let raf = 0;
    let colors = waveColors(canvas);
    let frame = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (++frame % 60 === 0) colors = waveColors(canvas);
      const dpr = window.devicePixelRatio || 1;
      const w = Math.floor(canvas.clientWidth * dpr);
      const h = Math.floor(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const g = canvas.getContext("2d")!;
      g.fillStyle = colors.bg;
      g.fillRect(0, 0, w, h);
      const pos = deck.position;
      const pps = w / span; // píxeles por segundo
      const mid = h / 2;
      const cx = w / 2;
      const tAt = (x: number) => pos + (x - cx) / pps;
      const xAt = (t: number) => cx + (t - pos) * pps;

      // Loop activo
      if (deck.loop) {
        g.fillStyle = colors.loop;
        g.fillRect(xAt(deck.loop.start), 0, (deck.loop.end - deck.loop.start) * pps, h);
      }

      // Grilla de beats
      if (deck.bpm) {
        const bl = 60 / deck.bpm;
        const first = Math.ceil((tAt(0) - deck.grid) / bl);
        const last = Math.floor((tAt(w) - deck.grid) / bl);
        for (let k = first; k <= last; k++) {
          const x = Math.round(xAt(deck.grid + k * bl));
          g.fillStyle = colors.grid;
          g.globalAlpha = k % 4 === 0 ? 1 : 0.45;
          g.fillRect(x, 0, Math.max(1, dpr), h);
        }
        g.globalAlpha = 1;
      }

      // Forma de onda por bandas
      const wv = deck.waves;
      if (wv) {
        const step = Math.max(1, Math.round(dpr));
        const bands: [Uint8Array, string, number][] = [
          [wv.low, colors.low, 1],
          [wv.mid, colors.mid, 0.8],
          [wv.high, colors.high, 0.55],
        ];
        for (const [arr, color, scale] of bands) {
          g.fillStyle = color;
          for (let x = 0; x < w; x += step) {
            const t = tAt(x);
            if (t < 0 || t > deck.duration) continue;
            // máximo de las columnas que caen en este píxel
            const c0 = Math.floor(t * wv.rate);
            const c1 = Math.max(c0 + 1, Math.floor(tAt(x + step) * wv.rate));
            let m = 0;
            for (let c = c0; c < c1 && c < arr.length; c++) if (arr[c] > m) m = arr[c];
            const a = (m / 255) * mid * 0.95 * scale;
            if (a > 0.5) g.fillRect(x, mid - a, step, a * 2);
          }
        }
      } else if (deck.loading) {
        g.fillStyle = colors.mid;
        g.globalAlpha = 0.5;
        g.font = `${12 * dpr}px Segoe UI`;
        g.textAlign = "center";
        g.fillText(t("dj.analyzing"), cx, mid + 4 * dpr);
        g.globalAlpha = 1;
      }

      // Cue y hot cues
      const marker = (t: number, color: string) => {
        const x = xAt(t);
        if (x < -10 || x > w + 10) return;
        g.fillStyle = color;
        g.fillRect(x - dpr, 0, 2 * dpr, h);
        g.beginPath();
        g.moveTo(x - 5 * dpr, 0);
        g.lineTo(x + 5 * dpr, 0);
        g.lineTo(x, 7 * dpr);
        g.fill();
      };
      if (deck.track) marker(deck.cue, colors.cue);
      deck.hot.forEach((h, i) => h != null && marker(h, colors.hot[i]));
      if (deck.struct) {
        g.font = `700 ${9 * dpr}px Segoe UI`;
        for (const [t, label] of [[deck.mixIn, "IN"], [deck.mixOut, "OUT"]] as [number, string][]) {
          const x = xAt(t);
          if (x < -30 || x > w + 10) continue;
          g.fillStyle = colors.cue;
          g.globalAlpha = 0.85;
          g.fillRect(x - dpr / 2, 0, dpr, h);
          g.fillText(label, x + 3 * dpr, h - 4 * dpr);
          g.globalAlpha = 1;
        }
      }

      // Cabezal
      g.fillStyle = colors.head;
      g.fillRect(cx - dpr, 0, 2 * dpr, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  });
</script>

<canvas
  bind:this={canvas}
  style:height="{height}px"
  title={t("dj.waveTitle")}
  onpointerdown={(e) => {
    drag = { x: e.clientX, pos: deck.position };
    canvas.setPointerCapture(e.pointerId);
  }}
  onpointermove={(e) => {
    if (!drag) return;
    const pps = canvas.clientWidth / span;
    deck.seek(drag.pos - (e.clientX - drag.x) / pps);
  }}
  onpointerup={() => (drag = null)}
  onwheel={(e) => {
    e.preventDefault();
    span = Math.min(30, Math.max(3, span * (e.deltaY > 0 ? 1.15 : 0.87)));
  }}
></canvas>

<style>
  canvas {
    width: 100%;
    display: block;
    border-radius: 6px;
    cursor: grab;
    touch-action: none;
  }
</style>
