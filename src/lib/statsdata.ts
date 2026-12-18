import type { Play, Track } from "./api";
import { albumKey } from "./library.svelte";

export type Period = "month" | "year" | "all";

export interface Ranked<T> {
  item: T;
  plays: number;
  secs: number;
}

export interface Summary {
  minutes: number;
  plays: number;
  songs: number;
  artists: number;
  longestStreak: number;
  currentStreak: number;
  topTracks: Ranked<Track>[];
  topArtists: Ranked<string>[];
  topAlbums: Ranked<Track>[];
  hours: number[];
  peakHour: number;
}

export function since(period: Period): number {
  const now = new Date();
  if (period === "month") return Math.floor(now.getTime() / 1000) - 30 * 86400;
  if (period === "year") return Math.floor(new Date(now.getFullYear(), 0, 1).getTime() / 1000);
  return 0;
}

function rank<K, T>(plays: Play[], byId: Map<number, Track>, key: (t: Track) => K, pick: (t: Track) => T): Ranked<T>[] {
  const m = new Map<K, Ranked<T>>();
  for (const p of plays) {
    const tr = byId.get(p.trackId);
    if (!tr) continue;
    const k = key(tr);
    const r = m.get(k) ?? { item: pick(tr), plays: 0, secs: 0 };
    r.plays++;
    r.secs += p.secs;
    m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.plays - a.plays || b.secs - a.secs);
}

const dayOf = (ts: number) => {
  const d = new Date(ts * 1000);
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
};

export function summarize(all: Play[], byId: Map<number, Track>, period: Period): Summary {
  const from = since(period);
  const plays = all.filter((p) => p.ts >= from && byId.has(p.trackId));
  const hours = new Array(24).fill(0);
  for (const p of plays) hours[new Date(p.ts * 1000).getHours()]++;

  const days = [...new Set(plays.map((p) => dayOf(p.ts)))].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const today = dayOf(Date.now() / 1000);
  let current = 0;
  const set = new Set(days);
  for (let d = set.has(today) ? today : today - 1; set.has(d); d--) current++;

  const topTracks = rank(plays, byId, (t) => t.id, (t) => t);
  const topArtists = rank(plays, byId, (t) => t.artist.toLowerCase(), (t) => t.artist);
  return {
    minutes: Math.round(plays.reduce((s, p) => s + p.secs, 0) / 60),
    plays: plays.length,
    songs: topTracks.length,
    artists: topArtists.length,
    longestStreak: longest,
    currentStreak: current,
    topTracks,
    topArtists,
    topAlbums: rank(plays, byId, albumKey, (t) => t),
    hours,
    peakHour: hours.indexOf(Math.max(...hours)),
  };
}
