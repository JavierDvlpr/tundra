import { api, type Play } from "./api";

/** Historial de reproducciones: lo usan las estadísticas y las listas inteligentes. */
class Stats {
  plays = $state.raw<Play[]>([]);
  loaded = $state(false);
  private loading: Promise<void> | null = null;

  load(): Promise<void> {
    this.loading ??= api
      .plays(0)
      .then((p) => {
        this.plays = p;
        this.loaded = true;
      })
      .catch(() => {
        this.loaded = true;
      });
    return this.loading;
  }

  add(trackId: number, secs: number) {
    const p = { trackId, ts: Math.floor(Date.now() / 1000), secs };
    this.plays = [...this.plays, p];
    api.recordPlay(trackId, secs).catch(() => {});
  }

  /** Veces que sonó cada canción. */
  counts = $derived.by(() => {
    const m = new Map<number, number>();
    for (const p of this.plays) m.set(p.trackId, (m.get(p.trackId) ?? 0) + 1);
    return m;
  });

  /** Última vez que sonó cada canción (segundos Unix). */
  lastPlayed = $derived.by(() => {
    const m = new Map<number, number>();
    for (const p of this.plays) m.set(p.trackId, p.ts);
    return m;
  });
}

export const stats = new Stats();
