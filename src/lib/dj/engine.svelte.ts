import { storeEnergy } from "../energy";
import { t as tr } from "../i18n.svelte";
import { api, fileUrl, type Track } from "../api";
import { DEMO, demoBuffer } from "../demo";
import { audioCtx, claimOutput, dbToGain, onOutputClaimed } from "../audio/context";
import { makeEq3, setDb, type Eq3 } from "../audio/eq";
import type { AnalyzeOut } from "./analyze.worker";
import AnalyzeWorker from "./analyze.worker?worker";
import { analyzeStructure, loadMarks, saveMarks, snapBar, type Marks, type Structure } from "./structure";

export const HOT_COUNT = 8;
export type FxName = "flanger" | "reverb";

export type Band = "high" | "mid" | "low";
export interface Waves {
  rate: number;
  low: Uint8Array;
  mid: Uint8Array;
  high: Uint8Array;
}
interface Loop {
  start: number;
  end: number;
  beats: number;
}

const KILL_DB = -45;
const CUES_KEY = (id: number) => `tundra.cues.${id}`;

export function analyze(data: Float32Array, sr: number): Promise<AnalyzeOut> {
  return new Promise((resolve, reject) => {
    const w = new AnalyzeWorker();
    w.onmessage = (e: MessageEvent<AnalyzeOut>) => {
      resolve(e.data);
      w.terminate();
    };
    w.onerror = (e) => {
      reject(e);
      w.terminate();
    };
    w.postMessage({ data, sr }, [data.buffer]);
  });
}

export function monoMix(buf: AudioBuffer): Float32Array {
  const out = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) out[i] += d[i] / buf.numberOfChannels;
  }
  return out;
}

