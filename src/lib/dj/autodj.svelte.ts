import type { Track } from "../api";
import { library } from "../library.svelte";
import { likes } from "../likes.svelte";
import { player } from "../player.svelte";
import { similar } from "../radio";
import { mixer, type Deck } from "./engine.svelte";

/**
 * Auto-DJ: mezcla solo entre los decks A y B.
 * Elige la siguiente canción parecida (BPM y tonalidad), la sincroniza al beat
 * y hace la transición con el crossfader e intercambio de graves.
 */
class AutoDj {
  on = $state(false);
  /** "play" = sonando una; "mix" = en transición. */
  phase = $state<"play" | "mix">("play");
  /** Compases de la transición (1 compás = 4 beats). */
  bars = $state(8);
  /** La que viene, para mostrarla. */
  upcoming = $state.raw<Track | null>(null);
  private timer = 0;
  private played = new Set<number>();
  private mixStart = 0;
  private mixLen = 0;
  private from: Deck | null = null;
  private to: Deck | null = null;
  private bassSwapped = false;

  async start() {
    if (this.on) return;
    mixer.ensure();
    this.on = true;
    this.phase = "play";
    const { a, b } = mixer;
    // Si no hay nada sonando, arranca A con lo que suena en el reproductor o algo de tus me gusta.
    let live = this.liveDeck();
    if (!live.playing) {
      if (!live.track) {
        const first = player.current ?? this.pickFirst();
        if (!first) return this.stop();
        await live.load(first);
      }
      mixer.setCrossfader(live === a ? -1 : 1);
      live.setFader(1);
      live.play();
    }
    live = this.liveDeck();
    // Un loop haría que la canción nunca termine.
    if (live.loop) live.exitLoop();
    if (live.track) this.played.add(live.track.id);
    const idle = mixer.other(live);
    if (idle.track && !idle.playing) this.upcoming = idle.track;
    this.timer = window.setInterval(() => this.tick(), 100);
  }

  stop() {
    clearInterval(this.timer);
    if (this.phase === "mix") this.finishMix();
    this.on = false;
    this.phase = "play";
    this.upcoming = null;
  }

  toggle() {
    this.on ? this.stop() : this.start();
  }

  /** Mezclar ya, sin esperar el final. */
  mixNow() {
    if (!this.on || this.phase === "mix") return;
    const live = this.liveDeck();
    const next = mixer.other(live);
    if (next.track && !next.loading) this.beginMix(live, next);
  }

  /** El deck que se escucha: el que está del lado del crossfader. */
  private liveDeck(): Deck {
    const { a, b } = mixer;
    if (a.playing && !b.playing) return a;
    if (b.playing && !a.playing) return b;
    return mixer.crossfader <= 0 ? a : b;
  }

  private pickFirst(): Track | null {
    const pool = likes.ids.length ? library.tracks.filter((t) => likes.has(t.id)) : library.tracks;
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  }

  private pickNext(after: Track): Track | null {
    const withBpm = library.tracks.filter((t) => t.bpm);
    const pool = withBpm.length > 8 ? withBpm : library.tracks;
    return similar([after], pool, this.played, 1, new Set(likes.ids))[0] ?? null;
  }

  private tick() {
    if (this.phase === "mix") return this.mixStep();
    const live = this.liveDeck();
    const next = mixer.other(live);
    if (!live.track) return;
    // Cargar la siguiente en el deck libre.
    if (!next.loading && (!next.track || this.played.has(next.track.id)) && !next.playing) {
      const pick = this.pickNext(live.track);
      if (pick) {
        this.upcoming = pick;
        next.setFader(1);
        next.load(pick);
      }
      return;
    }
    if (next.loading || !next.track) return;
    this.upcoming = next.track;
    const beat = live.bpm ? 60 / (live.bpm * (1 + live.pitch / 100)) : 0;
    const len = beat ? this.bars * 4 * beat : 10;
    const rate = 1 + live.pitch / 100;
    const left = (live.duration - live.now()) / rate;
    if (!live.playing || left <= len + 1.5) this.beginMix(live, next);
  }

  private beginMix(live: Deck, next: Deck) {
    this.from = live;
    this.to = next;
    this.phase = "mix";
    this.bassSwapped = false;
    const beat = live.bpm ? 60 / (live.bpm * (1 + live.pitch / 100)) : 0;
    const left = (live.duration - live.now()) / (1 + live.pitch / 100);
    this.mixLen = Math.max(4, Math.min(beat ? this.bars * 4 * beat : 10, live.playing ? left : 4));
    // Entra al beat: mismo tempo y fase que la que suena.
    next.seek(next.grid || 0);
    next.setEq("low", -26);
    next.play();
    if (live.playing) next.syncTo(live);
    this.mixStart = performance.now();
  }

  private mixStep() {
    const from = this.from!;
    const to = this.to!;
    const p = Math.min(1, (performance.now() - this.mixStart) / 1000 / this.mixLen);
    const dir = to === mixer.b ? 1 : -1;
    mixer.setCrossfader(-dir + dir * 2 * p);
    // Intercambio de graves a la mitad, para que no choquen los bajos.
    if (p >= 0.5 && !this.bassSwapped) {
      this.bassSwapped = true;
      from.setEq("low", -26);
      to.setEq("low", 0);
    }
    if (p >= 1 || !to.playing) this.finishMix();
  }

  private finishMix() {
    const from = this.from;
    const to = this.to;
    if (!from || !to) return;
    from.pause();
    from.setEq("low", 0);
    to.setEq("low", 0);
    mixer.setCrossfader(to === mixer.b ? 1 : -1);
    if (to.track) this.played.add(to.track.id);
    this.from = this.to = null;
    this.phase = "play";
    this.upcoming = null;
  }
}

export const autodj = new AutoDj();
