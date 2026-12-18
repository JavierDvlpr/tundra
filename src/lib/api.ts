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
