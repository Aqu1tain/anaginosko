"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LXX, NT } from "../../data/corpus";
import { useAuth } from "../../hooks/useAuth";
import { applyGlossOverride, useInterlinearData } from "../../hooks/useInterlinear";
import { can, fetchRecentGlosses, saveGlossOverride, type RecentGloss } from "../../lib/api";

const MAX_LENGTH = 24;
const PAGE = 100;
type Filter = "doubts" | "corrected" | "all";
type Doubt = { lemme: string; glose: string; question?: string };

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Row({
  lemma,
  gloss,
  concordance,
  question,
  corrected,
  onSaved,
}: {
  lemma: string;
  gloss: string;
  // Concordance où le lemme a sa fiche : un mot propre à la Septante n'en a pas
  // dans celle du Nouveau Testament.
  concordance: string;
  question?: string;
  corrected: RecentGloss | null;
  onSaved: () => void;
}) {
  const [value, setValue] = useState(gloss);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setValue(gloss), [gloss]);
  const text = value.trim();

  const save = async (next: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await saveGlossOverride(lemma, "", next);
      applyGlossOverride(lemma, "", next);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-base-300/70 py-2.5">
      <Link
        href={`${concordance}/${encodeURIComponent(lemma)}`}
        target="_blank"
        lang="grc"
        title="Voir les occurrences"
        className="w-44 shrink-0 truncate font-greek text-lg hover:text-primary"
      >
        {lemma}
      </Link>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={MAX_LENGTH}
        aria-label={`Glose de ${lemma}`}
        className="input input-sm min-w-0 flex-1 basis-56"
      />
      <button type="button" onClick={() => save(text)} disabled={busy || !text || text === gloss} className="btn btn-primary btn-sm">
        Enregistrer
      </button>
      {corrected && (
        <button type="button" onClick={() => save(null)} disabled={busy} className="btn btn-ghost btn-sm text-error">
          Rétablir
        </button>
      )}
      {question && !corrected && <p className="w-full text-xs text-base-content/70">{question}</p>}
      {(corrected || error) && (
        <p className={`w-full text-xs ${error ? "text-error" : "text-base-content/70"}`}>
          {error ?? `Corrigée par ${corrected!.by} le ${new Date(corrected!.at).toLocaleDateString("fr-FR")}`}
        </p>
      )}
    </li>
  );
}

// Suivi des gloses d'interlinéaire : celles que la rédaction a laissées avec un
// doute, celles déjà corrigées sur le site, et la recherche dans l'ensemble.
export default function GlossAdmin() {
  const { user, ready } = useAuth();
  const nt = useInterlinearData("nt");
  const lxx = useInterlinearData("lxx");
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [recent, setRecent] = useState<RecentGloss[]>([]);
  const [filter, setFilter] = useState<Filter>("doubts");
  const [query, setQuery] = useState("");
  const allowed = can(user, "glosses");

  const reload = () => fetchRecentGlosses().then(setRecent).catch(() => {});
  useEffect(() => {
    if (!allowed) return;
    fetch("/interlinear/doutes.json")
      .then((r) => (r.ok ? r.json() : []))
      .then(setDoubts)
      .catch(() => {});
    reload();
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
  }, [allowed]);

  const glosses = useMemo(() => ({ ...lxx?.gloses, ...nt?.gloses }), [nt, lxx]);
  const corrected = useMemo(() => new Map(recent.filter((r) => !r.form).map((r) => [r.lemma, r])), [recent]);
  const questions = useMemo(() => new Map(doubts.map((d) => [d.lemme, d.question])), [doubts]);

  const rows = useMemo(() => {
    const needle = plain(query.trim());
    const pool =
      needle || filter === "all"
        ? Object.keys(glosses)
        : filter === "corrected"
          ? [...corrected.keys()]
          : doubts.map((d) => d.lemme).filter((lemma) => !corrected.has(lemma));
    return pool
      .filter((lemma) => glosses[lemma] !== undefined)
      .filter((lemma) => !needle || plain(lemma).includes(needle) || plain(glosses[lemma]).includes(needle))
      .sort((a, b) => a.localeCompare(b, "el"));
  }, [glosses, corrected, doubts, filter, query]);

  if (!ready) return null;
  if (!allowed) return <p className="py-12 text-center text-sm text-base-content/70">Accès réservé.</p>;

  const filters: [Filter, string][] = [
    ["doubts", `À vérifier (${doubts.filter((d) => !corrected.has(d.lemme)).length})`],
    ["corrected", `Corrigées (${corrected.size})`],
    ["all", "Toutes"],
  ];

  return (
    <div className="pb-12 pt-6">
      <h1 className="text-3xl font-bold tracking-tight">Interlinéaire</h1>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Lemme ou glose"
          aria-label="Chercher un lemme ou une glose"
          className="input input-sm w-64"
        />
        {filters.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            aria-pressed={!query && filter === id}
            className={`btn btn-xs ${!query && filter === id ? "btn-primary" : "btn-ghost"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="mt-8 text-sm text-base-content/70">{nt && lxx ? "Aucune glose à cet endroit." : "Chargement…"}</p>
      ) : (
        <>
          <ul className="mt-4">
            {rows.slice(0, PAGE).map((lemma) => (
              <Row
                key={lemma}
                lemma={lemma}
                gloss={glosses[lemma]}
                concordance={(nt?.gloses[lemma] === undefined ? LXX : NT).concordanceBase}
                question={questions.get(lemma)}
                corrected={corrected.get(lemma) ?? null}
                onSaved={reload}
              />
            ))}
          </ul>
          {rows.length > PAGE && (
            <p className="mt-3 text-sm text-base-content/70">
              {PAGE} gloses affichées sur {rows.length.toLocaleString("fr-FR")}. Précisez la recherche pour voir les autres.
            </p>
          )}
        </>
      )}
    </div>
  );
}
