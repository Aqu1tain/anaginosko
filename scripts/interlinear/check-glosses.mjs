// Contrôle mécanique d'une sortie de gloses contre son lot.
// Usage : node scripts/interlinear/check-glosses.mjs <lot.tsv> <sortie.tsv>
// Affiche le bilan sur stderr et, sur stdout, une ligne par glose à revoir :
// n, lemme, glose, motifs. Code de sortie 1 si le fichier est inutilisable
// (lignes manquantes ou lemmes qui ne correspondent pas).
import { readFileSync } from "node:fs";

const MAX_LENGTH = 24;
const [lotPath, outputPath] = process.argv.slice(2);
const rows = (path) =>
  readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => line.split("\t"));

const lot = rows(lotPath).slice(1);
const output = new Map(rows(outputPath).map((cells) => [cells[1]?.normalize("NFC"), cells]));

const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const stems = (gloss) =>
  plain(gloss)
    .split(/[^a-zœæ]+/)
    .filter((word) => word.length >= 4)
    .map((word) => word.slice(0, 4));

// Seuls les noms et les adjectifs gardent en français une forme stable : pour un
// verbe conjugué ou un mot-outil, l'absence dans les preuves ne dit rien.
const STABLE = new Set(["Nom", "Adjectif"]);

function problems(gloss, doubt, evidence, nature) {
  const found = [];
  const role = /^\([^()]+\)$/.test(gloss);
  if (!gloss) return ["vide"];
  if (gloss.length > MAX_LENGTH) found.push("trop longue");
  if (/[Ͱ-Ͽἀ-῿]/.test(gloss)) found.push("grec");
  if (/[.;:«»"]/.test(gloss) || (/[()]/.test(gloss) && !role)) found.push("ponctuation");
  if (gloss !== gloss.toLowerCase()) found.push("majuscule");
  if (gloss.split(",").length > 2) found.push("plus de deux sens");
  if (role && gloss.slice(1, -1).trim().split(/\s+/).length > 2) found.push("rôle trop long");
  const wanted = stems(gloss);
  const provable = STABLE.has(nature) && !role && wanted.length > 0 && evidence;
  if (provable && !wanted.some((stem) => plain(evidence).includes(stem))) found.push("absente des preuves");
  if (doubt === "1") found.push("doute");
  else if (doubt !== "0") found.push("doute illisible");
  return found;
}

let missing = 0;
const flagged = [];
for (const [n, lemma, nature, bailly = "", ...examples] of lot) {
  const cells = output.get(lemma.normalize("NFC"));
  if (!cells) {
    missing += 1;
    continue;
  }
  const gloss = (cells[2] ?? "").trim();
  const found = problems(gloss, (cells[3] ?? "").trim(), [bailly, ...examples].join(" "), nature);
  if (found.length > 0) flagged.push([n, lemma, gloss, found.join(", ")].join("\t"));
}

console.error(`${lot.length} lemmes, ${missing} manquants, ${flagged.length} à revoir`);
if (flagged.length > 0) console.log(flagged.join("\n"));
process.exit(missing > 0 ? 1 : 0);
