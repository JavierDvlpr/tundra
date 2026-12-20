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
  const EFFECTS = [
    { id: "aurora", es: "Aurora", en: "Aurora" },
    { id: "wave", es: "Onda", en: "Waveform" },
    { id: "ripples", es: "Pulsos", en: "Ripples" },
    { id: "ridges", es: "Relieve", en: "Ridges" },
    { id: "particles", es: "Partículas", en: "Particles" },
    { id: "bars", es: "Espectro", en: "Spectrum" },
    { id: "orbit", es: "Órbita", en: "Orbit" },
    { id: "off", es: "Sin efectos", en: "Off" },
  ];
  let fxOpen = $state(false);
  let fxEl: HTMLDivElement | undefined = $state();
  const fxLabel = (id: string) => {
    const fx = EFFECTS.find((x) => x.id === id) ?? EFFECTS[0];
    return l(fx.es, fx.en);
  };
  function pickFx(id: string) {
    visual = id;
    localStorage.setItem("tundra.visual", id);
    fxOpen = false;
  }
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
    const wave = new Uint8Array(2048);
    // Estado de los efectos nuevos.
    const ripples: { r: number; a: number; w: number }[] = [];
    const ridges: Float32Array[] = [];
    let lastRidge = 0;
    let prevBass = 0;
    let beatCool = 0;
    const parts = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, a: Math.random() * Math.PI * 2 }));
    /** Forma de onda: la real si hay audio; en la demo, una sintética. */
    const waveAt = (live: boolean, t: number, k: number, n: number) => {
      if (live) return (wave[Math.floor((k / n) * 1024)] - 128) / 128;
      const x = k / n;
      return (Math.sin(x * 38 + t * 6) * 0.5 + Math.sin(x * 91 - t * 9) * 0.25 + Math.sin(x * 13 + t * 2) * 0.35) * (0.35 + bass * 0.6);
    };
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
      if (live) {
        an!.getByteFrequencyData(data);
        an!.getByteTimeDomainData(wave);
      }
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
      const t = now / 1000;
      const live2 = live;
      const hot = (a: number, l = 72) => `hsla(${hue}, ${Math.max(55, sat)}%, ${l}%, ${a})`;
      // Golpe de bajo: subida rápida sobre el nivel anterior.
      const beat = low - prevBass > 0.06 && low > 0.35 && now > beatCool;
      prevBass = prevBass * 0.85 + low * 0.15;
      if (beat) beatCool = now + 180;

      if (visual === "wave") {
        // Tres trazos de la forma de onda con brillo, como un osciloscopio.
        const n = 260;
        g.lineJoin = "round";
        for (let layer = 2; layer >= 0; layer--) {
          g.beginPath();
          for (let k = 0; k <= n; k++) {
            const x = (k / n) * w;
            const env = Math.sin((k / n) * Math.PI);
            const y = h * 0.62 + waveAt(live2, t - layer * 0.05, k, n) * h * 0.2 * env * (1 + layer * 0.25);
            k ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = layer ? hot(0.18 / layer, 70 + layer * 5) : hot(0.85, 82);
          g.lineWidth = layer ? 6 * layer : 2.2;
          g.shadowColor = hot(0.9, 70);
          g.shadowBlur = layer ? 0 : 18;
          g.stroke();
        }
        g.shadowBlur = 0;
        return;
      }

      if (visual === "ripples") {
        // Anillos que nacen en cada golpe de bajo y se expanden por la pantalla.
        if (beat || (!ripples.length && low > 0.2)) ripples.push({ r: 0, a: 0.75, w: 2 + low * 6 });
        if (DEMO && player.playing && Math.random() < 0.012) ripples.push({ r: 0, a: 0.6, w: 3 });
        // Los anillos salen de la carátula.
        const art = document.querySelector(".np .art, .np .vinyl-wrap")?.getBoundingClientRect();
        const box = c.getBoundingClientRect();
        const cx = art ? art.left + art.width / 2 - box.left : w / 2;
        const cy = art ? art.top + art.height / 2 - box.top : h / 2;
        if (art && !ripples.length && player.playing) ripples.push({ r: art.width / 2, a: 0.5, w: 2 });
        for (const rp of ripples) if (art && rp.r < art.width / 2) rp.r = art.width / 2;
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 2.2 + low * 6;
          rp.a *= 0.985;
          if (rp.a < 0.02 || rp.r > Math.hypot(w, h)) {
            ripples.splice(i, 1);
            continue;
          }
          g.beginPath();
          // El borde del anillo tiembla con el espectro.
          for (let k = 0; k <= 120; k++) {
            const ang = (k / 120) * Math.PI * 2;
            const wob = levels[k % N] * 14;
            const rr = rp.r + wob;
            const x = cx + Math.cos(ang) * rr;
            const y = cy + Math.sin(ang) * rr;
            k ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = hot(rp.a, 78);
          g.lineWidth = rp.w;
          g.stroke();
        }
        // Halo central que respira con el bajo.
        const halo = g.createRadialGradient(cx, cy, 0, cx, cy, h * (0.25 + low * 0.25));
        halo.addColorStop(0, hot(0.25 * low, 70));
        halo.addColorStop(1, "transparent");
        g.fillStyle = halo;
        g.fillRect(0, 0, w, h);
        return;
      }

      if (visual === "ridges") {
        // Líneas apiladas que guardan el espectro de los últimos segundos y se alejan.
        if (now - lastRidge > 70) {
          lastRidge = now;
          ridges.unshift(Float32Array.from(levels));
          if (ridges.length > 34) ridges.pop();
        }
        const top = h * 0.5;
        const P = 120;
        for (let r = ridges.length - 1; r >= 0; r--) {
          const row = ridges[r];
          const depth = r / 34;
          const scale = 1 - depth * 0.5;
          const y0 = h * 1.02 - (h * 1.02 - top) * depth;
          const x0 = (w - w * scale) / 2;
          g.beginPath();
          g.moveTo(x0, y0);
          for (let k = 0; k <= P; k++) {
            const u = k / P;
            // Graves en el centro, agudos hacia los lados, con caída suave en los bordes.
            const d = Math.abs(u - 0.5) * 2;
            const f = Math.pow(d, 0.65) * (N - 1) * 0.85;
            const i0 = Math.floor(f);
            const v = row[i0] + (row[Math.min(N - 1, i0 + 1)] - row[i0]) * (f - i0);
            const env = Math.pow(Math.sin(u * Math.PI), 1.5);
            g.lineTo(x0 + u * w * scale, y0 - v * h * 0.2 * scale * env);
          }
          g.lineTo(x0 + w * scale, y0);
          g.fillStyle = `hsla(${hue}, ${Math.round(sat * 0.8)}%, 8%, 0.92)`;
          g.fill();
          g.strokeStyle = hot((1 - depth) * 0.8 + 0.08, 76);
          g.lineWidth = 1.6;
          g.stroke();
        }
        return;
      }

      if (visual === "particles") {
        // Polvo de estrellas que acelera hacia afuera con el bajo.
        const cx = w / 2;
        const cy = h / 2;
        for (const p of parts) {
          const speed = (0.0009 + low * 0.008 + (beat ? 0.01 : 0)) * p.z;
          p.x += Math.cos(p.a) * speed;
          p.y += Math.sin(p.a) * speed;
          if (p.x < -0.05 || p.x > 1.05 || p.y < -0.05 || p.y > 1.05) {
            p.x = 0.5 + (Math.random() - 0.5) * 0.1;
            p.y = 0.5 + (Math.random() - 0.5) * 0.1;
            p.a = Math.random() * Math.PI * 2;
            p.z = 0.3 + Math.random() * 0.7;
          }
          const x = p.x * w;
          const y = p.y * h;
          const dist = Math.hypot(x - cx, y - cy) / Math.hypot(cx, cy);
          const size = (0.8 + p.z * 2.6) * (0.6 + dist) * (1 + low * 0.8);
          g.fillStyle = hot(Math.min(1, 0.15 + dist * 0.9) * p.z, 70 + p.z * 20);
          g.beginPath();
          g.arc(x, y, size, 0, Math.PI * 2);
          g.fill();
          // Estela corta en la dirección del movimiento.
          if (low > 0.3) {
            g.strokeStyle = hot(0.18 * p.z, 80);
            g.lineWidth = size * 0.8;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x - Math.cos(p.a) * speed * w * 6, y - Math.sin(p.a) * speed * h * 6);
            g.stroke();
          }
        }
        return;
      }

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

