import { t, type Key } from "./i18n.svelte";
import { fileUrl, type Track } from "./api";
import { albumKey, library } from "./library.svelte";
import { api } from "./api";
import { audioCtx, claimOutput, dbToGain, onOutputClaimed } from "./audio/context";
import { measureGain } from "./audio/loudness";
import { DEMO } from "./demo";
import { prefs } from "./prefs.svelte";
import { stats } from "./stats.svelte";
import { makeEq3, setDb, type Eq3 } from "./audio/eq";

export interface QueueItem {
  uid: number;
  track: Track;
  /** Agregada sola por "Sigue sonando". */
  auto?: boolean;
}

type Repeat = "off" | "all" | "one";
export type EqBand = "bass" | "mid" | "treble";
export const PRESET_LABELS: Record<string, Key> = {
  flat: "eq.flat",
  bassBoost: "eq.bassBoost",
  vocal: "eq.vocal",
  bright: "eq.bright",
  party: "eq.party",
  soft: "eq.soft",
};

export const EQ_PRESETS: Record<string, Record<EqBand, number>> = {
  flat: { bass: 0, mid: 0, treble: 0 },
  bassBoost: { bass: 7, mid: 0, treble: 1 },
  vocal: { bass: -2, mid: 4, treble: 2 },
  bright: { bass: 0, mid: -1, treble: 6 },
  party: { bass: 6, mid: -2, treble: 4 },
  soft: { bass: 2, mid: -2, treble: -4 },
};

const STORE = "tundra.player";
let nextUid = 1;
const wrap = (track: Track): QueueItem => ({ uid: nextUid++, track });

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Slot {
  audio: HTMLAudioElement;
  /** Fundido de entrada/salida (crossfade). */
  fade: GainNode | null;
  /** Normalización de volumen de la canción cargada. */
  level: GainNode | null;
  /** uid de la canción ya cargada de antemano en este reproductor, o 0. */
  preloaded: number;
}

class Player {
  /** Dos reproductores: uno suena y el otro tiene lista la siguiente canción. */
  private slots: Slot[] = [0, 1].map(() => ({ audio: new Audio(), fade: null, level: null, preloaded: 0 }));
  private active = 0;
  private get cur() { return this.slots[this.active]; }
  private get other() { return this.slots[1 - this.active]; }
  private fadeTimer = 0;
  private fading = false;
  /** Segundos escuchados de la canción actual, para el historial. */
  private listened = 0;
  private lastTime = 0;
  private measuring = new Set<number>();

  /** Orden sin mezclar, para volver a él al apagar el aleatorio. */
  private original: QueueItem[] = [];

  queue = $state.raw<QueueItem[]>([]);
  index = $state(-1);
  playing = $state(false);
  time = $state(0);
  playbackTime() { return DEMO ? this.time : this.cur.audio.currentTime; }
  duration = $state(0);
  volume = $state(0.8);
  muted = $state(false);
  shuffle = $state(false);
  repeat = $state<Repeat>("off");
  /** Álbumes escuchados hace poco (claves), el más reciente primero. */
  recent = $state<string[]>([]);
  toast = $state<string | null>(null);
  eq = $state<Record<EqBand, number>>({ bass: 0, mid: 0, treble: 0 });
  private eqNodes: Eq3 | null = null;
  private gain: GainNode | null = null;
  /** Para el visualizador de la pantalla "Ahora suena". */
  analyser: AnalyserNode | null = null;

  current = $derived(this.queue[this.index]?.track ?? null);
  upNext = $derived(this.queue.slice(this.index + 1));

  constructor() {
    for (const slot of this.slots) {
      const a = slot.audio;
      a.preload = "auto";
      a.crossOrigin = "anonymous"; // necesario para pasar el audio por el ecualizador
      const mine = () => slot === this.cur;
      a.addEventListener("timeupdate", () => mine() && this.onTime());
      a.addEventListener("durationchange", () => mine() && (this.duration = a.duration || 0));
      a.addEventListener("play", () => {
        if (!mine()) return;
        this.playing = true;
        claimOutput("player");
      });
      a.addEventListener("pause", () => mine() && !this.fading && (this.playing = false));
      a.addEventListener("ended", () => mine() && this.onEnded());
      a.addEventListener("error", () => {
        if (!mine() || !this.current || !a.getAttribute("src")) return;
        this.flash(t("player.cantPlay", { title: this.current.title }));
        if (this.index < this.queue.length - 1) this.next();
      });
    }
    onOutputClaimed("player", () => this.pause());
    this.setupMediaSession();
    window.addEventListener("beforeunload", () => {
      this.finishListen();
      this.save();
    });
    setInterval(() => this.save(), 5000);
    // Si la biblioteca se recarga (por ejemplo tras editar etiquetas), actualizar la cola.
    window.addEventListener("tundra:tracks", () => {
      const swap = (i: QueueItem) => {
        const fresh = library.byId.get(i.track.id);
        if (fresh && fresh !== i.track) i.track = fresh;
      };
      this.queue.forEach(swap);
      this.original.forEach(swap);
      this.queue = [...this.queue];
    });
  }

