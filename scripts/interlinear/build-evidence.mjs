// Prépare, pour chaque lemme du NT et de la Septante, de quoi écrire sa glose
// d'interlinéaire :
// - sens : début de la notice du Bailly, sans grec ni références, quand la
//   vedette correspond ;
// - traductions : les mots français les plus liés au lemme dans les versets où
//   il apparaît (part de ses versets qui contiennent le mot, en %) ;
// - exemple : un verset court, pour les mots rares seulement.
// Usage : node scripts/interlinear/build-evidence.mjs <dossier de sortie>
// Écrit lemmes.tsv (mots courants, du plus fréquent au plus rare) et
// noms-propres.tsv.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = resolve(process.argv[2] ?? "interlinear-out");
const CORPORA = ["nt", "lxx"];
const SENSE_MAX = 90;
const TRANSLATIONS = 4;
// Au-delà de cette part des versets, un mot français est un mot-outil.
const COMMON = 0.15;
const RARE = 10;
const EXAMPLE_MIN = 30;
const EXAMPLE_MAX = 160;

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const clean = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

const normalizeHeadword = (value) => (value ?? "").normalize("NFC").replace(/ϐ/g, "β").replace(/[··]/g, "");
const compareKey = (value) =>
  normalizeHeadword(value).replace(/^\*/, "").normalize("NFD").replace(/ͅ/g, "").normalize("NFC");
const headwordCandidates = (lemma) =>
  [lemma, lemma.replace(/ομαι$/, "ω"), lemma.replace(/γίνομαι$/, "γίγνομαι")].map(compareKey);

const GREEK = /[Ͱ-Ͽἀ-῿]+[^\s,;:]*/g;
// « Hdt. 2, 35 », « Plat. Rsp. 564e », « Il. 1, 524 » : références d'auteurs.
const CITATION = /(?:\p{Lu}\p{L}*\.\s?){1,3}(?:\d+[a-e]?(?:,\s?\d+[a-e]?)*)?/gu;

// Même contrôle que src/data/glosses.ts, en plus strict : un renvoi (« τέ, v. σύ »)
// ou une notice de préfixe (« ἄν- ») ne dit rien du sens du lemme.
function sense(lemma, gloss) {
  if (!gloss?.excerpt?.trim() || gloss.from) return "";
  const first = gloss.excerpt.trim().split(/[,;:()[\]\s]/)[0];
  if (first.endsWith("-")) return "";
  const headword = normalizeHeadword(gloss.headword ?? first.split("-")[0]);
  if (!headwordCandidates(lemma.normalize("NFC")).includes(compareKey(headword))) return "";
  const text = gloss.excerpt
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    // Parenthèse coupée par la troncature de l'extrait : rien d'utile après.
    .replace(/[([][^)\]]*$/, " ")
    .replace(GREEK, " ")
    .replace(CITATION, " ")
    .replace(/\betc\b\.?/g, " ")
    .replace(/\s*([,;:])(?:\s*[,;:])+/g, "$1")
    .replace(/^[\s,;:.·-]+/, "");
  return withoutGrammar(clean(text)).slice(0, SENSE_MAX);
}

// « gén. , dat. pl. A main » : les abréviations de flexion avant le premier sens.
function withoutGrammar(text) {
  const marker = text.search(/(?:^|\s)(?:A|I|1)\s/);
  if (marker <= 0) return text;
  const prefix = text.slice(0, marker).split(/\s+/);
  const onlyAbbreviations = prefix.every((word) => /^\p{L}{0,4}\.?[,;:]?$/u.test(word));
  return onlyAbbreviations ? text.slice(marker).trim() : text;
}

const isProperName = (lemma) => /^\p{Lu}/u.test(lemma.normalize("NFD").replace(/\p{M}/gu, ""));

const SUFFIXES = ["èrent", "aient", "irent", "eront", "ions", "ant", "ait", "ais", "ent", "ées", "ée", "és", "er", "ez", "es", "é", "e", "s", "x"];
function stem(word) {
  for (const suffix of SUFFIXES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) return word.slice(0, -suffix.length);
  }
  return word;
}
const frenchWords = (verse) =>
  verse
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length > 1 && word !== "qu");

// Un verset = l'ensemble de ses radicaux français.
const verses = [];
const stemVerses = new Map();
const stemForms = new Map();
function addVerse(french) {
  const stems = new Set();
  for (const word of frenchWords(french)) {
    const key = stem(word);
    stems.add(key);
    const forms = stemForms.get(key) ?? stemForms.set(key, new Map()).get(key);
    forms.set(word, (forms.get(word) ?? 0) + 1);
  }
  for (const key of stems) stemVerses.set(key, (stemVerses.get(key) ?? 0) + 1);
  verses.push({ french, stems });
  return verses.length - 1;
}