/** Respuesta de una sala para la reverb. */
function impulse(ctx: BaseAudioContext, secs: number) {
  const len = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

export class Deck {
  readonly id: "A" | "B";

  track = $state.raw<Track | null>(null);
  loading = $state(false);
  error = $state<string | null>(null);
  waves = $state.raw<Waves | null>(null);
  duration = $state(0);
  bpm = $state<number | null>(null);
  grid = $state(0);
  /** Tonalidad en Camelot ("8A"). */
  key = $state<string | null>(null);
  /** Mantener el tono al cambiar el tempo. */
  keylock = $state(false);
  /** Escuchar este deck por los audífonos de pre-escucha. */
  pfl = $state(false);

  playing = $state(false);
  position = $state(0);
  pitch = $state(0); // %
  range = $state(8); // ±%
  private nudge = 0;
  cue = $state(0);
  hot = $state<(number | null)[]>(Array(HOT_COUNT).fill(null));
  loop = $state<Loop | null>(null);
  /** Intro, final, frases… calculados al cargar. */
  struct = $state.raw<Structure | null>(null);
  /** Puntos de entrada y salida que marcaste tú. */
  marks = $state<Marks>({});
  /** Modo slip: al soltar un loop, roll o hot cue, la canción sigue donde iría. */
  slip = $state(false);
  /** Saltos a hot cues manteniendo el golpe. */
  quantize = $state(localStorage.getItem("dj.quantize") !== "0");
  fx = $state<Record<FxName, boolean>>({ flanger: false, reverb: false });
  /** Hay un roll sonando (botón apretado). */
  rolling = $state<number | null>(null);
  braking = $state(false);
  /** Avisa cuando el deck empieza a sonar (el Auto-DJ aprende de tus mezclas). */
  static onStart: ((d: Deck) => void) | null = null;
  private shadow: { pos: number; ctx: number } | null = null;

  // Mezclador
  trim = $state(0); // dB
  eq = $state<Record<Band, number>>({ high: 0, mid: 0, low: 0 }); // dB
  kill = $state<Record<Band, boolean>>({ high: false, mid: false, low: false });
  filter = $state(0); // -1 (pasa bajos) … 0 … 1 (pasa altos)
  echo = $state(0); // 0…1
  fader = $state(1); // 0…1

  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private anchorCtx = 0;
  private anchorPos = 0;
  private shifter: AudioWorkletNode | null = null;
  private nodes!: {
    pfl: GainNode;
    trim: GainNode;
    eq: Eq3;
    filter: BiquadFilterNode;
    delay: DelayNode;
    feedback: GainNode;
    wet: GainNode;
    fader: GainNode;
    xfade: GainNode;
    meter: AnalyserNode;
    flanger: GainNode;
    reverb: GainNode;
  };

  constructor(id: "A" | "B") {
    this.id = id;
  }

  /** Crea la cadena: fuente → trim → EQ → filtro → (eco) → fader → crossfader → master. */
  connect(bus: AudioNode, cueBus: AudioNode) {
    const ctx = audioCtx();
    const trim = ctx.createGain();
    const eq = makeEq3(ctx, { low: 150, mid: 1000, high: 4000 });
    const filter = ctx.createBiquadFilter();
    filter.type = "allpass";
    filter.Q.value = 1.2;
    const delay = ctx.createDelay(4);
    const feedback = ctx.createGain();
    feedback.gain.value = 0.45;
    const wet = ctx.createGain();
    wet.gain.value = 0;
    const fader = ctx.createGain();
    const xfade = ctx.createGain();
    const meter = ctx.createAnalyser();
    meter.fftSize = 1024;

    trim.connect(eq.input);
    eq.output.connect(filter);
    filter.connect(fader);
    filter.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(wet).connect(fader);
    fader.connect(meter);
    fader.connect(xfade).connect(bus);
    // Pre-escucha: después del EQ y del filtro, antes del fader (como en una consola).
    const pfl = ctx.createGain();
    pfl.gain.value = 0;
    filter.connect(pfl).connect(cueBus);

    // Flanger: retardo muy corto que oscila.
    const fl = ctx.createDelay(0.05);
    fl.delayTime.value = 0.004;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.25;
    const depth = ctx.createGain();
    depth.gain.value = 0.0032;
    lfo.connect(depth).connect(fl.delayTime);
    lfo.start();
    const flFb = ctx.createGain();
    flFb.gain.value = 0.55;
    const flanger = ctx.createGain();
    flanger.gain.value = 0;
    filter.connect(fl);
    fl.connect(flFb).connect(fl);
    fl.connect(flanger).connect(fader);
    // Reverb: sala generada (ruido que se apaga).
    const conv = ctx.createConvolver();
    conv.buffer = impulse(ctx, 2.6);
    const reverb = ctx.createGain();
    reverb.gain.value = 0;
    filter.connect(conv).connect(reverb).connect(fader);

    this.nodes = { pfl, trim, eq, filter, delay, feedback, wet, fader, xfade, meter, flanger, reverb };
    this.applyAll();
  }

  get meter() {
    return this.nodes?.meter;
  }
  get rate() {
    return 1 + this.pitch / 100 + this.nudge;
  }
  get beatLen() {
    return this.bpm ? 60 / this.bpm : 0.5;
  }
  /** BPM efectivo con el pitch aplicado. */
  get liveBpm() {
    return this.bpm ? this.bpm * (1 + this.pitch / 100) : null;
  }

  // ---------- Carga ----------

  private loadId = 0;

  async load(t: Track) {
    const id = ++this.loadId;
    this.stop();
    if (this.recovering) this.recoverTempo();
    if (this.autoLock) this.setKeylock(false);
    this.track = t;
    this.loading = true;
    this.error = null;
    this.waves = null;
    this.buffer = null;
    this.position = 0;
    this.loop = null;
    this.struct = null;
    this.marks = loadMarks(t.id);
    this.shadow = null;
    this.rolling = null;
    this.bpm = t.bpm;
    this.grid = t.beatOffset ?? 0;
    this.key = t.musicKey;
    this.duration = t.duration;
    try {
      const ctx = audioCtx();
      let buf: AudioBuffer;
      if (DEMO) {
        buf = demoBuffer(ctx, t.bpm ?? 120);
      } else {
        const bytes = await (await fetch(fileUrl(t.path))).arrayBuffer();
        if (id !== this.loadId) return;
        buf = await ctx.decodeAudioData(bytes);
      }
      if (id !== this.loadId) return;
      this.buffer = buf;
      this.duration = buf.duration;
      const r = await analyze(monoMix(buf), buf.sampleRate);
      if (id !== this.loadId) return;
      storeEnergy(t,r);
      this.waves = { rate: r.rate, low: r.low, mid: r.mid, high: r.high };
      if (r.bpm) {
        this.bpm = r.bpm;
        this.grid = r.offset;
        if (r.bpm !== t.bpm || r.offset !== t.beatOffset) {
          api.setBpm(t.id, r.bpm, r.offset).catch(() => {});
          t.bpm = r.bpm;
          t.beatOffset = r.offset;
        }
      }
      if (r.key) {
        this.key = r.key;
        if (r.key !== t.musicKey) {
          api.setKey(t.id, r.key).catch(() => {});
          t.musicKey = r.key;
        }
      }
      this.struct = analyzeStructure(this.waves, buf.duration, this.bpm, this.grid);
      this.restoreCues();
      this.position = this.cue;
      this.applyEcho();
    } catch (e) {
      if (id !== this.loadId) return;
      this.error = tr("dj.loadError", { e: String(e) });
    } finally {
      if (id === this.loadId) this.loading = false;
    }
  }

  private restoreCues() {
    const saved = this.track ? localStorage.getItem(CUES_KEY(this.track.id)) : null;
    const d = saved ? JSON.parse(saved) : null;
    this.cue = d?.cue ?? this.grid;
    const hot: (number | null)[] = d?.hot ?? [];
    this.hot = Array.from({ length: HOT_COUNT }, (_, i) => hot[i] ?? null);
  }

  private saveCues() {
    if (!this.track) return;
    localStorage.setItem(CUES_KEY(this.track.id), JSON.stringify({ cue: this.cue, hot: this.hot }));
  }

  // ---------- Transporte ----------

  now(): number {
    if (!this.playing || !this.source) return this.position;
    let p = this.anchorPos + (audioCtx().currentTime - this.anchorCtx) * this.rate;
    const l = this.loop;
    if (l && p >= l.end) p = l.start + ((p - l.start) % (l.end - l.start));
    return Math.min(p, this.duration);
  }

  tick() {
    if (this.playing) this.position = this.now();
  }

  private startSource(at: number) {
    const ctx = audioCtx();
    const src = ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = this.rate;
    if (this.loop) {
      src.loop = true;
      src.loopStart = this.loop.start;
      src.loopEnd = this.loop.end;
    }
    src.connect(this.nodes.trim);
    src.onended = () => {
      if (this.source !== src) return;
      this.source = null;
      this.playing = false;
      this.position = this.duration;
    };
    src.start(0, Math.max(0, Math.min(at, this.duration - 0.001)));
    this.source = src;
    this.anchorCtx = ctx.currentTime;
    this.anchorPos = at;
  }

  private stopSource() {
    const s = this.source;
    if (!s) return;
    this.source = null;
    s.onended = null;
    try {
      s.stop();
    } catch {
      /* ya detenida */
    }
    s.disconnect();
  }

  private reanchor() {
    if (!this.playing || !this.source) return;
    this.anchorPos = this.now();
    this.anchorCtx = audioCtx().currentTime;
  }

  play() {
    if (!this.buffer || this.playing) return;
    if (this.position >= this.duration - 0.05) this.position = 0;
    claimOutput("dj");
    this.startSource(this.position);
    this.playing = true;
    Deck.onStart?.(this);
  }

  pause() {
    if (!this.playing) return;
    this.position = this.now();
    this.stopSource();
    this.playing = false;
  }

  stop() {
    this.pause();
  }

  toggle() {
    this.playing ? this.pause() : this.play();
  }

  seek(t: number) {
    t = Math.max(0, Math.min(t, this.duration));
    if (this.loop && (t < this.loop.start || t >= this.loop.end)) this.exitLoop();
    this.position = t;
    if (this.playing) {
      this.stopSource();
      this.startSource(t);
    }
  }

  private recovery = 0;
  private autoLock = false;

  get canLock() { return !!this.shifter; }
  get recovering() { return this.recovery !== 0; }

  lockForMix() {
    if (!this.keylock && this.canLock) {
      this.setKeylock(true);
      this.autoLock = true;
    }
  }

  private cancelRecovery() {
    clearInterval(this.recovery);
    this.recovery = 0;
  }

  recoverTempo() {
    this.cancelRecovery();
    const initial = this.pitch;
    if (!initial || !this.playing) {
      if (initial) this.writePitch(0);
      if (this.autoLock) this.setKeylock(false);
      return;
    }
    // De 4 a 8 compases con margen para pistas cortas.
    const bars = Math.max(4, Math.min(8, Math.abs(initial) * 2));
    const length = Math.min(bars * 240 / (this.bpm || 120), Math.max(1, (this.duration - this.now()) * .4));
    let last = audioCtx().currentTime;
    let elapsed = 0;
    this.recovery = window.setInterval(() => {
      const now = audioCtx().currentTime;
      elapsed += Math.min(.1, now - last);
      last = now;
      const p = this.playing ? Math.min(1, elapsed / length) : 1;
      const target = Math.round(initial * 50 * (1 + Math.cos(Math.PI * p))) / 100;
      if (target !== this.pitch) this.writePitch(target);
      if (!this.playing || elapsed >= length + .1) {
        this.cancelRecovery();
        if (this.autoLock) this.setKeylock(false);
      }
    }, 25);
  }

  setPitch(p: number) {
    this.cancelRecovery();
    this.writePitch(p);
  }

  private writePitch(p: number) {
    this.reanchor();
    this.pitch = Math.max(-this.range, Math.min(this.range, Math.round(p * 100) / 100));
    this.source?.playbackRate.setValueAtTime(this.rate, audioCtx().currentTime);
    this.applyEcho();
    this.applyKeylock();
  }

  setRange(r: number) {
    this.range = r;
    if (Math.abs(this.pitch) > r) this.setPitch(this.pitch);
  }

  /** Empujón de tempo mientras se mantiene apretado (para cuadrar a oído). */
  setNudge(n: number) {
    this.reanchor();
    this.nudge = n;
    this.source?.playbackRate.setValueAtTime(this.rate, audioCtx().currentTime);
    this.applyKeylock();
  }

  /** Beat de la grilla más cercano hacia atrás (o fracción de beat). */
  private snapBack(t: number, beats = 1) {
    if (!this.bpm) return t;
    const step = this.beatLen * Math.min(1, beats);
    const k = Math.floor((t - this.grid) / step + 1e-6);
    return Math.max(0, this.grid + k * step);
  }

  private snapNearest(t: number) {
    if (!this.bpm) return t;
    const k = Math.round((t - this.grid) / this.beatLen);
    return Math.max(0, this.grid + k * this.beatLen);
  }

  /** CUE: en pausa marca el punto; sonando, vuelve al punto y pausa. */
  cuePress() {
    if (!this.buffer) return;
    if (this.playing) {
      this.pause();
      this.seek(this.cue);
    } else {
      this.cue = this.snapNearest(this.position);
      this.position = this.cue;
      this.saveCues();
    }
  }

  hotCue(i: number) {
    if (!this.buffer) return;
    const h = this.hot[i];
    if (h == null) {
      const next = [...this.hot];
      next[i] = this.snapNearest(this.now());
      this.hot = next;
      this.saveCues();
    } else {
      if (this.slip && this.playing) this.holdShadow();
      this.seek(this.quantized(h));
      if (!this.playing) this.play();
    }
  }

  /** Soltar un hot cue en modo slip: volver a donde iría la canción. */
  hotCueRelease() {
    if (this.slip && this.shadow && !this.loop) this.releaseShadow();
  }

  /** Con quantize, el salto conserva la posición dentro del golpe. */
  private quantized(target: number) {
    if (!this.quantize || !this.bpm || !this.playing) return target;
    const phase = (t: number) => ((((t - this.grid) / this.beatLen) % 1) + 1) % 1;
    let d = phase(this.now()) - phase(target);
    if (d > 0.5) d -= 1;
    if (d < -0.5) d += 1;
    return Math.max(0, target + d * this.beatLen);
  }

  setQuantize(on: boolean) {
    this.quantize = on;
    localStorage.setItem("dj.quantize", on ? "1" : "0");
  }

  setSlip(on: boolean) {
    this.slip = on;
    if (!on) this.shadow = null;
  }

  private holdShadow() {
    if (!this.shadow) this.shadow = { pos: this.now(), ctx: audioCtx().currentTime };
  }

  private shadowPos() {
    const s = this.shadow!;
    return Math.min(this.duration, s.pos + (audioCtx().currentTime - s.ctx) * this.rate);
  }

  private releaseShadow() {
    const t = this.shadowPos();
    this.shadow = null;
    this.seek(t);
  }

  /** Saltar n golpes hacia adelante o atrás (un loop activo se mueve con la canción). */
  beatJump(beats: number) {
    if (!this.buffer) return;
    const d = beats * this.beatLen;
    const t = Math.max(0, Math.min(this.duration - 0.05, this.now() + d));
    if (this.loop) {
      const l = this.loop;
      this.loop = { ...l, start: l.start + d, end: l.end + d };
      if (this.loop.start < 0 || this.loop.end > this.duration) this.loop = null;
      if (this.source) {
        this.source.loop = !!this.loop;
        if (this.loop) {
          this.source.loopStart = this.loop.start;
          this.source.loopEnd = this.loop.end;
        }
      }
    }
    this.position = t;
    if (this.playing) {
      this.stopSource();
      this.startSource(t);
    }
  }

  /** Roll: loop corto mientras mantienes apretado; al soltar sigue donde iría. */
  rollStart(beats: number) {
    if (!this.buffer || !this.playing) return;
    this.holdShadow();
    this.rolling = beats;
    this.reanchor();
    const start = this.snapBack(this.now(), beats);
    this.setLoop(start, start + beats * this.beatLen, beats);
  }

  rollEnd() {
    if (this.rolling == null) return;
    this.rolling = null;
    this.exitLoop(true);
  }

  private setLoop(start: number, end: number, beats: number) {
    if (end > this.duration) return;
    const pos = this.now();
    this.loop = { start, end, beats };
    if (this.source) {
      this.source.loopStart = start;
      this.source.loopEnd = end;
      this.source.loop = true;
      if (pos >= end || pos < start) this.seek(start);
    }
  }

  clearHotCue(i: number) {
    const next = [...this.hot];
    next[i] = null;
    this.hot = next;
    this.saveCues();
  }

  autoLoop(beats: number) {
    if (!this.buffer) return;
    if (this.loop?.beats === beats) return this.exitLoop();
    if (this.slip && this.playing && !this.loop) this.holdShadow();
    this.reanchor();
    const pos = this.now();
    const start = this.loop ? this.loop.start : this.snapBack(pos);
    const end = start + beats * this.beatLen;
    if (end > this.duration) return;
    this.loop = { start, end, beats };
    if (this.source) {
      this.source.loopStart = start;
      this.source.loopEnd = end;
      this.source.loop = true;
      // Si ya pasamos el final del nuevo loop (loop más corto), volver al inicio.
      if (pos >= end) this.seek(start);
    }
  }

  exitLoop(force = false) {
    if (!this.loop) return;
    this.reanchor();
    if (this.source) this.source.loop = false;
    this.loop = null;
    if ((force || this.slip) && this.shadow) this.releaseShadow();
  }

  // ---------- Puntos de mezcla ----------

  /** Entrada efectiva: la tuya, o el final de la intro detectado. */
  get mixIn() {
    return this.marks.mixIn ?? this.struct?.intro ?? this.grid;
  }
  /** Salida efectiva: la tuya, o el comienzo del final detectado. */
  get mixOut() {
    return this.marks.mixOut ?? this.struct?.outro ?? Math.max(0, this.duration - 20);
  }
  /** Donde de verdad termina el sonido. */
  get end() {
    return this.struct?.end ?? this.duration;
  }

  /** Marca la entrada o la salida aquí (o la borra con `null`). */
  setMark(kind: "mixIn" | "mixOut", t: number | null = this.now()) {
    if (!this.track) return;
    const v = t == null ? undefined : this.struct && this.bpm ? snapBar(this.struct, t) : t;
    this.marks = { ...this.marks, [kind]: v };
    saveMarks(this.track.id, this.marks);
  }

  // ---------- Efectos ----------

  toggleFx(name: FxName) {
    this.fx[name] = !this.fx[name];
    const node = name === "flanger" ? this.nodes.flanger : this.nodes.reverb;
    node.gain.setTargetAtTime(this.fx[name] ? (name === "flanger" ? 0.75 : 0.55) : 0, audioCtx().currentTime, 0.05);
  }

  /** Silencia la entrada (el eco y la reverb siguen sonando hasta apagarse). */
  mute(on: boolean) {
    this.nodes.trim.gain.setTargetAtTime(on ? 0 : dbToGain(this.trim), audioCtx().currentTime, 0.008);
  }

  /** Freno de tornamesa: la canción se detiene en `beats` golpes. */
  brake(beats = 2) {
    if (!this.playing || this.braking) return Promise.resolve();
    this.braking = true;
    const len = Math.max(0.4, beats * this.beatLen);
    const t0 = performance.now();
    return new Promise<void>((done) => {
      const id = window.setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / (len * 1000));
        this.setNudge(-(1 + this.pitch / 100) * (1 - Math.pow(1 - p, 2)) * 0.985);
        if (p >= 1) {
          clearInterval(id);
          this.pause();
          this.setNudge(0);
          this.braking = false;
          done();
        }
      }, 16);
    });
  }

  /** Spinback: la canción gira hacia atrás y se detiene. */
  spinback() {
    if (!this.buffer || !this.playing || this.braking) return;
    const ctx = audioCtx();
    const pos = this.now();
    const span = Math.min(pos, 2.2);
    if (span < 0.2) return void this.pause();
    const sr = this.buffer.sampleRate;
    const len = Math.floor(span * sr);
    const from = Math.floor((pos - span) * sr);
    const rev = ctx.createBuffer(this.buffer.numberOfChannels, len, sr);
    for (let c = 0; c < this.buffer.numberOfChannels; c++) {
      const src = this.buffer.getChannelData(c).subarray(from, from + len);
      const dst = rev.getChannelData(c);
      for (let i = 0; i < len; i++) dst[i] = src[len - 1 - i];
    }
    this.pause();
    const node = ctx.createBufferSource();
    node.buffer = rev;
    const now = ctx.currentTime;
    node.playbackRate.setValueAtTime(3, now);
    node.playbackRate.exponentialRampToValueAtTime(0.25, now + 0.9);
    node.connect(this.nodes.trim);
    node.start(now, 0);
    node.stop(now + 1);
    // Recorrido aproximado: integral de la velocidad durante 0.9 s.
    this.position = Math.max(0, pos - Math.min(span, 1.25));
  }

  /** Eco de salida: la última frase rebota y la canción se calla. */
  async echoOut(beats = 1) {
    if (!this.playing) return;
    const prev = this.echo;
    this.setEcho(1);
    this.nodes.feedback.gain.setTargetAtTime(0.62, audioCtx().currentTime, 0.02);
    await new Promise((r) => setTimeout(r, beats * this.beatLen * 1000));
    this.mute(true);
    await new Promise((r) => setTimeout(r, 4000));
    this.pause();
    this.mute(false);
    this.nodes.feedback.gain.setTargetAtTime(0.45, audioCtx().currentTime, 0.02);
    this.setEcho(prev);
  }

  /** Iguala el tempo al otro deck y alinea los beats. */
  syncTo(other: Deck) {
    if (!this.bpm || !other.bpm) return;
    const target = other.bpm * (1 + other.pitch / 100);
    let p = (target / this.bpm - 1) * 100;
    if (Math.abs(p) > this.range) this.range = Math.abs(p) > 16 ? 50 : 16;
    this.setPitch(p);
    if (other.playing && this.buffer) {
      const otherPhase = ((((other.now() - other.grid) / other.beatLen) % 1) + 1) % 1;
      const pos = this.now();
      const k = Math.round((pos - this.grid) / this.beatLen - otherPhase);
      this.seek(this.grid + (k + otherPhase) * this.beatLen);
    }
  }

  // ---------- Keylock ----------

  /** Mixer lo llama cuando ya cargó el procesador de keylock. */
  attachShifter(node: AudioWorkletNode) {
    this.shifter = node;
    node.connect(this.nodes.eq.input);
    this.setKeylock(this.keylock);
  }

  setKeylock(on: boolean) {
    this.autoLock = false;
    this.keylock = on;
    if (!this.nodes || !this.shifter) return;
    const { trim, eq } = this.nodes;
    trim.disconnect();
    trim.connect(on ? this.shifter : eq.input);
    this.applyKeylock();
  }

  /** Con keylock, el tono se corrige en la proporción inversa a la velocidad. */
  private applyKeylock() {
    const ratio = this.shifter?.parameters.get("ratio");
    if (!ratio) return;
    ratio.setValueAtTime(this.keylock && !this.braking ? 1 / this.rate : 1, audioCtx().currentTime);
  }

  setPfl(on: boolean) {
    this.pfl = on;
    this.nodes?.pfl.gain.setTargetAtTime(on ? 1 : 0, audioCtx().currentTime, 0.01);
  }

  // ---------- Mezclador ----------

  setTrim(db: number) {
    this.trim = db;
    this.nodes.trim.gain.setTargetAtTime(dbToGain(db), audioCtx().currentTime, 0.015);
  }

  setEq(b: Band, db: number) {
    this.eq[b] = db;
    this.applyEq(b);
  }

  toggleKill(b: Band) {
    this.kill[b] = !this.kill[b];
    this.applyEq(b);
  }

  private applyEq(b: Band) {
    const node = b === "low" ? this.nodes.eq.low : b === "mid" ? this.nodes.eq.mid : this.nodes.eq.high;
    setDb(node, this.kill[b] ? KILL_DB : this.eq[b] <= -25.5 ? KILL_DB : this.eq[b]);
  }

  setFilter(v: number) {
    this.filter = v;
    const f = this.nodes.filter;
    const t = audioCtx().currentTime;
    const a = Math.abs(v);
    if (a < 0.03) {
      f.type = "allpass";
      f.frequency.setTargetAtTime(1000, t, 0.01);
    } else if (v < 0) {
      f.type = "lowpass";
      f.frequency.setTargetAtTime(20000 * Math.pow(120 / 20000, a), t, 0.02);
    } else {
      f.type = "highpass";
      f.frequency.setTargetAtTime(25 * Math.pow(9000 / 25, a), t, 0.02);
    }
  }

  setEcho(v: number) {
    this.echo = v;
    this.nodes.wet.gain.setTargetAtTime(v * 0.8, audioCtx().currentTime, 0.03);
  }

  /** Eco a 3/4 de beat, siguiendo el tempo. */
  private applyEcho() {
    if (!this.nodes) return;
    const time = Math.min(3.9, (this.beatLen * 0.75) / this.rate);
    this.nodes.delay.delayTime.setTargetAtTime(time, audioCtx().currentTime, 0.05);
  }

  setFader(v: number) {
    this.fader = v;
    this.nodes.fader.gain.setTargetAtTime(v * v, audioCtx().currentTime, 0.01);
  }

  setXfadeGain(g: number) {
    this.nodes.xfade.gain.setTargetAtTime(g, audioCtx().currentTime, 0.01);
  }

  private applyAll() {
    this.setTrim(this.trim);
    (["high", "mid", "low"] as Band[]).forEach((b) => this.applyEq(b));
    this.setFilter(this.filter);
    this.setEcho(this.echo);
    this.setFader(this.fader);
    this.applyEcho();
  }
}

