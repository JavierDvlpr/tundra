import { api, type Track } from "../api";
import { library } from "../library.svelte";
import { likes } from "../likes.svelte";
import { player } from "../player.svelte";
import { local as l } from "../locale";
import { mixer, Deck } from "./engine.svelte";

import { onOutputClaimed } from "../audio/context";
import { t } from "../i18n.svelte";
import { learn } from "./learn";
import { genreGroups } from "../genreIcons";
import { MOODS, moods, plan, type Mood, type Pick } from "./planner";

export { moods };
export type Transition = "blend" | "ramp" | "filter" | "echo" | "cut";

export const TRANSITIONS: Record<Transition, () => string> = {
  blend: () => l("Mezcla al ritmo", "Beat blend"),
  ramp: () => l("Rampa de tempo", "Tempo ramp"),
  filter: () => l("Filtro", "Filter fade"),
  echo: () => l("Eco de salida", "Echo out"),
  cut: () => l("Corte", "Cut"),
};

interface MixPlan {
  id: number;
  type: Transition;
  /** Segundo de la canción actual en que empieza la mezcla. */
  outAt: number;
  /** Segundo de la siguiente desde donde arranca. */
  inAt: number;
  /** Duración de la mezcla en segundos. */
  len: number;
  sync: boolean;
}

const ratioGap = (a: number | null, b: number | null) => (a && b ? Math.abs(b / a - 1) * 100 : Infinity);
const smooth = (x: number) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};

class AutoDj {
  midpoint = $state(Number(localStorage.getItem("dj.midpoint")) || 0.5);
  bassAt = $state(Number(localStorage.getItem("dj.bassAt")) || 0.5);
  curve(p: number) {
    const x = p < this.midpoint ? (p * 0.5) / this.midpoint : 0.5 + (0.5 * (p - this.midpoint)) / (1 - this.midpoint);
    return (1 - Math.cos(Math.PI * x)) / 2;
  }
  shape(mid: number, bass: number) {
    this.midpoint = mid;
    this.bassAt = bass;
    localStorage.setItem("dj.midpoint", String(mid));
    localStorage.setItem("dj.bassAt", String(bass));
  }
  /** all · liked · selection · a playlist id · genre:<key> · album:<key> · artist:<name> */
  source = $state("all");
  /** Mix in songs from outside the source now and then, when they fit well. */
  stray = $state(localStorage.getItem("dj.stray") === "1");
  private pool: Track[] = [];
  private home: Set<number> | undefined;
  setStray(v: boolean) {
    this.stray = v;
    localStorage.setItem("dj.stray", v ? "1" : "0");
    if (this.on) {
      this.applyStray();
      this.replan(true);
    }
  }
  private applyStray() {
    this.home = this.source !== "all" && this.stray ? new Set(this.own.map((x) => x.id)) : undefined;
    this.pool = this.home ? library.tracks : this.own;
  }
  /** The source's own songs. */
  private own: Track[] = [];
  on = $state(false);
  phase = $state<"play" | "mix">("play");
  /** 0 = lo decide el ambiente. */
  bars = $state(Number(localStorage.getItem("dj.bars") ?? 0) || 0);
  mood = $state<Mood>(moods.find((v) => v === localStorage.getItem("dj.mood")) ?? "fiesta");
  cycle = $state(localStorage.getItem("dj.cycle") !== "0");
  /** Las próximas canciones con el porqué de cada una. */
  queue = $state.raw<Pick[]>([]);
  upcoming = $state.raw<Track | null>(null);
  /** Cómo va a ser (o está siendo) la próxima transición. */
  next = $state.raw<MixPlan | null>(null);
  progress = $state(0);
  history = $state.raw<Track[]>([]);
  private timer = 0;
  private allowed = new Set<number>();
  private generation = 0;
  private played = new Set<number>();
  private failed = new Set<number>();
  private vetoed = new Set<number>();
  private live!: Deck;
  private mixStart = 0;
  private mix: MixPlan | null = null;
  private lows = [0, 0];
  private prevFilter = 0;
  private prevEcho = 0;
  private entered = false;

