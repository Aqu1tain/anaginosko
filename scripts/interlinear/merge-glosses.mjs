// Fusionne les gloses rédigées, les corrections de relecture et les décisions du
// lecteur final en un seul fichier versionné.
// Usage : node scripts/interlinear/merge-glosses.mjs <dossier de travail>
// Lit <travail>/lots, /sorties, /revue et /reference, puis
// data/interlinear/corrections.tsv (décisions humaines, toujours prioritaires).
// Écrit data/interlinear/gloses.tsv : lemme, glose, origine, lot.
// Affiche les gloses au format fautif et les lemmes fréquents de même premier sens.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const work = resolve(process.argv[2] ?? "interlinear-out");
const target = join(root, "data/interlinear/gloses.tsv");
const corrections = join(root, "data/interlinear/corrections.tsv");
const MAX_LENGTH = 24;
const COLLISION_MIN = 100;

const rows = (path) =>
  existsSync(path)
    ? readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.trim())
        .map((line) => line.split("\t").map((cell) => cell.trim()))
    : [];
const key = (lemma) => lemma.normalize("NFC");
const typeset = (gloss) => gloss.replace(/'/g, "’").replace(/\s*\.\.\.\s*|\s*…\s*/g, " … ").replace(/\s+/g, " ").trim();

function formatProblems(gloss) {
  const found = [];
  const role = /^\([^()]+\)$/.test(gloss);
  if (!gloss) return ["vide"];
  if (gloss.length > MAX_LENGTH) found.push("trop longue");
  if (/[Ͱ-Ͽἀ-῿]/.test(gloss)) found.push("grec");
  if (/[.;:«»"]/.test(gloss) || (/[()]/.test(gloss) && !role)) found.push("ponctuation");
  if (gloss.replace(/\b(Dieu|Seigneur)\b/g, "") !== gloss.replace(/\b(Dieu|Seigneur)\b/g, "").toLowerCase()) found.push("majuscule");
  if (gloss.split(",").length > 2) found.push("plus de deux sens");
  return found;
}

const glosses = new Map();
const set = (lemma, gloss, origin, lot) => glosses.set(key(lemma), { lemma, gloss: typeset(gloss), origin, lot });

for (const [, lemma, gloss, origin] of rows(join(work, "reference/pilote.tsv"))) {
  set(lemma, gloss, origin === "haiku" ? "haiku" : origin === "opus" ? "opus" : "lecteur", "pilote");
}

const lots = readdirSync(join(work, "lots"))
  .filter((file) => /^lot-\d+\.tsv$/.test(file))
  .map((file) => file.slice(0, -4))
  .sort();
const pending = [];
for (const lot of lots) {
  const written = rows(join(work, "sorties", `${lot}.tsv`));
  if (written.length === 0) {
    pending.push(lot);
    continue;
  }
  const expected = new Set(rows(join(work, "lots", `${lot}.tsv`)).slice(1).map((cells) => key(cells[1])));
  for (const [, lemma, gloss] of written) if (expected.has(key(lemma))) set(lemma, gloss, "haiku", lot);
  for (const [, lemma, gloss] of rows(join(work, "revue", `${lot}.tsv`))) if (expected.has(key(lemma))) set(lemma, gloss, "opus", lot);
  const missing = [...expected].filter((lemma) => !glosses.has(lemma));
  if (missing.length > 0) console.log(`${lot} : ${missing.length} lemmes sans glose (${missing.slice(0, 5).join(", ")})`);
}

for (const [lemma, gloss] of rows(corrections)) {
  if (lemma.startsWith("#")) continue;
  const known = glosses.get(key(lemma));
  set(lemma, gloss, "lecteur", known?.lot ?? "");
}

const invalid = [...glosses.values()].map((g) => [g, formatProblems(g.gloss)]).filter(([, found]) => found.length > 0);
for (const [g, found] of invalid) console.log(`format\t${g.lemma}\t${g.gloss}\t${found.join(", ")}`);

// Deux lemmes fréquents ne devraient pas porter le même premier sens.
const frequency = new Map(rows(join(work, "lemmes.tsv")).slice(1).map((cells) => [key(cells[1]), Number(cells[3]) + Number(cells[4])]));
const bySense = new Map();
for (const g of glosses.values()) {
  if ((frequency.get(key(g.lemma)) ?? 0) < COLLISION_MIN) continue;
  const sense = g.gloss.split(",")[0].trim().toLowerCase();
  bySense.set(sense, [...(bySense.get(sense) ?? []), g.lemma]);
}
const collisions = [...bySense.entries()].filter(([, lemmas]) => lemmas.length > 1);
for (const [sense, lemmas] of collisions) console.log(`même sens\t${sense}\t${lemmas.join(", ")}`);

mkdirSync(dirname(target), { recursive: true });
const sorted = [...glosses.values()].sort((a, b) => a.lemma.localeCompare(b.lemma, "el"));
writeFileSync(target, "lemme\tglose\torigine\tlot\n" + sorted.map((g) => [g.lemma, g.gloss, g.origin, g.lot].join("\t")).join("\n") + "\n");

const count = (origin) => sorted.filter((g) => g.origin === origin).length;
console.error(
  `${sorted.length} gloses (${count("haiku")} Haiku, ${count("opus")} Opus, ${count("lecteur")} lecteur), ` +
    `${invalid.length} au format fautif, ${collisions.length} sens partagés, ${pending.length} lots en attente`,
);
