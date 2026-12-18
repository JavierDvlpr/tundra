// Modo demo: cuando la interfaz corre en un navegador normal (sin Tauri), usa una
// biblioteca inventada. Sirve para probar la UI con `npm run dev` y para las capturas.
import type { Play, Playlist, Track } from "./api";

export const DEMO = typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window);

const ALBUMS: { artist: string; album: string; year: number; colors: [string, string]; bpm: number; songs: string[] }[] = [
  { artist: "Aurora Vale", album: "Northern Lines", year: 2024, colors: ["#6f8fb0", "#e7ebef"], bpm: 122, songs: ["Frostbite", "Polar Night", "Glass Rivers", "Whiteout", "Thaw"] },
  { artist: "Neon Atlas", album: "City of Signals", year: 2023, colors: ["#ff3ea5", "#00d9ff"], bpm: 128, songs: ["Afterglow", "Overdrive", "Static Hearts", "Midnight Grid", "Pulse"] },
  { artist: "Los Faros", album: "Marea Alta", year: 2022, colors: ["#ff7a59", "#ffe9a8"], bpm: 98, songs: ["Brisa", "Puerto Viejo", "Sal y Sol", "Atardecer", "Corcovado"] },
  { artist: "Kito Ramos", album: "Bajo Cero", year: 2025, colors: ["#3d8bff", "#08111f"], bpm: 174, songs: ["Rollers", "Sub Zero", "Hielo Negro", "Amen Snow"] },
  { artist: "Lumen & Moss", album: "Slow Bloom", year: 2021, colors: ["#3ddc84", "#0b1611"], bpm: 84, songs: ["Fern", "Morning Dew", "Canopy", "Rain Room", "Moss"] },
  { artist: "Violet Hour", album: "Dusk Tapes", year: 2024, colors: ["#a77bff", "#1a1329"], bpm: 110, songs: ["Lavender Haze Machine", "Cassette Moon", "Velvet", "Dial Tone"] },
  { artist: "Mira Solano", album: "Casa de Luz", year: 2023, colors: ["#e2557f", "#fff6f9"], bpm: 104, songs: ["Ventana", "Luz de Tarde", "Contigo", "Rosa Pálido", "Volver"] },
  { artist: "Graphite", album: "Monochrome", year: 2020, colors: ["#111111", "#bdbdbd"], bpm: 126, songs: ["Carbon", "Silver Line", "Ink", "Grey Area"] },
  { artist: "Neon Atlas", album: "Night Drive EP", year: 2025, colors: ["#7c4dff", "#ff3ea5"], bpm: 124, songs: ["Highway Lights", "Tunnel", "Exit 9"] },
  { artist: "Aurora Vale", album: "Snowfield", year: 2021, colors: ["#b4c2cf", "#23262d"], bpm: 118, songs: ["Drift", "Tundra", "Silent Peaks"] },
];

