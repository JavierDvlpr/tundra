// Estructura de una canción a partir de su forma de onda: dónde empieza a sonar de verdad,
// cuándo termina la intro, cuándo empieza el final, el primer golpe fuerte y las frases.
import type { Waves } from "./engine.svelte";

export interface Structure {
  /** Primer sonido (se salta el silencio inicial). */
  start: number;
  /** Último sonido (se salta la cola en silencio o el fundido muerto). */
  end: number;
  /** Fin de la intro: desde aquí la canción ya tiene todo su cuerpo. */
  intro: number;
  /** Comienzo del final: buen punto para empezar a mezclar la siguiente. */
  outro: number;
  /** Primer golpe fuerte después de la intro. */
  drop: number;
  /** Duración de una frase en segundos (8 compases, o ~16 s sin BPM). */
  phrase: number;
  /** Segundo en que empieza la primera frase (las demás caen cada `phrase`). */
  phraseAt: number;
  /** Energía media de cada compás (0…1), útil para dibujar y elegir. */
  bars: number[];
  barLen: number;
  barAt: number;
}

export interface Marks {
  /** Punto de entrada elegido por ti (segundos). */
  mixIn?: number;
  /** Punto de salida elegido por ti (segundos). */
  mixOut?: number;
}

const KEY = (id: number) => `tundra.marks.${id}`;

export function loadMarks(id: number): Marks {
  try {
    return JSON.parse(localStorage.getItem(KEY(id)) ?? "{}") as Marks;
  } catch {
    return {};
  }
}

export function saveMarks(id: number, m: Marks) {
  if (m.mixIn == null && m.mixOut == null) localStorage.removeItem(KEY(id));
  else localStorage.setItem(KEY(id), JSON.stringify(m));
}

function level(w: Waves, i: number) {
  return (w.low[i] * 0.5 + w.mid[i] * 0.32 + w.high[i] * 0.18) / 255;
}

function percentile(v: number[], q: number) {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

export function analyzeStructure(w: Waves, duration: number, bpm: number | null, grid: number): Structure {
  const n = w.low.length;
  const r = w.rate;
  // Nivel suavizado a ~0.4 s para encontrar dónde empieza y termina el sonido.
  const win = Math.max(1, Math.round(r * 0.4));
  const smooth = new Float32Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += level(w, i);
    if (i >= win) acc -= level(w, i - win);
    smooth[i] = acc / Math.min(i + 1, win);
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, smooth[i]);
  const quiet = Math.max(0.03, peak * 0.08);
  let s0 = 0;
  while (s0 < n - 1 && smooth[s0] < quiet) s0++;
  let s1 = n - 1;
  while (s1 > s0 && smooth[s1] < quiet * 0.9) s1--;
  const start = Math.max(0, s0 / r - 0.4);
  const end = Math.min(duration, s1 / r + 0.35);

  // Compases (o bloques de 2 s si no hay BPM).
  const barLen = bpm ? (4 * 60) / bpm : 2;
  const barAt = bpm ? grid % barLen : 0;
  const count = Math.max(1, Math.floor((duration - barAt) / barLen));
  const bars: number[] = [];
  const lows: number[] = [];
  for (let k = 0; k < count; k++) {
    const a = Math.floor((barAt + k * barLen) * r);
    const b = Math.min(n, Math.floor((barAt + (k + 1) * barLen) * r));
    let s = 0;
    let lo = 0;
    for (let i = a; i < b; i++) {
      s += level(w, i);
      lo += w.low[i] / 255;
    }
    const len = Math.max(1, b - a);
    bars.push(s / len);
    lows.push(lo / len);
  }
  const at = (k: number) => barAt + k * barLen;

  // Las frases cambian cada 8 compases: buscar el desfase donde más cambia la energía.
  const P = 8;
  let offset = 0;
  let bestJump = -1;
  for (let o = 0; o < P; o++) {
    let jump = 0;
    for (let k = o; k < count; k += P) if (k > 0) jump += Math.abs(bars[k] - bars[k - 1]) + Math.abs(lows[k] - lows[k - 1]) * 0.6;
    if (jump > bestJump) {
      bestJump = jump;
      offset = o;
    }
  }
  const boundaries: number[] = [];
  for (let k = offset; k < count; k += P) boundaries.push(k);
  if (!boundaries.length || boundaries[0] !== 0) boundaries.unshift(0);

  const startBar = Math.max(0, Math.floor((start - barAt) / barLen));
  const endBar = Math.max(startBar + 1, Math.min(count, Math.ceil((end - barAt) / barLen)));
  const body = percentile(bars.slice(startBar, endBar), 0.6) || 0.0001;
  const mean = (a: number, b: number) => {
    let s = 0;
    let c = 0;
    for (let k = Math.max(0, a); k < Math.min(endBar, b); k++) {
      s += bars[k];
      c++;
    }
    return c ? s / c : 0;
  };

  // Intro: primera frase desde la que hay cuerpo durante al menos 4 compases.
  let introBar = startBar;
  for (const k of boundaries) {
    if (k < startBar) continue;
    if (at(k) > duration * 0.4) break;
    if (mean(k, k + 4) >= body * 0.82) {
      introBar = k;
      break;
    }
  }

  // Final: frases al final que no llegan al cuerpo de la canción.
  let outroBar = endBar;
  for (let i = boundaries.length - 1; i >= 0; i--) {
    const k = boundaries[i];
    if (k <= introBar || at(k) < duration * 0.5) break;
    if (mean(k, Math.min(endBar, k + P)) < body * 0.8) outroBar = k;
    else break;
  }
  // Si la canción termina arriba, dejar al menos 8 compases para mezclar.
  if (endBar - outroBar < P) {
    const want = endBar - P * (bpm ? 2 : 1);
    const k = boundaries.filter((b) => b <= want && b > introBar).pop();
    outroBar = k ?? Math.max(introBar + 1, endBar - P);
  }

  // Primer golpe fuerte: el salto de energía más grande cerca del final de la intro.
  let dropBar = introBar;
  let jump = 0;
  for (let k = Math.max(1, startBar + 1); k < Math.min(endBar, introBar + P * 2); k++) {
    const d = bars[k] - bars[k - 1] + (lows[k] - lows[k - 1]) * 0.5;
    if (d > jump && bars[k] >= body * 0.85) {
      jump = d;
      dropBar = k;
    }
  }

  return {
    start,
    end,
    intro: Math.max(start, at(introBar)),
    outro: Math.min(end - barLen, Math.max(at(introBar) + barLen, at(outroBar))),
    drop: Math.max(start, at(dropBar)),
    phrase: P * barLen,
    phraseAt: at(offset),
    bars: bars.map((b) => Math.min(1, b / (body * 1.4))),
    barLen,
    barAt,
  };
}

/** Siguiente borde de frase (o de compás si `bars` es menor) a partir de `t`. */
export function nextBoundary(s: Structure, t: number, bars = 8) {
  const step = s.barLen * bars;
  const base = bars >= 8 ? s.phraseAt : s.barAt;
  const k = Math.ceil((t - base) / step - 1e-6);
  return base + Math.max(0, k) * step;
}

/** Compás más cercano. */
export function snapBar(s: Structure, t: number) {
  return s.barAt + Math.round((t - s.barAt) / s.barLen) * s.barLen;
}
