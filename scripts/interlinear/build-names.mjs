// Gloses des noms propres, sans modèle : la forme française d'un nom grec est le
// mot à majuscule le plus lié à ses versets, départagé par la ressemblance avec
// la translittération quand le nom est rare.
// Usage : node scripts/interlinear/build-names.mjs <dossier de sortie>
// Écrit noms-gloses.tsv (lemme, glose, confiance, occurrences, concurrents, translittération).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = resolve(process.argv[2] ?? "interlinear-out");
const CORPORA = ["nt", "lxx"];

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const isProperName = (lemma) => /^\p{Lu}/u.test(lemma.normalize("NFD").replace(/\p{M}/gu, ""));
const capitalized = (verse) => verse.split(/[^\p{L}-]+/u).filter((word) => /^\p{Lu}\p{Ll}/u.test(word));

// Squelette commun au grec translittéré et au français : « iôannês » et « Jean »
// ne se ressemblent pas, « dabid » et « David » oui.
const skeleton = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ph/g, "f")
    .replace(/[ck]h?/g, "k")
    .replace(/th/g, "t")
    .replace(/ou/g, "u")
    .replace(/[jy]/g, "i")
    .replace(/[vw]/g, "b")
    .replace(/h/g, "")
    .replace(/(os|as|es|is|us|e|s)$/, "");

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}
const similarity = (a, b) => (a && b ? 1 - distance(a, b) / Math.max(a.length, b.length) : 0);

const verses = [];
const wordVerses = new Map();
const names = new Map();

for (const corpus of CORPORA) {
  const dir = join(root, "public", corpus);
  const translit = new Map(readJson(join(dir, "lemmas.json")).map((l) => [l.lemma, l.translit]));
  const index = readJson(join(dir, "books.json"));
  for (const { id: book } of index.books ?? index) {
    const frenchPath = join(dir, book, "fr.json");
    const french = existsSync(frenchPath) ? readJson(frenchPath) : {};
    for (const file of readdirSync(join(dir, book))) {
      if (file === "fr.json" || !file.endsWith(".json")) continue;
      const chapter = file.slice(0, -5);
      const ids = new Map();
      for (const word of readJson(join(dir, book, file)).mots ?? []) {
        const key = String(word.verse);
        if (!ids.has(key)) {
          const text = String(french[chapter]?.[key] ?? "").trim();
          if (text) {
            const words = new Set(capitalized(text));
            for (const w of words) wordVerses.set(w, (wordVerses.get(w) ?? 0) + 1);
            verses.push(words);
            ids.set(key, verses.length - 1);
          } else ids.set(key, -1);
        }
        if (!word.lemme || !isProperName(word.lemme)) continue;
        const item = names.get(word.lemme) ?? names.set(word.lemme, { lemma: word.lemme, count: 0, translit: translit.get(word.lemme) ?? "", verses: new Set() }).get(word.lemme);
        item.count += 1;
        if (ids.get(key) >= 0) item.verses.add(ids.get(key));
      }
    }
  }
}

// « Juifs » et « Juif », « Ésau » et « Esau » sont le même nom : on les compte
// ensemble et on affiche le singulier le plus fréquent.
const plain = (word) => word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plainWords = new Set([...wordVerses.keys()].map(plain));
const canon = (word) => {
  const key = plain(word);
  // Seulement pour les noms de peuples (Juif, Lévite, Égyptien, Grec) : « Judas »
  // n'est pas le pluriel de « Juda ».
  return /[necf]s$/.test(key) && plainWords.has(key.slice(0, -1)) ? key.slice(0, -1) : key;
};
const display = new Map();
for (const [word, count] of wordVerses) {
  const key = canon(word);
  const singular = plain(word) === key;
  const best = display.get(key);
  if (!best || (singular && !best.singular) || (singular === best.singular && count > best.count)) display.set(key, { word, count, singular });
}
const canonVerses = new Map();
for (let id = 0; id < verses.length; id += 1) {
  verses[id] = new Set([...verses[id]].map(canon));
  for (const key of verses[id]) canonVerses.set(key, (canonVerses.get(key) ?? 0) + 1);
}

function gloss(item) {
  const total = item.verses.size;
  if (total === 0) return { name: "", confidence: 0, rival: "" };
  const counts = new Map();
  for (const id of item.verses) for (const w of verses[id]) counts.set(w, (counts.get(w) ?? 0) + 1);
  const target = skeleton(item.translit);
  const scored = [...counts.entries()]
    .map(([word, count]) => {
      const lift = count / total - canonVerses.get(word) / verses.length;
      const alike = similarity(target, skeleton(word));
      return { word: display.get(word).word, score: lift + alike, lift, alike };
    })
    .sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  // Sûr quand le nom ressemble à sa translittération et domine ses versets, ou
  // quand il les domine si nettement que la ressemblance est inutile (Πέτρος, Pierre).
  const margin = best.score - (second?.score ?? 0);
  const confidence = (best.alike >= 0.6 && best.lift >= 0.5) || (total >= 5 && best.lift >= 0.8 && margin >= 0.3) ? 1 : 0;
  return { name: best.word, confidence, rival: scored.slice(1, 3).map((t) => t.word).join(", ") };
}

const result = [...names.values()]
  .sort((a, b) => b.count - a.count)
  .map((item) => {
    const g = gloss(item);
    return [item.lemma, g.name, g.confidence, item.count, g.rival, item.translit].join("\t");
  });

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "noms-gloses.tsv"), "lemme\tglose\tconfiance\toccurrences\tconcurrents\ttranslittération\n" + result.join("\n") + "\n");
const sure = result.filter((line) => line.split("\t")[2] === "1").length;
console.log(`${result.length} noms propres, ${sure} sûrs, ${result.length - sure} à faire rédiger`);