  constructor() {
    onOutputClaimed("dj", () => {
      if (this.on) this.stop();
    });
    // Mezclas hechas a mano: el Auto-DJ aprende qué parejas te gustan.
    Deck.onStart = (d) => {
      if (this.on) return;
      const other = mixer.other(d);
      if (other.playing && other.track && d.track && other.fader > 0.3 && d.fader > 0.3) learn.mixed(other.track.id, d.track.id);
    };
  }

  configure(mood: Mood, bars: number, cycle: boolean) {
    const changed = mood !== this.mood;
    this.mood = mood;
    this.bars = bars;
    this.cycle = cycle;
    localStorage.setItem("dj.mood", mood);
    localStorage.setItem("dj.bars", String(bars));
    localStorage.setItem("dj.cycle", cycle ? "1" : "0");
    this.next = null;
    if (changed && this.on) this.replan(true);
  }

  selection = $state.raw<Track[]>([]);
  startSelection(rows: Track[]) {
    if (this.on) this.stop();
    mixer.ensure();
    mixer.a.pause();
    mixer.b.pause();
    this.selection = rows.slice();
    this.source = "selection";
    return this.start();
  }

  async start() {
    if (this.on) return;
    mixer.ensure();
    const token = ++this.generation;
    this.on = true;
    this.played.clear();
    this.failed.clear();
    this.vetoed.clear();
    this.history = [];
    this.queue = [];
    const [kind, ...rest] = this.source.split(":");
    const arg = rest.join(":");
    if (this.source === "all") this.pool = library.tracks;
    else if (this.source === "selection") this.pool = this.selection;
    else if (this.source === "liked") this.pool = library.tracks.filter((x) => likes.has(x.id));
    else if (kind === "genre") this.pool = genreGroups(library.tracks, t("genres.none")).find((g) => g.key === arg)?.rows ?? [];
    else if (kind === "album") this.pool = library.albumsByKey.get(arg)?.tracks ?? [];
    else if (kind === "artist") this.pool = library.artistsByName.get(arg)?.tracks ?? [];
    else {
      try {
        const ids = new Set(await api.playlistTracks(Number(this.source)));
        if (token !== this.generation) return;
        this.pool = library.tracks.filter((x) => ids.has(x.id));
      } catch (e) {
        if (token === this.generation) {
          player.flash(String(e));
          this.stop();
        }
        return;
      }
    }
    if (!this.pool.length && this.source !== "all") return this.empty();
    this.own = this.pool;
    this.allowed = new Set(this.own.map((x) => x.id));
    const { a, b } = mixer;
    const live = (this.live =
      a.playing !== b.playing ? (a.playing ? a : b) : !a.track && b.track ? b : mixer.crossfader > 0 && b.track ? b : a);
    if (live.loading) return this.stop();
    const idle = mixer.other(live);
    if (!live.playing) {
      if (!live.track || live.error || (this.source !== "all" && !this.pool.some((x) => x.id === live.track?.id))) {
        const first = (this.source === "all" ? player.current : null) ?? this.pool.find((x) => likes.has(x.id)) ?? this.pool[0];
        if (!first) return this.empty();
        for (const candidate of [first, ...this.pool]) {
          if (this.failed.has(candidate.id)) continue;
          await live.load(candidate);
          if (token !== this.generation) return;
          if (live.loading || live.track?.id !== candidate.id) return this.stop();
          if (!live.error) break;
          this.failed.add(candidate.id);
        }
        if (live.error) return this.empty();
      }
      // Arrancar donde empieza a sonar, no en el silencio.
      if (live.position < 0.5 && live.struct) live.seek(live.struct.start);
      live.play();
    }
    if (!live.playing || !live.track) return this.stop();
    if (live.loop) live.exitLoop();
    if (!live.fader) live.setFader(1);
    this.focus(live);
    idle.pause();
    this.played.add(live.track.id);
    this.history = [live.track];
    this.applyStray();
    this.replan(true);
    this.timer = window.setInterval(() => this.tick(), 40);
    this.tick();
  }

