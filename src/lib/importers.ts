import type { Track } from "./api";

/** Una canción de una playlist externa, antes de buscarla en tu biblioteca. */
export interface Wanted {
  title: string;
  artist: string;
  album?: string;
  /** Ruta, si vino de un .m3u. */
  path?: string;
}

export interface ImportedList {
  name: string;
  items: Wanted[];
}

// ---------- Normalización para comparar nombres ----------

/** "Canción (Remastered 2011) - Live" → "cancion" */
export function normTitle(s: string): string {
  return norm(
    s
      .replace(/\s*[([].*?(remaster|version|versión|live|en vivo|edit|mix|mono|stereo|deluxe|bonus|feat\.?|ft\.?|with |con ).*?[)\]]/gi, "")
      .replace(/\s+-\s+.*(remaster|version|versión|live|en vivo|edit|mix|mono|stereo).*$/i, ""),
  );
}

export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function firstArtist(s: string): string {
  return norm(s.split(/,|;| feat\.? | ft\.? | & | x | y /i)[0] ?? s);
}

// ---------- Spotify ----------

/** CSV con comillas (como el que exporta Exportify). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x)) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x)) rows.push(row);
  return rows;
}

/**
 * Lee playlists exportadas de Spotify:
 * - JSON de "Descargar tus datos" de Spotify (Playlist1.json, YourLibrary.json).
 * - CSV de Exportify u otras herramientas (columnas Track Name / Artist Name(s)).
 */
export function parseSpotify(text: string, fileName: string): ImportedList[] {
  const base = fileName.replace(/\.[^.]+$/, "");
  text = text.replace(/^\uFEFF/, "");
  if (text.trimStart().startsWith("{") || text.trimStart().startsWith("[")) {
    const j = JSON.parse(text);
    const lists: ImportedList[] = [];
    const fromItems = (name: string, items: unknown[]): ImportedList => ({
      name,
      items: items
        .map((it) => {
          const o = it as Record<string, any>;
          const tr = o.track ?? o;
          return {
            title: tr.trackName ?? tr.track ?? tr.name ?? "",
            artist: tr.artistName ?? tr.artist ?? (Array.isArray(tr.artists) ? tr.artists.map((a: any) => a.name ?? a).join(", ") : "") ?? "",
            album: tr.albumName ?? tr.album?.name ?? tr.album ?? undefined,
          };
        })
        .filter((w) => w.title),
    });
    if (Array.isArray(j.playlists)) for (const p of j.playlists) lists.push(fromItems(p.name ?? base, p.items ?? []));
    if (Array.isArray(j.tracks)) lists.push(fromItems(base === "YourLibrary" ? "Spotify: Tus me gusta" : base, j.tracks));
    if (Array.isArray(j)) lists.push(fromItems(base, j));
    return lists.filter((l) => l.items.length);
  }
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.toLowerCase().trim());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
  const ti = col("track name", "title", "name", "song", "canción", "titulo", "título");
  const ai = col("artist name", "artist", "artists", "artista");
  const al = col("album name", "album", "álbum");
  if (ti < 0) return [];
  return [
    {
      name: base,
      items: rows
        .slice(1)
        .map((r) => ({ title: r[ti] ?? "", artist: ai >= 0 ? (r[ai] ?? "") : "", album: al >= 0 ? r[al] : undefined }))
        .filter((w) => w.title),
    },
  ];
}

// ---------- M3U ----------

export function parseM3U(text: string, fileName: string): ImportedList {
  const dir = fileName.replace(/[\\/][^\\/]*$/, "");
  const items: Wanted[] = [];
  let info: { title: string; artist: string } | null = null;
  let name = fileName.replace(/^.*[\\/]/, "").replace(/\.m3u8?$/i, "");
  for (let line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    line = line.trim();
    if (!line) continue;
    if (line.startsWith("#PLAYLIST:")) name = line.slice(10).trim() || name;
    else if (line.startsWith("#EXTINF:")) {
      const d = line.slice(line.indexOf(",") + 1);
      const [artist, ...rest] = d.split(" - ");
      info = rest.length ? { artist: artist.trim(), title: rest.join(" - ").trim() } : { artist: "", title: d.trim() };
    } else if (!line.startsWith("#")) {
      let p = line.replace(/^file:\/\/\/?/i, "");
      try {
        p = decodeURIComponent(p);
      } catch {
        /* ruta sin codificar */
      }
      const abs = /^[a-z]:[\\/]|^[\\/]{2}|^\//i.test(p) ? p : `${dir}\\${p}`;
      const file = p.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");
      items.push({ path: abs, title: info?.title ?? file, artist: info?.artist ?? "" });
      info = null;
    }
  }
  return { name, items };
}

export function toM3U(name: string, tracks: Track[]): string {
  const lines = ["#EXTM3U", `#PLAYLIST:${name}`];
  for (const t of tracks) {
    lines.push(`#EXTINF:${Math.round(t.duration)},${t.artist} - ${t.title}`);
    lines.push(t.path);
  }
  return lines.join("\r\n") + "\r\n";
}

// ---------- Buscar en tu biblioteca ----------

function pathKey(p: string): string {
  const out: string[] = [];
  for (const part of p.replace(/\//g, "\\").split("\\")) {
    if (part === "..") out.pop();
    else if (part !== "." && part !== "") out.push(part);
  }
  return out.join("\\").toLowerCase();
}

export function matchAll(items: Wanted[], tracks: Track[]): { found: Track[]; missing: Wanted[] } {
  const byPath = new Map(tracks.map((t) => [pathKey(t.path), t]));
  const byTitle = new Map<string, Track[]>();
  for (const t of tracks) {
    const k = normTitle(t.title);
    byTitle.set(k, [...(byTitle.get(k) ?? []), t]);
  }
  const found: Track[] = [];
  const missing: Wanted[] = [];
  for (const w of items) {
    let hit = w.path ? byPath.get(pathKey(w.path)) : undefined;
    if (!hit) {
      const cands = byTitle.get(normTitle(w.title)) ?? [];
      const wa = firstArtist(w.artist);
      hit =
        cands.find((t) => wa && (firstArtist(t.artist) === wa || norm(t.artist).includes(wa) || wa.includes(firstArtist(t.artist)))) ??
        (wa ? undefined : cands[0]) ??
        (cands.length === 1 && w.album && norm(cands[0].album) === norm(w.album) ? cands[0] : undefined);
    }
    if (hit) found.push(hit);
    else missing.push(w);
  }
  return { found, missing };
}

// ---------- Duplicados ----------

/** Grupos de canciones repetidas: mismo título y artista, y casi la misma duración. */
export function findDuplicates(tracks: Track[]): Track[][] {
  const groups = new Map<string, Track[]>();
  for (const t of tracks) {
    const k = `${normTitle(t.title)}|${firstArtist(t.artist)}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const out: Track[][] = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    // Separar por duración: dos versiones distintas (en vivo, remix) no son duplicados.
    const sorted = [...g].sort((a, b) => a.duration - b.duration);
    let cur: Track[] = [sorted[0]];
    for (const t of sorted.slice(1)) {
      if (Math.abs(t.duration - cur[cur.length - 1].duration) <= 3) cur.push(t);
      else {
        if (cur.length > 1) out.push(cur);
        cur = [t];
      }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out.sort((a, b) => a[0].artist.localeCompare(b[0].artist) || a[0].title.localeCompare(b[0].title));
}
