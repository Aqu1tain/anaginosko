// Génère les gloses servies au lecteur, une par corpus :
// public/interlinear/<corpus>.json = { gloses: { lemme: glose }, formes: { lemme: { critère: glose } } }
// et public/interlinear/doutes.json, la liste des gloses à vérifier avec la
// question posée au relecteur (data/interlinear/questions.tsv),
// à partir de data/interlinear/gloses.tsv et formes.tsv. Hors de public/nt et
// public/lxx : ces dossiers sont servis par nginx et ne suivent pas le déploiement.
// Usage : node scripts/interlinear/build-public.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const rows = (path) =>
  readFileSync(join(root, path), "utf8")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => line.split("\t").map((cell) => cell.trim()));

const all = rows("data/interlinear/gloses.tsv").slice(1);
const glosses = new Map(all.map(([lemma, gloss]) => [lemma.normalize("NFC"), gloss]));
const forms = {};
// Une forme grecque est rangée sous sa graphie comparable (accent grave ramené à
// l'aigu), comme la calcule le lecteur.
const rule = (text) => (/[\u0370-\u03ff\u1f00-\u1fff]/.test(text) ? text.toLowerCase().normalize("NFD").replace(/\u0300/g, "\u0301") : text).normalize("NFC");
for (const [lemma, criterion, gloss] of rows("data/interlinear/formes.tsv")) (forms[lemma] ??= {})[rule(criterion)] = gloss;

mkdirSync(join(root, "public/interlinear"), { recursive: true });
for (const corpus of ["nt", "lxx"]) {
  const lemmas = JSON.parse(readFileSync(join(root, "public", corpus, "lemmas.json"), "utf8")).map((l) => l.lemma);
  const known = lemmas.filter((lemma) => glosses.has(lemma.normalize("NFC")));
  const data = {
    gloses: Object.fromEntries(known.map((lemma) => [lemma, glosses.get(lemma.normalize("NFC"))])),
    formes: Object.fromEntries(Object.entries(forms).filter(([lemma]) => lemmas.includes(lemma))),
  };
  writeFileSync(join(root, "public/interlinear", `${corpus}.json`), JSON.stringify(data));
  console.log(`${corpus} : ${known.length} gloses sur ${lemmas.length} lemmes`);
}

// Gloses laissées avec un doute par la rédaction : la liste de travail de la page de suivi.
const questions = new Map(rows("data/interlinear/questions.tsv").map(([lemma, question]) => [lemma.normalize("NFC"), question]));
const doubts = all
  .filter((cells) => cells[4] === "1")
  .map(([lemme, glose]) => ({ lemme, glose, question: questions.get(lemme.normalize("NFC")) }));
writeFileSync(join(root, "public/interlinear/doutes.json"), JSON.stringify(doubts));
console.log(`${doubts.length} gloses à vérifier`);
