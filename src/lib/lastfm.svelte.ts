import { untrack } from "svelte";
import { api, type LastfmStatus, type Track } from "./api";
import { player } from "./player.svelte";
import { DEMO } from "./demo";

/** Last.fm: "ahora suena" y escuchas (scrobbles). */
class Lastfm {
  status = $state<LastfmStatus>({ hasKey: false, user: null, pending: 0 });
  /** Token esperando que la persona dé permiso en la web de Last.fm. */
  waiting = $state<string | null>(null);
  error = $state<string | null>(null);

  async refresh() {
    try {
      this.status = await api.lastfmStatus();
    } catch {
      /* sin base de datos */
    }
  }

  async saveKeys(key: string, secret: string) {
    this.error = null;
    await api.lastfmSetKeys(key, secret);
    await this.refresh();
  }

  async connect() {
    this.error = null;
    try {
      this.waiting = await api.lastfmAuthStart();
    } catch (e) {
      this.error = String(e);
    }
  }

  async finish() {
    if (!this.waiting) return;
    this.error = null;
    try {
      await api.lastfmAuthFinish(this.waiting);
      this.waiting = null;
      await this.refresh();
    } catch (e) {
      this.error = String(e);
    }
  }

  async logout() {
    await api.lastfmLogout();
    await this.refresh();
  }

  start() {
    if (DEMO) return;
    this.refresh();
    $effect.root(() => {
      $effect(() => {
        const tr = player.current;
        const playing = player.playing;
        if (!tr || !playing) return;
        untrack(() => {
          if (this.status.user) api.lastfmNowPlaying(tr.artist, tr.title, tr.album, Math.round(tr.duration)).catch(() => {});
        });
      });
    });
    window.addEventListener("tundra:listened", (e) => {
      const { track, secs } = (e as CustomEvent<{ track: Track; secs: number }>).detail;
      if (!this.status.user) return;
      // Regla de Last.fm: canciones de más de 30 s, escuchadas la mitad o 4 minutos.
      if (track.duration <= 30 || (secs < track.duration / 2 && secs < 240)) return;
      const ts = Math.floor(Date.now() / 1000 - secs);
      api
        .lastfmScrobble(track.artist, track.title, track.album, Math.round(track.duration), ts)
        .catch(() => {})
        .finally(() => this.refresh());
    });
  }
}

export const lastfm = new Lastfm();
