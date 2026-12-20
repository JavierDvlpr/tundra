// 3D genre icons from Microsoft Fluent Emoji (MIT, see public/genres/LICENSE).
import { norm } from "./api";

/** First match wins, so the more specific genres go before the broad ones. */
const RULES: [RegExp, string][] = [
  [/vallenato/, "accordion"],
  [/champeta|pico/, "speaker_high_volume"],
  [/salsa|timba|mambo|son cubano|guaguanco/, "trumpet"],
  [/merengue|tambora/, "drum"],
  [/cumbia|porro|gaita|bullerengue|mapale|fandango/, "maracas"],
  [/afro|soukous|kizomba|amapiano/, "long_drum"],
  [/bachata|bolero|balada|ballad|romantic|tango/, "rose"],
  [/regga?e?ton|reguet|urbano|dembow|perreo|moombah/, "fire"],
  [/trap/, "gem_stone"],
  [/hip ?-?hop/, "radio"],
  [/rap|drill|freestyle|grime/, "microphone"],
  [/reggae|dancehall|ska|dub\b/, "lion"],
  [/k-?pop|j-?pop|c-?pop/, "sparkles"],
  [/metal|punk|hardcore|\bemo\b|grunge/, "skull"],
  [/rock|indie|alternativ/, "guitar"],
  [/funk|disco|house|dance/, "mirror_ball"],
  [/synth|vaporwave|cyber|8-?bit|chiptune/, "robot"],
  [/edm|hardstyle|dubstep|drum ?(and|&|n) ?bass|dnb/, "high_voltage"],
  [/electr|techno|trance|club/, "control_knobs"],
  [/jazz|blues|soul|r ?& ?b|rnb|swing/, "saxophone"],
  [
    /clasic|classical|orquest|orchestr|opera|sinfon|symphon|barroc|baroque/,
    "violin",
  ],
  [/piano|instrumental/, "musical_keyboard"],
  [/soundtrack|banda sonora|\bost\b|film|cine|pelicula|score/, "clapper_board"],
  [
    /country|ranchera|nortena|norteno|corrido|regional mex|banda|mariachi|western/,
    "cowboy_hat_face",
  ],
  [/folk|bluegrass|americana|andin|llanera|joropo/, "banjo"],
  [/celt|irish/, "shamrock"],
  [/tropical|caribe|soca|calypso|zouk|playa|beach/, "palm_tree"],
  [/verano|summer/, "sun"],
  [/lo-?fi|chill|ambient|relax|sleep|dormir|new age/, "crescent_moon"],
  [/gospel|cristian|christian|worship|alabanza|religio|adoracion/, "dove"],
  [/infantil|kids|children|ninos/, "teddy_bear"],
  [/navid|christmas|villancico|xmas/, "bell"],
  [/podcast|spoken|hablado|audiolibro|audiobook/, "studio_microphone"],
  [/fiesta|party|latin/, "party_popper"],
  [/pop/, "glowing_star"],
  [/sin genero|unknown|other|otro/, "optical_disk"],
];
const FALLBACK = [
  "musical_note",
  "headphone",
  "studio_microphone",
  "optical_disk",
];

/** One key per genre however it is written: "Hip Hop", "hip-hop" and "HipHop" are the same. */
export const genreKey = (name: string) => norm(name).replace(/[^a-z0-9]/g, "");

/** Card color picked to contrast with each icon (a gold trumpet on red, a red accordion on blue...). */
const HUES: Record<string, number> = {
  accordion: 200,
  speaker_high_volume: 25,
  trumpet: 350,
  drum: 190,
  maracas: 135,
  long_drum: 30,
  rose: 330,
  fire: 275,
  gem_stone: 320,
  radio: 260,
  microphone: 160,
  lion: 145,
  sparkles: 300,
  skull: 0,
  guitar: 215,
  mirror_ball: 280,
  robot: 190,
  high_voltage: 230,
  control_knobs: 200,
  saxophone: 235,
  violin: 170,
  musical_keyboard: 250,
  clapper_board: 10,
  cowboy_hat_face: 30,
  banjo: 100,
  shamrock: 140,
  palm_tree: 185,
  sun: 205,
  crescent_moon: 245,
  dove: 200,
  teddy_bear: 25,
  bell: 350,
  studio_microphone: 210,
  party_popper: 265,
  glowing_star: 290,
  optical_disk: 220,
};

const hash = (name: string) =>
  [...genreKey(name)].reduce((v, x) => (v * 31 + x.charCodeAt(0)) % 360, 7);
const icon = (name: string) => {
  const n = norm(name);
  return (
    RULES.find(([re]) => re.test(n))?.[1] ??
    FALLBACK[hash(name) % FALLBACK.length]
  );
};

/** Hue for a genre's card: the icon's color, nudged by the name so two genres with the same icon still differ. */
export const genreHue = (name: string) => {
  const base = HUES[icon(name)];
  return base == null
    ? hash(name)
    : (base + (hash(name) % 25) - 12 + 360) % 360;
};

export const genreIcon = (name: string) => `/genres/${icon(name)}.webp`;

export interface GenreGroup {
  key: string;
  name: string;
  rows: import("./api").Track[];
}

/** A song's genres as written in its tags ("Salsa; Tropical" is two). */
export const genreNames = (genre: string | null | undefined) =>
  (genre || "").split(/[;|/>]/).map((v) => v.trim()).filter(Boolean);

/** Songs grouped by genre. Spellings of the same genre are one group, shown with the most used spelling. */
export function genreGroups(tracks: import("./api").Track[], none: string): GenreGroup[] {
  const map = new Map<string, GenreGroup & { spell: Map<string, number> }>();
  for (const row of tracks) {
    const names = genreNames(row.genre);
    const seen = new Set<string>();
    for (const raw of names.length ? names : [none]) {
      const name = /^regga?e?ton$/i.test(norm(raw)) ? "Reguetón" : raw[0].toUpperCase() + raw.slice(1);
      const key = genreKey(name);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!map.has(key)) map.set(key, { key, name, rows: [], spell: new Map() });
      const g = map.get(key)!;
      g.rows.push(row);
      g.spell.set(name, (g.spell.get(name) || 0) + 1);
    }
  }
  return [...map.values()]
    .map(({ spell, ...g }) => ({ ...g, name: [...spell].sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
