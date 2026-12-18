import { t, type Key } from "./i18n.svelte";
import { fileUrl, type Track } from "./api";
import { albumKey, library } from "./library.svelte";
import { audioCtx, claimOutput, onOutputClaimed } from "./audio/context";
import { makeEq3, setDb, type Eq3 } from "./audio/eq";

export interface QueueItem {
  uid: number;
  track: Track;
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

class Player {
  private audio = new Audio();
  /** Orden sin mezclar, para volver a él al apagar el aleatorio. */
  private original: QueueItem[] = [];

  queue = $state.raw<QueueItem[]>([]);
  index = $state(-1);
  playing = $state(false);
  time = $state(0);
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

  current = $derived(this.queue[this.index]?.track ?? null);
  upNext = $derived(this.queue.slice(this.index + 1));

  constructor() {
    const a = this.audio;
    a.preload = "auto";
    a.crossOrigin = "anonymous"; // necesario para pasar el audio por el ecualizador
    a.addEventListener("timeupdate", () => (this.time = a.currentTime));
    a.addEventListener("durationchange", () => (this.duration = a.duration || 0));
    a.addEventListener("play", () => {
      this.playing = true;
      claimOutput("player");
    });
    onOutputClaimed("player", () => a.pause());
    a.addEventListener("pause", () => (this.playing = false));
    a.addEventListener("ended", () => this.onEnded());
    a.addEventListener("error", () => {
      if (!this.current) return;
      this.flash(t("player.cantPlay", { title: this.current.title }));
      if (this.index < this.queue.length - 1) this.next();
    });
    this.setupMediaSession();
    window.addEventListener("beforeunload", () => this.save());
    setInterval(() => this.save(), 5000);
  }

  // ---------- Ecualizador ----------

  /** Conecta <audio> → EQ → salida. Se hace una sola vez, al primer play. */
  private ensureGraph() {
    const ctx = audioCtx();
    if (this.eqNodes) return;
    const src = ctx.createMediaElementSource(this.audio);
    this.eqNodes = makeEq3(ctx, { low: 120, mid: 1000, high: 6000 });
    src.connect(this.eqNodes.input);
    // Con Web Audio el navegador ignora audio.volume: el volumen va en este nodo.
    this.gain = ctx.createGain();
    this.eqNodes.output.connect(this.gain).connect(ctx.destination);
    this.applyEq();
    this.applyVolume();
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

  usePreset(name: string) {
    const p = EQ_PRESETS[name];
    if (!p) return;
    this.eq = { ...p };
    this.applyEq();
  }

  pause() {
    this.audio.pause();
  }

  // ---------- Reproducción ----------

  private load(autoplay = true, startAt = 0) {
    const t = this.current;
    if (!t) {
      this.audio.removeAttribute("src");
      this.audio.load();
      this.time = this.duration = 0;
      return;
    }
    this.audio.src = fileUrl(t.path);
    this.applyVolume();
    this.time = startAt;
    this.duration = t.duration;
    if (startAt) this.audio.currentTime = startAt;
    if (autoplay) {
      this.ensureGraph();
      this.audio.play().catch(() => {});
    }
    this.updateMediaSession();
    this.rememberAlbum(t);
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
    if (this.audio.paused) {
      this.ensureGraph();
      if (!this.audio.src) this.load();
      else this.audio.play().catch(() => {});
    } else this.audio.pause();
  }

  next() {
    if (this.index < this.queue.length - 1) {
      this.index++;
      this.load();
    } else if (this.repeat === "all" && this.queue.length) {
      this.index = 0;
      this.load();
    } else {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
  }

  prev() {
    if (this.audio.currentTime > 3 || this.index === 0) {
      this.seek(0);
    } else {
      this.index--;
      this.load();
    }
  }

  private onEnded() {
    if (this.repeat === "one") {
      this.seek(0);
      this.audio.play().catch(() => {});
      return;
    } else this.next();
  }

  seek(t: number) {
    this.audio.currentTime = t;
    this.time = t;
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
      this.audio.volume = 1;
      this.gain.gain.setTargetAtTime(v, this.gain.context.currentTime, 0.02);
    } else {
      this.audio.volume = v;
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
