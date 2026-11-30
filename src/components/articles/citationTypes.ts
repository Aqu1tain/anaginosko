import { parseChapterId, type ChapterId } from "@/src/data/corpus";

// Les blocs gardent le chapitre en texte pour qu'un copier-coller préserve une addition (« C ») ;
// les articles plus anciens le stockent en nombre.
export const citedChapter = (raw: unknown): ChapterId => parseChapterId(String(raw)) ?? 1;

export type VerseQuoteProps = {
  corpus: string;
  book: string;
  chapter: ChapterId;
  verseStart: number;
  verseEnd: number;
  showFrench: boolean;
};

export type ChapterRefProps = {
  corpus: string;
  book: string;
  chapter: ChapterId;
  form: "short" | "long";
};

export type VerseLine = { v: number; greek: string; french: string | null };
