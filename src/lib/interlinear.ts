import type { WordContext } from "./tokenize";

// Gloses d'interlinéaire : une par lemme, précisée par la forme quand le
// français en dépend (cas d'un pronom, cas régi par une préposition, voix).
export type InterlinearData = { gloses: Record<string, string>; formes: Record<string, Record<string, string>> };
export type GlossOptions = { senses: "first" | "all"; article: boolean };

const CASES = ["nominatif", "génitif", "datif", "accusatif", "vocatif"];
const GREEK = /[Ͱ-Ͽἀ-῿]/;

// Forme comparable : sans ponctuation, en minuscules, accent grave ramené à l'aigu.
export const bareForm = (form: string) =>
  form
    .replace(/[.,;·:!?"«»()]/g, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/̀/g, "́")
    .normalize("NFC");

const analysis = (word: WordContext) => (word.morph ?? "").replace(/,/g, "").split(/\s+/).filter(Boolean);

export const caseOf = (word: WordContext | null | undefined) =>
  word ? (analysis(word).find((term) => CASES.includes(term)) ?? null) : null;

// Le critère le plus précis l'emporte : la forme exacte, puis le cas régi par
// une préposition (« +génitif »), puis le plus grand nombre de traits d'analyse.
function formGloss(forms: Record<string, string>, word: WordContext, governed: string | null) {
  const exact = forms[bareForm(word.grec)];
  if (exact) return exact;
  if (governed && forms[`+${governed}`]) return forms[`+${governed}`];
  const terms = new Set(analysis(word));
  let best: string | null = null;
  let precision = 0;
  for (const [rule, gloss] of Object.entries(forms)) {
    if (rule.startsWith("+") || GREEK.test(rule)) continue;
    const wanted = rule.split(/\s+/);
    if (wanted.length > precision && wanted.every((term) => terms.has(term))) {
      best = gloss;
      precision = wanted.length;
    }
  }
  return best;
}

const IRREGULAR = /(oir|enir|vrir|frir|ourir|rir)$/;

// « consoler » au passif : « être consolé ». Quand le participe ne se déduit pas
// de l'infinitif, la voix est indiquée telle quelle.
function passive(sense: string) {
  if (sense.startsWith("être ") || sense.startsWith("(")) return sense;
  if (/\s|’|'/.test(sense) || IRREGULAR.test(sense)) return `${sense} (passif)`;
  if (sense.endsWith("er")) return `être ${sense.slice(0, -2)}é`;
  if (sense.endsWith("ir")) return `être ${sense.slice(0, -1)}`;
  return `${sense} (passif)`;
}

const isPassive = (word: WordContext) => {
  const terms = analysis(word);
  return word.nature === "Verbe" && terms.includes("passif") && !terms.includes("moyen");
};

/** Glose à afficher sous un mot. `governed` : cas du premier nom qui suit une préposition. */
export function glossOf(data: InterlinearData, word: WordContext, governed: string | null, options: GlossOptions): string | null {
  if (!word.lemme) return null;
  if (word.nature === "Article" && !options.article) return null;
  const forms = data.formes[word.lemme];
  const specific = forms ? formGloss(forms, word, governed) : null;
  const gloss = specific ?? data.gloses[word.lemme];
  if (!gloss) return null;
  const senses = gloss.split(",").map((sense) => sense.trim());
  const kept = options.senses === "first" ? senses.slice(0, 1) : senses;
  return (specific || !isPassive(word) ? kept : kept.map(passive)).join(", ");
}

const ABBREVIATIONS: Record<string, string> = {
  singulier: "sg.",
  pluriel: "pl.",
  masculin: "m.",
  féminin: "f.",
  neutre: "n.",
  nominatif: "nom.",
  accusatif: "acc.",
  génitif: "gén.",
  datif: "dat.",
  vocatif: "voc.",
  actif: "act.",
  moyen: "moy.",
  passif: "pass.",
  indicatif: "ind.",
  subjonctif: "subj.",
  impératif: "impér.",
  infinitif: "inf.",
  participe: "part.",
  optatif: "opt.",
  aoriste: "aor.",
  présent: "prés.",
  imparfait: "impf.",
  futur: "fut.",
  parfait: "pf.",
  "plus-que-parfait": "pqp.",
  comparatif: "comp.",
  superlatif: "sup.",
  "pers.": "",
};

/** Analyse abrégée : « 3ᵉ pers. singulier, aoriste indicatif actif » devient « 3ᵉ sg., aor. ind. act. ». */
export const shortAnalysis = (morph: string | null | undefined) =>
  (morph ?? "")
    .split(/\s+/)
    .map((term) => {
      const comma = term.endsWith(",") ? "," : "";
      const bare = comma ? term.slice(0, -1) : term;
      return (ABBREVIATIONS[bare] ?? bare) + comma;
    })
    .filter(Boolean)
    .join(" ");
