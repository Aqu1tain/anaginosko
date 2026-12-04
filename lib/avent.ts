import "server-only";
import data from "../data/avent/2026.json";
import type { Text } from "../src/data/texts";
import { corpusById } from "../src/data/corpus";
import { BASE_TRANSLATOR, creditName } from "../src/data/translators";
import { loadChapterFs, loadGlossFs } from "./nt-server";
import { todayInParis } from "./lectionnaire";

export type AdventImage = { src: string; alt: string; credit: string };

export type AdventDay = {
  day: number;
  corpus: "nt" | "lxx";
  book: string;
  chapter: number;
  from: number;
  to: number;
  lemma: string;
  title: string;
  context: string;
  image?: AdventImage;
};

export const ADVENT_YEAR: number = data.year;

const nbsp = (s: string) => s.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

export const ADVENT_DAYS = (data.days as AdventDay[]).map((d) => ({ ...d, title: nbsp(d.title), context: nbsp(d.context) }));

const LAST_DAY = ADVENT_DAYS.length;

export const adventDate = (day: number) => `${ADVENT_YEAR}-12-${String(day).padStart(2, "0")}`;

export const adventDateLabel = (day: number) => `${day === 1 ? "1er" : day} décembre`;

// Cases ouvertes selon le jour de Paris : aucune avant le 1er décembre, toutes après le 25.
export function openedCount(today = todayInParis()): number {
  if (today < adventDate(1)) return 0;
  if (today > adventDate(LAST_DAY)) return LAST_DAY;
  return Number(today.slice(8));
}

export const isAdventSeason = (today = todayInParis()) => today >= adventDate(1) && today <= adventDate(LAST_DAY);

export function openDay(day: number, today = todayInParis()): AdventDay | null {
  if (!Number.isInteger(day) || day < 1 || day > openedCount(today)) return null;
  return ADVENT_DAYS.find((d) => d.day === day) ?? null;
}

const bookLabel = (d: AdventDay) => (d.book === "psa" ? "Psaume" : corpusById(d.corpus).bookNames[d.book] ?? d.book);

export const adventReference = (d: AdventDay) =>
  `${bookLabel(d)} ${d.chapter}, ${d.from}${d.to > d.from ? `-${d.to}` : ""}`;

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const stripPunctuation = (s: string) => s.replace(/\p{P}+$/u, "");

export async function resolveAdventDay(d: AdventDay) {
  const corpus = corpusById(d.corpus);
  const chapter = await loadChapterFs(d.book, d.chapter, corpus);
  const mots = chapter.mots ?? [];
  const inRange = (v: number | null): v is number => v != null && v >= d.from && v <= d.to;
  const verses = [...new Set(mots.map((m) => m.verse).filter(inRange))];
  const french = chapter.frenchBlock ? null : chapter.francais;

  const index = mots.findIndex((m) => inRange(m.verse) && m.lemme != null && plain(m.lemme) === plain(d.lemma));
  const mot = mots[index];
  const lexicon = mot?.lemme ? await loadGlossFs(mot.lemme, corpus) : null;

  const base = `${corpus.routePrefix}/${d.book}/${d.chapter}`;
  const text: Text = { ...chapter, francais: null, maison: null };
  const credits = new Set(verses.filter((v) => french?.[v]).map((v) => creditName(chapter.maison?.[v] ?? BASE_TRANSLATOR[d.corpus])));

  return {
    ...d,
    date: adventDate(d.day),
    reference: adventReference(d),
    text,
    verses,
    greek: verses.map((v) => ({ v, text: mots.filter((m) => m.verse === v).map((m) => m.grec).join(" ") })),
    french: verses.filter((v) => french?.[v]).map((v) => ({ v, text: french![v] })),
    credit: [...credits].join(", "),
    readHref: `${base}#v${d.from}`,
    word: mot
      ? {
          grec: stripPunctuation(mot.grec),
          lemme: mot.lemme!,
          verse: mot.verse!,
          gloss: lexicon?.status === "verified" ? lexicon.gloss!.excerpt : null,
          glossUri: lexicon?.status === "verified" ? lexicon.gloss!.uri : null,
          href: `${base}?w=${index * 2}#v${mot.verse}`,
        }
      : null,
  };
}

export type ResolvedAdventDay = Awaited<ReturnType<typeof resolveAdventDay>>;
