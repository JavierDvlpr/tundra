import { api, type Track } from "../api";
import { library } from "../library.svelte";
import { likes } from "../likes.svelte";
import { player } from "../player.svelte";
import { similar } from "../radio";
import { mixer, type Deck } from "./engine.svelte";

import { onOutputClaimed } from "../audio/context";
import { t } from "../i18n.svelte";
import { compatible } from "./keys";

export const styles = ["auto", "beat", "smooth", "quick"] as const;
type Style = typeof styles[number];

const withinTempo = (a: number, b: number) => Math.abs(a - b) <= b * .04 + 1e-8;

class AutoDj {
  midpoint = $state(Number(localStorage.getItem("dj.midpoint")) || .5);
  bassAt = $state(Number(localStorage.getItem("dj.bassAt")) || .5);
  curve(p:number) {
    const x = p < this.midpoint ? p*.5/this.midpoint : .5 + .5*(p-this.midpoint)/(1-this.midpoint);
    return (1-Math.cos(Math.PI*x))/2;
  }
  shape(mid:number,bass:number) {
    this.midpoint=mid; this.bassAt=bass;
    localStorage.setItem("dj.midpoint",String(mid));
    localStorage.setItem("dj.bassAt",String(bass));
  }
  source = $state("all");
  private pool: Track[] = [];
  on = $state(false);
  phase = $state<"play" | "mix">("play");
  bars = $state(Number(localStorage.getItem("dj.bars")) || 8);
  style = $state<Style>(styles.find(v => v === localStorage.getItem("dj.style")) ?? "auto");
  cycle = $state(localStorage.getItem("dj.cycle") !== "0");
  upcoming = $state.raw<Track | null>(null);
  progress = $state(0);
  private timer = 0;
  private allowed = new Set<number>();
  private generation = 0;
  private played = new Set<number>();
  private failed = new Set<number>();
  private live!: Deck;
  private mixStart = 0;
  private mixLen = 0;
  private bass = false;
  private lows = [0, 0];

  constructor() {
    onOutputClaimed("dj", () => { if (this.on) this.stop(); });
  }

  configure(style: Style, bars: number, cycle: boolean) {
    this.style = style;
    this.bars = bars;
    this.cycle = cycle;
    localStorage.setItem("dj.style", style);
    localStorage.setItem("dj.bars", String(bars));
    localStorage.setItem("dj.cycle", cycle ? "1" : "0");
  }

  selection=$state.raw<Track[]>([]);
  startSelection(rows:Track[]){
    if(this.on)this.stop();
    mixer.ensure();
    mixer.a.pause();mixer.b.pause();
    this.selection=rows.slice();
    this.source="selection";
    return this.start();
  }
  async start() {
    if (this.on) return;
    mixer.ensure();
    const token = ++this.generation;
    this.on = true;
    this.played.clear();
    this.failed.clear();
    if (this.source === "all") this.pool = library.tracks;
    else if(this.source==="selection")this.pool=this.selection;
    else if (this.source === "liked") this.pool = library.tracks.filter(x => likes.has(x.id));
    else {
      try {
        const ids = new Set(await api.playlistTracks(Number(this.source)));
        if (token !== this.generation) return;
        this.pool = library.tracks.filter(x => ids.has(x.id));
      } catch (e) {
        if (token === this.generation) { player.flash(String(e)); this.stop(); }
        return;
      }
    }
    if (!this.pool.length && this.source !== "all") return this.empty();
    this.allowed = new Set(this.pool.map(x => x.id));
    const { a, b } = mixer;
    const live = this.live = a.playing !== b.playing ? (a.playing ? a : b)
      : !a.track && b.track ? b : mixer.crossfader > 0 && b.track ? b : a;
    if (live.loading) return this.stop();
    const idle = mixer.other(live);
    if (!live.playing) {
      if (!live.track || live.error || (this.source !== "all" && !this.pool.some(x => x.id === live.track?.id))) {
        const first = (this.source === "all" ? player.current : null) ?? this.pool.find(x => likes.has(x.id)) ?? this.pool[0];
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
      live.play();
    }
    if (!live.playing || !live.track) return this.stop();
    if (live.loop) live.exitLoop();
    if (!live.fader) live.setFader(1);
    this.focus(live);
    idle.pause();
    this.played.add(live.track.id);
    this.timer = window.setInterval(() => this.tick(), 50);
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
      this.finish(next.playing && (!this.live.playing || this.progress >= .5));
    }
    this.on = false;
    this.upcoming = null;
  }

