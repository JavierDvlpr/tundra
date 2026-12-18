// Conecta el reproductor con lo de afuera: Discord, el control desde el celular
// y los colores de la carátula. Se inicia una vez desde App.svelte.
import { listen } from "@tauri-apps/api/event";
import { untrack } from "svelte";
import { api, fileUrl, type RemoteInfo } from "./api";
import { accentFor, coverHsl } from "./covercolor";
import { DEMO } from "./demo";
import { player } from "./player.svelte";
import { prefs } from "./prefs.svelte";
import { themes } from "./themes.svelte";

class Integrations {
  remoteInfo = $state<RemoteInfo | null>(null);
  remoteError = $state<string | null>(null);
  discordStatus = $state<"off" | "connecting" | "on" | "error">("off");
  discordError = $state<string | null>(null);

  private started = false;

  start() {
    if (this.started) return;
    this.started = true;
    $effect.root(() => {
      this.coverColors();
      this.discord();
      this.remote();
    });
  }

  // ---------- Colores de la carátula ----------

  private coverColors() {
    $effect(() => {
      const on = prefs.dynamicColors;
      const src = player.current?.cover;
      const dark = themes.active.dark;
      if (!on || !src) {
        themes.setCoverAccent(null);
        return;
      }
      let alive = true;
      coverHsl(fileUrl(src)).then((hsl) => {
        if (alive) themes.setCoverAccent(hsl ? accentFor(hsl, dark) : null);
      });
      return () => (alive = false);
    });
  }

  // ---------- Discord ----------

  private discord() {
    $effect(() => {
      const on = prefs.discord && !!prefs.discordAppId && !DEMO;
      const id = prefs.discordAppId;
      if (!on) {
        untrack(() => {
          if (this.discordStatus !== "off") api.discordDisconnect().catch(() => {});
          this.discordStatus = "off";
        });
        return;
      }
      untrack(() => {
        this.discordStatus = "connecting";
        this.discordError = null;
      });
      api
        .discordConnect(id)
        .then(() => (this.discordStatus = "on"))
        .catch((e) => {
          this.discordStatus = "error";
          this.discordError = String(e);
        });
    });

    // Actualizar al cambiar de canción, pausar o adelantar (saltos de más de 2 s).
    let lastKey = "";
    $effect(() => {
      if (this.discordStatus !== "on") return;
      const tr = player.current;
      const playing = player.playing;
      const time = player.time;
      if (!tr || !playing) {
        if (lastKey !== "clear") api.discordClear().catch(() => {});
        lastKey = "clear";
        return;
      }
      const start = Math.round(Date.now() / 1000 - time);
      const key = `${tr.id}|${Math.round(start / 3)}`;
      if (key === lastKey) return;
      lastKey = key;
      api
        .discordUpdate({
          title: tr.title,
          artist: tr.artist,
          album: tr.album,
          start,
          end: tr.duration ? Math.round(start + tr.duration) : null,
        })
        .catch(() => {});
    });
  }

  // ---------- Control desde el celular ----------

  private unlisten: (() => void) | null = null;
  private pushTimer = 0;

  private remote() {
    $effect(() => {
      if (!prefs.remote) {
        untrack(() => this.stopRemote());
        return;
      }
      untrack(() => (this.remoteError = null));
      api
        .remoteStart()
        .then(async (info) => {
          this.remoteInfo = info;
          if (!DEMO && !this.unlisten) {
            this.unlisten = await listen<{ c: string; v: number | null }>("remote-command", (e) => this.command(e.payload.c, e.payload.v));
          }
          clearInterval(this.pushTimer);
          this.pushTimer = window.setInterval(() => this.push(), 1000);
          this.push();
        })
        .catch((e) => {
          this.remoteError = String(e);
          prefs.remote = false;
        });
    });
  }

  private stopRemote() {
    clearInterval(this.pushTimer);
    this.unlisten?.();
    this.unlisten = null;
    if (this.remoteInfo) api.remoteStop().catch(() => {});
    this.remoteInfo = null;
  }

  private command(c: string, v: number | null) {
    if (c === "toggle") player.toggle();
    else if (c === "next") player.next();
    else if (c === "prev") player.prev();
    else if (c === "seek" && v != null) player.seek(v);
    else if (c === "volume" && v != null) player.setVolume(v);
  }

  private push() {
    const tr = player.current;
    const css = getComputedStyle(document.documentElement);
    const v = (k: string) => css.getPropertyValue(k).trim();
    const state = {
      title: tr?.title ?? "",
      artist: tr?.artist ?? "",
      playing: player.playing,
      time: player.time,
      duration: player.duration,
      volume: player.muted ? 0 : player.volume,
      coverKey: tr?.cover ? String(tr.id) : "",
      theme: { "--bg": v("--bg"), "--surface": v("--surface-2"), "--text": v("--text"), "--text2": v("--text-2"), "--accent": v("--accent") },
    };
    api.remoteUpdate(JSON.stringify(state), tr?.cover ?? null).catch(() => {});
  }
}

export const integrations = new Integrations();
