import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Les modules de src/data s'importent sans extension, comme le veut Next.
registerHooks({
  resolve: (specifier, context, next) => {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".")) return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});

const { parseCitation, verseRefLabel, verseHref, chapterRefLabel } = await import("../src/data/refParse.ts");

const est = (chapter, verseStart, verseEnd = verseStart) =>
  verseStart === undefined ? { corpus: "lxx", book: "est", chapter } : { corpus: "lxx", book: "est", chapter, verseStart, verseEnd };

test("une addition se cite par sa lettre", () => {
  assert.deepEqual(parseCitation("Est C"), est("C"));
  assert.deepEqual(parseCitation("Est C 10"), est("C", 10));
  assert.deepEqual(parseCitation("Est C:10-12"), est("C", 10, 12));
  assert.deepEqual(parseCitation("Esther C:10-12"), est("C", 10, 12));
  assert.equal(parseCitation("Est G"), null);
  assert.equal(parseCitation("Gen C"), null);
});

test("la forme Rahlfs mène au chapitre-lettre", () => {
  assert.deepEqual(parseCitation("Est 4:17k"), est("C", 10));
  assert.deepEqual(parseCitation("Est 4,17k"), est("C", 10));
});

test("un verset numérique rangé dans une addition y mène", () => {
  assert.deepEqual(parseCitation("Est 5:1"), est("D", 1));
  assert.deepEqual(parseCitation("Est 5:1-2"), est("D", 1, 8));
  assert.equal(parseCitation("Est 5:2-4"), null);
  assert.deepEqual(parseCitation("Est 3:13"), est(3, 13));
  assert.deepEqual(parseCitation("Est 2"), est(2));
});

test("les autres livres ne changent pas", () => {
  assert.deepEqual(parseCitation("Jean 1:1-18"), { corpus: "nt", book: "jn", chapter: 1, verseStart: 1, verseEnd: 18 });
  assert.deepEqual(parseCitation("Gen 1,1-3"), { corpus: "lxx", book: "gen", chapter: 1, verseStart: 1, verseEnd: 3 });
  assert.deepEqual(parseCitation("1co 13"), { corpus: "nt", book: "1co", chapter: 13 });
});

test("libellés et liens d'une addition", () => {
  assert.equal(verseRefLabel("lxx", "est", "C", 10, 10), "Esther 4, 17k (addition C)");
  assert.equal(verseHref("lxx", "est", "C", 10), "/lxx/est/C#v10");
  assert.equal(chapterRefLabel("lxx", "est", "C", "long"), "Esther, addition C");
  assert.equal(chapterRefLabel("lxx", "est", "C", "short"), "Est C");
});
