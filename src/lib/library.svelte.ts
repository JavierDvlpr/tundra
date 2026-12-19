import { t } from "./i18n.svelte";
import { open } from "@tauri-apps/plugin-dialog";
import { listen } from "@tauri-apps/api/event";
import { api, type Playlist, type Track } from "./api";
import { DEMO } from "./demo";

export interface Album {
  key: string;
  title: string;
  artist: string;
  year: number | null;
  cover: string | null;
  tracks: Track[];
  added: number;
  /** Sencillo: una sola canción cuyo "álbum" es la propia canción (o termina en "- Single"). */
  single: boolean;
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\((feat|ft|con|with)[^)]*\)/g, "")
    .replace(/[^a-z0-9]/g, "");

function isSingle(a: Album): boolean {
  if (/\s[-–]\s*(single|sencillo)$/i.test(a.title)) return true;
  if (a.tracks.length !== 1) return false;
  return plain(a.title) === plain(a.tracks[0].title);
}

export interface Artist {
  name: string;
  albums: Album[];
  tracks: Track[];
  cover: string | null;
}

export const albumKey = (t: Track) => `${t.albumArtist.toLowerCase()}\u0000${t.album.toLowerCase()}`;

function groupAlbums(tracks: Track[]): Album[] {
  const map = new Map<string, Album>();
  for (const t of tracks) {
    const key = albumKey(t);
    let a = map.get(key);
    if (!a) {
      a = { key, title: t.album, artist: t.albumArtist, year: t.year, cover: t.cover, tracks: [], added: t.added, single: false };
      map.set(key, a);
    }
    a.tracks.push(t);
    a.cover ??= t.cover;
    a.year ??= t.year;
    a.added = Math.max(a.added, t.added);
  }
  const out = [...map.values()];
  for (const a of out) a.single = isSingle(a);
  return out.sort((a, b) => a.title.localeCompare(b.title, "es", { sensitivity: "base" }));
}

function groupArtists(albums: Album[]): Artist[] {
  const map = new Map<string, Artist>();
  for (const al of albums) {
    const key = al.artist.toLowerCase();
    let ar = map.get(key);
    if (!ar) {
      ar = { name: al.artist, albums: [], tracks: [], cover: null };
      map.set(key, ar);
    }
    ar.albums.push(al);
    ar.tracks.push(...al.tracks);
    ar.cover ??= al.cover;
  }
  for (const ar of map.values()) ar.albums.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
}

class Library {
  ready = $state(false);
  musicDir = $state<string | null>(null);
  defaultDir = $state<string | null>(null);
  tracks = $state.raw<Track[]>([]);
  playlists = $state.raw<Playlist[]>([]);
  scanning = $state(false);
  progress = $state({ done: 0, total: 0 });
  error = $state<string | null>(null);

  byId = $derived(new Map(this.tracks.map((t) => [t.id, t])));
  albums = $derived(groupAlbums(this.tracks));
  albumsByKey = $derived(new Map(this.albums.map((a) => [a.key, a])));
  artists = $derived(groupArtists(this.albums));
  artistsByName = $derived(new Map(this.artists.map((a) => [a.name.toLowerCase(), a])));

  async init() {
    window.addEventListener("tundra:lang", () => this.musicDir && this.load());
    if (!DEMO)
      await listen<{ done: number; total: number }>("scan-progress", (e) => {
        this.progress = e.payload;
      });
    if (!DEMO) await listen("library-changed", () => this.scan());
    const s = await api.settings();
    this.musicDir = s.musicDir;
    this.defaultDir = s.defaultMusicDir;
    if (this.musicDir) {
      await Promise.all([this.load(), this.loadPlaylists()]);
    }
    this.ready = true;
    if (this.musicDir) this.scan();
  }

  async load() {
    const ua = new Set(["Unknown Artist", "Artista desconocido"]);
    const ub = new Set(["Unknown Album", "Sin álbum"]);
    const artist = t("unknown.artist");
    const album = t("unknown.album");
    this.tracks = (await api.tracks()).map((tr) => ({
      ...tr,
      artist: ua.has(tr.artist) ? artist : tr.artist,
      albumArtist: ua.has(tr.albumArtist) ? artist : tr.albumArtist,
      album: ub.has(tr.album) ? album : tr.album,
    }));
    window.dispatchEvent(new Event("tundra:tracks"));
  }

  async loadPlaylists() {
    this.playlists = await api.playlists();
  }

  private again = false;

  async scan() {
    if (!this.musicDir) return;
    if (this.scanning) {
      this.again = true; // llegaron cambios mientras escaneaba: repetir al terminar
      return;
    }
    this.scanning = true;
    this.error = null;
    this.progress = { done: 0, total: 0 };
    try {
      const r = await api.scan();
      if (r.added || r.updated || r.removed || !this.tracks.length) {
        await Promise.all([this.load(), this.loadPlaylists()]);
      }
    } catch (e) {
      this.error = String(e);
    } finally {
      this.scanning = false;
      if (this.again) {
        this.again = false;
        this.scan();
      }
    }
  }

  async setDir(path: string) {
    await api.setMusicDir(path);
    this.musicDir = path;
    await this.loadPlaylists();
    await this.scan();
  }

  async chooseDir() {
    const picked = await open({ directory: true, defaultPath: this.musicDir ?? this.defaultDir ?? undefined });
    if (typeof picked === "string") await this.setDir(picked);
  }

  album(key: string) {
    return this.albumsByKey.get(key);
  }

  artist(name: string) {
    return this.artistsByName.get(name.toLowerCase());
  }
}

export const library = new Library();
