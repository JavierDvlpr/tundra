import { detectKey } from "./keys";
/// <reference lib="webworker" />
// Analiza una canción ya decodificada (mono): forma de onda por bandas y BPM.

export interface AnalyzeIn {
  data: Float32Array;
  sr: number;
}

export interface AnalyzeOut {
  /** Columnas por segundo de la forma de onda. */
  rate: number;
  low: Uint8Array;
  mid: Uint8Array;
  high: Uint8Array;
  bpm: number | null;
  /** Segundo en que cae el primer beat de la grilla. */
  offset: number;
  /** Tonalidad en notación Camelot ("8A"). */
  key: string | null;
}

const WAVE_RATE = 150; // columnas por segundo
const ENV_RATE = 200; // muestras por segundo de la envolvente para el BPM

/** Biquad RBJ (lowpass / highpass) procesando en el sitio. */
function biquad(x: Float32Array, sr: number, type: "lp" | "hp", f: number, q = 0.707): Float32Array {
  const w = (2 * Math.PI * f) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  let b0: number, b1: number, b2: number;
  if (type === "lp") {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
  } else {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
  }
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const B0 = b0 / a0, B1 = b1 / a0, B2 = b2 / a0, A1 = a1 / a0, A2 = a2 / a0;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    const yi = B0 * xi + B1 * x1 + B2 * x2 - A1 * y1 - A2 * y2;
    y[i] = yi;
    x2 = x1;
    x1 = xi;
    y2 = y1;
    y1 = yi;
  }
  return y;
}

function peaks(x: Float32Array, hop: number, cols: number): Float32Array {
  const out = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    let m = 0;
    const end = Math.min(x.length, Math.floor((c + 1) * hop));
    for (let i = Math.floor(c * hop); i < end; i++) {
      const v = x[i] < 0 ? -x[i] : x[i];
      if (v > m) m = v;
    }
    out[c] = m;
  }
  return out;
}

function toBytes(p: Float32Array, ref: number): Uint8Array {
  const out = new Uint8Array(p.length);
  for (let i = 0; i < p.length; i++) out[i] = Math.min(255, Math.round(Math.sqrt(p[i] / ref) * 255));
  return out;
}

/** Valor interpolado de la envolvente en una posición fraccionaria. */
function at(env: Float32Array, pos: number) {
  const i = Math.floor(pos);
  if (i < 0 || i + 1 >= env.length) return 0;
  const f = pos - i;
  return env[i] * (1 - f) + env[i + 1] * f;
}

/** Qué tan bien cae una grilla (período, fase) sobre los golpes. */
function gridScore(onset: Float32Array, period: number, phase: number) {
  let s = 0;
  let n = 0;
  for (let p = phase; p < onset.length - 1; p += period) {
    s += at(onset, p);
    n++;
  }
  return n ? s / n : 0;
}

function bestPhase(onset: Float32Array, period: number) {
  let best = 0;
  let bestS = -1;
  const steps = 48;
  for (let k = 0; k < steps; k++) {
    const ph = (k / steps) * period;
    const s = gridScore(onset, period, ph);
    if (s > bestS) {
      bestS = s;
      best = ph;
    }
  }
  return { phase: best, score: bestS };
}

