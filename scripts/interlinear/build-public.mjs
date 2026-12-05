// Génère les gloses servies au lecteur, une par corpus :
// public/interlinear/<corpus>.json = { gloses: { lemme: glose }, formes: { lemme: { critère: glose } } }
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

const glosses = new Map(rows("data/interlinear/gloses.tsv").slice(1).map(([lemma, gloss]) => [lemma.normalize("NFC"), gloss]));
const forms = {};
for (const [lemma, rule, gloss] of rows("data/interlinear/formes.tsv")) (forms[lemma] ??= {})[rule.normalize("NFC")] = gloss;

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
