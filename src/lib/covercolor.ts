// Saca el color más vivo de una carátula, ajustado para que se lea bien sobre el tema.

const cache = new Map<string, [number, number, number] | null>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** [tono, saturación, luminosidad] del color dominante y vivo, o null si la imagen es gris. */
export async function coverHsl(src: string): Promise<[number, number, number] | null> {
  if (cache.has(src)) return cache.get(src)!;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  try {
    await img.decode();
  } catch {
    cache.set(src, null);
    return null;
  }
  const n = 40;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, n, n);
  let data: Uint8ClampedArray;
  try {
    data = g.getImageData(0, 0, n, n).data;
  } catch {
    cache.set(src, null);
    return null;
  }
  // 24 grupos de tono; cada pixel suma según qué tan saturado y "no extremo" es.
  const bins = Array.from({ length: 24 }, () => ({ w: 0, s: 0, l: 0, hx: 0, hy: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.22 || l < 0.12 || l > 0.9) continue;
    const w = s * (1 - Math.abs(l - 0.5) * 1.4);
    const b = bins[Math.floor(h / 15) % 24];
    b.w += w; b.s += s * w; b.l += l * w;
    b.hx += Math.cos((h * Math.PI) / 180) * w;
    b.hy += Math.sin((h * Math.PI) / 180) * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  const res: [number, number, number] | null =
    best.w < n * n * 0.02
      ? null
      : [((Math.atan2(best.hy, best.hx) * 180) / Math.PI + 360) % 360, best.s / best.w, best.l / best.w];
  cache.set(src, res);
  return res;
}

/** Color de acento legible: claro sobre temas oscuros, oscuro sobre temas claros. */
export function accentFor(hsl: [number, number, number], dark: boolean): string {
  const [h, s] = hsl;
  const sat = Math.min(85, Math.max(45, s * 100));
  const light = dark ? 66 : 38;
  return `hsl(${h.toFixed(0)} ${sat.toFixed(0)}% ${light}%)`;
}

/** Color de fondo para la pantalla de letras. */
export function backdropFor(hsl: [number, number, number] | null, dark: boolean): string {
  if (!hsl) return "var(--surface-2)";
  const [h, s] = hsl;
  return dark ? `hsl(${h.toFixed(0)} ${Math.min(55, s * 100).toFixed(0)}% 22%)` : `hsl(${h.toFixed(0)} ${Math.min(60, s * 100).toFixed(0)}% 84%)`;
}