  // ---------- Audio: reproductores → ecualizador → volumen → salida ----------

  private ensureGraph() {
    if (this.eqNodes) return;
    const ctx = audioCtx();
    this.eqNodes = makeEq3(ctx, { low: 120, mid: 1000, high: 6000 });
    for (const slot of this.slots) {
      const src = ctx.createMediaElementSource(slot.audio);
      slot.level = ctx.createGain();
      slot.fade = ctx.createGain();
      slot.fade.gain.value = slot === this.cur ? 1 : 0;
      src.connect(slot.level).connect(slot.fade).connect(this.eqNodes.input);
      slot.audio.volume = 1;
    }
    // Con Web Audio el navegador ignora audio.volume: el volumen va en este nodo.
    this.gain = ctx.createGain();
    this.eqNodes.output.connect(this.gain).connect(ctx.destination);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;
    this.gain.connect(this.analyser);
    this.applyEq();
    this.applyVolume();
    this.applyLevel(this.cur, this.current);
  }

  /** Normalización: sube o baja la canción según su ReplayGain (o lo mide si no lo tiene). */
  private applyLevel(slot: Slot, track: Track | null) {
    if (!slot.level || !track) return;
    const db = prefs.normalize && track.replayGain != null ? track.replayGain : 0;
    // Nunca subir tanto que sature: como máximo +6 dB.
    slot.level.gain.setTargetAtTime(dbToGain(Math.min(6, db)), slot.level.context.currentTime, 0.05);
    if (prefs.normalize && track.replayGain == null) this.measure(track);
  }

  private async measure(track: Track) {
    if (DEMO || this.measuring.has(track.id) || track.duration > 20 * 60) return;
    this.measuring.add(track.id);
    try {
      const data = await (await fetch(fileUrl(track.path))).arrayBuffer();
      const gain = await measureGain(audioCtx(), data);
      track.replayGain = Math.round(gain * 100) / 100;
      api.setReplayGain(track.id, track.replayGain).catch(() => {});
      for (const slot of this.slots) {
        const item = this.queue.find((i) => i.track.id === track.id);
        if (item && (slot === this.cur ? this.current?.id === track.id : slot.preloaded === item.uid)) {
          this.applyLevel(slot, track);
        }
      }
    } catch {
      /* archivo raro: se queda sin normalizar */
    } finally {
      this.measuring.delete(track.id);
    }
  }

  /** Vuelve a aplicar la normalización (al cambiar la opción). */
  refreshLevel() {
    this.applyLevel(this.cur, this.current);
  }

  private applyEq() {
    if (!this.eqNodes) return;
    setDb(this.eqNodes.low, this.eq.bass);
    setDb(this.eqNodes.mid, this.eq.mid);
    setDb(this.eqNodes.high, this.eq.treble);
  }

  setEq(band: EqBand, db: number) {
    this.eq[band] = Math.round(Math.max(-12, Math.min(12, db)) * 2) / 2;
    this.applyEq();
  }

  /** Reemplaza las tres bandas de una vez (ecualizador por salida). */
  setEqAll(eq: Record<EqBand, number>) {
    this.eq = { bass: eq.bass ?? 0, mid: eq.mid ?? 0, treble: eq.treble ?? 0 };
    this.applyEq();
  }

  usePreset(name: string) {
    const p = EQ_PRESETS[name];
    if (!p) return;
    this.eq = { ...p };
    this.applyEq();
  }

  /** Detenerse al terminar la canción actual (temporizador para dormir). */
  stopAtEnd = $state(false);
  /** Si está definido, se llama cuando la cola se acaba para seguir con canciones parecidas. */
  extend: ((seeds: Track[], inQueue: Set<number>) => Track[]) | null = null;

