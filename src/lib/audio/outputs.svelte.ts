import { player, type EqBand } from "../player.svelte";
import { DEMO } from "../demo";

type Eq = Record<EqBand, number>;
const STORE = "tundra.eqOutputs";

/**
 * Ecualizador por salida: recuerda un ajuste para cada salida de audio
 * (audífonos, parlantes, TV…) y lo cambia solo cuando Windows cambia de salida.
 */
class OutputEq {
  on = $state(false);
  /** Nombre de la salida que Windows usa ahora, o null si no se puede saber. */
  current = $state<string | null>(null);
  /** Windows oculta los nombres hasta dar permiso de audio una vez. */
  hidden = $state(false);
  saved = $state<Record<string, Eq>>({});
  private started = false;

  constructor() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      this.on = !!d.on;
      this.saved = d.saved ?? {};
    } catch {
      /* nada guardado */
    }
  }

  private save() {
    localStorage.setItem(STORE, JSON.stringify({ on: this.on, saved: this.saved }));
  }

  start() {
    if (this.started) return;
    this.started = true;
    navigator.mediaDevices?.addEventListener?.("devicechange", () => this.detect());
    this.detect();
    // Guardar el ajuste de esta salida cada vez que mueves el ecualizador.
    $effect.root(() => {
      $effect(() => {
        const eq = { ...player.eq };
        const name = this.current;
        if (!this.on || !name) return;
        const prev = this.saved[name];
        if (prev && prev.bass === eq.bass && prev.mid === eq.mid && prev.treble === eq.treble) return;
        this.saved = { ...this.saved, [name]: eq };
        this.save();
      });
    });
  }

  setOn(v: boolean) {
    this.on = v;
    if (v && this.current) this.saved = { ...this.saved, [this.current]: { ...player.eq } };
    this.save();
  }

  /** Pide permiso de audio una vez para que Windows muestre los nombres de las salidas. */
  async revealNames() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      /* rechazado */
    }
    await this.detect();
  }

  async detect() {
    if (DEMO) {
      this.apply("Audífonos (demo)");
      return;
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const outs = all.filter((d) => d.kind === "audiooutput");
      const def = outs.find((d) => d.deviceId === "default") ?? outs[0];
      const label = def?.label?.replace(/^(Predeterminado|Default|Por defecto)\s*-\s*/i, "").trim() ?? "";
      this.hidden = !!outs.length && !label;
      this.apply(label || null);
    } catch {
      this.apply(null);
    }
  }

  private apply(name: string | null) {
    if (name === this.current) return;
    this.current = name;
    if (!this.on || !name) return;
    const eq = this.saved[name];
    if (eq) player.setEqAll(eq);
    else this.saved = { ...this.saved, [name]: { ...player.eq } };
    this.save();
  }
}

export const outputEq = new OutputEq();