class Mixer {
  a = new Deck("A");
  b = new Deck("B");
  crossfader = $state(0); // -1 = solo A, 1 = solo B
  master = $state(0.9);
  /** 0 = audífonos solo con lo pre-escuchado, 1 = solo la salida principal. */
  cueMix = $state(0.3);
  cueDevice = $state("");
  cueDevices = $state<{ id: string; label: string }[]>([]);
  cueError = $state<string | null>(null);
  recording = $state(false);
  recSecs = $state(0);
  private recBytes = 0;
  private recNode: AudioWorkletNode | null = null;
  private recQueue: Promise<void> = Promise.resolve();
  private cuePflGain: GainNode | null = null;
  private cueMasterGain: GainNode | null = null;
  private cueEl: HTMLAudioElement | null = null;
  private cueStream: MediaStreamAudioDestinationNode | null = null;
  private masterGain: GainNode | null = null;
  /** Suma de los decks antes del master (el sampler también entra aquí). */
  bus: GainNode | null = null;
  masterMeter: AnalyserNode | null = null;
  private raf = 0;
  private views = 0;

  constructor() {
    onOutputClaimed("dj", () => {
      this.a.pause();
      this.b.pause();
    });
  }

  ensure() {
    if (this.masterGain) return;
    const ctx = audioCtx();
    const bus = (this.bus = ctx.createGain());
    const master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    const meter = ctx.createAnalyser();
    meter.fftSize = 1024;
    bus.connect(master).connect(limiter).connect(meter);
    limiter.connect(ctx.destination);
    this.masterGain = master;
    this.masterMeter = meter;

    // Audífonos: mezcla de lo pre-escuchado (PFL) y la salida principal, hacia otra salida de audio.
    const cueBus = ctx.createGain();
    this.cuePflGain = ctx.createGain();
    this.cueMasterGain = ctx.createGain();
    this.cueStream = ctx.createMediaStreamDestination();
    cueBus.connect(this.cuePflGain).connect(this.cueStream);
    limiter.connect(this.cueMasterGain).connect(this.cueStream);

    this.a.connect(bus, cueBus);
    this.b.connect(bus, cueBus);
    this.setMaster(this.master);
    this.setCrossfader(this.crossfader);
    this.setCueMix(this.cueMix);
    this.loadWorklets(limiter);
  }