  private focus(deck: Deck) {
    mixer.setCrossfader(deck === mixer.a ? -1 : 1);
  }

  private empty() {
    player.flash(t("autodj.empty"));
    this.stop();
  }

  stop() {
    ++this.generation;
    clearInterval(this.timer);
    if (this.phase === "mix") {
      const next = mixer.other(this.live);
      this.finish(next.playing && (!this.live.playing || this.progress >= 0.5));
    }
    this.on = false;
    this.upcoming = null;
    this.next = null;
  }

  toggle() {
    if (this.on) this.stop();
    else void this.start();
  }

  // ---------- El set ----------

  private candidates() {
    const out = this.pool.filter((x) => !this.failed.has(x.id) && !this.vetoed.has(x.id));
    let fresh = out.filter((x) => !this.played.has(x.id));
    if (!fresh.length && this.cycle && out.length) {
      this.played = new Set(this.live?.track ? [this.live.track.id] : []);
      fresh = out.filter((x) => !this.played.has(x.id));
    }
    return fresh;
  }

  /** Recalcula las próximas 5 (conserva el orden que ya tenías si sigue valiendo). */
  replan(fresh = false) {
    const from = this.live?.track;
    if (!from) return;
    const keep = fresh ? [] : this.queue.map((p) => p.track);
    const next = mixer.other(this.live);
    // La que ya está cargada en el otro deck se queda primera (si no la vetaste).
    if (fresh && next.track && !this.played.has(next.track.id) && !this.vetoed.has(next.track.id) && (this.source === "all" || !!this.home || this.allowed.has(next.track.id)))
      keep.unshift(next.track);
    this.queue = plan(
      from,
      { mood: this.mood, history: this.history, pool: this.candidates(), exclude: new Set([...this.played, ...this.vetoed, ...this.failed]), liked: new Set(likes.ids), home: this.home },
      5,
      keep,
    );
  }

  /** Quitar una de las próximas (y aprender que no la querías ahí). */
  veto(i: number) {
    const p = this.queue[i];
    if (!p || (i === 0 && this.phase === "mix")) return;
    const prev = i === 0 ? this.live?.track : this.queue[i - 1].track;
    learn.skipped(prev?.id ?? null, p.track.id);
    this.vetoed.add(p.track.id);
    this.queue = this.queue.filter((_, k) => k !== i);
    this.replan();
    if (i === 0) this.loadNext();
  }

  /** Subir una canción en la lista (a la primera: será la siguiente). */
  moveUp(i: number) {
    if (i <= 0 || (i === 1 && this.phase === "mix")) return;
    const q = [...this.queue];
    [q[i - 1], q[i]] = [q[i], q[i - 1]];
    this.queue = q;
    this.replan();
    if (i === 1) this.loadNext();
  }

  replaceNext() {
    if (!this.on || this.phase === "mix") return;
    this.veto(0);
  }

  mixNow() {
    if (this.on && this.phase === "play") this.tick(true);
  }

  private loadNext() {
    const next = mixer.other(this.live);
    const want = this.queue[0]?.track;
    this.next = null;
    this.upcoming = null;
    if (want && next.track?.id !== want.id && !next.loading) void next.load(want);
  }

  // ---------- La transición ----------

