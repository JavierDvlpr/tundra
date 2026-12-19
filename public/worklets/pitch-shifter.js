// Keylock: cambia el tono sin cambiar la velocidad (desplazador de tono por línea de retardo).
// Dos "lectores" recorren el audio reciente a otra velocidad y se funden entre sí para no cortar.
class PitchShifter extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: "ratio", defaultValue: 1, minValue: 0.25, maxValue: 4, automationRate: "k-rate" }];
  }

  constructor() {
    super();
    this.size = 16384;
    this.mask = this.size - 1;
    this.win = 2048; // ~46 ms a 44.1 kHz
    this.bufs = [new Float32Array(this.size), new Float32Array(this.size)];
    this.w = 0;
    this.phase = 0;
    this.wet = 0;
    this.fade = 1 / (sampleRate * .05);
  }

  read(buf, pos) {
    const i = Math.floor(pos);
    const f = pos - i;
    return buf[i & this.mask] * (1 - f) + buf[(i + 1) & this.mask] * f;
  }

  process(inputs, outputs, params) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length) return true;
    const ratio = params.ratio[0];
    const step = (1 - ratio) / this.win;
    const frames = output[0].length;
    const chans = Math.min(output.length, 2);
    for (let n = 0; n < frames; n++) {
      for (let c = 0; c < chans; c++) {
        const src = input[c] || input[0];
        this.bufs[c][this.w & this.mask] = src ? src[n] : 0;
      }
      // A velocidad natural, volver a la señal directa sin mezclar copias retardadas.
      this.wet = ratio === 1 ? Math.max(0, this.wet - this.fade) : Math.min(1, this.wet + this.fade);
      this.phase = (this.phase + step) % 1;
      if (this.phase < 0) this.phase += 1;
      const p2 = (this.phase + 0.5) % 1;
      const g1 = Math.sin(Math.PI * this.phase) ** 2;
      const g2 = Math.sin(Math.PI * p2) ** 2;
      const r1 = this.w - this.phase * this.win - 2;
      const r2 = this.w - p2 * this.win - 2;
      for (let c = 0; c < chans; c++) {
        const b = this.bufs[c];
        const shifted = this.read(b, r1 + this.size) * g1 + this.read(b, r2 + this.size) * g2;
        output[c][n] = shifted * this.wet + b[this.w & this.mask] * (1 - this.wet);
      }
      this.w++;
    }
    return true;
  }
}
registerProcessor("pitch-shifter", PitchShifter);
