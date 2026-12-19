<script lang="ts">
  import { onMount } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { t } from "../i18n.svelte";
  import { fileUrl, fmtTime } from "../api";
  import { player } from "../player.svelte";
  import { ui } from "../ui.svelte";
  import { coverHsl } from "../covercolor";
  import { DEMO } from "../demo";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";
  import Heart from "../Heart.svelte";
  import Slider from "../Slider.svelte";

  const tr = $derived(player.current);
  let hsl = $state<[number, number, number] | null>(null);
  import { local as l } from "../locale";
  let visual = $state(localStorage.getItem("tundra.visual") ?? "aurora");
  /** Carátula como un vinilo que gira mientras suena. */
  let vinyl = $state(localStorage.getItem("tundra.vinyl") === "1");
  function toggleVinyl() {
    vinyl = !vinyl;
    localStorage.setItem("tundra.vinyl", vinyl ? "1" : "0");
  }
  let canvas: HTMLCanvasElement | undefined = $state();
  let idle = $state(false);
  let full = $state(false);
  let bass = $state(0);
  let scrub = $state<number | null>(null);
  let idleTimer = 0;

  $effect(() => {
    const src = tr?.cover;
    hsl = null;
    if (src) coverHsl(fileUrl(src)).then((c) => (hsl = c));
  });

  const hue = $derived(hsl?.[0] ?? 210);
  const sat = $derived(Math.round(Math.min(70, (hsl?.[1] ?? 0.3) * 100)));

  function wake() {
    idle = false;
    clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => (idle = true), 3000);
  }

  async function toggleFull() {
    full = !full;
    if (!DEMO) await getCurrentWindow().setFullscreen(full).catch(() => {});
  }

  async function close() {
    if (full && !DEMO) await getCurrentWindow().setFullscreen(false).catch(() => {});
    ui.nowPlaying = false;
  }

  onMount(() => {
    wake();
    let raf = 0;
    const N = 72;
    const data = new Uint8Array(1024);
    const levels = new Float32Array(N);
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const c = canvas;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const an = player.analyser;
      const live = !!an && player.playing;
      if (live) an!.getByteFrequencyData(data);
      // Bandas en escala logarítmica, de ~40 Hz a ~14 kHz.
      const sr = an?.context.sampleRate ?? 44100;
      const binHz = sr / 2048;
      let low = 0;
      for (let i = 0; i < N; i++) {
        let v: number;
        if (live) {
          const f0 = 40 * Math.pow(14000 / 40, i / N);
          const f1 = 40 * Math.pow(14000 / 40, (i + 1) / N);
          const b0 = Math.max(1, Math.floor(f0 / binHz));
          const b1 = Math.max(b0 + 1, Math.ceil(f1 / binHz));
          let m = 0;
          for (let b = b0; b < b1 && b < data.length; b++) m = Math.max(m, data[b]);
          v = m / 255;
        } else if (DEMO && player.playing) {
          // La demo no tiene audio: una animación suave para que se vea vivo.
          const s = now / 1000;
          v = 0.25 + 0.45 * Math.abs(Math.sin(s * 2.1 + i * 0.35) * Math.cos(s * 0.7 + i * 0.11)) * (1 - i / N / 1.6);
          if (i < 6) v = Math.max(v, 0.55 + 0.4 * Math.max(0, Math.sin(s * Math.PI * 2 * (128 / 60))));
        } else v = 0;
        levels[i] += (v - levels[i]) * (v > levels[i] ? 0.5 : 0.12);
        if (i < 6) low += levels[i] / 6;
      }
      bass = low;
      if (visual==="off") {bass=0;return}
      if (visual==="aurora") {
        for(let band=0;band<4;band++){
          const gradient=g.createLinearGradient(0,0,0,h);
          gradient.addColorStop(0,`hsla(${hue+band*18},86%,72%,.56)`);
          gradient.addColorStop(1,"transparent");
          g.fillStyle=gradient;
          g.beginPath();g.moveTo(0,h);
          for(let i=0;i<N;i++){
            const x=i*w/(N-1);
            const y=h*(.72-band*.09-.12*Math.sin(i*.12+now*.00055+band)-levels[(i+band*5)%N]*.34);
            g.lineTo(x,y);
          }
          g.lineTo(w,h);g.closePath();g.fill();
        }
        return;
      }
      if(visual==="orbit"){
        g.translate(w/2,h*.99);
        for(let i=0;i<N;i++){
          const angle=Math.PI*(i/(N-1)-.5);
          const r=h*.43;
          g.strokeStyle=`hsla(${hue+i},85%,78%,.67)`;g.lineWidth=3;
          g.beginPath();g.moveTo(Math.sin(angle)*r,-Math.cos(angle)*r);
          const outer=r+h*(.04+levels[i]*.48);
          g.lineTo(Math.sin(angle)*outer,-Math.cos(angle)*outer);g.stroke();
        }
        return;
      }
      // Barras espejadas desde el centro de abajo hacia los lados.
      const bw = w / (N * 2);
      for (let i = 0; i < N; i++) {
        const v = levels[i];
        const bh = Math.max(2, v * v * h * 0.95);
        const alpha = 0.18 + v * 0.55;
        g.fillStyle = `hsla(${hue}, ${Math.max(40, sat)}%, ${72 + v * 18}%, ${alpha})`;
        for (const side of [-1, 1]) {
          const x = w / 2 + side * (i + 0.5) * bw - bw * 0.35;
          g.beginPath();
          g.roundRect(x, h - bh, bw * 0.7, bh, [3, 3, 0, 0]);
          g.fill();
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idleTimer);
    };
  });

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.code === "Space") {
      e.preventDefault();
      e.stopPropagation();
      player.toggle();
    } else if (e.key.toLowerCase() === "v" && !e.ctrlKey) {
      e.stopPropagation();
      toggleVinyl();
    } else if (e.key.toLowerCase() === "f" && !e.ctrlKey) {
      e.stopPropagation();
      toggleFull();
    }
  }
