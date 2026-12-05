"use client";

import { useState } from "react";
import { saveGlossOverride } from "../../lib/api";
import { bareForm, glossOf } from "../../lib/interlinear";
import { applyGlossOverride, glossOverride, useInterlinearData } from "../../hooks/useInterlinear";
import type { WordContext } from "../../lib/tokenize";
import ReportButton from "../ReportButton";

const MAX_LENGTH = 24;

// Glose d'interlinéaire d'un mot, avec la correction réservée aux comptes
// autorisés et le signalement ouvert à tous. Une correction vaut pour le lemme
// entier, ou pour cette seule forme quand le français en dépend.
export default function WordGloss({
  word,
  dataPrefix,
  place,
  verse,
  wordIndex,
  canEdit,
}: {
  word: WordContext;
  dataPrefix: string;
  place: string;
  verse: number | null;
  wordIndex: number | null;
  canEdit: boolean;
}) {
  const data = useInterlinearData(dataPrefix);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [formOnly, setFormOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lemma = word.lemme;
  if (!lemma || !data) return null;
  const gloss = glossOf(data, word, null, { senses: "all", article: true });
  const form = bareForm(word.grec);
  const target = formOnly ? form : "";
  const corrected = glossOverride(lemma, target);

  const open = () => {
    setValue(data.formes[lemma]?.[form] ?? data.gloses[lemma] ?? "");
    setFormOnly(!!data.formes[lemma]?.[form]);
    setError(null);
    setEditing(true);
  };

  const save = async (next: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await saveGlossOverride(lemma, target, next);
      applyGlossOverride(lemma, target, next);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    const text = value.trim();
    return (
      <div className="rounded-box border border-base-300 bg-base-200/60 p-3">
        <label htmlFor="gloss-input" className="block text-xs text-base-content/80">
          Glose de <span lang="grc" className="font-greek text-sm">{formOnly ? form : lemma}</span>
        </label>
        <input
          id="gloss-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={MAX_LENGTH}
          className="input input-sm mt-1 w-full"
        />
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-base-content/70">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="checkbox checkbox-xs" checked={formOnly} onChange={(e) => setFormOnly(e.target.checked)} />
            Cette forme seulement
          </label>
          <span className="tabular-nums">
            {value.length} / {MAX_LENGTH}
          </span>
        </div>
        {error && <p className="mt-1 text-xs text-error">{error}</p>}
        <div className="mt-2 flex items-center gap-2">
          <button type="button" onClick={() => save(text)} disabled={busy || !text} className="btn btn-primary btn-sm flex-1">
            Enregistrer
          </button>
          {corrected && (
            <button type="button" onClick={() => save(null)} disabled={busy} className="btn btn-ghost btn-sm text-error">
              Rétablir
            </button>
          )}
          <button type="button" onClick={() => setEditing(false)} disabled={busy} className="btn btn-ghost btn-sm">
            Annuler
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <p className="text-[0.95rem] leading-snug">{gloss ?? <span className="text-base-content/70">Aucune glose.</span>}</p>
      <div className="flex shrink-0 items-center">
        {canEdit && (
          <button type="button" onClick={open} className="btn btn-ghost btn-xs text-base-content/80">
            Modifier
          </button>
        )}
        <ReportButton
          label="Signaler la glose"
          target={{
            ref: `gloss:${lemma}`,
            verse,
            wordIndex,
            endWordIndex: null,
            graphemeIndex: null,
            annotationId: null,
            grec: word.grec,
            scopeLabel: "glose",
            context: `${place}, ${word.grec} : « ${gloss ?? ""} »`,
            categories: ["interlineaire"],
          }}
        >
          Signaler
        </ReportButton>
      </div>
    </div>
  );
}
