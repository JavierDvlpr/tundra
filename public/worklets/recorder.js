// Grabación de la mezcla: convierte la salida a PCM de 16 bits estéreo y la manda por bloques.
class Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false;
    this.chunk = new Int16Array(2 * 16384);
    this.n = 0;
    this.port.onmessage = (e) => {
      if (e.data === "start") this.on = true;
      if (e.data === "stop") {
        this.on = false;
        this.flush();
        this.port.postMessage("done");
      }
    };
  }

  flush() {
    if (!this.n) return;
    const out = this.chunk.slice(0, this.n);
    this.port.postMessage(out.buffer, [out.buffer]);
    this.n = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!this.on || !input || !input.length) return true;
    const L = input[0];
    const R = input[1] || input[0];
    for (let i = 0; i < L.length; i++) {
      const l = Math.max(-1, Math.min(1, L[i]));
      const r = Math.max(-1, Math.min(1, R[i]));
      this.chunk[this.n++] = l < 0 ? l * 0x8000 : l * 0x7fff;
      this.chunk[this.n++] = r < 0 ? r * 0x8000 : r * 0x7fff;
      if (this.n >= this.chunk.length) this.flush();
    }
    return true;
  }
}
registerProcessor("tundra-recorder", Recorder);