<svelte:window onkeydown={onKey} onmousemove={wake} onpointerdown={(e) => { if (fxOpen && fxEl && !fxEl.contains(e.target as Node)) fxOpen = false; }} />

<div class="np" class:idle style="--h: {hue}; --s: {sat}%">
  <div class="bg">
    {#if tr?.cover}<img src={fileUrl(tr.cover)} alt="" />{/if}
    <span class="blob b1"></span>
    <span class="blob b2"></span>
    <span class="blob b3"></span>
  </div>
  <canvas bind:this={canvas} class:fullfx={visual === "ripples" || visual === "particles" || visual === "ridges"}></canvas>

  <div class="topbar">
    <span class="kicker">{t("np.title")}</span>
    <div class="tb-actions">
      <div class="fx" bind:this={fxEl}>
        <button class="fx-btn" onclick={() => (fxOpen = !fxOpen)} aria-haspopup="menu" aria-expanded={fxOpen}>
          <Icon name="wave" size={16} />{fxLabel(visual)}<span class="caret">▾</span>
        </button>
        {#if fxOpen}
          <div class="fx-menu" role="menu">
            {#each EFFECTS as fx (fx.id)}
              <button role="menuitemradio" aria-checked={visual === fx.id} class:on={visual === fx.id} onclick={() => pickFx(fx.id)}>
                <span>{l(fx.es, fx.en)}</span>
                {#if visual === fx.id}<Icon name="check" size={15} />{/if}
              </button>
            {/each}
          </div>
        {/if}
      </div>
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
          <!-- Brazo del tocadiscos: baja al disco al sonar y se levanta en pausa; avanza hacia el centro con la canción. -->
          <svg class="arm" class:down={player.playing} viewBox="0 0 100 300" aria-hidden="true"
            style:--p={(12 * Math.min(1, player.time / Math.max(1, tr.duration))).toFixed(2) + "deg"}>
            <defs>
              <linearGradient id="arm-metal" x1="0" x2="1">
                <stop offset="0" stop-color="#8d939b" /><stop offset=".45" stop-color="#f1f3f5" /><stop offset="1" stop-color="#6c7178" />
              </linearGradient>
            </defs>
            <rect x="61" y="0" width="18" height="16" rx="3" fill="#2a2c30" stroke="#55595f" />
            <circle cx="70" cy="30" r="17" fill="#1d1f22" stroke="#4a4e54" stroke-width="2" />
            <circle cx="70" cy="30" r="8" fill="url(#arm-metal)" />
            <path d="M70 30 L40 258" stroke="url(#arm-metal)" stroke-width="5" stroke-linecap="round" />
            <g transform="rotate(-8 38 270)">
              <rect x="29" y="256" width="18" height="30" rx="3" fill="#2b2d31" stroke="url(#arm-metal)" stroke-width="1.5" />
              <rect x="35" y="284" width="6" height="6" rx="1" fill="#d9dde2" />
            </g>
          </svg>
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
  .fx {
    position: relative;
  }
  .fx-btn {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 12px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 18px;
    color: #fff;
    background: rgba(16, 19, 26, 0.55);
    backdrop-filter: blur(12px);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
  }
  .fx-btn:hover {
    background: rgba(16, 19, 26, 0.75);
  }
  .fx-btn .caret {
    font-size: 10px;
    opacity: 0.7;
  }
  .fx-menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    min-width: 190px;
    padding: 6px;
    border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(14, 16, 22, 0.92);
    backdrop-filter: blur(20px);
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    z-index: 5;
  }
  .fx-menu button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 12px;
    border-radius: 9px;
    color: rgba(255, 255, 255, 0.82);
    font-size: 13.5px;
    text-align: left;
  }
  .fx-menu button:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
  }
  .fx-menu button.on {
    color: #fff;
    font-weight: 700;
    background: hsla(var(--h), 70%, 60%, 0.22);
  }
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
  canvas.fullfx {
    height: 100%;
  }
  .topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(var(--winbar-h, 0px) + 6px) 26px 18px;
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
    /* cover + info as one centered group, so wide windows don't leave it hugging the left */
    grid-template-columns: auto minmax(0, 560px);
    justify-content: center;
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
  .arm {
    position: absolute;
    top: -4%;
    right: -14%;
    width: 22%;
    height: 75%;
    overflow: visible;
    pointer-events: none;
    transform-origin: 70% 10%;
    transform: rotate(-14deg);
    rotate: 0deg;
    filter: drop-shadow(14px 22px 10px rgba(0, 0, 0, 0.55));
    transition: transform 0.9s cubic-bezier(0.45, 0, 0.2, 1), rotate 0.9s cubic-bezier(0.45, 0, 0.2, 1), filter 0.9s;
  }
  .arm.down {
    /* drop onto the record; progress moves separately (rotate) so time updates don't restart the drop */
    transform: rotate(6deg);
    rotate: var(--p);
    filter: drop-shadow(4px 7px 4px rgba(0, 0, 0, 0.6));
    transition: transform 0.9s cubic-bezier(0.45, 0, 0.2, 1), rotate 0.5s linear, filter 0.9s;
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
