// Dibuja la tarjeta para compartir las estadísticas (1080×1350, formato de post).
import { fileUrl } from "./api";
import type { Summary } from "./statsdata";

interface CardText {
  heading: string;
  period: string;
  minutesLabel: string;
  topArtistLabel: string;
  topSongsLabel: string;
  playsLabel: (n: number) => string;
  streakLabel: string;
}

function loadImg(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = fileUrl(src);
  return img.decode().then(() => img, () => null);
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function fit(g: CanvasRenderingContext2D, text: string, max: number): string {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}

export async function renderCard(s: Summary, txt: CardText): Promise<HTMLCanvasElement> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const v = (k: string) => css.getPropertyValue(k).trim();
  const bg = v("--bg");
  const accent = v("--accent");
  const text = v("--text");
  const text2 = v("--text-2");
  const font = getComputedStyle(document.body).fontFamily;

  // Fondo: color del tema con un brillo del acento arriba.
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.8, 0, 50, W * 0.8, 0, 1100);
  glow.addColorStop(0, accent);
  glow.addColorStop(1, "transparent");
  g.globalAlpha = 0.45;
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;

  const P = 80;
  g.fillStyle = text2;
  g.font = `600 30px ${font}`;
  g.fillText("TUNDRA", P, 110);
  g.fillStyle = text;
  g.font = `800 68px ${font}`;
  g.fillText(fit(g, txt.heading, W - P * 2), P, 200);
  g.fillStyle = text2;
  g.font = `500 32px ${font}`;
  g.fillText(txt.period, P, 250);

  // Minutos
  g.fillStyle = accent;
  g.font = `800 150px ${font}`;
  g.fillText(s.minutes.toLocaleString(), P, 430);
  g.fillStyle = text;
  g.font = `600 36px ${font}`;
  g.fillText(txt.minutesLabel, P, 485);

  // Artista favorito con su carátula
  const top = s.topArtists[0];
  const topAlbumOfArtist = s.topAlbums.find((a) => top && a.item.artist === top.item);
  const art = await loadImg(topAlbumOfArtist?.item.cover ?? s.topTracks[0]?.item.cover ?? null);
  const y0 = 560;
  if (art) {
    g.save();
    roundRect(g, P, y0, 240, 240, 18);
    g.clip();
    g.drawImage(art, P, y0, 240, 240);
    g.restore();
  }
  const tx = art ? P + 280 : P;
  g.fillStyle = text2;
  g.font = `600 30px ${font}`;
  g.fillText(txt.topArtistLabel, tx, y0 + 70);
  g.fillStyle = text;
  g.font = `800 60px ${font}`;
  g.fillText(fit(g, top?.item ?? "—", W - tx - P), tx, y0 + 145);
  g.fillStyle = text2;
  g.font = `500 32px ${font}`;
  if (top) g.fillText(txt.playsLabel(top.plays), tx, y0 + 200);

  // Top 5 canciones
  let y = 900;
  g.fillStyle = text2;
  g.font = `600 30px ${font}`;
  g.fillText(txt.topSongsLabel, P, y);
  y += 30;
  for (const [i, r] of s.topTracks.slice(0, 5).entries()) {
    y += 62;
    g.fillStyle = accent;
    g.font = `800 40px ${font}`;
    g.fillText(String(i + 1), P, y);
    g.fillStyle = text;
    g.font = `700 38px ${font}`;
    const title = fit(g, r.item.title, 560);
    g.fillText(title, P + 64, y);
    g.fillStyle = text2;
    g.font = `500 30px ${font}`;
    g.fillText(fit(g, r.item.artist, W - P * 2 - 64 - g.measureText(title).width - 30), P + 64 + 20 + measure(g, title, `700 38px ${font}`), y);
  }

  // Racha
  g.fillStyle = text2;
  g.font = `500 30px ${font}`;
  g.fillText(`${txt.streakLabel}`, P, H - 80);
  return c;
}

function measure(g: CanvasRenderingContext2D, t: string, f: string) {
  const old = g.font;
  g.font = f;
  const w = g.measureText(t).width;
  g.font = old;
  return w;
}