  toggle() {
    if (this.on) this.stop();
    else void this.start();
  }

  private pick(after: Track, skip?: number) {
    const available = this.pool.filter(x => x.id !== after.id && x.id !== skip && !this.failed.has(x.id));
    let pool = available.filter(x => !this.played.has(x.id));
    if (!pool.length && this.cycle && available.length) {
      this.played = new Set([after.id]);
      pool = available;
    }
    const close = pool.filter(x => x.bpm && after.bpm && withinTempo(after.bpm, x.bpm));
    const harmonic = close.filter(x => compatible(x.musicKey, this.live.key));
    return similar([after], harmonic.length ? harmonic : close.length ? close : pool, this.played, 1, new Set(likes.ids))[0];
  }

  replaceNext() {
    if (!this.on || this.phase === "mix" || !this.live.track) return;
    const next = mixer.other(this.live);
    if (next.loading) return;
    const pick = this.pick(this.live.track, next.track?.id);
    if (!pick) return player.flash(t("autodj.empty"));
    this.upcoming = null;
    void next.load(pick);
  }

  mixNow() {
    if (this.on && this.phase === "play") this.tick(true);
  }

  private tick(force = false) {
    const live = this.live;
    const next = mixer.other(live);
    if (this.phase === "mix") {
      if (!next.playing) { this.finish(false); this.stop(); return; }
      if (!live.playing) return this.finish(true);
      const p = this.progress = Math.min(1, (performance.now() - this.mixStart) / (1000 * this.mixLen));
      const direction = next === mixer.b ? 1 : -1;
      mixer.setCrossfader(direction * (2 * this.curve(p) - 1), false);
      if (this.bass) {
        const x = Math.max(0, Math.min(1, (p - this.bassAt + .15) / .3));
        const blend = x * x * (3 - 2 * x);
        live.setEq("low", this.lows[0] - (26 + this.lows[0]) * blend);
        next.setEq("low", -26 + (26 + this.lows[1]) * blend);
      }
      if (p >= 1) this.finish(true);
      return;
    }
    if (!live.track || live.loading || live.error || next.playing) return this.stop();
    if (!live.playing && live.now() < live.duration - .05) return this.stop();
    if (next.loading) { this.upcoming = null; return; }
    if (next.error && next.track) this.failed.add(next.track.id);
    if (!next.track || next.error || this.failed.has(next.track.id) || this.played.has(next.track.id) || (this.source !== "all" && !this.allowed.has(next.track.id))) {
      const pick = this.pick(live.track);
      if (!pick) return this.empty();
      this.upcoming = null;
      void next.load(pick);
      return;
    }
    this.upcoming = next.track;
    const bpm = live.liveBpm;
    const match = !!(bpm && next.bpm && !live.recovering && withinTempo(bpm, next.bpm) && (bpm === next.bpm || next.canLock));
    const sync = match && (this.style === "beat" || this.style === "auto");
    const seconds = this.style === "quick" ? 1.2 : this.bars * 240 / (bpm || 120);
    const duration = Math.min(seconds, (this.style === "auto" || this.style === "beat") && !match ? 6 : Infinity,
      live.duration * .4, (next.duration - next.grid) * .4);
    const left = (live.duration - live.now()) / live.rate;
    if (!force && live.playing && left > duration + .4) return;
    if (next.loop) next.exitLoop();
    next.setPitch(0);
    next.setFader(1);
    next.seek(next.grid);
    this.lows = [live.eq.low, next.eq.low];
    this.bass = sync && live.playing;
    if (this.bass) next.setEq("low", -26);
    if (this.bass && bpm !== next.bpm) next.lockForMix();
    next.play();
    if (!next.playing) {
      next.recoverTempo();
      next.setEq("low", this.lows[1]);
      this.failed.add(next.track.id);
      this.played.add(next.track.id);
      return;
    }
    if (this.bass) next.syncTo(live);
    this.phase = "mix";
    this.mixLen = Math.max(.05, Math.min(duration, left));
    this.mixStart = performance.now();
    if (!live.playing) this.finish(true);
  }

  private finish(advance: boolean) {
    const next = mixer.other(this.live);
    this.live.setEq("low", this.lows[0]);
    next.setEq("low", this.lows[1]);
    if (advance) {
      this.live.pause();
      this.live = next;
    } else next.pause();
    if (this.bass) next.recoverTempo();
    this.focus(this.live);
    if (next.track) this.played.add(next.track.id);
    this.phase = "play";
    this.progress = 0;
    this.upcoming = null;
  }
}

export const autodj = new AutoDj();