function cover(colors: [string, string], i: number): string {
  const [a, b] = colors;
  const shapes = [
    `<circle cx="300" cy="200" r="120" fill="${b}" opacity=".85"/>`,
    `<path d="M0 420 L170 250 L280 350 L400 220 L600 420 L600 600 L0 600Z" fill="${b}" opacity=".9"/>`,
    `<rect x="120" y="120" width="360" height="360" rx="180" fill="none" stroke="${b}" stroke-width="28"/>`,
    `<path d="M0 300 Q150 150 300 300 T600 300 L600 600 L0 600Z" fill="${b}" opacity=".8"/>`,
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}" stop-opacity=".55"/></linearGradient></defs><rect width="600" height="600" fill="${a}"/><rect width="600" height="600" fill="url(#g)"/>${shapes[i % shapes.length]}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const KEYS = ["8A", "9A", "5A", "11B", "4A", "2B", "8B", "10A", "6A", "12A", "1B", "3A"];
let id = 1;
const now = Math.floor(Date.now() / 1000);
export const demoTracks: Track[] = ALBUMS.flatMap((al, ai) =>
  al.songs.map((title, si) => ({
    id: id++,
    path: `demo://${ai}/${si}`,
    title,
    artist: al.artist,
    album: al.album,
    albumArtist: al.artist,
    trackNo: si + 1,
    discNo: 1,
    year: al.year,
    genre: null,
    duration: 150 + ((ai * 37 + si * 53) % 120),
    cover: cover(al.colors, ai),
    added: now - ai * 86400,
    bpm: al.bpm + (si % 3 === 0 ? 0 : si % 2 ? 1 : -1),
    beatOffset: 0.12,
    musicKey: KEYS[(ai * 5 + si * 7) % KEYS.length],
    replayGain: -6,
  })),
);

const playlists: Playlist[] = [
  { id: 1, name: "Para programar", count: 8 },
  { id: 2, name: "Warm-up DJ", count: 6 },
];
const playlistIds: Record<number, number[]> = {
  1: [1, 2, 3, 22, 23, 24, 26, 27],
  2: [6, 7, 8, 40, 41, 42],
};

/** Un año de escuchas inventadas, con preferencias claras para que las estadísticas se vean reales. */
function fakePlays(): Play[] {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const fav = [7, 31, 32, 6, 1, 22, 23, 33, 40, 8, 2, 26];
  const out: Play[] = [];
  const day = 86400;
  for (let d = 365; d >= 0; d--) {
    if (rnd() < 0.18) continue;
    const n = 3 + Math.floor(rnd() * 14);
    for (let k = 0; k < n; k++) {
      const hour = rnd() < 0.6 ? 18 + Math.floor(rnd() * 5) : 8 + Math.floor(rnd() * 10);
      const id = rnd() < 0.55 ? fav[Math.floor(rnd() * rnd() * fav.length)] : 1 + Math.floor(rnd() * demoTracks.length);
      const t = demoTracks[id - 1];
      const midnight = new Date();
      midnight.setHours(0, 0, 0, 0);
      const ts = Math.floor(midnight.getTime() / 1000) - d * day + hour * 3600 + k * 200;
      if (ts > now) continue;
      out.push({ trackId: id, ts, secs: t.duration * (0.6 + rnd() * 0.4) });
    }
  }
  return out.sort((a, b) => a.ts - b.ts);
}
let plays: Play[] | null = null;

const DEMO_LRC = `[00:00.50]Ventanas abiertas, luz de tarde
[00:05.20]El café se enfría sin prisa
[00:10.10]Tu voz en la radio, suena a casa
[00:15.40]Y el reloj se olvida de contar
[00:21.00]
[00:22.30]Luz de tarde, quédate un poco más
[00:27.80]Pinta de naranja esta ciudad
[00:33.10]Luz de tarde, no te vayas ya
[00:38.60]Que la noche puede esperar
[00:44.00]
[00:45.20]Las calles se llenan de bicicletas
[00:50.40]Y el mar se acerca sin hacer ruido
[00:55.70]Guardo este momento en el bolsillo
[01:01.00]Para cuando vuelva el frío
[01:06.30]
[01:07.50]Luz de tarde, quédate un poco más
[01:13.00]Pinta de naranja esta ciudad
[01:18.30]Luz de tarde, no te vayas ya
[01:23.80]Que la noche puede esperar`;

export async function demoInvoke<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  const r = (v: unknown) => v as T;
  switch (cmd) {
    case "get_settings":
      return r({ musicDir: "C:\\Users\\demo\\Music", defaultMusicDir: "C:\\Users\\demo\\Music" });
    case "scan_library":
      return r({ total: demoTracks.length, added: 0, updated: 0, removed: 0 });
    case "get_tracks":
      return r(demoTracks);
    case "list_playlists":
      return r(playlists);
    case "playlist_tracks":
      return r(playlistIds[args.id as number] ?? []);
    case "lastfm_status":
      return r({ hasKey: false, user: null, pending: 0 });
    case "app_version":
      return r("0.3.0");
    case "get_likes":
      return r([7, 31, 32, 6, 22, 40, 1, 26, 13]);
    case "get_plays": {
      plays ??= fakePlays();
      const since = (args.since as number) ?? 0;
      return r(plays.filter((p) => p.ts >= since));
    }
    case "get_lyrics": {
      const t = demoTracks[(args.id as number) - 1];
      if (t?.title === "Luz de Tarde") return r({ synced: DEMO_LRC, plain: null, source: "lrclib" });
      return r(null);
    }
    case "search_covers":
      return r([]);
    case "remote_start":
      return r({ url: "http://192.168.1.24:8642/?t=3f9a1c2e", token: "3f9a1c2e", guestUrl: "http://192.168.1.24:8642/?g=7b21d0aa" });
    default:
      return r(null);
  }
}

/** Genera audio de prueba al BPM de la canción: bombo, palmas, hi-hat y un bajo. */
export function demoBuffer(ctx: BaseAudioContext, bpm: number, seconds = 90): AudioBuffer {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(2, Math.floor(sr * seconds), sr);
  const L = buf.getChannelData(0);
  const beat = 60 / bpm;
  const add = (t0: number, len: number, f: (t: number) => number) => {
    const i0 = Math.floor(t0 * sr);
    for (let k = 0; k < len * sr && i0 + k < L.length; k++) L[i0 + k] += f(k / sr);
  };
  for (let b = 0; b * beat < seconds; b++) {
    const t0 = 0.12 + b * beat;
    add(t0, 0.25, (t) => 0.7 * Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 35)) * t) * Math.exp(-t * 12));
    if (b % 2 === 1) add(t0, 0.18, (t) => 0.25 * (Math.random() * 2 - 1) * Math.exp(-t * 25));
    add(t0 + beat / 2, 0.05, (t) => 0.12 * (Math.random() * 2 - 1) * Math.exp(-t * 90));
    const note = [55, 55, 65.4, 49][Math.floor(b / 4) % 4];
    add(t0 + beat / 2, beat / 2, (t) => 0.22 * Math.sin(2 * Math.PI * note * t) * Math.exp(-t * 4));
  }
  buf.getChannelData(1).set(L);
  return buf;
}
