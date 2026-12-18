// Controladoras MIDI: el usuario elige una acción, mueve un botón o perilla de su
// controladora, y queda asignada ("MIDI learn"). Las asignaciones se guardan.
import { t, type Key } from "../i18n.svelte";
import { mixer, type Deck } from "./engine.svelte";

const STORE = "tundra.midi";

type Kind = "button" | "range";
export interface MidiAction {
  id: string;
  label: Key;
  deck?: "A" | "B";
  kind: Kind;
  run: (v: number) => void; // botón: v = 1; perilla/fader: v = 0…1
}

/** 0…1 con el centro (64) en el valor neutro. */
const centered = (v: number, lo: number, hi: number) => (v < 0.5 ? lo * (1 - v * 2) : hi * ((v - 0.5) * 2));

function deckActions(id: "A" | "B"): MidiAction[] {
  const d = (): Deck => (id === "A" ? mixer.a : mixer.b);
  const b = (key: string, label: Key, run: () => void): MidiAction => ({ id: `${id}.${key}`, label, deck: id, kind: "button", run });
  const r = (key: string, label: Key, run: (v: number) => void): MidiAction => ({ id: `${id}.${key}`, label, deck: id, kind: "range", run });
  return [
    b("play", "midi.play", () => d().toggle()),
    b("cue", "midi.cue", () => d().cuePress()),
    b("sync", "midi.sync", () => d().syncTo(mixer.other(d()))),
    b("loop", "midi.loop", () => d().autoLoop(4)),
    b("pfl", "midi.pfl", () => d().setPfl(!d().pfl)),
    b("keylock", "midi.keylock", () => d().setKeylock(!d().keylock)),
    ...[0, 1, 2, 3].map((i) => b(`hot${i + 1}`, `midi.hot${i + 1}` as Key, () => d().hotCue(i))),
    r("volume", "midi.volume", (v) => d().setFader(v)),
    r("pitch", "midi.pitch", (v) => d().setPitch((v * 2 - 1) * d().range)),
    r("high", "midi.high", (v) => d().setEq("high", centered(v, -26, 6))),
    r("mid", "midi.mid", (v) => d().setEq("mid", centered(v, -26, 6))),
    r("low", "midi.low", (v) => d().setEq("low", centered(v, -26, 6))),
    r("filter", "midi.filter", (v) => d().setFilter(v * 2 - 1)),
    r("echo", "midi.echo", (v) => d().setEcho(v)),
  ];
}

export const MIDI_ACTIONS: MidiAction[] = [
  ...deckActions("A"),
  ...deckActions("B"),
  { id: "xfader", label: "midi.crossfader", kind: "range", run: (v) => mixer.setCrossfader(v * 2 - 1) },
  { id: "master", label: "midi.master", kind: "range", run: (v) => mixer.setMaster(v) },
];
const byId = new Map(MIDI_ACTIONS.map((a) => [a.id, a]));

class Midi {
  supported = typeof navigator !== "undefined" && "requestMIDIAccess" in navigator;
  ready = $state(false);
  error = $state<string | null>(null);
  devices = $state<string[]>([]);
  /** mensaje ("n:canal:nota" o "c:canal:cc") → id de acción */
  map = $state<Record<string, string>>(JSON.parse(localStorage.getItem(STORE) ?? "{}"));
  learning = $state<string | null>(null);
  lastSignal = $state(0);
  private access: MIDIAccess | null = null;
  private held = new Set<string>();

  async start() {
    if (!this.supported || this.access) return;
    this.error = null;
    try {
      this.access = await navigator.requestMIDIAccess();
      this.ready = true;
      const refresh = () => {
        this.devices = [...this.access!.inputs.values()].map((i) => i.name ?? "MIDI");
        for (const input of this.access!.inputs.values()) input.onmidimessage = (e) => this.onMessage(e.data);
      };
      this.access.onstatechange = refresh;
      refresh();
    } catch (e) {
      this.error = (e as Error)?.name === "NotAllowedError" ? t("midi.denied") : String(e);
    }
  }

  private onMessage(data: Uint8Array | null) {
    if (!data || data.length < 3) return;
    const type = data[0] & 0xf0;
    const ch = data[0] & 0x0f;
    const isNote = type === 0x90 || type === 0x80;
    const isCc = type === 0xb0;
    if (!isNote && !isCc) return;
    const key = `${isNote ? "n" : "c"}:${ch}:${data[1]}`;
    const value = type === 0x80 ? 0 : data[2];
    this.lastSignal = Date.now();

    if (this.learning) {
      if (isNote && value === 0) return; // esperar el "apretar", no el "soltar"
      const next = { ...this.map };
      for (const k of Object.keys(next)) if (next[k] === this.learning) delete next[k];
      next[key] = this.learning;
      this.map = next;
      this.learning = null;
      this.save();
      return;
    }

    const action = byId.get(this.map[key]);
    if (!action) return;
    if (action.kind === "range") {
      action.run(value / 127);
    } else {
      // Botones: actuar solo al apretar (nota con velocidad > 0, o CC que pasa de 63).
      const down = value > 63 || (isNote && value > 0);
      if (down && !this.held.has(key)) {
        this.held.add(key);
        action.run(1);
      } else if (!down) this.held.delete(key);
    }
  }

  binding(actionId: string): string | null {
    const k = Object.keys(this.map).find((m) => this.map[m] === actionId);
    if (!k) return null;
    const [t, ch, n] = k.split(":");
    return `${t === "n" ? "Note" : "CC"} ${n} · ch ${Number(ch) + 1}`;
  }

  clear(actionId?: string) {
    if (!actionId) this.map = {};
    else this.map = Object.fromEntries(Object.entries(this.map).filter(([, v]) => v !== actionId));
    this.save();
  }

  private save() {
    localStorage.setItem(STORE, JSON.stringify(this.map));
  }
}

export const midi = new Midi();
