// Listas inteligentes: se arman solas a partir de la biblioteca y del historial.
import type { Track } from "./api";
import type { Key } from "./i18n.svelte";

export interface SmartCtx {
  tracks: Track[];
  counts: Map<number, number>;
  lastPlayed: Map<number, number>;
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

export function smartCover(colors: [string, string]): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><path d="M150 70l16 43 43 16-43 16-16 43-16-43-43-16 43-16z" fill="#fff" opacity=".92"/><path d="M215 175l7 19 19 7-19 7-7 19-7-19-19-7 19-7z" fill="#fff" opacity=".8"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
