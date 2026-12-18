<script lang="ts">
  import { onMount } from "svelte";

  let { analyser, height = 120 }: { analyser: AnalyserNode | null | undefined; height?: number } = $props();
  let level = $state(0);
  let peak = $state(0);

  onMount(() => {
    let raf = 0;
    let buf: Float32Array<ArrayBuffer> | null = null;
    let hold = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!analyser) return;
      if (!buf || buf.length !== analyser.fftSize) buf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(buf);
      let m = 0;
      for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
      const db = 20 * Math.log10(m || 1e-6);
      const v = Math.max(0, Math.min(1, (db + 48) / 48)); // -48 dB … 0 dB
      level = v > level ? v : level * 0.9 + v * 0.1;
      if (v >= peak) {
        peak = v;
        hold = 40;
      } else if (--hold < 0) peak = Math.max(0, peak - 0.01);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="meter" style:height="{height}px">
  <div class="lvl" style:clip-path="inset({(1 - level) * 100}% 0 0 0)"></div>
  <div class="pk" style:bottom="{peak * 100}%"></div>
</div>

<style>
  .meter {
    position: relative;
    width: 6px;
    border-radius: 3px;
    background: var(--line);
    overflow: hidden;
  }
  .lvl {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, var(--meter-low, #7fb59a) 0%, var(--meter-low, #7fb59a) 70%, var(--meter-mid, #e3c26f) 85%, var(--meter-high, #e06c6c) 100%);
  }
  .pk {
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--text);
    opacity: 0.6;
  }
</style>
