export interface Eq3 {
  input: AudioNode;
  output: AudioNode;
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
}

/** Ecualizador de 3 bandas: graves (estante bajo), medios (campana) y agudos (estante alto). */
export function makeEq3(ctx: BaseAudioContext, f = { low: 150, mid: 1000, high: 4000 }): Eq3 {
  const low = ctx.createBiquadFilter();
  low.type = "lowshelf";
  low.frequency.value = f.low;
  const mid = ctx.createBiquadFilter();
  mid.type = "peaking";
  mid.frequency.value = f.mid;
  mid.Q.value = 0.8;
  const high = ctx.createBiquadFilter();
  high.type = "highshelf";
  high.frequency.value = f.high;
  low.connect(mid).connect(high);
  return { input: low, output: high, low, mid, high };
}

export function setDb(node: BiquadFilterNode, db: number) {
  node.gain.setTargetAtTime(db, node.context.currentTime, 0.015);
}