  /** Carga los procesadores de keylock y grabación (archivos en /public/worklets). */
  private async loadWorklets(limiter: AudioNode) {
    const ctx = audioCtx();
    try {
      await Promise.all([ctx.audioWorklet.addModule("/worklets/pitch-shifter.js"), ctx.audioWorklet.addModule("/worklets/recorder.js")]);
    } catch (e) {
      console.warn("worklets", e);
      return;
    }
    for (const d of [this.a, this.b]) {
      d.attachShifter(new AudioWorkletNode(ctx, "pitch-shifter", { outputChannelCount: [2] }));
    }
    const rec = new AudioWorkletNode(ctx, "tundra-recorder", { numberOfOutputs: 1, outputChannelCount: [1] });
    const mute = ctx.createGain();
    mute.gain.value = 0;
    limiter.connect(rec).connect(mute).connect(ctx.destination);
    rec.port.onmessage = (e) => {
      if (e.data === "done") return;
      const bytes = new Uint8Array(e.data as ArrayBuffer);
      this.recBytes += bytes.length;
      this.recSecs = this.recBytes / (ctx.sampleRate * 4);
      this.recQueue = this.recQueue.then(() => api.recAppend(bytes)).catch(() => {});
    };
    this.recNode = rec;
  }

  // ---------- Audífonos de pre-escucha ----------