  /** Decide cómo y cuándo pasar de la actual a la siguiente. */
  private decide(live: Deck, next: Deck): MixPlan {
    const m = MOODS[this.mood];
    const bpm = live.liveBpm;
    const gap = ratioGap(bpm, next.bpm);
    const sb = live.struct;
    const ns = next.struct;
    const barLen = bpm ? 240 / bpm : 2;
    const bars = this.bars || m.bars;

    let type: Transition;
    if (gap <= 4 && bpm && next.bpm) {
      const hasIntro = !!ns && ns.drop - ns.start > barLen * 4;
      type = this.mood === "loca" && hasIntro && Math.random() < 0.4 ? "cut" : "blend";
    } else if (gap <= 10 && bpm && next.bpm && next.canLock) type = "ramp";
    else if (this.mood === "loca") type = "cut";
    else if (this.mood === "relax" || !bpm) type = "filter";
    else type = "echo";
    const sync = type === "blend" || type === "ramp";

    let len =
      type === "cut" ? 0.03
      : type === "echo" ? barLen / 4 + 3.2
      : type === "filter" ? Math.max(6, Math.min(30, bars * barLen))
      : bars * barLen;
    len = Math.min(len, live.duration * 0.4, Math.max(1, next.duration - next.mixIn) * 0.5);

    // Dónde salir: el final detectado (o tu marca), en un borde de compás.
    const snapDown = (t: number) => (sb ? sb.barAt + Math.floor((t - sb.barAt) / sb.barLen + 1e-6) * sb.barLen : t);
    let out = live.mixOut;
    if (this.mood === "loca" && sb && !live.marks.mixOut && live.duration > 150) {
      const early = sb.drop + sb.phrase * 2;
      const at = sb.phraseAt + Math.ceil((Math.max(early, live.duration * 0.55) - sb.phraseAt) / sb.phrase) * sb.phrase;
      out = Math.min(out, at);
    }
    const tail = type === "echo" || type === "cut" ? 0.3 : len;
    out = snapDown(Math.min(out, live.end - tail - 0.2));

    // Dónde entrar: que el cuerpo de la siguiente llegue justo al terminar la mezcla.
    let inAt: number;
    if (next.marks.mixIn != null) inAt = next.marks.mixIn;
    else if (!ns) inAt = next.grid;
    else if (type === "cut") inAt = ns.drop;
    else if (type === "echo") inAt = ns.intro;
    else {
      const lead = len * (bpm && next.bpm ? next.bpm / bpm : 1);
      const want = ns.intro - lead;
      inAt = Math.max(ns.start, ns.barAt + Math.round((want - ns.barAt) / ns.barLen) * ns.barLen);
      if (inAt < ns.start) inAt += ns.barLen;
    }
    return { id: next.track!.id, type, outAt: out, inAt: Math.max(0, inAt), len, sync };
  }

  private tick(force = false) {
    const live = this.live;
    const next = mixer.other(live);
    if (this.phase === "mix") return this.step(live, next);

    if (!live.track || live.loading || live.error || next.playing) return this.stop();
    if (!live.playing && live.now() < live.duration - 0.05) return this.stop();
    if (!this.queue.length) this.replan();
    const want = this.queue[0]?.track;
    if (!want) return this.empty();
    if (next.loading) return;
    if (next.error && next.track) {
      this.failed.add(next.track.id);
      this.queue = this.queue.slice(1);
      this.replan();
      return this.loadNext();
    }
    if (next.track?.id !== want.id) return this.loadNext();
    if (!next.waves) return;
    this.upcoming = next.track;
    if (!this.next || this.next.id !== next.track.id) this.next = this.decide(live, next);
    const mix = this.next;
    const now = live.now();
    const late = (live.end - now) / live.rate < mix.len + 0.4;
    if (!force && live.playing && now < mix.outAt && !late) return;
    if (force && live.playing && mix.type !== "cut" && live.struct && live.bpm) {
      // "Mezclar ya": empezar en el próximo compás para no romper el golpe.
      const s = live.struct;
      const k = s.barAt + Math.ceil((now - s.barAt) / s.barLen) * s.barLen;
      if (k - now > 0.06) {
        this.next = { ...mix, outAt: k };
        return;
      }
    }
    this.begin(live, next, mix);
  }

