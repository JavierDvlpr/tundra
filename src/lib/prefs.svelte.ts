// Preferencias del usuario que no son del reproductor en sí. Se guardan en localStorage.

const STORE = "tundra.prefs";

interface PrefsData {
  /** Segundos de fundido entre canciones. 0 = sin fundido (pero sin pausas). */
  crossfade: number;
  /** Igualar el volumen entre canciones (ReplayGain o medido por Tundra). */
  normalize: boolean;
  /** Buscar letras en LRCLIB cuando la canción no trae una. */
  lyricsOnline: boolean;
  /** Tomar el color de acento de la carátula que suena. */
  dynamicColors: boolean;
  discord: boolean;
  discordAppId: string;
  remote: boolean;
}

const DEFAULTS: PrefsData = {
  crossfade: 0,
  normalize: true,
  lyricsOnline: true,
  dynamicColors: false,
  discord: false,
  discordAppId: "",
  remote: false,
};

function load(): PrefsData {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}

class Prefs {
  private d = $state<PrefsData>(load());

  get crossfade() { return this.d.crossfade; }
  set crossfade(v: number) { this.d.crossfade = Math.max(0, Math.min(12, Math.round(v))); this.save(); }
  get normalize() { return this.d.normalize; }
  set normalize(v: boolean) { this.d.normalize = v; this.save(); }
  get lyricsOnline() { return this.d.lyricsOnline; }
  set lyricsOnline(v: boolean) { this.d.lyricsOnline = v; this.save(); }
  get dynamicColors() { return this.d.dynamicColors; }
  set dynamicColors(v: boolean) { this.d.dynamicColors = v; this.save(); }
  get discord() { return this.d.discord; }
  set discord(v: boolean) { this.d.discord = v; this.save(); }
  get discordAppId() { return this.d.discordAppId; }
  set discordAppId(v: string) { this.d.discordAppId = v.trim(); this.save(); }
  get remote() { return this.d.remote; }
  set remote(v: boolean) { this.d.remote = v; this.save(); }

  private save() {
    localStorage.setItem(STORE, JSON.stringify(this.d));
  }
}

export const prefs = new Prefs();
