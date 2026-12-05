// Réglages d'affichage du lecteur. Gardés dans le navigateur, et sur le compte
// quand on est connecté.
export type ReaderSettings = {
  manuscript: boolean;
  boldVerbs: boolean;
  interlinear: boolean;
  senses: "first" | "all";
  article: boolean;
  analysis: boolean;
  translit: "off" | "erasmien" | "restituee";
  translation: "off" | "verses" | "columns";
  annotations: boolean;
  textScale: number;
};

export const DEFAULT_SETTINGS: ReaderSettings = {
  manuscript: false,
  boldVerbs: false,
  interlinear: false,
  senses: "first",
  article: false,
  analysis: false,
  translit: "off",
  translation: "columns",
  annotations: true,
  textScale: 1,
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
    settings: { interlinear: true, senses: "first", article: false, analysis: false, boldVerbs: false, translit: "erasmien", translation: "verses", annotations: true },
  },
  {
    id: "etude",
    label: "Étude",
    hint: "Tous les sens, l’analyse, les verbes en gras",
    settings: { interlinear: true, senses: "all", article: true, analysis: true, boldVerbs: true, translit: "off", translation: "columns", annotations: true },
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