  /** Agrega canciones de "Sigue sonando" al final de la cola. Devuelve si agregó algo. */
  private extendQueue(): boolean {
    if (!this.extend || this.repeat !== "off") return false;
    const seeds = this.queue.slice(Math.max(0, this.index - 4), this.index + 1).map((x) => x.track);
    const picks = this.extend(seeds, new Set(this.queue.slice(-60).map((x) => x.track.id)));
    if (!picks.length) return false;
    const items = picks.map((tr) => ({ ...wrap(tr), auto: true }));
    this.queue = [...this.queue, ...items];
    this.original.push(...items);
    return true;
  }

  pause() {
    this.cancelFade();
    this.cur.audio.pause();
  }

  // ---------- Reproducción ----------

  private nextIndex(): number | null {
    if (this.index < this.queue.length - 1) return this.index + 1;
    if (this.repeat === "all" && this.queue.length) return 0;
    return null;
  }

  /** Si había un fundido a medias, lo termina de golpe. */
  private cancelFade() {
    if (!this.fading) return;
    clearTimeout(this.fadeTimer);
    this.fading = false;
    const old = this.other;
    old.audio.pause();
    const now = audioCtx().currentTime;
    old.fade?.gain.cancelScheduledValues(now);
    old.fade?.gain.setValueAtTime(0, now);
    this.cur.fade?.gain.cancelScheduledValues(now);
    this.cur.fade?.gain.setValueAtTime(1, now);
  }

  private load(autoplay = true, startAt = 0) {
    this.finishListen();
    this.cancelFade();
    const tr = this.current;
    const item = this.queue[this.index];
    // Si el otro reproductor ya tenía esta canción lista, se usa ese (arranca al instante).
    if (item && this.other.preloaded === item.uid && autoplay && !startAt) {
      this.cur.audio.pause();
      this.active = 1 - this.active;
      const now = audioCtx().currentTime;
      this.other.fade?.gain.setValueAtTime(0, now);
      this.cur.fade?.gain.setValueAtTime(1, now);
    }
    const a = this.cur.audio;
    this.other.audio.pause();
    this.other.preloaded = 0;
    if (!tr || !item) {
      a.removeAttribute("src");
      a.load();
      this.time = this.duration = 0;
      return;
    }
    if (DEMO) {
      // La demo no tiene archivos de audio: solo se muestra la canción.
      this.time = startAt;
      this.duration = tr.duration;
      this.updateMediaSession();
      return;
    }
    if (this.cur.preloaded !== item.uid) {
      a.src = fileUrl(tr.path);
      if (startAt) a.currentTime = startAt;
    } else if (startAt) a.currentTime = startAt;
    else if (a.currentTime > 0.5) a.currentTime = 0;
    this.cur.preloaded = 0;
    this.time = this.lastTime = startAt;
    this.duration = tr.duration;
    this.applyVolume();
    if (autoplay) {
      this.ensureGraph();
      this.applyLevel(this.cur, tr);
      a.play().catch(() => {});
    }
    this.updateMediaSession();
    this.rememberAlbum(tr);
  }

  private onTime() {
    const a = this.cur.audio;
    const now = a.currentTime;
    const delta = now - this.lastTime;
    if (delta > 0 && delta < 2 && !a.paused) this.listened += delta;
    this.lastTime = now;
    this.time = now;
    if (this.fading || this.repeat === "one" || this.stopAtEnd) return;
    const left = (a.duration || this.duration) - now;
    let ni = this.nextIndex();
    if (ni == null && isFinite(left) && left < prefs.crossfade + 20 && this.extendQueue()) ni = this.nextIndex();
    if (ni == null || !isFinite(left)) return;
    const cf = prefs.crossfade;
    // Cargar la siguiente canción con tiempo, para que entre sin pausa.
    const next = this.queue[ni];
    if (left < cf + 15 && this.other.preloaded !== next.uid) {
      this.other.preloaded = next.uid;
      this.other.audio.src = fileUrl(next.track.path);
      this.other.audio.load();
      if (this.eqNodes) this.applyLevel(this.other, next.track);
    }
    if (cf > 0 && left <= cf && left > 0.3 && !a.paused) this.crossfadeTo(ni, Math.min(cf, left));
  }

