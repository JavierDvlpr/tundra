import { invoke as tauriInvoke, convertFileSrc } from "@tauri-apps/api/core";
import { DEMO, demoInvoke } from "./demo";

const invoke = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> =>
  DEMO ? demoInvoke<T>(cmd, args) : tauriInvoke<T>(cmd, args);

export interface Track {
  id: number;
  path: string;
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  trackNo: number | null;
  discNo: number | null;
  year: number | null;
  genre: string | null;
  duration: number;
  cover: string | null;
  added: number;
  bpm: number | null;
  beatOffset: number | null;
  musicKey: string | null;
  replayGain: number | null;
}

export interface Play {
  trackId: number;
  ts: number;
  secs: number;
}

export interface Lyrics {
  synced: string | null;
  plain: string | null;
  source: "txt" | "ttml" | "lrc" | "tag" | "lrclib" | "instrumental" | "manual";
}

export interface TagEdit {
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  year: number | null;
  genre: string;
  trackNo: number | null;
}

export interface CoverHit {
  url: string;
  thumb: string;
  title: string;
  artist: string;
  year: string | null;
}

export interface LastfmStatus {
  hasKey: boolean;
  user: string | null;
  pending: number;
}

export interface UpdateInfo {
  version: string;
  notes: string;
  page: string;
  installer: string | null;
}

export interface RemoteInfo {
  url: string;
  token: string;
  /** Enlace para invitados (modo fiesta). */
  guestUrl: string;
}

export interface Playlist {
  id: number;
  name: string;
  count: number;
}

export interface Settings {
  musicDir: string | null;
  defaultMusicDir: string | null;
}

export interface ScanResult {
  total: number;
  added: number;
  updated: number;
  removed: number;
}

export const api = {
  settings: () => invoke<Settings>("get_settings"),
  setMusicDir: (path: string) => invoke<void>("set_music_dir", { path }),
  scan: () => invoke<ScanResult>("scan_library"),
  tracks: () => invoke<Track[]>("get_tracks"),
  setBpm: (id: number, bpm: number, offset: number) => invoke<void>("set_bpm", { id, bpm, offset }),
  playlists: () => invoke<Playlist[]>("list_playlists"),
  createPlaylist: (name: string) => invoke<number>("create_playlist", { name }),
  renamePlaylist: (id: number, name: string) => invoke<void>("rename_playlist", { id, name }),
  deletePlaylist: (id: number) => invoke<void>("delete_playlist", { id }),
  playlistTracks: (id: number) => invoke<number[]>("playlist_tracks", { id }),
  addToPlaylist: (id: number, trackIds: number[]) =>
    invoke<void>("add_to_playlist", { id, trackIds }),
  removeFromPlaylist: (id: number, index: number) =>
    invoke<void>("remove_from_playlist", { id, index }),
  setKey: (id: number, key: string) => invoke<void>("set_key", { id, key }),
  setReplayGain: (id: number, gain: number) => invoke<void>("set_replay_gain", { id, gain }),
  recordPlay: (id: number, secs: number) => invoke<void>("record_play", { id, secs }),
  trayUpdate: (tooltip: string, labels: string[]) => invoke<void>("tray_update", { tooltip, labels }),
  setCloseToTray: (on: boolean) => invoke<void>("set_close_to_tray", { on }),
  openLink: (url: string) => invoke<void>("open_link", { url }),
  lastfmStatus: () => invoke<LastfmStatus>("lastfm_status"),
  lastfmSetKeys: (key: string, secret: string) => invoke<void>("lastfm_set_keys", { key, secret }),
  lastfmAuthStart: () => invoke<string>("lastfm_auth_start"),
  lastfmAuthFinish: (token: string) => invoke<string>("lastfm_auth_finish", { token }),
  lastfmLogout: () => invoke<void>("lastfm_logout"),
  lastfmNowPlaying: (artist: string, title: string, album: string, duration: number) =>
    invoke<void>("lastfm_now_playing", { artist, title, album, duration }),
  lastfmScrobble: (artist: string, title: string, album: string, duration: number, ts: number) =>
    invoke<void>("lastfm_scrobble", { artist, title, album, duration, ts }),
  checkUpdate: (repo: string) => invoke<UpdateInfo | null>("check_update", { repo }),
  installUpdate: (url: string) => invoke<void>("install_update", { url }),
  appVersion: () => invoke<string>("app_version"),
  lyricsOffset: (id: number) => invoke<number>("lyrics_offset", { id }),
  setLyricsOffset: (id: number, ms: number) => invoke<void>("set_lyrics_offset", { id, ms }),
  saveLyrics: (id: number, text: string) => invoke<Lyrics>("save_lyrics", { id, text }),
  readText: (path: string) => invoke<string>("read_text", { path }),
  revealFile: (path: string) => invoke<void>("reveal_file", { path }),
  likes: () => invoke<number[]>("get_likes"),
  setLike: (id: number, liked: boolean) => invoke<void>("set_like", { id, liked }),
  plays: (since = 0) => invoke<Play[]>("get_plays", { since }),
  lyrics: (id: number, online: boolean, refresh = false) =>
    invoke<Lyrics | null>("get_lyrics", { id, online, refresh }),
  editTags: (id: number, tags: TagEdit) => invoke<void>("edit_tags", { id, tags }),
  searchCovers: (artist: string, album: string) => invoke<CoverHit[]>("search_covers", { artist, album }),
  setCover: (ids: number[], source: string) => invoke<void>("set_cover", { ids, source }),
  /** Guarda bytes en una ruta elegida por el usuario. */
  saveFile: (path: string, data: Uint8Array) =>
    DEMO ? Promise.resolve() : tauriInvoke<void>("save_file", data, { headers: { "x-path": encodeURIComponent(path) } }),
  recStart: (path: string, sampleRate: number, channels: number) =>
    invoke<void>("rec_start", { path, sampleRate, channels }),
  recAppend: (data: Uint8Array) => (DEMO ? Promise.resolve() : tauriInvoke<void>("rec_append", data)),
  recStop: () => invoke<number>("rec_stop"),
  remoteStart: () => invoke<RemoteInfo>("remote_start"),
  remoteStop: () => invoke<void>("remote_stop"),
  remoteParty: (on: boolean) => invoke<void>("remote_party", { on }),
  remoteCatalog: (json: string) => invoke<void>("remote_catalog", { json }),
  remoteUpdate: (state: string, cover: string | null) => invoke<void>("remote_update", { state, cover }),
  discordConnect: (appId: string) => invoke<void>("discord_connect", { appId }),
  discordDisconnect: () => invoke<void>("discord_disconnect"),
  discordUpdate: (a: { title: string; artist: string; album: string; start: number | null; end: number | null }) =>
    invoke<void>("discord_update", a),
  discordClear: () => invoke<void>("discord_clear"),
};

export const fileUrl = (path: string) => (DEMO || path.startsWith("data:") ? path : convertFileSrc(path));

export function fmtTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export function fmtLong(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Minúsculas y sin tildes, para buscar "cancion" y encontrar "Canción". */
export function norm(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
