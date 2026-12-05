"use client";

import { useEffect, useState } from "react";
import type { WordContext } from "../lib/tokenize";

type Interlinear = { gloses: Record<string, string>; formes: Record<string, Record<string, string>> };
export type GlossLookup = (word: WordContext) => string | null;

const cache = new Map<string, Promise<Interlinear>>();
const EMPTY: Interlinear = { gloses: {}, formes: {} };

const load = (dataPrefix: string) => {
  if (!cache.has(dataPrefix)) {
    cache.set(
      dataPrefix,
      fetch(`/interlinear/${dataPrefix}.json`)
        .then((response) => (response.ok ? response.json() : EMPTY))
        .catch(() => EMPTY),
    );
  }
  return cache.get(dataPrefix)!;
};

const bare = (form: string) => form.normalize("NFC").replace(/[.,;·:!?"«»()]/g, "").toLowerCase();

// La glose d'un mot : celle de sa forme quand le lemme en regroupe plusieurs que
// le français distingue (σύ et ὑμεῖς), sinon celle du lemme.
function lookup(data: Interlinear): GlossLookup {
  return (word) => {
    if (!word.lemme) return null;
    const forms = data.formes[word.lemme];
    const number = word.morph?.match(/singulier|pluriel/)?.[0];
    return forms?.[bare(word.grec)] ?? (number ? forms?.[number] : undefined) ?? data.gloses[word.lemme] ?? null;
  };
}

/** Gloses d'interlinéaire du corpus, chargées seulement quand le réglage est actif. */
export function useInterlinear(dataPrefix: string | undefined, enabled: boolean): GlossLookup | undefined {
  const [glossFor, setGlossFor] = useState<GlossLookup>();

  useEffect(() => {
    if (!enabled || !dataPrefix) {
      setGlossFor(undefined);
      return;
    }
    let alive = true;
    load(dataPrefix).then((data) => alive && setGlossFor(() => lookup(data)));
    return () => {
      alive = false;
    };
  }, [dataPrefix, enabled]);

  return glossFor;
}
