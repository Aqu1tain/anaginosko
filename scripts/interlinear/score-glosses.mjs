// Note des sorties de gloses contre une référence relue.
// Usage : node scripts/interlinear/score-glosses.mjs <référence.tsv> <sortie.tsv>...
// Plusieurs fichiers après la référence = une seule sortie découpée en lots.
// Avec --contre <autre.tsv>... : mesure ce que deux passes indépendantes
// attrapent quand on ne relit que leurs désaccords.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const split = args.indexOf("--contre");
const [referencePath, ...first] = split < 0 ? args : args.slice(0, split);
const second = split < 0 ? [] : args.slice(split + 1);

const normalize = (gloss) => (gloss ?? "").trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ");
const senses = (gloss) => normalize(gloss).split(",").map((s) => s.trim());
const load = (paths) =>
  new Map(
    paths
      .flatMap((path) => readFileSync(path, "utf8").split("\n"))
      .filter((line) => line.trim())
      .map((line) => line.split("\t"))
      .map((cells) => [cells[1].normalize("NFC"), cells[2] ?? ""]),
  );

const reference = load([referencePath]);
const percent = (n, total) => `${n}/${total} (${Math.round((100 * n) / total)} %)`;

function score(output) {
  let exact = 0;
  let firstSense = 0;
  const wrong = [];
  for (const [lemma, gold] of reference) {
    const gloss = output.get(lemma);
    if (normalize(gloss) === normalize(gold)) exact += 1;
    if (gloss && senses(gloss)[0] === senses(gold)[0]) firstSense += 1;
    else wrong.push(lemma);
  }
  return { exact, firstSense, wrong };
}

const a = load(first);
const scoreA = score(a);
console.log(`identiques à la référence : ${percent(scoreA.exact, reference.size)}`);
console.log(`même premier sens : ${percent(scoreA.firstSense, reference.size)}`);

if (second.length > 0) {
  const b = load(second);
  const scoreB = score(b);
  console.log(`seconde passe, même premier sens : ${percent(scoreB.firstSense, reference.size)}`);
  const disagree = [...reference.keys()].filter((lemma) => normalize(a.get(lemma)) !== normalize(b.get(lemma)));
  const notExact = [...reference.keys()].filter((lemma) => normalize(a.get(lemma)) !== normalize(reference.get(lemma)));
  const caught = notExact.filter((lemma) => disagree.includes(lemma));
  const missedFirst = scoreA.wrong.filter((lemma) => !disagree.includes(lemma));
  console.log(`désaccords entre les deux passes : ${percent(disagree.length, reference.size)}`);
  console.log(`écarts à la référence situés dans un désaccord : ${percent(caught.length, notExact.length)}`);
  console.log(`premiers sens faux hors désaccord (échapperaient à la relecture) : ${missedFirst.length}`);
  for (const lemma of missedFirst) console.log(`  ${lemma}\t${a.get(lemma)}\t→ ${reference.get(lemma)}`);
}