  private crossfadeTo(ni: number, secs: number) {
    this.ensureGraph();
    this.finishListen();
    const from = this.cur;
    this.index = ni;
    const item = this.queue[ni];
    const to = this.other;
    if (to.preloaded !== item.uid) to.audio.src = fileUrl(item.track.path);
    to.preloaded = 0;
    this.active = 1 - this.active;
    this.fading = true;
    const now = audioCtx().currentTime;
    to.fade!.gain.cancelScheduledValues(now);
    to.fade!.gain.setValueAtTime(0, now);
    to.fade!.gain.linearRampToValueAtTime(1, now + secs);
    from.fade!.gain.cancelScheduledValues(now);
    from.fade!.gain.setValueAtTime(from.fade!.gain.value, now);
    from.fade!.gain.linearRampToValueAtTime(0, now + secs);
    this.applyLevel(to, item.track);
    to.audio.currentTime = 0;
    to.audio.play().catch(() => {});
    this.time = this.lastTime = 0;
    this.duration = item.track.duration;
    this.updateMediaSession();
    this.rememberAlbum(item.track);
    this.fadeTimer = window.setTimeout(() => {
      this.fading = false;
      from.audio.pause();
    }, secs * 1000 + 50);
  }

  /** Guarda en el historial la canción que estaba sonando, si se escuchó lo suficiente. */
  private finishListen() {
    const tr = this.current;
    const secs = this.listened;
    this.listened = 0;
    if (!tr || DEMO) return;
    if (secs >= 30 || (tr.duration > 0 && secs >= tr.duration * 0.5)) stats.add(tr.id, Math.round(secs));
    window.dispatchEvent(new CustomEvent("tundra:listened", { detail: { track: tr, secs } }));
  }

  /** Reemplaza la cola con `tracks` y empieza en `start`. */
  playList(tracks: Track[], start = 0) {
    if (!tracks.length) return;
    const items = tracks.map(wrap);
    this.original = items;
    if (this.shuffle) {
      const first = items[start];
      this.queue = [first, ...shuffled(items.filter((i) => i !== first))];
      this.index = 0;
    } else {
      this.queue = items;
      this.index = start;
    }
    this.load();
  }

  /** Solo para el modo demo: muestra una canción "sonando" sin cargar audio. */
  preview(tracks: Track[], start: number, time: number) {
    this.queue = this.original = tracks.map(wrap);
    this.index = start;
    this.time = time;
    this.duration = tracks[start].duration;
    this.playing = true;
  }

  shufflePlay(tracks: Track[]) {
    this.shuffle = true;
    this.playList(tracks, Math.floor(Math.random() * tracks.length));
  }

  playNext(tracks: Track[]) {
    if (!this.current) return this.playList(tracks);
    const items = tracks.map(wrap);
    const q = [...this.queue];
    q.splice(this.index + 1, 0, ...items);
    this.queue = q;
    const cur = this.queue[this.index];
    const o = this.original.indexOf(cur);
    this.original.splice(o + 1, 0, ...items);
    this.flash(tracks.length === 1 ? t("player.playsNext") : t("player.nNext", { n: tracks.length }));
  }

  addToQueue(tracks: Track[]) {
    if (!this.current) return this.playList(tracks);
    const items = tracks.map(wrap);
    this.queue = [...this.queue, ...items];
    this.original.push(...items);
    this.flash(tracks.length === 1 ? t("player.addedQueue") : t("player.nQueue", { n: tracks.length }));
  }

  removeAt(i: number) {
    if (i === this.index) return;
    const item = this.queue[i];
    this.queue = this.queue.filter((_, k) => k !== i);
    this.original = this.original.filter((x) => x !== item);
    if (i < this.index) this.index--;
  }

  jumpTo(i: number) {
    this.index = i;
    this.load();
  }

  toggle() {
    if (!this.current) return;
    const a = this.cur.audio;
    if (a.paused) {
      this.ensureGraph();
      if (!a.getAttribute("src")) this.load();
      else a.play().catch(() => {});
    } else this.pause();
  }

  next() {
    const ni = this.nextIndex();
    if (ni != null) {
      this.index = ni;
      this.load();
    } else {
      this.pause();
      this.cur.audio.currentTime = 0;
    }
  }

  prev() {
    if (this.cur.audio.currentTime > 3 || this.index === 0) {
      this.seek(0);
    } else {
      this.index--;
      this.load();
    }
  }

