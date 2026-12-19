export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  text2: string;
  muted: string;
  accent: string;
  accentStrong: string;
  line: string;
  playBg: string;
  playFg: string;
  screen: string;
  wave: [string, string, string]; // graves, medios, agudos
}

export const THEMES: Theme[] = [
  {
    id: "hielo", name: "Hielo", dark: false,
    bg: "#e7ebef", surface: "#f7f9fa", surface2: "#ffffff", text: "#23262d", text2: "#5b6874", muted: "#8e9daa",
    accent: "#6f8394", accentStrong: "#4c5f70", line: "#dde3e8", playBg: "#23262d", playFg: "#f7f9fa",
    screen: "#1a1d23", wave: ["#6f8fb0", "#b4c2cf", "#f2f5f7"],
  },
  {
    id: "hielo-noche", name: "Hielo noche", dark: true,
    bg: "#121418", surface: "#1a1d23", surface2: "#22262d", text: "#e6eaee", text2: "#a6b1bc", muted: "#788692",
    accent: "#8e9daa", accentStrong: "#b5c2cd", line: "#2a2f37", playBg: "#e6eaee", playFg: "#1a1d23",
    screen: "#0d0f12", wave: ["#6f8fb0", "#b4c2cf", "#f2f5f7"],
  },
  {
    id: "black", name: "Black", dark: true,
    bg: "#000000", surface: "#0c0c0c", surface2: "#171717", text: "#f5f5f5", text2: "#a3a3a3", muted: "#6b6b6b",
    accent: "#d6d6d6", accentStrong: "#ffffff", line: "#232323", playBg: "#ffffff", playFg: "#000000",
    screen: "#000000", wave: ["#7a7a7a", "#c4c4c4", "#ffffff"],
  },
  {
    id: "white", name: "White", dark: false,
    bg: "#f0f0f0", surface: "#ffffff", surface2: "#ffffff", text: "#111111", text2: "#555555", muted: "#9a9a9a",
    accent: "#2b2b2b", accentStrong: "#000000", line: "#e5e5e5", playBg: "#111111", playFg: "#ffffff",
    screen: "#141414", wave: ["#8c8c8c", "#cfcfcf", "#ffffff"],
  },
  {
    id: "morado", name: "Morado", dark: true,
    bg: "#110c1c", surface: "#1a1329", surface2: "#241b37", text: "#f1ecfb", text2: "#b8a9d6", muted: "#7d6ea0",
    accent: "#a77bff", accentStrong: "#c9a8ff", line: "#2e2445", playBg: "#a77bff", playFg: "#110c1c",
    screen: "#0b0714", wave: ["#7c4dff", "#b794ff", "#f0e6ff"],
  },
  {
    id: "lavanda", name: "Lavanda", dark: false,
    bg: "#ebe5f6", surface: "#f8f5fd", surface2: "#ffffff", text: "#2a2140", text2: "#6a5c8a", muted: "#9d90bb",
    accent: "#7c5cd6", accentStrong: "#5b3fb8", line: "#e0d8ef", playBg: "#5b3fb8", playFg: "#ffffff",
    screen: "#1c1530", wave: ["#7c5cd6", "#b8a3f0", "#f4efff"],
  },
  {
    id: "azul", name: "Azul", dark: true,
    bg: "#08111f", surface: "#0e1b30", surface2: "#152746", text: "#e8f0ff", text2: "#9fb4d6", muted: "#6680a8",
    accent: "#3d8bff", accentStrong: "#7fb2ff", line: "#1c3052", playBg: "#3d8bff", playFg: "#ffffff",
    screen: "#050c17", wave: ["#2f6fff", "#6fb6ff", "#e6f4ff"],
  },
  {
    id: "verde", name: "Verde", dark: true,
    bg: "#0b1611", surface: "#112019", surface2: "#192d23", text: "#e8f5ee", text2: "#9cc2ad", muted: "#678a77",
    accent: "#3ddc84", accentStrong: "#7cf0b0", line: "#1f362a", playBg: "#3ddc84", playFg: "#0b1611",
    screen: "#06100b", wave: ["#1fae63", "#6fe3a4", "#e8fff2"],
  },
  {
    id: "atardecer", name: "Atardecer", dark: true,
    bg: "#1c0f1f", surface: "#28152d", surface2: "#371d3d", text: "#fff0ea", text2: "#e0b3b8", muted: "#a07a88",
    accent: "#ff7a59", accentStrong: "#ffb38a", line: "#43253e", playBg: "#ff7a59", playFg: "#1c0f1f",
    screen: "#120914", wave: ["#ff4f8b", "#ffa35c", "#ffe9a8"],
  },
  {
    id: "neon", name: "Neón", dark: true,
    bg: "#0c0a19", surface: "#141128", surface2: "#1e193b", text: "#f2f0ff", text2: "#b0a8e0", muted: "#6e66a6",
    accent: "#ff3ea5", accentStrong: "#ff7cc4", line: "#28224d", playBg: "#ff3ea5", playFg: "#ffffff",
    screen: "#070512", wave: ["#00d9ff", "#ff3ea5", "#ffffff"],
  },
  {
    id: "rosa", name: "Rosa", dark: false,
    bg: "#f9e9ef", surface: "#fff6f9", surface2: "#ffffff", text: "#3a1f2b", text2: "#8a5a6c", muted: "#b88d9c",
    accent: "#e2557f", accentStrong: "#c23a64", line: "#f1d7e0", playBg: "#c23a64", playFg: "#ffffff",
    screen: "#2a1520", wave: ["#e2557f", "#f5a3bc", "#fff0f5"],
  },
];

