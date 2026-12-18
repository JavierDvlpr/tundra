// Mide el volumen percibido de una canción (aproximación de EBU R128 / ITU BS.1770)
// y devuelve cuántos dB hay que subirla o bajarla para llegar a -18 LUFS, como ReplayGain 2.

const TARGET = -18;

export async function measureGain(ctx: BaseAudioContext, data: ArrayBuffer): Promise<number> {
  const decoded = await ctx.decodeAudioData(data);
  const sr = decoded.sampleRate;
  const off = new OfflineAudioContext(decoded.numberOfChannels, decoded.length, sr);
  const src = off.createBufferSource();
  src.buffer = decoded;
  // Filtro "K": quita graves muy bajos y realza un poco los agudos, como el oído.
  const hp = off.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 38;
  hp.Q.value = 0.5;
  const shelf = off.createBiquadFilter();
  shelf.type = "highshelf";
  shelf.frequency.value = 1500;
  shelf.gain.value = 4;
  src.connect(hp).connect(shelf).connect(off.destination);
  src.start();
  const out = await off.startRendering();

  // Energía en bloques de 400 ms que se solapan un 75 %.
  const block = Math.floor(sr * 0.4);
  const step = Math.floor(block / 4);
  const chans = Array.from({ length: out.numberOfChannels }, (_, c) => out.getChannelData(c));
  const energies: number[] = [];
  for (let i = 0; i + block <= out.length; i += step) {
    let sum = 0;
    for (const ch of chans) {
      for (let k = i; k < i + block; k += 2) sum += ch[k] * ch[k];
    }
    energies.push(sum / (block / 2));
  }
  const lufs = (e: number) => -0.691 + 10 * Math.log10(e || 1e-12);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  // Compuerta absoluta (-70 LUFS) y relativa (-10 LU): ignora silencios y partes muy bajas.
  const loud = energies.filter((e) => lufs(e) > -70);
  const rel = lufs(mean(loud)) - 10;
  const gated = loud.filter((e) => lufs(e) > rel);
  const integrated = lufs(mean(gated.length ? gated : loud));
  return Math.max(-15, Math.min(10, TARGET - integrated));
}