</script>

<svelte:window onkeydown={onKey} onmousemove={wake} />

<div class="np" class:idle style="--h: {hue}; --s: {sat}%">
  <div class="bg">
    {#if tr?.cover}<img src={fileUrl(tr.cover)} alt="" />{/if}
    <span class="blob b1"></span>
    <span class="blob b2"></span>
    <span class="blob b3"></span>
  </div>
  <canvas bind:this={canvas}></canvas>

  <div class="topbar">
    <span class="kicker">{t("np.title")}</span>
    <div class="tb-actions">
      <select aria-label={l("Visualizador","Visualizer")} bind:value={visual} onchange={e=>localStorage.setItem("tundra.visual",e.currentTarget.value)}>
        <option value="aurora">Aurora</option><option value="bars">{l("Espectro","Spectrum")}</option>
        <option value="orbit">{l("Órbita","Orbit")}</option><option value="off">{l("Sin efectos","Off")}</option>
      </select>
      <button class="icon-btn" class:on={vinyl} onclick={toggleVinyl} title={l("Carátula de vinilo (V)","Vinyl cover (V)")} aria-pressed={vinyl}><Icon name="album" size={19} /></button>
      <button class="icon-btn" onclick={() => { ui.nowPlaying = false; ui.lyrics = true; }} title={t("player.lyrics")}><Icon name="lyrics" size={19} /></button>
      <button class="icon-btn" onclick={toggleFull} title={t("np.fullscreen")}><Icon name="expand" size={18} /></button>
      <button class="icon-btn" onclick={close} title={t("np.close")}><Icon name="x" size={20} /></button>
    </div>
  </div>

  {#if tr}
    <div class="stage">
      {#if vinyl}
        <div class="vinyl-wrap" style="transform: scale({1 + bass * 0.02})">
          <div class="vinyl" class:spinning={player.playing}>
            <div class="label"><Cover src={tr.cover} size="100%" radius={999} /></div>
            <span class="hole"></span>
          </div>
          <span class="sheen"></span>
        </div>
      {:else}
        <div class="art" style="transform: scale({1 + bass * 0.035})">
          <Cover src={tr.cover} size="100%" radius={12} />
        </div>
      {/if}
      <div class="info">
        <h1>{tr.title}</h1>
        <p class="artist">{tr.artist}</p>
        <p class="album">{tr.album}{tr.year ? ` · ${tr.year}` : ""}</p>
        <div class="progress">
          <Slider
            value={player.time}
            max={player.duration || 1}
            oninput={(v) => (scrub = v)}
            onchange={(v) => {
              scrub = null;
              player.seek(v);
            }}
          />
          <div class="times"><span>{fmtTime(scrub ?? player.time)}</span><span>{fmtTime(player.duration)}</span></div>
        </div>
        <div class="controls">
          <button class="icon-btn" class:on={player.shuffle} onclick={() => player.toggleShuffle()} title={t("player.shuffle")}><Icon name="shuffle" size={22} /></button>
          <button class="icon-btn" onclick={() => player.prev()} title={t("player.prev")}><Icon name="prev" size={26} /></button>
          <button class="play" onclick={() => player.toggle()} title={t("player.playPause")}><Icon name={player.playing ? "pause" : "play"} size={30} /></button>
          <button class="icon-btn" onclick={() => player.next()} title={t("player.next")}><Icon name="next" size={26} /></button>
          <button class="icon-btn" class:on={player.repeat !== "off"} onclick={() => player.cycleRepeat()} title={t("player.repeat")}><Icon name={player.repeat === "one" ? "repeat-one" : "repeat"} size={22} /></button>
          <Heart id={tr.id} size={24} />
        </div>
        {#if player.upNext[0]}
          <p class="next">{t("np.next")} <b>{player.upNext[0].track.title}</b> · {player.upNext[0].track.artist}</p>
        {/if}
      </div>
    </div>
  {:else}
    <p class="empty-np">{t("lyrics.nothing")}</p>
  {/if}
</div>

<style>
  select {border:1px solid #ffffff33;border-radius:18px;padding:6px 12px;color:white;background:#10131a9c;font:inherit}
  .np {
    position: fixed;
    inset: 0;
    z-index: 250;
    color: #fff;
    background: hsl(var(--h) calc(var(--s) * 0.8) 9%);
    overflow: hidden;
    animation: fade 0.35s ease-out;
    --text: #fff;
    --text-2: rgba(255, 255, 255, 0.72);
    --muted: rgba(255, 255, 255, 0.5);
    --hover: rgba(255, 255, 255, 0.1);
    --accent: hsl(var(--h) 80% 72%);
  }
  .np.idle {
    cursor: none;
  }
  .bg {
    position: absolute;
    inset: 0;
  }
  .bg img {
    position: absolute;
    inset: -10%;
    width: 120%;
    height: 120%;
    object-fit: cover;
    filter: blur(80px) saturate(1.4);
    opacity: 0.45;
  }
  .blob {
    position: absolute;
    border-radius: 50%;
    filter: blur(90px);
    opacity: 0.55;
    mix-blend-mode: screen;
  }
  .b1 {
    width: 55vw;
    height: 55vw;
    left: -10vw;
    top: -15vw;
    background: hsl(var(--h) var(--s) 45%);
    animation: drift 22s ease-in-out infinite alternate;
  }
  .b2 {
    width: 45vw;
    height: 45vw;
    right: -12vw;
    bottom: -10vw;
    background: hsl(calc(var(--h) + 40) var(--s) 40%);
    animation: drift 28s ease-in-out infinite alternate-reverse;
  }
  .b3 {
    width: 30vw;
    height: 30vw;
    left: 40vw;
    top: 30vh;
    background: hsl(calc(var(--h) - 35) var(--s) 35%);
    animation: drift 18s ease-in-out infinite alternate;
  }
  @keyframes drift {
    to {
      transform: translate(8vw, 6vh) scale(1.15);
    }
  }
  canvas {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    height: 42vh;
    pointer-events: none;
  }
  .topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 26px;
    transition: opacity 0.4s;
    z-index: 2;
  }
  .kicker {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--text-2);
  }
  .tb-actions {
    display: flex;
    gap: 6px;
  }
  .idle .topbar,
  .idle .controls,
  .idle .progress,
  .idle .next {
    opacity: 0;
  }
  .stage {
    position: relative;
    height: 100%;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: clamp(28px, 5vw, 72px);
    padding: 70px clamp(32px, 7vw, 110px) 90px;
  }
  .art {
    width: min(46vh, 38vw);
    aspect-ratio: 1;
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5);
    border-radius: 12px;
    transition: transform 0.08s linear;
  }
  .vinyl-wrap {
    position: relative;
    width: min(50vh, 40vw);
    aspect-ratio: 1;
    border-radius: 50%;
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
    transition: transform 0.08s linear;
  }
  .vinyl {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background:
      repeating-radial-gradient(circle at 50% 50%, #0c0c0e 0 1.5px, #18181b 1.5px 3px),
      #111;
    display: grid;
    place-items: center;
    animation: spin 5.4s linear infinite;
    animation-play-state: paused;
  }
  .vinyl.spinning {
    animation-play-state: running;
  }
  .label {
    width: 42%;
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    box-shadow: 0 0 0 3px #0a0a0b, 0 0 0 5px rgba(255, 255, 255, 0.06);
  }
  .hole {
    position: absolute;
    width: 3.2%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #050506;
    box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.25);
  }
  /* Reflejo fijo: queda quieto mientras el disco gira, como la luz sobre un vinilo real. */
  .sheen {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    pointer-events: none;
    background: conic-gradient(from 20deg, transparent 0 8%, rgba(255, 255, 255, 0.1) 12%, transparent 18% 52%, rgba(255, 255, 255, 0.07) 58%, transparent 64%);
    mask: radial-gradient(circle, transparent 21.5%, #000 22%);
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vinyl {
      animation: none;
    }
  }
  .info {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  h1 {
    font-size: clamp(32px, 5vw, 72px);
    line-height: 1.02;
    font-weight: 800;
    margin: 0 0 6px;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  .artist {
    font-size: clamp(17px, 1.8vw, 24px);
    font-weight: 600;
    margin: 0;
  }
  .album {
    margin: 0 0 18px;
    color: var(--text-2);
    font-size: 15px;
  }
  .progress,
  .controls,
  .next {
    transition: opacity 0.4s;
  }
  .progress {
    max-width: 560px;
  }
  .times {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
    margin-top: 4px;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-top: 12px;
  }
  .controls :global(.icon-btn.on) {
    color: var(--accent);
  }
  .play {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: #fff;
    color: #111;
    display: grid;
    place-items: center;
    transition: transform 0.15s;
  }
  .play:hover {
    transform: scale(1.06);
  }
  .next {
    margin: 22px 0 0;
    font-size: 13px;
    color: var(--text-2);
  }
  .next b {
    color: #fff;
    font-weight: 600;
  }
  .empty-np {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: 22px;
    color: var(--text-2);
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @media (max-width: 900px) {
    .stage {
      grid-template-columns: 1fr;
      justify-items: center;
      text-align: center;
    }
    .controls {
      justify-content: center;
    }
  }
</style>
