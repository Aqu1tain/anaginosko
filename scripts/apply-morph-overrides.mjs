import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Applique les analyses corrigées à la main (data/<corpus>-morph-overrides.json)
// aux chapitres déjà bâtis. Appelé à la fin de build-nt.mjs et de build-lxx.mjs ;
// relançable seul (idempotent).
//   node scripts/apply-morph-overrides.mjs
// Une règle vise une forme dans un verset (« isa:1:7 ») ; `occurrence` désigne la
// deuxième ou la troisième quand la forme y revient.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NFC = (s) => (s ?? "").normalize("NFC").replace(/[.,;·]/g, "");

export function applyMorphOverrides(corpus, outDir = path.join(root, "public", corpus)) {
  const { rules } = JSON.parse(readFileSync(path.join(root, `data/${corpus}-morph-overrides.json`), "utf8"));
  let applied = 0;
  for (const rule of rules) {
    const [book, ch, v] = rule.ref.split(":");
    const file = path.join(outDir, book, `${ch}.json`);
    if (!existsSync(file)) throw new Error(`chapitre introuvable pour ${rule.ref}`);
    const data = JSON.parse(readFileSync(file, "utf8"));
    const word = data.mots.filter((m) => m.verse === Number(v) && NFC(m.grec) === NFC(rule.form))[(rule.occurrence ?? 1) - 1];
    if (!word) throw new Error(`forme ${rule.form} introuvable en ${rule.ref}`);
    if (word.morph === rule.morph) continue;
    word.morph = rule.morph;
    writeFileSync(file, JSON.stringify(data));
    applied++;
  }
  return applied;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const corpus of ["nt", "lxx"]) console.log(`${corpus} : ${applyMorphOverrides(corpus)} analyse(s) corrigée(s)`);
}
