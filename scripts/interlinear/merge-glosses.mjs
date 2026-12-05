// Fusionne les gloses rédigées, les corrections de relecture et les décisions du
// lecteur final en un seul fichier versionné.
// Usage : node scripts/interlinear/merge-glosses.mjs <dossier de travail>
// Lit <travail>/lots, /sorties, /revue et /reference, puis
// data/interlinear/corrections.tsv (décisions humaines, toujours prioritaires)
// data/interlinear/relus.tsv (gloses douteuses relues et confirmées : le doute
// tombe, la glose et son origine restent) et data/interlinear/questions.tsv
// (gloses qui attendent un arbitrage : le doute reste, avec la question posée).
// Écrit data/interlinear/gloses.tsv : lemme, glose, origine, lot, doute (1 quand
// le rédacteur n'était pas sûr et que personne n'a tranché depuis). L'origine dit
// qui a eu le dernier mot : haiku (relu sans changement), opus (corrigé),
// opus-seul (rédigé sans relecture), statistique (nom propre tiré des
// traductions), variante (alignée sur l'autre graphie du même mot), lecteur
// (décision humaine ou finale).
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

const isProperName = (lemma) => /^\p{Lu}/u.test(lemma.normalize("NFD").replace(/\p{M}/gu, ""));

function formatProblems(gloss, lemma) {
  const found = [];
  const role = /^\([^()]+\)$/.test(gloss);
  if (!gloss) return ["vide"];
  if (gloss.length > MAX_LENGTH) found.push("trop longue");
  if (/[Ͱ-Ͽἀ-῿]/.test(gloss)) found.push("grec");
  if (/[.;:«»"]/.test(gloss) || (/[()]/.test(gloss) && !role)) found.push("ponctuation");
  const lowered = gloss.replace(/\b(Dieu|Seigneur)\b/g, "");
  // Un nom propre rangé sous un lemme en minuscules garde sa majuscule : à
  // vérifier à l'œil, sans que ce soit une faute.
  if (!isProperName(lemma) && lowered !== lowered.toLowerCase()) found.push("majuscule à vérifier");
  if (gloss.split(",").length > 2) found.push("plus de deux sens");
  return found;
}

const glosses = new Map();
const set = (lemma, gloss, origin, lot, doubt = "0") =>
  glosses.set(key(lemma), { lemma, gloss: typeset(gloss), origin, lot, doubt: doubt === "1" ? "1" : "0" });

for (const [, lemma, gloss, origin] of rows(join(work, "reference/pilote.tsv"))) {
  set(lemma, gloss, origin === "haiku" ? "haiku" : origin === "opus" ? "opus" : "lecteur", "pilote");
}

// Lots rédigés directement par un autre modèle que Haiku, sans relecture.
const writersPath = join(work, "redacteurs.json");
const writers = existsSync(writersPath) ? JSON.parse(readFileSync(writersPath, "utf8")) : {};

// Noms propres dont la forme française se lit sans ambiguïté dans les traductions.
for (const [lemma, name, sure] of rows(join(work, "noms-gloses.tsv")).slice(1)) {
  if (sure === "1") set(lemma, name, "statistique", "noms");
}

const lots = readdirSync(join(work, "lots"))
  .filter((file) => /^(lot|noms)-\d+\.tsv$/.test(file))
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
  const writer = writers[lot] ? `${writers[lot]}-seul` : "haiku";
  for (const [, lemma, gloss, doubt] of written) if (expected.has(key(lemma))) set(lemma, gloss, writer, lot, doubt);
  for (const [, lemma, gloss] of rows(join(work, "revue", `${lot}.tsv`))) if (expected.has(key(lemma))) set(lemma, gloss, "opus", lot);
  const missing = [...expected].filter((lemma) => !glosses.has(lemma));
  if (missing.length > 0) console.log(`${lot} : ${missing.length} lemmes sans glose (${missing.slice(0, 5).join(", ")})`);
}

for (const [lemma, gloss] of rows(corrections)) {
  if (lemma.startsWith("#")) continue;
  const known = glosses.get(key(lemma));
  set(lemma, gloss, "lecteur", known?.lot ?? "");
}

const mark = (file, doubt) => {
  for (const [lemma] of rows(join(root, "data/interlinear", file))) {
    const known = glosses.get(key(lemma));
    if (known && !lemma.startsWith("#")) known.doubt = doubt;
  }
};
mark("relus.tsv", "0");
mark("questions.tsv", "1");

const frequency = new Map(rows(join(work, "lemmes.tsv")).slice(1).map((cells) => [key(cells[1]), Number(cells[3]) + Number(cells[4])]));

// Le même mot est parfois rangé sous deux graphies selon le corpus (σῴζω et
// σώζω, οὕτω(ς) et οὕτως) : la graphie la plus fréquente donne sa glose à l'autre.
const spelling = (lemma) => key(lemma).normalize("NFD").replace(/\u0345/g, "").normalize("NFC").replace("(ς)", "ς");
const bySpelling = new Map();
for (const g of glosses.values()) bySpelling.set(spelling(g.lemma), [...(bySpelling.get(spelling(g.lemma)) ?? []), g]);
for (const group of bySpelling.values()) {
  if (group.length < 2) continue;
  group.sort((a, b) => (frequency.get(key(b.lemma)) ?? 0) - (frequency.get(key(a.lemma)) ?? 0));
  for (const g of group.slice(1)) {
    if (g.origin !== "lecteur" && g.gloss !== group[0].gloss) Object.assign(g, { gloss: group[0].gloss, origin: "variante" });
  }
}

const checked = [...glosses.values()].map((g) => [g, formatProblems(g.gloss, g.lemma)]).filter(([, found]) => found.length > 0);
const invalid = checked.filter(([, found]) => found.some((problem) => problem !== "majuscule à vérifier"));
for (const [g, found] of checked) console.log(`${invalid.some(([i]) => i === g) ? "format" : "à vérifier"}\t${g.lemma}\t${g.gloss}\t${found.join(", ")}`);

// Deux lemmes fréquents ne devraient pas porter le même premier sens.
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
writeFileSync(target, "lemme\tglose\torigine\tlot\tdoute\n" + sorted.map((g) => [g.lemma, g.gloss, g.origin, g.lot, g.doubt].join("\t")).join("\n") + "\n");

const count = (origin) => sorted.filter((g) => g.origin === origin).length;
console.error(
  `${sorted.length} gloses (${count("haiku")} Haiku relues, ${count("opus")} corrigées par Opus, ` +
    `${count("opus-seul")} Opus seul, ${count("statistique")} noms par calcul, ${count("variante")} variantes alignées, ` +
    `${count("lecteur")} lecteur), ` +
    `${sorted.filter((g) => g.doubt === "1").length} avec doute, ` +
    `${invalid.length} au format fautif, ${collisions.length} sens partagés, ${pending.length} lots en attente`,
);
