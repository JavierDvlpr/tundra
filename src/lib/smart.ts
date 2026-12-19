// Listas inteligentes: se arman solas a partir de la biblioteca y del historial.
import type { Track } from "./api";
import type { Key } from "./i18n.svelte";

export interface SmartCtx {
  tracks: Track[];
  counts: Map<number, number>;
  lastPlayed: Map<number, number>;
  likes: number[];
}

export interface SmartList {
  id: string;
  name: Key;
  desc: Key;
  colors: [string, string];
  build: (c: SmartCtx) => Track[];
}

const DAY = 86400;
const now = () => Date.now() / 1000;

export const SMART: SmartList[] = [
  {
    id: "liked",
    name: "smart.liked",
    desc: "smart.likedDesc",
    colors: ["#ff4e7a", "#8a2be2"],
    build: ({ tracks, likes }) => {
      const byId = new Map(tracks.map((t) => [t.id, t]));
      return likes.map((id) => byId.get(id)).filter((t): t is Track => !!t);
    },
  },
  {
    id: "top",
    name: "smart.top",
    desc: "smart.topDesc",
    colors: ["#ff5f6d", "#ffc371"],
    build: ({ tracks, counts }) =>
      tracks.filter((t) => counts.get(t.id)).sort((a, b) => counts.get(b.id)! - counts.get(a.id)!).slice(0, 50),
  },
  {
    id: "recent",
    name: "smart.recent",
    desc: "smart.recentDesc",
    colors: ["#4facfe", "#00f2fe"],
    build: ({ tracks, lastPlayed }) =>
      tracks.filter((t) => lastPlayed.has(t.id)).sort((a, b) => lastPlayed.get(b.id)! - lastPlayed.get(a.id)!).slice(0, 50),
  },
  {
    id: "added",
    name: "smart.added",
    desc: "smart.addedDesc",
    colors: ["#43e97b", "#38f9d7"],
    build: ({ tracks }) => tracks.filter((t) => t.added > now() - 30 * DAY).sort((a, b) => b.added - a.added),
  },
  {
    id: "forgotten",
    name: "smart.forgotten",
    desc: "smart.forgottenDesc",
    colors: ["#a18cd1", "#fbc2eb"],
    build: ({ tracks, counts, lastPlayed }) =>
      tracks
        .filter((t) => (counts.get(t.id) ?? 0) >= 3 && lastPlayed.get(t.id)! < now() - 60 * DAY)
        .sort((a, b) => counts.get(b.id)! - counts.get(a.id)!),
  },
  {
    id: "never",
    name: "smart.never",
    desc: "smart.neverDesc",
    colors: ["#667eea", "#764ba2"],
    build: ({ tracks, counts }) => tracks.filter((t) => !counts.get(t.id)),
  },
  {
    id: "energy",
    name: "smart.energy",
    desc: "smart.energyDesc",
    colors: ["#f83600", "#f9d423"],
    build: ({ tracks }) => tracks.filter((t) => (t.bpm ?? 0) >= 120).sort((a, b) => a.bpm! - b.bpm!),
  },
  {
    id: "chill",
    name: "smart.chill",
    desc: "smart.chillDesc",
    colors: ["#89f7fe", "#66a6ff"],
    build: ({ tracks }) => tracks.filter((t) => t.bpm != null && t.bpm < 100).sort((a, b) => a.bpm! - b.bpm!),
  },
];

const HEART = `<path d="M150 232s-72-44-89-88c-12-31 6-64 40-64 20 0 34 11 49 28 15-17 29-28 49-28 34 0 52 33 40 64-17 44-89 88-89 88z" fill="#fff" opacity=".94"/>`;
const smartPaths: Record<string, string> = {
  top: "M4 19V14M9 19V9M14 19V4M19 19V11",
  recent: "M3 5V10H8M3 10A9 9 0 1 1 5 18M12 7V12L16 14",
  added: "M4 4H13M4 9H10M4 14H8M16 10V21M10.5 15.5H21.5",
  forgotten: "M5 3H19M5 21H19M7 3V7L17 17V21M17 3V7L7 17V21",
  never: "M8 6L18 12L8 18ZM4 4V20",
  energy: "M14 2L4 14H11L10 22L20 10H13Z",
  chill: "M3 9Q7 5 12 9T21 9M3 16Q7 12 12 16T21 16",
};

export function smartCover(colors: [string, string], id: string): string {
  const mark = id === "liked" ? HEART : `<path transform="translate(54 54) scale(8)" d="${smartPaths[id]}" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><rect width="300" height="300" fill="#101525" opacity=".19"/>${mark}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