  private onEnded() {
    if (this.stopAtEnd) {
      this.stopAtEnd = false;
      this.finishListen();
      this.playing = false;
      window.dispatchEvent(new CustomEvent("tundra:stopped"));
      return;
    }
    if (this.repeat === "one") {
      this.finishListen();
      this.seek(0);
      this.cur.audio.play().catch(() => {});
      return;
    }
    let ni = this.nextIndex();
    if (ni == null && this.extendQueue()) ni = this.nextIndex();
    if (ni == null) {
      this.finishListen();
      this.playing = false;
      return;
    }
    this.index = ni;
    this.load();
  }

  seek(t: number) {
    this.cancelFade();
    this.cur.audio.currentTime = t;
    this.time = this.lastTime = t;
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    this.muted = false;
    this.applyVolume();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyVolume();
  }

  private applyVolume() {
    const v = this.muted ? 0 : this.volume ** 2;
    if (this.gain) {
      this.gain.gain.setTargetAtTime(v, this.gain.context.currentTime, 0.02);
    } else {
      for (const slot of this.slots) slot.audio.volume = v;
    }
  }

  toggleShuffle() {
    this.shuffle = !this.shuffle;
    const cur = this.queue[this.index];
    if (!cur) return;
    if (this.shuffle) {
      const rest = this.original.filter((i) => i !== cur);
      this.queue = [cur, ...shuffled(rest)];
      this.index = 0;
    } else {
      this.queue = [...this.original];
      this.index = Math.max(0, this.queue.indexOf(cur));
    }
  }

  cycleRepeat() {
    this.repeat = this.repeat === "off" ? "all" : this.repeat === "all" ? "one" : "off";
  }

  isCurrent(t: Track) {
    return this.current?.id === t.id;
  }

  flash(msg: string) {
    this.toast = msg;
    setTimeout(() => {
      if (this.toast === msg) this.toast = null;
    }, 2600);
  }

  private rememberAlbum(t: Track) {
    const key = albumKey(t);
    this.recent = [key, ...this.recent.filter((k) => k !== key)].slice(0, 12);
  }

  // ---------- Teclas multimedia y panel de Windows ----------

  private setupMediaSession() {
    const ms = navigator.mediaSession;
    if (!ms) return;
    ms.setActionHandler("play", () => this.toggle());
    ms.setActionHandler("pause", () => this.toggle());
    ms.setActionHandler("nexttrack", () => this.next());
    ms.setActionHandler("previoustrack", () => this.prev());
    ms.setActionHandler("seekto", (d) => d.seekTime != null && this.seek(d.seekTime));
  }

  private updateMediaSession() {
    const t = this.current;
    if (!t || !navigator.mediaSession) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title,
      artist: t.artist,
      album: t.album,
      artwork: t.cover ? [{ src: fileUrl(t.cover), sizes: "512x512" }] : [],
    });
  }

  // ---------- Guardar y restaurar la sesión ----------

  save() {
    const data = {
      queue: this.queue.map((i) => i.track.id),
      original: this.original.map((i) => this.queue.indexOf(i)),
      index: this.index,
      time: this.time,
      volume: this.volume,
      muted: this.muted,
      shuffle: this.shuffle,
      repeat: this.repeat,
      recent: this.recent,
      eq: this.eq,
    };
    localStorage.setItem(STORE, JSON.stringify(data));
  }

  /** Se llama cuando la biblioteca ya cargó. No arranca a sonar. */
  restore() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) ?? "null");
      if (!d) return;
      this.volume = d.volume ?? 0.8;
      this.muted = !!d.muted;
      this.shuffle = !!d.shuffle;
      this.repeat = d.repeat ?? "off";
      this.recent = d.recent ?? [];
      if (d.eq) this.eq = { bass: d.eq.bass ?? 0, mid: d.eq.mid ?? 0, treble: d.eq.treble ?? 0 };
      const items: (QueueItem | null)[] = (d.queue as number[]).map((id) => {
        const t = library.byId.get(id);
        return t ? wrap(t) : null;
      });
      const cur = items[d.index];
      const kept = items.filter((i): i is QueueItem => !!i);
      this.queue = kept;
      this.original = Array.isArray(d.original) && d.original.length === items.length
        ? (d.original as number[]).map((k) => items[k]).filter((i): i is QueueItem => !!i)
        : [...kept];
      this.index = cur ? kept.indexOf(cur) : kept.length ? 0 : -1;
      if (this.current) this.load(false, cur ? d.time ?? 0 : 0);
    } catch {
      /* sesión vieja o dañada: se ignora */
    }
  }
}

export const player = new Player();