const palettes = [
  ["aurora", "Aurora", "hielo-noche", "#061e28", "#0c2c36", "#123b43", "#76f6ce"],
  ["fjord", "Fiordo", "azul", "#0c1826", "#142739", "#1b344a", "#82dbff"],
  ["ember", "Brasas", "atardecer", "#211311", "#301e1a", "#422a21", "#ffb16f"],
  ["orchid", "Orquídea", "morado", "#210f25", "#301734", "#442046", "#ff98e8"],
  ["matcha", "Matcha", "hielo", "#dfead8", "#f5faef", "#ffffff", "#37652d"],
  ["sand", "Arena", "white", "#eae1d3", "#fbf6ed", "#fffdf7", "#904925"],
  ["glacier", "Glaciar", "hielo", "#d6eaf5", "#f0faff", "#ffffff", "#00608d"],
  ["peach", "Durazno", "rosa", "#f6e3da", "#fff6ee", "#ffffff", "#ac3c22"],
] as const;

for (const [id, name, base, bg, surface, surface2, accent] of palettes) {
  const parent = THEMES.find((th) => th.id === base)!;
  THEMES.push({
    ...parent, id, name, bg, surface, surface2, accent, accentStrong: accent,
    line: parent.line, playBg: accent, playFg: parent.dark ? bg : "#ffffff",
    screen: parent.dark ? bg : parent.screen,
    wave: [parent.dark ? accent : parent.wave[0], parent.wave[1], "#f5fbff"],
  });
}

const KEY = "tundra.theme";

function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

THEMES.unshift(
  {...THEMES[0], id:"crystal",name:"Crystal", bg:"#b9d7ec",surface:"#e9f5ff",surface2:"#f5fbff",accent:"#2877b9",accentStrong:"#0b548a",text:"#102a45",text2:"#365673",muted:"#50718e",line:"#ccdfed",playBg:"#145787",playFg:"#ffffff"},
  {...THEMES[1], id:"immersive",name:"Inmersivo", bg:"#151322",surface:"#241f39",surface2:"#302852",accent:"#b4adff",accentStrong:"#d4ceff",playBg:"#d4ceff",playFg:"#211938"}
);
const defaults = () => ({
  glass: false, schedule: false, day: "hielo", night: "hielo-noche",
  dawn: "07:00", dusk: "19:00",
  custom: null as Theme | null,
});
function restore() {
  try { return { ...defaults(), ...Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem("tundra.design") || "{}")).filter(([k])=>Object.hasOwn(defaults(),k))) } as ReturnType<typeof defaults>; }
  catch { return defaults(); }
}
export const colorKeys = ["bg","surface","surface2","text","text2","muted","accent","accentStrong","line","playBg","playFg","screen"] as const;
export function readTheme(value: unknown): Theme {
  const v = value as Theme;
  const color = (c: unknown) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
  if (!v || typeof v.name !== "string" || !v.name.trim() || v.name.length > 48 ||
    typeof v.dark !== "boolean" || !colorKeys.every(k => color(v[k])) ||
    !Array.isArray(v.wave) || v.wave.length !== 3 || !v.wave.every(color)) throw Error("JSON");
  const out: Theme = { ...THEMES.find(x=>x.id==="hielo")!, id:"custom", name:v.name.trim(), dark:v.dark, wave:[...v.wave] };
  for (const key of colorKeys) out[key] = v[key];
  return out;
}

class Themes {
  design = $state(restore());
  clock = $state(new Date().toTimeString().slice(0,5));

  update(patch: Partial<ReturnType<typeof defaults>>) {
    Object.assign(this.design, patch);
    localStorage.setItem("tundra.design", JSON.stringify(this.design));
    this.apply();
  }

