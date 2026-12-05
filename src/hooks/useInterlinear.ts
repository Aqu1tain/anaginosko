"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { fetchGlossOverrides, type GlossOverride } from "../lib/api";
import { glossOf, type GlossOptions, type InterlinearData } from "../lib/interlinear";
import type { WordContext } from "../lib/tokenize";

export type GlossLookup = (word: WordContext, governed: string | null) => string | null;

// Gloses du fichier, par corpus, et corrections faites sur le site, communes aux
// deux. Un seul état partagé : une correction enregistrée dans le panneau d'un
// mot se voit aussitôt sous tous les mots du lecteur.
const files = new Map<string, InterlinearData>();
const requests = new Map<string, Promise<void>>();
let overrides: GlossOverride[] = [];
let overridesRequest: Promise<void> | null = null;
let version = 0;
const merged = new Map<string, { version: number; data: InterlinearData }>();
const listeners = new Set<() => void>();

const changed = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function load(dataPrefix: string) {
  if (!requests.has(dataPrefix)) {
    requests.set(
      dataPrefix,
      fetch(`/interlinear/${dataPrefix}.json`)
        .then((response) => (response.ok ? response.json() : { gloses: {}, formes: {} }))
        .catch(() => ({ gloses: {}, formes: {} }))
        .then((data: InterlinearData) => {
          files.set(dataPrefix, data);
          changed();
        }),
    );
  }
  overridesRequest ??= fetchGlossOverrides()
    .catch(() => [])
    .then((rows) => {
      overrides = rows;
      changed();
    });
}

function dataFor(dataPrefix: string): InterlinearData | null {
  const file = files.get(dataPrefix);
  if (!file) return null;
  const cached = merged.get(dataPrefix);
  if (cached?.version === version) return cached.data;
  const data: InterlinearData = { gloses: { ...file.gloses }, formes: { ...file.formes } };
  for (const { lemma, form, gloss } of overrides) {
    if (form) data.formes[lemma] = { ...data.formes[lemma], [form]: gloss };
    else data.gloses[lemma] = gloss;
  }
  merged.set(dataPrefix, { version, data });
  return data;
}

/** Après un enregistrement : applique la correction (ou son retrait) sans recharger. */
export function applyGlossOverride(lemma: string, form: string, gloss: string | null) {
  overrides = overrides.filter((o) => o.lemma !== lemma || o.form !== form);
  if (gloss !== null) overrides.push({ lemma, form, gloss });
  changed();
}

export const glossOverride = (lemma: string, form = "") => overrides.find((o) => o.lemma === lemma && o.form === form) ?? null;

/** Gloses du corpus, corrections comprises ; `null` tant qu'elles chargent ou si `enabled` est faux. */
export function useInterlinearData(dataPrefix: string | undefined, enabled = true): InterlinearData | null {
  useSyncExternalStore(subscribe, () => version, () => 0);
  useEffect(() => {
    if (enabled && dataPrefix) load(dataPrefix);
  }, [dataPrefix, enabled]);
  return enabled && dataPrefix ? dataFor(dataPrefix) : null;
}

/** Fonction de glose pour le lecteur, chargée seulement quand l'interlinéaire est affiché. */
export function useInterlinear(dataPrefix: string | undefined, enabled: boolean, options: GlossOptions): GlossLookup | undefined {
  const data = useInterlinearData(dataPrefix, enabled);
  const { senses, article } = options;
  return useMemo<GlossLookup | undefined>(
    () => (data ? (word, governed) => glossOf(data, word, governed, { senses, article }) : undefined),
    [data, senses, article],
  );
}
