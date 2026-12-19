// Sampler: 8 pads con sonidos para lanzar encima de la mezcla.
// Trae sonidos sintetizados (sin archivos con derechos) y puedes poner los tuyos.
import { open } from "@tauri-apps/plugin-dialog";
import { fileUrl } from "../api";
import { audioCtx } from "../audio/context";
import { DEMO } from "../demo";
import { local as l } from "../locale";
import { mixer } from "./engine.svelte";

type Synth = "horn" | "siren" | "laser" | "kick" | "clap" | "rise" | "boom" | "rewind";
interface Pad {
  name: string;
  synth?: Synth;
  path?: string;
}

const KEY = "tundra.sampler";
const SYNTHS: Synth[] = ["horn", "siren", "laser", "kick", "clap", "rise", "boom", "rewind"];
const synthName = (s: Synth) =>
  ({
    horn: l("Corneta", "Air horn"),
    siren: l("Sirena", "Siren"),
    laser: l("Láser", "Laser"),
    kick: l("Bombo", "Kick"),
    clap: l("Palmas", "Clap"),
    rise: l("Subida", "Riser"),
    boom: "Boom",
    rewind: "Rewind",
  })[s];

async function render(s: Synth): Promise<AudioBuffer> {
  const sr = 44100;
  const secs = { horn: 1.6, siren: 2.4, laser: 0.5, kick: 0.6, clap: 0.4, rise: 4, boom: 2.5, rewind: 1.2 }[s];
  const ctx = new OfflineAudioContext(2, Math.floor(sr * secs), sr);
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const noise = () => {
    const b = ctx.createBuffer(1, Math.floor(sr * secs), sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource();
    n.buffer = b;
    return n;
  };
  const env = (g: GainNode, a: number, peak: number, hold: number, rel: number) => {
    g.gain.setValueAtTime(0.0001, 0);
    g.gain.exponentialRampToValueAtTime(peak, a);
    g.gain.setValueAtTime(peak, a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, a + hold + rel);
  };
  if (s === "horn") {
    // Tres golpes de corneta: sierras desafinadas con un filtro.
    for (const [at, len] of [[0, 0.18], [0.24, 0.18], [0.48, 1.0]]) {
      for (const f of [415, 418, 622]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f * 0.92, at);
        o.frequency.exponentialRampToValueAtTime(f, at + 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.16, at + 0.02);
        g.gain.setValueAtTime(0.16, at + len);
        g.gain.exponentialRampToValueAtTime(0.0001, at + len + 0.08);
        const f2 = ctx.createBiquadFilter();
        f2.type = "lowpass";
        f2.frequency.value = 3200;
        o.connect(f2).connect(g).connect(out);
        o.start(at);
        o.stop(at + len + 0.1);
      }
    }
  } else if (s === "siren") {
    const o = ctx.createOscillator();
    o.type = "square";
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 1.6;
    const depth = ctx.createGain();
    depth.gain.value = 260;
    o.frequency.value = 900;
    lfo.connect(depth).connect(o.frequency);
    const g = ctx.createGain();
    env(g, 0.05, 0.12, secs - 0.4, 0.3);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 2600;
    o.connect(f).connect(g).connect(out);
    o.start();
    lfo.start();
  } else if (s === "laser") {
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(2400, 0);
    o.frequency.exponentialRampToValueAtTime(90, 0.45);
    const g = ctx.createGain();
    env(g, 0.005, 0.25, 0.05, 0.4);
    o.connect(g).connect(out);
    o.start();
  } else if (s === "kick") {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, 0);
    o.frequency.exponentialRampToValueAtTime(42, 0.18);
    const g = ctx.createGain();
    env(g, 0.003, 0.9, 0.02, 0.5);
    o.connect(g).connect(out);
    o.start();
  } else if (s === "clap") {
    for (const at of [0, 0.012, 0.026]) {
      const n = noise();
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1500;
      f.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.7, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      n.connect(f).connect(g).connect(out);
      n.start(at);
    }
  } else if (s === "rise") {
    const n = noise();
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 2;
    f.frequency.setValueAtTime(300, 0);
    f.frequency.exponentialRampToValueAtTime(9000, secs - 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, 0);
    g.gain.exponentialRampToValueAtTime(0.5, secs - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, secs);
    n.connect(f).connect(g).connect(out);
    n.start();
  } else if (s === "boom") {
    const n = noise();
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(1800, 0);
    f.frequency.exponentialRampToValueAtTime(60, secs);
    const g = ctx.createGain();
    env(g, 0.005, 1, 0.05, secs - 0.1);
    n.connect(f).connect(g).connect(out);
    n.start();
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(70, 0);
    o.frequency.exponentialRampToValueAtTime(30, 1.2);
    const g2 = ctx.createGain();
    env(g2, 0.005, 0.8, 0.1, 1.3);
    o.connect(g2).connect(out);
    o.start();
  } else {
    // Rebobinar: barrido de ruido y tono hacia arriba que se frena.
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(120, 0);
    o.frequency.exponentialRampToValueAtTime(1400, secs * 0.8);
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(9, 0);
    lfo.frequency.linearRampToValueAtTime(28, secs);
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    const g = ctx.createGain();
    env(g, 0.02, 0.22, secs * 0.6, secs * 0.35);
    const trem = ctx.createGain();
    lfo.connect(depth).connect(trem.gain);
    o.connect(trem).connect(g).connect(out);
    o.start();
    lfo.start();
  }
  return ctx.startRendering();
}

