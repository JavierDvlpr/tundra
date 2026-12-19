/** Lee los colores de la forma de onda del tema activo (variables CSS). */
export function waveColors(el: Element) {
  const s = getComputedStyle(el);
  const v = (n: string, d: string) => s.getPropertyValue(n).trim() || d;
  return {
    bg: v("--deck-screen", "#16181d"),
    low: v("--wave-low", "#6f8fb0"),
    mid: v("--wave-mid", "#b4c2cf"),
    high: v("--wave-high", "#f2f5f7"),
    grid: v("--deck-grid", "rgba(255,255,255,0.12)"),
    cue: v("--deck-cue", "#f2b45a"),
    hot: HOT_COLORS,
    loop: v("--deck-loop", "rgba(120,200,160,0.18)"),
    head: v("--deck-head", "#ffffff"),
  };
}
export const HOT_COLORS = ["#e06c75", "#61afef", "#98c379", "#c678dd", "#e5c07b", "#56b6c2", "#f08a5d", "#a3be8c"];