  setCueMix(v: number) {
    this.cueMix = v;
    const t = audioCtx().currentTime;
    this.cuePflGain?.gain.setTargetAtTime(Math.cos((v * Math.PI) / 2), t, 0.01);
    this.cueMasterGain?.gain.setTargetAtTime(Math.sin((v * Math.PI) / 2), t, 0.01);
  }

  async listDevices(askNames = false) {
    try {
      if (askNames) {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((tk) => tk.stop());
      }
      const all = await navigator.mediaDevices.enumerateDevices();
      this.cueDevices = all
        .filter((d) => d.kind === "audiooutput" && d.deviceId !== "communications")
        .map((d, i) => ({ id: d.deviceId, label: d.label || `${tr("dj.output")} ${i + 1}` }));
    } catch (e) {
      this.cueError = String(e);
    }
  }

  async setCueDevice(id: string) {
    this.ensure();
    this.cueDevice = id;
    this.cueError = null;
    if (!id) {
      this.cueEl?.pause();
      return;
    }
    if (!this.cueEl) {
      this.cueEl = new Audio();
      this.cueEl.srcObject = this.cueStream!.stream;
    }
    try {
      await (this.cueEl as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(id);
      await this.cueEl.play();
    } catch (e) {
      this.cueError = String(e);
      this.cueDevice = "";
    }
  }

  // ---------- Grabar la mezcla ----------

  get canRecord() {
    return !!this.recNode;
  }

  async startRecording(path: string) {
    if (!this.recNode || this.recording) return;
    await api.recStart(path, audioCtx().sampleRate, 2);
    this.recBytes = 0;
    this.recSecs = 0;
    this.recording = true;
    this.recNode.port.postMessage("start");
  }

  async stopRecording(): Promise<number> {
    if (!this.recNode || !this.recording) return 0;
    const done = new Promise<void>((resolve) => {
      const prev = this.recNode!.port.onmessage!;
      this.recNode!.port.onmessage = (e) => {
        if (e.data === "done") {
          this.recNode!.port.onmessage = prev;
          resolve();
        } else prev.call(this.recNode!.port, e);
      };
    });
    this.recNode.port.postMessage("stop");
    await done;
    await this.recQueue;
    this.recording = false;
    return api.recStop();
  }

  other(d: Deck) {
    return d === this.a ? this.b : this.a;
  }

  setCrossfader(x: number, snap = true) {
    this.crossfader = snap && Math.abs(x) < 0.03 ? 0 : x;
    const t = ((this.crossfader + 1) / 2) * (Math.PI / 2); // curva de potencia constante
    this.a.setXfadeGain(Math.cos(t));
    this.b.setXfadeGain(Math.sin(t));
  }

  setMaster(v: number) {
    this.master = v;
    this.masterGain?.gain.setTargetAtTime(v * v, audioCtx().currentTime, 0.01);
  }

  /** La vista DJ llama a esto al montarse: actualiza posiciones cada cuadro. */
  attach() {
    this.ensure();
    this.views++;
    if (this.views === 1) {
      const loop = () => {
        this.a.tick();
        this.b.tick();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    return () => {
      this.views--;
      if (this.views === 0) cancelAnimationFrame(this.raf);
    };
  }
}

export const mixer = new Mixer();