  reset() {
    this.update(defaults());
    this.layout(false, 10);
    this.set("auto");
  }

  chosen = $derived.by(() => {
    const { schedule, dawn, dusk, day, night } = this.design;
    if (!schedule) return this.choice;
    const light = dawn < dusk ? this.clock >= dawn && this.clock < dusk : this.clock >= dawn || this.clock < dusk;
    return light ? day : night;
  });
  /** "auto" sigue el modo claro/oscuro de Windows (Hielo / Hielo noche). */
  compact = $state(localStorage.getItem("tundra.compact") === "1");
  radius = $state(Number(localStorage.getItem("tundra.radius") ?? 10));

  layout(compact: boolean, radius: number) {
    this.compact = compact;
    this.radius = radius;
    localStorage.setItem("tundra.compact", compact ? "1" : "0");
    localStorage.setItem("tundra.radius", String(radius));
    this.apply();
  }

  choice = $state<string>(localStorage.getItem(KEY) ?? "auto");
  private media = window.matchMedia("(prefers-color-scheme: dark)");
  systemDark = $state(this.media.matches);
  /** Color de acento tomado de la carátula (opción "colores de la carátula"). */
  coverAccent = $state<string | null>(null);

  active = $derived(
    this.chosen === "custom" && this.design.custom ? this.design.custom : this.chosen === "auto"
      ? THEMES.find((t) => t.id === (this.systemDark ? "hielo-noche" : "hielo"))!
      : (THEMES.find((t) => t.id === this.chosen) ?? THEMES.find(x=>x.id==="hielo")!),
  );

  constructor() {
    window.setInterval(() => {
      const time = new Date().toTimeString().slice(0,5);
      if (this.clock !== time) {
        this.clock = time;
        if (this.design.schedule) this.apply();
      }
    }, 15000);
    this.media.addEventListener("change", (e) => {
      this.systemDark = e.matches;
      this.apply();
    });
    this.apply();
  }

  set(id: string) {
    if (this.design.schedule) this.update({schedule:false});
    this.choice = id;
    localStorage.setItem(KEY, id);
    this.apply();
  }

  songHue = $state(224);
  setCoverAccent(c: string | null, hue=224) {
    const changed = hue !== this.songHue;
    this.songHue = hue;
    if (!changed && c === this.coverAccent) return;
    this.coverAccent = c;
    this.apply();
  }

  apply() {
    const t = this.active;
    const s = document.documentElement.style;
    document.documentElement.classList.toggle("glass",this.chosen==="crystal" || (this.chosen==="custom" && this.design.glass));
    document.documentElement.classList.toggle("immersive",this.chosen==="immersive");
    const vars: Record<string, string> = {
      "--radius": this.radius + "px",
      "--row-height": this.compact ? "46px" : "56px",
      "--bg": t.bg,
      "--surface": t.surface,
      "--surface-2": t.surface2,
      "--hover": alpha(t.text, t.dark ? 0.07 : 0.055),
      "--active": alpha(t.text, t.dark ? 0.12 : 0.09),
      "--text": t.text,
      "--text-2": t.text2,
      "--muted": t.muted,
      "--accent": this.coverAccent ?? t.accent,
      "--accent-strong": this.coverAccent ?? t.accentStrong,
      "--line": t.line,
      "--play-bg": t.playBg,
      "--play-fg": t.playFg,
      "--shadow": t.dark ? "0 8px 28px rgba(0,0,0,0.5)" : `0 8px 28px ${alpha(t.text, 0.14)}`,
      "--deck-screen": t.screen,
      "--wave-low": t.wave[0],
      "--wave-mid": t.wave[1],
      "--wave-high": t.wave[2],
    };
    if(this.chosen==="immersive"){
      const h=this.songHue;
      const tone=(sat:number, light:number,shift=0)=>`hsl(${h+shift} ${sat}% ${light}%)`;
      Object.assign(vars,{
        "--bg":tone(48,8), "--surface":tone(35,13), "--surface-2":tone(32,19),
        "--text":tone(48,97),"--text-2":tone(34,81),"--muted":tone(22,66),"--line":tone(29,26),
        "--accent":tone(85,74),"--accent-strong":tone(92,83),"--play-bg":tone(90,79),"--play-fg":tone(60,9),
        "--deck-screen":tone(55,7),"--wave-low":tone(86,64),"--wave-mid":tone(74,72,32),
        "--song-glow":tone(66,34,-35),"--song-bloom":tone(67,26,35)
      });
    }
    for (const [k, v] of Object.entries(vars)) s.setProperty(k, v);
    s.colorScheme = t.dark ? "dark" : "light";
  }
}

export const themes = new Themes();