class Sampler {
  pads = $state<Pad[]>(this.read());
  volume = $state(Number(localStorage.getItem("tundra.sampler.vol") ?? 0.8));
  playing = $state<boolean[]>(Array(8).fill(false));
  private cache = new Map<string, Promise<AudioBuffer>>();
  private out: GainNode | null = null;

  private read(): Pad[] {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Pad[] | null;
      if (saved?.length === 8) return saved;
    } catch {
      /* de fábrica */
    }
    return SYNTHS.map((s) => ({ name: synthName(s), synth: s }));
  }

  private save() {
    localStorage.setItem(KEY, JSON.stringify(this.pads));
  }

  private buffer(p: Pad): Promise<AudioBuffer> {
    const key = p.path ?? p.synth ?? "";
    let b = this.cache.get(key);
    if (!b) {
      b = p.path
        ? fetch(fileUrl(p.path)).then((r) => r.arrayBuffer()).then((x) => audioCtx().decodeAudioData(x))
        : render(p.synth ?? "horn");
      b.catch(() => this.cache.delete(key));
      this.cache.set(key, b);
    }
    return b;
  }

  async trigger(i: number) {
    mixer.ensure();
    const p = this.pads[i];
    if (!p) return;
    const ctx = audioCtx();
    if (!this.out) {
      this.out = ctx.createGain();
      this.out.connect(mixer.bus ?? ctx.destination);
    }
    this.out.gain.value = this.volume * this.volume;
    try {
      const buf = await this.buffer(p);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.out);
      this.playing[i] = true;
      src.onended = () => (this.playing[i] = false);
      src.start();
    } catch (e) {
      console.warn("sampler", e);
    }
  }

  setVolume(v: number) {
    this.volume = v;
    localStorage.setItem("tundra.sampler.vol", String(v));
    if (this.out) this.out.gain.value = v * v;
  }

  /** Cambiar el sonido de un pad por un archivo tuyo. */
  async choose(i: number) {
    if (DEMO) return;
    const path = await open({ multiple: false, filters: [{ name: l("Audio", "Audio"), extensions: ["mp3", "wav", "ogg", "flac", "m4a"] }] });
    if (typeof path !== "string") return;
    const name = path.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, "");
    this.pads[i] = { name: name.slice(0, 18), path };
    this.save();
  }

  reset(i: number) {
    this.pads[i] = { name: synthName(SYNTHS[i]), synth: SYNTHS[i] };
    this.save();
  }
}

export const sampler = new Sampler();