  private begin(live: Deck, next: Deck, mix: MixPlan) {
    if (next.loop) next.exitLoop();
    next.setPitch(0);
    next.setFader(1);
    next.seek(mix.inAt);
    this.lows = [live.eq.low, next.eq.low];
    this.prevFilter = live.filter;
    this.prevEcho = live.echo;
    const left = (live.end - live.now()) / live.rate;
    const len = mix.type === "echo" || mix.type === "cut" ? mix.len : Math.max(0.05, Math.min(mix.len, left));
    this.mix = { ...mix, len, sync: mix.sync && live.playing };
    this.entered = false;
    const lowCut = mix.type === "blend" || mix.type === "ramp" || mix.type === "filter";
    if (lowCut && live.playing) next.setEq("low", -26);
    if (mix.type === "ramp" || (mix.sync && live.bpm !== next.bpm)) next.lockForMix();
    this.phase = "mix";
    this.progress = 0;
    this.mixStart = performance.now();
    if (mix.type === "echo") {
      this.setEcho(live, true);
      return;
    }
    this.enter(live, next);
    if (!this.entered) return;
    if (mix.type === "cut" || !live.playing) this.finish(true);
  }

  private setEcho(d: Deck, on: boolean) {
    d.setEcho(on ? 1 : this.prevEcho);
  }

  /** Arranca la siguiente. */
  private enter(live: Deck, next: Deck) {
    next.play();
    if (!next.playing) {
      next.recoverTempo();
      next.setEq("low", this.lows[1]);
      if (next.track) {
        this.failed.add(next.track.id);
        this.played.add(next.track.id);
      }
      this.phase = "play";
      this.mix = null;
      this.next = null;
      this.queue = this.queue.slice(1);
      this.replan();
      return;
    }
    if (this.mix?.sync) next.syncTo(live);
    this.entered = true;
    if (this.mix?.type === "cut") this.focus(next);
  }

  private step(live: Deck, next: Deck) {
    const mix = this.mix!;
    const elapsed = (performance.now() - this.mixStart) / 1000;
    const p = (this.progress = Math.min(1, elapsed / mix.len));
    const dir = next === mixer.b ? 1 : -1;

    if (mix.type === "echo") {
      const beat = live.bpm ? 60 / live.liveBpm! : 0.5;
      if (!this.entered && elapsed >= beat) {
        live.mute(true);
        this.enter(live, next);
        if (!this.entered) return;
        mixer.setCrossfader(0, false);
      }
      if (this.entered) {
        if (!next.playing) {
          this.finish(false);
          return this.stop();
        }
        const q = smooth((elapsed - beat) / Math.max(0.5, mix.len - beat));
        mixer.setCrossfader(dir * q, false);
      }
      if (p >= 1) this.finish(true);
      return;
    }

    if (!next.playing) {
      this.finish(false);
      return this.stop();
    }
    if (!live.playing) return this.finish(true);
    mixer.setCrossfader(dir * (2 * this.curve(p) - 1), false);
    if (mix.type === "filter") {
      // La que sale se va quedando sin graves (pasa altos que sube).
      live.setFilter(this.prevFilter + (0.82 - this.prevFilter) * smooth(p / 0.9));
    }
    if (mix.sync || mix.type === "filter") {
      const x = smooth((p - this.bassAt + 0.15) / 0.3);
      if (mix.sync) live.setEq("low", this.lows[0] - (26 + this.lows[0]) * x);
      next.setEq("low", -26 + (26 + this.lows[1]) * x);
    }
    if (p >= 1) this.finish(true);
  }

  private finish(advance: boolean) {
    const next = mixer.other(this.live);
    const mix = this.mix;
    this.live.setEq("low", this.lows[0]);
    next.setEq("low", this.lows[1]);
    if (mix?.type === "filter") this.live.setFilter(this.prevFilter);
    if (mix?.type === "echo") {
      this.live.mute(false);
      this.setEcho(this.live, false);
    }
    if (advance) {
      this.live.pause();
      this.live = next;
    } else next.pause();
    if (mix?.sync || mix?.type === "ramp") next.recoverTempo();
    this.focus(this.live);
    if (advance && next.track) {
      this.played.add(next.track.id);
      this.history = [...this.history, next.track];
      this.queue = this.queue.filter((p) => p.track.id !== next.track!.id);
    }
    this.phase = "play";
    this.progress = 0;
    this.upcoming = null;
    this.mix = null;
    this.next = null;
    if (this.on) {
      this.replan();
      this.loadNext();
    }
  }
}

export const autodj = new AutoDj();