const lemmas = new Map();
const entry = (lemma) => {
  if (!lemmas.has(lemma)) lemmas.set(lemma, { lemma, natures: new Map(), nt: 0, lxx: 0, sense: "", verses: new Set() });
  return lemmas.get(lemma);
};

for (const corpus of CORPORA) {
  const dir = join(root, "public", corpus);
  const glosses = readJson(join(dir, "glosses.json"));
  const index = readJson(join(dir, "books.json"));
  for (const { id: book } of index.books ?? index) {
    // Certains livres de la Septante n'ont pas encore de traduction.
    const frenchPath = join(dir, book, "fr.json");
    const french = existsSync(frenchPath) ? readJson(frenchPath) : {};
    for (const file of readdirSync(join(dir, book))) {
      if (file === "fr.json" || !file.endsWith(".json")) continue;
      const chapter = file.slice(0, -5);
      const verseIds = new Map();
      for (const word of readJson(join(dir, book, file)).mots ?? []) {
        if (!word.lemme) continue;
        const item = entry(word.lemme);
        item[corpus] += 1;
        item.natures.set(word.nature, (item.natures.get(word.nature) ?? 0) + 1);
        item.sense ||= sense(word.lemme, glosses[word.lemme]);
        const key = String(word.verse);
        if (!verseIds.has(key)) {
          const text = clean(french[chapter]?.[key]);
          verseIds.set(key, text ? addVerse(text) : -1);
        }
        if (verseIds.get(key) >= 0) item.verses.add(verseIds.get(key));
      }
    }
  }
}

const displayForm = (key) => [...stemForms.get(key).entries()].sort((a, b) => b[1] - a[1])[0][0];

// Mots français nettement plus présents dans les versets du lemme qu'ailleurs.
function translations(item) {
  const total = item.verses.size;
  if (total === 0) return "";
  const counts = new Map();
  for (const id of item.verses) for (const key of verses[id].stems) counts.set(key, (counts.get(key) ?? 0) + 1);
  const scored = [...counts.entries()]
    .map(([key, count]) => {
      const base = stemVerses.get(key) / verses.length;
      return { key, count, base, share: count / total, lift: count / total - base };
    })
    .filter((t) => t.lift > 0.1 && (t.count >= 2 || total < 4))
    .sort((a, b) => b.lift * Math.sqrt(b.count) - a.lift * Math.sqrt(a.count));
  // Un mot rare ailleurs et fréquent ici traduit le lemme ; « la » ou « de » ne
  // font que l'accompagner. Un mot-outil grec n'a que ces derniers.
  const specific = scored.filter((t) => t.base < COMMON && t.share >= 3 * t.base);
  return (specific.length > 0 ? specific.slice(0, TRANSLATIONS) : scored.slice(0, 2))
    .map((t) => `${displayForm(t.key)} ${Math.round(t.share * 100)}`)
    .join(", ");
}

function example(item) {
  if (item.nt + item.lxx >= RARE) return "";
  const candidates = [...item.verses].map((id) => verses[id].french).filter((v) => v.length >= EXAMPLE_MIN);
  candidates.sort((a, b) => a.length - b.length);
  return (candidates[0] ?? "").slice(0, EXAMPLE_MAX);
}

const row = (item, index) =>
  [
    index + 1,
    item.lemma,
    [...item.natures.entries()].sort((a, b) => b[1] - a[1])[0][0],
    item.nt,
    item.lxx,
    item.sense,
    translations(item),
    example(item),
  ].join("\t");

const ranked = [...lemmas.values()].sort((a, b) => b.nt + b.lxx - (a.nt + a.lxx) || a.lemma.localeCompare(b.lemma, "el"));
const common = ranked.filter((item) => !isProperName(item.lemma));
const names = ranked.filter((item) => isProperName(item.lemma));

mkdirSync(out, { recursive: true });
const header = "n\tlemme\tnature\tnt\tlxx\tsens\ttraductions\texemple\n";
writeFileSync(join(out, "lemmes.tsv"), header + common.map(row).join("\n") + "\n");
writeFileSync(join(out, "noms-propres.tsv"), header + names.map(row).join("\n") + "\n");
console.log(`${common.length} lemmes courants, ${names.length} noms propres, ${verses.length} versets, dans ${out}`);
