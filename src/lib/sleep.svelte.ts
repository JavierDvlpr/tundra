import { player } from "./player.svelte";
import { t } from "./i18n.svelte";

export type SleepMode = { kind: "min"; until: number } | { kind: "track" } | { kind: "album"; album: string } | null;

/** Temporizador para dormir: baja el volumen despacio y pausa. */
class SleepTimer {
  mode = $state<SleepMode>(null);
  /** Segundos que faltan (solo en modo minutos). */
  left = $state(0);
  private tick = 0;
  private fading = false;

  set(m: number | "track" | "album") {
    this.cancel(false);
    const cur = player.current;
    if (m === "track") {
      if (!cur) return;
      this.mode = { kind: "track" };
      player.stopAtEnd = true;
    } else if (m === "album") {
      if (!cur) return;
      this.mode = { kind: "album", album: `${cur.albumArtist}\u0000${cur.album}` };
    } else {
      this.mode = { kind: "min", until: Date.now() + m * 60_000 };
    }
    this.tick = window.setInterval(() => this.check(), 500);
    window.addEventListener("tundra:stopped", this.onStopped);
    this.check();
    player.flash(t("sleep.set"));
  }

  cancel(say = true) {
    clearInterval(this.tick);
    window.removeEventListener("tundra:stopped", this.onStopped);
    if (this.mode && this.mode.kind !== "min") player.stopAtEnd = false;
    const had = !!this.mode;
    this.mode = null;
    this.left = 0;
    if (say && had) player.flash(t("sleep.off"));
  }

  private onStopped = () => {
    clearInterval(this.tick);
    window.removeEventListener("tundra:stopped", this.onStopped);
    this.mode = null;
  };

  private check() {
    const m = this.mode;
    if (!m) return;
    if (m.kind === "min") {
      this.left = Math.max(0, Math.round((m.until - Date.now()) / 1000));
      if (this.left <= 10 && !this.fading && player.playing) this.fadeOut();
      else if (this.left <= 0 && !this.fading) this.cancel(false);
    } else if (m.kind === "album") {
      // Detenerse al final de la última canción de este álbum.
      const next = player.upNext[0]?.track;
      const key = (x: { albumArtist: string; album: string }) => `${x.albumArtist}\u0000${x.album}`;
      player.stopAtEnd = !next || key(next) !== m.album || (player.current != null && key(player.current) !== m.album);
    }
  }

  private async fadeOut() {
    this.fading = true;
    const v0 = player.volume;
    const steps = 40;
    for (let i = 1; i <= steps && this.mode; i++) {
      player.setVolume(v0 * (1 - i / steps));
      await new Promise((r) => setTimeout(r, 250));
    }
    if (this.mode) player.pause();
    player.setVolume(v0);
    this.fading = false;
    this.cancel(false);
  }
}

export const sleep = new SleepTimer();
