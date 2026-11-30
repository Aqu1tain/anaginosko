import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BOOKS, resolveBook } from "../scripts/lib/lxx-books.mjs";

const chapterFiles = (book) =>
  readdirSync(new URL(`../public/lxx/${book}/`, import.meta.url))
    .filter((f) => /^\d+\.json$/.test(f))
    .map((f) => Number(f.slice(0, -5)))
    .sort((a, b) => a - b);
const chapter = (book, ch) => JSON.parse(readFileSync(new URL(`../public/lxx/${book}/${ch}.json`, import.meta.url), "utf8"));
const french = (book) => JSON.parse(readFileSync(new URL(`../public/lxx/${book}/fr.json`, import.meta.url), "utf8"));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const neh = BOOKS.find((b) => b.id === "neh");
const sourceChapter = (ch) => ch - neh.renumber;

test("2 Esdras se répartit en Esdras 1-10 et Néhémie 1-13", () => {
  for (const ch of range(1, 10)) assert.deepEqual(resolveBook("2Esdr", ch), { book: BOOKS.find((b) => b.id === "esd"), chapter: ch });
  for (const ch of range(11, 23)) assert.deepEqual(resolveBook("2Esdr", ch), { book: neh, chapter: ch - 10 });
  assert.equal(resolveBook("2Esdr", 24), null);
});

test("un chapitre de Néhémie fait l'aller-retour affichage, source, affichage", () => {
  for (const ch of chapterFiles("neh")) {
    const back = resolveBook(neh.code, sourceChapter(ch));
    assert.equal(back.book.id, "neh");
    assert.equal(back.chapter, ch);
    assert.equal(chapter("neh", ch).reference, `Néhémie ${ch}`);
  }
});

test("les fichiers servis suivent la numérotation affichée", () => {
  assert.deepEqual(chapterFiles("esd"), range(1, 10));
  assert.deepEqual(chapterFiles("neh"), range(1, 13));
  assert.deepEqual(
    Object.keys(french("neh")).filter((k) => /^\d+$/.test(k)).map(Number),
    range(1, 13),
  );
});

test("la couture tombe au début de Néhémie, grec et français", () => {
  assert.equal(chapter("neh", 1).mots[0].grec, "λόγοι");
  assert.ok(chapter("neh", 1).mots.slice(0, 4).some((m) => m.grec === "Νεεμια"));
  assert.match(french("neh")[1][1], /^Récits de Néhémias/);
  assert.ok(!chapter("esd", 10).mots.some((m) => m.grec === "Νεεμια"));
});
