import type { Track } from "./api";
import { compatible } from "./dj/keys";

/**
 * "Sigue sonando": elige canciones parecidas a las últimas que sonaron.
 * Usa lo que Tundra ya sabe de cada canción: artista, género, año, BPM y tonalidad.
 */
export function similar(seeds: Track[], all: Track[], exclude: Set<number>, n = 5, liked: Set<number> = new Set()): Track[] {
  if (!seeds.length) return [];
  const last = seeds[seeds.length - 1];
  const artists = new Map<string, number>();
  for (const s of seeds) artists.set(s.artist, (artists.get(s.artist) ?? 0) + 1);
  const genres = new Set(seeds.map((s) => s.genre?.toLowerCase()).filter(Boolean));

  const bpmClose = (a: number | null, b: number | null) => {
    if (!a || !b) return 0;
    const r = a / b;
    // Igual, o la mitad/el doble (se mezclan igual de bien).
    const d = Math.min(Math.abs(r - 1), Math.abs(r - 2) / 2, Math.abs(r - 0.5) * 2);
    return d < 0.04 ? 2 : d < 0.08 ? 1 : 0;
  };

  const scored = all
    .filter((t) => !exclude.has(t.id))
    .map((t) => {
      let s = 0;
      if (t.artist === last.artist) s += 2.5;
      else if (artists.has(t.artist)) s += 1.5;
      if (t.genre && genres.has(t.genre.toLowerCase())) s += 2;
      if (t.year && last.year && Math.abs(t.year - last.year) <= 5) s += 0.8;
      s += bpmClose(t.bpm, last.bpm);
      if (t.musicKey && last.musicKey && compatible(t.musicKey, last.musicKey)) s += 1.2;
      if (liked.has(t.id)) s += 1;
      // Un poco de azar para que no salga siempre lo mismo.
      s += Math.random() * 1.8;
      return { t, s };
    })
    .sort((a, b) => b.s - a.s);

  // Evitar dos canciones seguidas del mismo artista cuando se pueda.
  const out: Track[] = [];
  let prevArtist = last.artist;
  const pool = scored.slice(0, n * 4);
  while (out.length < n && pool.length) {
    let i = pool.findIndex((x) => x.t.artist !== prevArtist);
    if (i < 0) i = 0;
    const [pick] = pool.splice(i, 1);
    out.push(pick.t);
    prevArtist = pick.t.artist;
  }
  return out;
}
