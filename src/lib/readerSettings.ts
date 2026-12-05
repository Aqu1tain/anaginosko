// Réglages d'affichage du lecteur. Gardés dans le navigateur, et sur le compte
// quand on est connecté.
export type ReaderSettings = {
  manuscript: boolean;
  boldVerbs: boolean;
  interlinear: boolean;
  senses: "first" | "all";
  article: boolean;
  analysis: boolean;
  layers: string;
  separators: boolean;
  font: string;
  translit: "off" | "erasmien" | "restituee";
  translation: "off" | "verses" | "columns";
  annotations: boolean;
  textScale: number;
  // Largeur du texte en grand écran : « auto » s'élargit dès qu'une ligne s'affiche sous les mots.
  width: "auto" | "column" | "full";
};

// Les lignes affichées sous chaque mot, dans l'ordre choisi, avec leur style.
export type LayerId = "translit" | "gloss" | "analysis";
export type LayerSize = "s" | "m" | "l";
export type Layer = { id: LayerId; size: LayerSize; bold: boolean; italic: boolean };

export const LAYER_LABEL: Record<LayerId, string> = { translit: "Prononciation", gloss: "Glose française", analysis: "Analyse grammaticale" };
export const DEFAULT_LAYERS = "translit:m,gloss:m,analysis:s";

/** « gloss:mb,translit:s » : l'ordre des lignes, leur taille, gras (b) et italique (i). */
export function parseLayers(value: string): Layer[] {
  const read = (text: string) =>
    text.split(",").flatMap((part): Layer[] => {
      const match = part.match(/^(translit|gloss|analysis):([sml])(b?)(i?)$/);
      return match ? [{ id: match[1] as LayerId, size: match[2] as LayerSize, bold: !!match[3], italic: !!match[4] }] : [];
    });
  const layers = read(value).filter((layer, index, all) => all.findIndex((other) => other.id === layer.id) === index);
  return [...layers, ...read(DEFAULT_LAYERS).filter((fallback) => !layers.some((layer) => layer.id === fallback.id))];
}

export const formatLayers = (layers: Layer[]) =>
  layers.map((l) => `${l.id}:${l.size}${l.bold ? "b" : ""}${l.italic ? "i" : ""}`).join(",");

export const GREEK_FONTS = [
  { id: "gentium", label: "Classique" },
  { id: "didot", label: "Didot" },
  { id: "neohellenic", label: "Ronde" },
  { id: "noto", label: "Linéale" },
] as const;
export type GreekFont = (typeof GREEK_FONTS)[number]["id"];

export const DEFAULT_SETTINGS: ReaderSettings = {
  manuscript: false,
  boldVerbs: false,
  interlinear: false,
  senses: "first",
  article: false,
  analysis: false,
  layers: DEFAULT_LAYERS,
  separators: false,
  font: "gentium",
  translit: "off",
  translation: "columns",
  annotations: true,
  textScale: 1,
  width: "auto",
};

// Un préréglage fixe la façon de lire, pas l'écriture ni la taille du texte.
export type Preset = { id: string; label: string; hint: string; settings: Partial<ReaderSettings> };

export const PRESETS: Preset[] = [
  {
    id: "lecture",
    label: "Lecture",
    hint: "Le grec, la traduction en regard",
    settings: { interlinear: false, analysis: false, boldVerbs: false, translit: "off", translation: "columns", annotations: true },
  },
  {
    id: "debutant",
    label: "Débutant",
    hint: "Glose et prononciation sous chaque mot",
    settings: { interlinear: true, senses: "first", article: false, analysis: false, separators: false, boldVerbs: false, translit: "erasmien", translation: "verses", annotations: true },
  },
  {
    id: "etude",
    label: "Étude",
    hint: "Tous les sens, l’analyse, les verbes en gras",
    settings: { interlinear: true, senses: "all", article: true, analysis: true, separators: true, boldVerbs: true, translit: "off", translation: "columns", annotations: true },
  },
  {
    id: "immersion",
    label: "Immersion",
    hint: "Le grec seul",
    settings: { interlinear: false, analysis: false, boldVerbs: false, translit: "off", translation: "off", annotations: false },
  },
];

export const matchesPreset = (settings: ReaderSettings, preset: Preset) =>
  (Object.entries(preset.settings) as [keyof ReaderSettings, unknown][]).every(([key, value]) => settings[key] === value);

/** Ne garde d'un objet venu du compte que les réglages connus et bien typés. */
export function readSettings(value: unknown): Partial<ReaderSettings> {
  if (!value || typeof value !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    const candidate = (value as Record<string, unknown>)[key];
    if (typeof candidate === typeof fallback) out[key] = candidate;
  }
  return out as Partial<ReaderSettings>;
}
