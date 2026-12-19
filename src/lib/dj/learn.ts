// Lo que el Auto-DJ aprende de ti: canciones que saltas, parejas que no te gustan
// y parejas que tú mismo mezclaste a mano.
const KEY = "tundra.dj.learn";

interface Memory {
  skips: Record<number, number>;
  bad: Record<string, number>;
  good: Record<string, number>;
}

let mem: Memory = read();

function read(): Memory {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { skips: m.skips ?? {}, bad: m.bad ?? {}, good: m.good ?? {} };
  } catch {
    return { skips: {}, bad: {}, good: {} };
  }
}

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
  } catch {
    /* sin espacio: se pierde lo aprendido, no la música */
  }
}

const pair = (a: number, b: number) => `${a}>${b}`;

export const learn = {
  /** Saltaste `next` cuando venía después de `prev`. */
  skipped(prev: number | null, next: number) {
    mem.skips[next] = Math.min(10, (mem.skips[next] ?? 0) + 1);
    if (prev != null) mem.bad[pair(prev, next)] = Math.min(5, (mem.bad[pair(prev, next)] ?? 0) + 1);
    write();
  },
  /** Mezclaste tú mismo de `prev` a `next`. */
  mixed(prev: number, next: number) {
    mem.good[pair(prev, next)] = Math.min(5, (mem.good[pair(prev, next)] ?? 0) + 1);
    // Mezclarla a mano perdona saltos anteriores.
    if (mem.skips[next]) mem.skips[next] = Math.max(0, mem.skips[next] - 1);
    write();
  },
  /** Ajuste de puntaje: negativo si la saltas, positivo si te gusta la pareja. */
  score(prev: number | null, next: number) {
    let s = -(mem.skips[next] ?? 0) * 0.6;
    if (prev != null) s += -(mem.bad[pair(prev, next)] ?? 0) * 1.8 + (mem.good[pair(prev, next)] ?? 0) * 1.5;
    return s;
  },
  forget() {
    mem = { skips: {}, bad: {}, good: {} };
    write();
  },
  get size() {
    return Object.keys(mem.skips).length + Object.keys(mem.bad).length + Object.keys(mem.good).length;
  },
};
