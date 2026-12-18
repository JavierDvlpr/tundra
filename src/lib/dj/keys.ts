// Detección de tonalidad (algoritmo de Krumhansl-Schmuckler) y notación Camelot para DJs.

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// Rueda Camelot: número para cada tónica, mayor (B) y menor (A).
const CAMELOT_MAJOR = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];
const CAMELOT_MINOR = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const FLAT: Record<string, string> = { "C#": "Db", "D#": "Eb", "G#": "Ab", "A#": "Bb" };

function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

function corr(a: number[], b: number[]) {
  const ma = a.reduce((s, x) => s + x, 0) / 12;
  const mb = b.reduce((s, x) => s + x, 0) / 12;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return num / Math.sqrt(da * db || 1);
}

/** Devuelve la tonalidad en Camelot ("8A") o null si no es clara. */
export function detectKey(mono: Float32Array, sr: number): string | null {
  // Bajar a ~11 kHz promediando: alcanza para las notas y es 4 veces más rápido.
  const dec = Math.max(1, Math.round(sr / 11025));
  const rate = sr / dec;
  const n = Math.floor(mono.length / dec);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < dec; k++) s += mono[i * dec + k];
    x[i] = s / dec;
  }
  const N = 4096;
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  // Qué clase de nota (0-11) corresponde a cada bin, entre ~65 Hz y ~2 kHz.
  const pc = new Int8Array(N / 2).fill(-1);
  for (let b = 1; b < N / 2; b++) {
    const f = (b * rate) / N;
    if (f < 65 || f > 2100) continue;
    const midi = 69 + 12 * Math.log2(f / 440);
    pc[b] = ((Math.round(midi) % 12) + 12) % 12;
  }
  const chroma = new Array(12).fill(0);
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  const hop = N; // sin solape: suficiente para una canción entera
  for (let s = 0; s + N <= n; s += hop) {
    for (let i = 0; i < N; i++) {
      re[i] = x[s + i] * win[i];
      im[i] = 0;
    }
    fft(re, im);
    const frame = new Array(12).fill(0);
    let total = 0;
    for (let b = 1; b < N / 2; b++) {
      if (pc[b] < 0) continue;
      const m = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
      frame[pc[b]] += m;
      total += m;
    }
    if (total < 1e-3) continue;
    for (let k = 0; k < 12; k++) chroma[k] += frame[k] / total;
  }
  if (chroma.every((v) => v === 0)) return null;
  let best = -2;
  let key: string | null = null;
  for (let r = 0; r < 12; r++) {
    const rot = chroma.map((_, i) => chroma[(i + r) % 12]);
    const cMaj = corr(rot, MAJOR);
    const cMin = corr(rot, MINOR);
    if (cMaj > best) {
      best = cMaj;
      key = `${CAMELOT_MAJOR[r]}B`;
    }
    if (cMin > best) {
      best = cMin;
      key = `${CAMELOT_MINOR[r]}A`;
    }
  }
  return best > 0.3 ? key : null;
}

/** "8A" → "Am", "8B" → "C". */
export function keyName(camelot: string | null): string {
  if (!camelot) return "";
  const n = parseInt(camelot);
  const minor = camelot.endsWith("A");
  const table = minor ? CAMELOT_MINOR : CAMELOT_MAJOR;
  const root = NAMES[table.indexOf(n)];
  if (!root) return "";
  const r = FLAT[root] && (minor ? root !== "C#" && root !== "G#" && root !== "D#" : true) ? FLAT[root] : root;
  return minor ? `${r}m` : r;
}

/** ¿Suenan bien juntas? Mismo número, ±1 en la rueda, o el relativo mayor/menor. */
export function compatible(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const na = parseInt(a);
  const nb = parseInt(b);
  const la = a.slice(-1);
  const lb = b.slice(-1);
  if (na === nb) return true;
  const d = Math.min((na - nb + 12) % 12, (nb - na + 12) % 12);
  return d === 1 && la === lb;
}
