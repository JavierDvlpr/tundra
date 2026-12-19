<script lang="ts">
  import { onMount } from "svelte";
  import type { Deck } from "./engine.svelte";
  import { waveColors } from "./colors";

  let { deck, height = 40 }: { deck: Deck; height?: number } = $props();
  let canvas: HTMLCanvasElement;

  onMount(() => {
    let raf = 0;
    let colors = waveColors(canvas);
    let frame = 0;
    let cache: { key: unknown; w: number; img: HTMLCanvasElement } | null = null;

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
      const wv = deck.waves;
      const dur = deck.duration || 1;

      if (wv) {
        // La onda completa se dibuja una vez y se reutiliza.
        if (!cache || cache.key !== wv || cache.w !== w) {
          const img = document.createElement("canvas");
          img.width = w;
          img.height = h;
          const c = img.getContext("2d")!;
          const n = wv.low.length;
          for (const [arr, color, scale] of [
            [wv.low, colors.low, 1],
            [wv.mid, colors.mid, 0.8],
            [wv.high, colors.high, 0.55],
          ] as [Uint8Array, string, number][]) {
            c.fillStyle = color;
            for (let x = 0; x < w; x++) {
              const c0 = Math.floor((x / w) * n);
              const c1 = Math.max(c0 + 1, Math.floor(((x + 1) / w) * n));
              let m = 0;
              for (let k = c0; k < c1; k++) if (arr[k] > m) m = arr[k];
              const a = (m / 255) * (h / 2) * 0.95 * scale;
              c.fillRect(x, h / 2 - a, 1, a * 2);
            }
          }
          cache = { key: wv, w, img };
        }
        g.drawImage(cache.img, 0, 0);
        // Lo ya reproducido, atenuado
        const px = (deck.position / dur) * w;
        g.fillStyle = colors.bg;
        g.globalAlpha = 0.55;
        g.fillRect(0, 0, px, h);
        g.globalAlpha = 1;
      }

      if (deck.loop) {
        g.fillStyle = colors.loop;
        g.fillRect((deck.loop.start / dur) * w, 0, Math.max(2, ((deck.loop.end - deck.loop.start) / dur) * w), h);
      }
      if (deck.track) {
        g.fillStyle = colors.cue;
        g.fillRect((deck.cue / dur) * w - dpr / 2, 0, dpr, h);
      }
      deck.hot.forEach((t, i) => {
        if (t == null) return;
        g.fillStyle = colors.hot[i];
        g.fillRect((t / dur) * w - dpr, 0, 2 * dpr, h);
      });
      // Zonas para el Auto-DJ: intro y final (sombreado) y tus marcas IN / OUT.
      const st = deck.struct;
      if (st) {
        g.fillStyle = colors.loop;
        g.globalAlpha = 0.5;
        g.fillRect(0, h - 4 * dpr, (deck.mixIn / dur) * w, 4 * dpr);
        g.fillRect((deck.mixOut / dur) * w, h - 4 * dpr, w, 4 * dpr);
        g.globalAlpha = 1;
        g.font = `700 ${8.5 * dpr}px Segoe UI`;
        for (const [t, label] of [[deck.mixIn, "IN"], [deck.mixOut, "OUT"]] as [number, string][]) {
          const x = (t / dur) * w;
          g.fillStyle = colors.cue;
          g.fillRect(x - dpr / 2, 0, dpr, h);
          g.fillText(label, Math.min(w - 18 * dpr, x + 3 * dpr), 9 * dpr);
        }
      }
      g.fillStyle = colors.head;
      g.fillRect((deck.position / dur) * w - dpr, 0, 2 * dpr, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  });

  function seek(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    deck.seek(((e.clientX - r.left) / r.width) * deck.duration);
  }
</script>

<canvas
  bind:this={canvas}
  style:height="{height}px"
  onpointerdown={(e) => {
    canvas.setPointerCapture(e.pointerId);
    seek(e);
  }}
  onpointermove={(e) => e.buttons && seek(e)}
></canvas>

<style>
  canvas {
    width: 100%;
    display: block;
    border-radius: 4px;
    cursor: pointer;
    touch-action: none;
  }
</style>
