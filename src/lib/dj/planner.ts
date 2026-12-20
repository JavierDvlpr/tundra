// Arma el set: elige las próximas canciones pensando en tempo, tonalidad, energía,
// bloques de género, artistas repetidos y lo que el Auto-DJ aprendió de ti.
import type { Track } from "../api";
import { energy } from "../energy";
import { local as l } from "../locale";
import { compatible } from "./keys";
import { learn } from "./learn";

export const moods = ["fiesta", "loca", "previa", "relax"] as const;
export type Mood = (typeof moods)[number];

export interface MoodInfo {
  name: () => string;
  hint: () => string;
  /** Energía deseada (0…100) según cuántas canciones van del set. */
  target: (played: number) => number;
  /** Compases de mezcla por defecto. */
  bars: number;
  /** Canciones seguidas del mismo género antes de cambiar. */
  block: number;
  /** Qué tanto importa el tempo (relax casi no lo exige). */
  tempoWeight: number;
}

export const MOODS: Record<Mood, MoodInfo> = {
  fiesta: {
    name: () => l("Fiesta", "Party"),
    hint: () => l("Mezclas de 8 compases y la energía sube poco a poco", "8-bar mixes, energy builds up"),
    target: (n) => Math.min(88, 62 + n * 2.5),
    bars: 8,
    block: 4,
    tempoWeight: 1,
  },
  loca: {
    name: () => l("Hora loca", "Peak hour"),
    hint: () => l("Todo arriba: mezclas cortas, cortes y canciones más cortas", "All up: short mixes, cuts and shorter plays"),
    target: () => 92,
    bars: 4,
    block: 3,
    tempoWeight: 0.8,
  },
  previa: {
    name: () => l("Previa", "Warm-up"),
    hint: () => l("Arranca suave y va subiendo durante la noche", "Starts soft and builds through the night"),
    target: (n) => Math.min(80, 35 + n * 3.5),
    bars: 16,
    block: 4,
    tempoWeight: 1,
  },
  relax: {
    name: () => l("Relax", "Chill"),
    hint: () => l("Cruces largos y suaves, energía baja", "Long smooth blends, low energy"),
    target: () => 35,
    bars: 16,
    block: 5,
    tempoWeight: 0.4,
  },
};

/** Diferencia de tempo en %, aceptando mitad y doble. */
export function tempoGap(a: number | null, b: number | null) {
  if (!a || !b) return Infinity;
  const r = b / a;
  return Math.min(Math.abs(r - 1), Math.abs(r / 2 - 1), Math.abs(r * 2 - 1)) * 100;
}

/** Energía conocida, o estimada por el BPM si la canción aún no se analizó. */
export function energyOf(t: Track) {
  const e = energy(t);
  if (e != null) return e;
  if (!t.bpm) return 55;
  const bpm = t.bpm < 80 ? t.bpm * 2 : t.bpm;
  return Math.max(20, Math.min(90, 25 + (bpm - 70) * 0.6));
}

const genreOf = (t: Track) => (t.genre ?? "").toLowerCase().trim();

export interface Pick {
  track: Track;
  reasons: string[];
  score: number;
}

export interface PlanContext {
  mood: Mood;
  /** Canciones ya sonadas en este set (la última es la actual). */
  history: Track[];
  pool: Track[];
  exclude: Set<number>;
  liked: Set<number>;
  /** When the set may leave its source: the source's songs. Others can still come in, with a penalty. */
  home?: Set<number>;
}

function scoreOne(c: Track, prev: Track, ctx: PlanContext, step: number, chain: Track[]): Pick {
  const m = MOODS[ctx.mood];
  const reasons: string[] = [];
  let s = 0;
  if (ctx.home && !ctx.home.has(c.id)) {
    s -= 2.5;
    reasons.push(l("fuera de la selección", "outside the selection"));
  }

  const gap = tempoGap(prev.bpm, c.bpm);
  if (gap <= 4) {
    s += 3 * m.tempoWeight;
    reasons.push(`${Math.round(c.bpm!)} BPM`);
  } else if (gap <= 10) {
    s += 1.4 * m.tempoWeight;
    reasons.push(l(`${Math.round(c.bpm!)} BPM · rampa`, `${Math.round(c.bpm!)} BPM · ramp`));
  } else if (Number.isFinite(gap)) s -= 1 * m.tempoWeight;

  if (c.musicKey && prev.musicKey && compatible(c.musicKey, prev.musicKey)) {
    s += 1.5;
    reasons.push(`${prev.musicKey}→${c.musicKey}`);
  }

  const played = ctx.history.length + step;
  const want = m.target(played);
  const e = energyOf(c);
  s -= Math.abs(e - want) / 14;
  const pe = energyOf(prev);
  if (e - pe > 6) reasons.push(l("sube la energía", "energy up"));
  else if (pe - e > 6) reasons.push(l("baja un poco", "eases off"));

  // Bloques de género: seguir hasta llenar el bloque, después cambiar.
  const seq = [...ctx.history, ...chain];
  const g = genreOf(c);
  const pg = genreOf(prev);
  let run = 0;
  for (let i = seq.length - 1; i >= 0 && genreOf(seq[i]) === pg && pg; i--) run++;
  if (g && pg) {
    if (g === pg && run < m.block) {
      s += 2;
      reasons.push(l(`bloque ${c.genre} ${run + 1}/${m.block}`, `${c.genre} block ${run + 1}/${m.block}`));
    } else if (g === pg) s -= 1.5;
    else if (run >= m.block) {
      s += 1.2;
      reasons.push(l(`cambio a ${c.genre}`, `switch to ${c.genre}`));
    } else s -= 0.6;
  }

  // Nada del mismo artista en las últimas 3.
  if (seq.slice(-3).some((x) => x.artist === c.artist)) s -= 3;

  if (ctx.liked.has(c.id)) {
    s += 1;
    reasons.push("♥");
  }
  const learned = learn.score(prev.id, c.id);
  if (learned > 0.5) reasons.push(l("te gustó esta mezcla", "you liked this mix"));
  s += learned;
  s += Math.random() * 1.2;
  return { track: c, reasons, score: s };
}

/** Elige las próximas `n` canciones encadenadas desde `from`. */
export function plan(from: Track, ctx: PlanContext, n = 5, keep: Track[] = []): Pick[] {
  const out: Pick[] = [];
  const used = new Set<number>([...ctx.exclude, from.id]);
  let prev = from;
  for (const t of keep) {
    if (out.length >= n || used.has(t.id)) continue;
    const p = scoreOne(t, prev, ctx, out.length, out.map((x) => x.track));
    out.push(p);
    used.add(t.id);
    prev = t;
  }
  while (out.length < n) {
    let best: Pick | null = null;
    for (const c of ctx.pool) {
      if (used.has(c.id)) continue;
      const p = scoreOne(c, prev, ctx, out.length, out.map((x) => x.track));
      if (!best || p.score > best.score) best = p;
    }
    if (!best) break;
    out.push(best);
    used.add(best.track.id);
    prev = best.track;
  }
  return out;
}
