// Conecta el reproductor con lo de afuera: Discord, el control desde el celular
// y los colores de la carátula. Se inicia una vez desde App.svelte.
import { listen } from "@tauri-apps/api/event";
import { untrack } from "svelte";
import { api, fileUrl, type RemoteInfo, type Track } from "./api";
import { accentFor, coverHsl } from "./covercolor";
import { DEMO } from "./demo";
import { player } from "./player.svelte";
import { prefs } from "./prefs.svelte";
import { themes } from "./themes.svelte";
import { t } from "./i18n.svelte";
import { similar } from "./radio";
import { library } from "./library.svelte";
import { likes } from "./likes.svelte";
import { stats } from "./stats.svelte";

class Integrations {
  remoteInfo = $state<RemoteInfo | null>(null);
  /** Canciones que agregaron los invitados en esta sesión (la más reciente primero). */
  votes = $state<Record<number, number>>({});
  partyLog = $state.raw<{ track: Track; at: number }[]>([]);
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
      this.tray();
      this.party();
    });
    // "Sigue sonando"
    player.extend = (seeds, inQueue) => {
      if (!prefs.autoplay) return [];
      const recent = new Set([...inQueue, ...stats.plays.slice(-40).map((p) => p.trackId)]);
      return similar(seeds, library.tracks, recent, 5, new Set(likes.ids));
    };
  }

  // ---------- Colores de la carátula ----------

  private coverColors() {
    $effect(() => {
      const immersive=themes.chosen==="immersive";
      const on = prefs.dynamicColors || immersive;
      const fallback=((player.current?.id??17)*137)%360;
      const src = player.current?.cover;
      const dark = themes.active.dark;
      if (!on || !src) {
        untrack(()=>themes.setCoverAccent(null,immersive?fallback:224));
        return;
      }
      let alive = true;
      coverHsl(fileUrl(src)).then((hsl) => {
        if (alive) themes.setCoverAccent(hsl ? accentFor(hsl, dark) : null,hsl?.[0]??fallback);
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
          this.pushCatalog();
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

  /** La lista de canciones para buscar desde el celular. */
  private pushCatalog() {
    const c = library.tracks.map((x) => ({ i: x.id, t: x.title, a: x.artist, al: x.album }));
    api.remoteCatalog(JSON.stringify(c)).catch(() => {});
  }

  private party() {
    $effect(() => {
      const on = prefs.party && prefs.remote && !!this.remoteInfo;
      if (!on) this.votes = {};
      untrack(() => api.remoteParty(on).catch(() => {}));
    });
    $effect(() => {
      void library.tracks;
      if (untrack(() => this.remoteInfo)) untrack(() => this.pushCatalog());
    });
  }

  private stopRemote() {
    clearInterval(this.pushTimer);
    if (this.remoteInfo) api.remoteStop().catch(() => {});
    this.remoteInfo = null;
  }

  // ---------- Bandeja de Windows ----------

  private tray() {
    if (!DEMO && !this.unlisten) {
      // Los mismos comandos llegan del celular y del menú de la bandeja.
      listen<{ c: string; v: number | null }>("remote-command", (e) => this.command(e.payload.c, e.payload.v)).then((u) => (this.unlisten = u));
    }
    $effect(() => {
      const on = prefs.closeToTray;
      untrack(() => api.setCloseToTray(on).catch(() => {}));
    });
    $effect(() => {
      const tr = player.current;
      const tip = tr ? `${tr.title} — ${tr.artist}`.slice(0, 120) : "Tundra";
      const labels = [t("tray.toggle"), t("tray.next"), t("tray.prev"), t("tray.show"), t("tray.quit")];
      untrack(() => api.trayUpdate(tip, labels).catch(() => {}));
    });
  }

  private command(c: string, v: number | null) {
    if (c === "guest-vote" && v != null && prefs.party && prefs.remote) {
      const next = player.upNext;
      if (!next.some(item=>item.uid===v)) return;
      this.votes[v] = (this.votes[v] || 0) + 1;
      player.queue = [...player.queue.slice(0,player.index+1), ...next.sort((a,b)=>(this.votes[b.uid]||0)-(this.votes[a.uid]||0))];
      return;
    }
    if (c === "toggle") player.toggle();
    else if (c === "next") player.next();
    else if (c === "prev") player.prev();
    else if (c === "seek" && v != null) player.seek(v);
    else if (c === "volume" && v != null) player.setVolume(v);
    else if ((c === "queue" || c === "guest-queue") && v != null) {
      const tr = library.tracks.find((x) => x.id === v);
      if (!tr) return;
      if (c === "guest-queue") this.partyLog = [{ track: tr, at: Date.now() }, ...this.partyLog].slice(0, 100);
      if (player.current) {
        player.addToQueue([tr]);
        player.flash(t(c === "guest-queue" ? "party.guestAdded" : "party.added", { title: tr.title }));
      } else player.playList([tr]);
    }
  }

  private push() {
    const tr = player.current;
    const css = getComputedStyle(document.documentElement);
    const v = (k: string) => css.getPropertyValue(k).trim();
    const state = {
      ballot: prefs.party ? player.upNext.slice(0,30).map(({uid,track})=>({id:uid,name:track.title,artist:track.artist,n:this.votes[uid]||0})) : [],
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
