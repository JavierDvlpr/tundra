let ctx: AudioContext | null = null;

/** Un único AudioContext para toda la app (reproductor normal y modo DJ). */
export function audioCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext({ latencyHint: "interactive" });
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export const dbToGain = (db: number) => Math.pow(10, db / 20);

/** Quién está sonando: el reproductor normal o el modo DJ. Cada uno pausa al otro. */
export function claimOutput(who: "player" | "dj") {
  window.dispatchEvent(new CustomEvent("tundra:output", { detail: who }));
}
export function onOutputClaimed(me: "player" | "dj", pause: () => void) {
  window.addEventListener("tundra:output", (e) => {
    if ((e as CustomEvent).detail !== me) pause();
  });
}