function detectBpm(low: Float32Array, full: Float32Array, sr: number): { bpm: number | null; offset: number } {
  const hop = sr / ENV_RATE;
  const n = Math.floor(low.length / hop);
  if (n < ENV_RATE * 8) return { bpm: null, offset: 0 };

  // Envolvente de energía (graves pesan más: ahí está el bombo).
  const env = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let sl = 0, sf = 0;
    const s0 = Math.floor(k * hop), s1 = Math.floor((k + 1) * hop);
    for (let i = s0; i < s1; i++) {
      sl += low[i] * low[i];
      sf += full[i] * full[i];
    }
    const cnt = s1 - s0;
    env[k] = Math.log1p(1000 * (2 * Math.sqrt(sl / cnt) + Math.sqrt(sf / cnt)));
  }
  // Inicio de golpes = subida de energía.
  const onset = new Float32Array(n);
  for (let k = 1; k < n; k++) onset[k] = Math.max(0, env[k] - env[k - 1]);
  // Restar la media local para quedarse con los picos.
  const win = 20;
  const clean = new Float32Array(n);
  let acc = 0;
  for (let k = 0; k < n; k++) {
    acc += onset[k];
    if (k >= win) acc -= onset[k - win];
    clean[k] = Math.max(0, onset[k] - acc / Math.min(k + 1, win));
  }

  // Autocorrelación entre 60 y 200 BPM.
  const minLag = Math.floor((60 * ENV_RATE) / 200);
  const maxLag = Math.ceil((60 * ENV_RATE) / 60);
  let bestLag = 0;
  let bestV = -1;
  const ac = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let s = 0;
    for (let k = lag; k < n; k++) s += clean[k] * clean[k - lag];
    ac[lag] = s;
  }
  for (let lag = minLag; lag <= maxLag; lag++) {
    // Preferir tempos de baile (~120): ponderación suave.
    const bpm = (60 * ENV_RATE) / lag;
    const w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / 0.9, 2));
    const v = ac[lag] * w;
    if (v > bestV) {
      bestV = v;
      bestLag = lag;
    }
  }
  if (!bestLag || bestV <= 0) return { bpm: null, offset: 0 };

  let bpm = (60 * ENV_RATE) / bestLag;
  while (bpm < 78) bpm *= 2;
  while (bpm >= 175) bpm /= 2;

  // Afinar: probar BPM cercanos con una grilla completa.
  let best = { bpm, phase: 0, score: -1 };
  for (let b = bpm - 2; b <= bpm + 2; b += 0.02) {
    const period = (60 * ENV_RATE) / b;
    const { phase, score } = bestPhase(clean, period);
    if (score > best.score) best = { bpm: b, phase, score };
  }
  let final = best.bpm;
  if (Math.abs(final - Math.round(final)) < 0.08) final = Math.round(final);
  else final = Math.round(final * 100) / 100;

  // ¿Es la mitad del tempo real? (p. ej. drum & bass a 174 leído como 87)
  if (final < 88) {
    const half = bestPhase(clean, (60 * ENV_RATE) / final).score;
    const dbl = bestPhase(clean, (60 * ENV_RATE) / (final * 2)).score;
    if (dbl >= half * 0.9) final = Math.round(final * 2 * 100) / 100;
  }

  // Fase con el BPM final.
  const period = (60 * ENV_RATE) / final;
  const { phase } = bestPhase(clean, period);
  return { bpm: final, offset: phase / ENV_RATE };
}

self.onmessage = (e: MessageEvent<AnalyzeIn>) => {
  const { data, sr } = e.data;
  const hop = sr / WAVE_RATE;
  const cols = Math.ceil(data.length / hop);

  const lowSig = biquad(data, sr, "lp", 200);
  const highSig = biquad(data, sr, "hp", 3000);
  const midSig = biquad(biquad(data, sr, "hp", 200), sr, "lp", 3000);

  const pl = peaks(lowSig, hop, cols);
  const pm = peaks(midSig, hop, cols);
  const ph = peaks(highSig, hop, cols);
  let ref = 1e-6;
  for (let i = 0; i < cols; i++) ref = Math.max(ref, pl[i], pm[i], ph[i]);

  const { bpm, offset } = detectBpm(lowSig, data, sr);

  const out: AnalyzeOut = {
    rate: WAVE_RATE,
    low: toBytes(pl, ref),
    mid: toBytes(pm, ref),
    high: toBytes(ph, ref),
    bpm,
    offset,
    key: detectKey(data, sr),
  };
  (self as unknown as Worker).postMessage(out, [out.low.buffer, out.mid.buffer, out.high.buffer]);
};
