"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { can } from "../lib/api";
import { arb, arbErrors, BOOK, SinceLastVisit } from "./ArbitrageBiblion";
import { ErrorMap, ChapterRealign, LogsSection } from "./ArbitrageRealign";
import { ToTranslateList } from "./ArbitrageToTranslate";
import { NtBrowse, NtChapterEditor } from "./ArbitrageNT";
import { parseChapterId, type ChapterId } from "@/src/data/corpus";
import { chapterRank } from "@/src/data/canon";

// Atelier de traduction (réservé aux traducteurs). Septante : les liens grec↔Giguet se
// recâblent dans un seul éditeur (ChapterRealign), atteignable depuis la carte des
// erreurs, « À traduire », le parcours complet, les logs et le lecteur ; le texte de
// Giguet n'est jamais modifié. Nouveau Testament : le néo-Crampon est apparié verset par
// verset, chaque verset peut recevoir une traduction maison (NtChapterEditor).

type State = { scaled: boolean; state: "auto-resolved" | "not-converged" | "pending-scale"; pending: number };
type Corpus = "lxx" | "nt";
type Open = { corpus: Corpus; book: string; ch: ChapterId; focus?: string };

const ordered = (book: string, chs: Record<string, State> = {}): ChapterId[] =>
  Object.keys(chs).flatMap((c) => parseChapterId(c) ?? []).sort((a, b) => chapterRank(book, a) - chapterRank(book, b));

export default function ArbitrageView() {
  const { user, ready } = useAuth();
  const editor = can(user, "arbitrage");
  const [corpus, setCorpus] = useState<Corpus>("lxx");
  const [tab, setTab] = useState<"corriger" | "traduire" | "browse" | "logs">("corriger");
  const [opened, setOpened] = useState<Open | null>(null);
  const [states, setStates] = useState<Record<string, Record<string, State>>>({});
  const [err, setErr] = useState<string | null>(null);
  const open = (book: string, ch: ChapterId, focus?: string) => setOpened({ corpus: "lxx", book, ch, focus });
  const openNt = (book: string, ch: number) => setOpened({ corpus: "nt", book, ch });

  const reload = useCallback(async () => {
    try {
      setStates((await arb<{ states: Record<string, Record<string, State>> }>("/queue")).states);
    } catch (e) {
      setErr(arbErrors(e).join(" "));
    }
  }, []);
  useEffect(() => { if (editor) reload(); }, [editor, reload]);

  // Deep-link depuis le lecteur : /admin/arbitrage?corpus=<nt|lxx>&book=<id>&ch=<n>.
  useEffect(() => {
    if (!editor) return;
    const sp = new URLSearchParams(window.location.search);
    const c: Corpus = sp.get("corpus") === "nt" ? "nt" : "lxx";
    const book = sp.get("book");
    const ch = parseChapterId(sp.get("ch") ?? "");
    setCorpus(c);
    if (book && ch !== null) setOpened({ corpus: c, book, ch });
  }, [editor]);

  // L'URL suit le corpus et le chapitre ouverts : un rechargement ou un lien partagé y revient.
  useEffect(() => {
    if (!editor) return;
    const url = new URL(window.location.href);
    url.searchParams.set("corpus", corpus);
    if (opened) { url.searchParams.set("book", opened.book); url.searchParams.set("ch", String(opened.ch)); }
    else { url.searchParams.delete("book"); url.searchParams.delete("ch"); }
    window.history.replaceState(null, "", url);
  }, [editor, corpus, opened]);

  if (!ready) return null;
  if (!editor)
    return (
      <div className="py-20 text-center text-base-content/80">
        <p>Atelier réservé aux traducteurs.</p>
        <a href="/login" className="link link-primary mt-3 inline-block">Se connecter</a>
      </div>
    );

  const close = () => { setOpened(null); if (corpus === "lxx") reload(); };
  return (
    <div className="pb-12 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Alignement Giguet</h1>
        <div className="join" role="group" aria-label="Corpus">
          <button className={`btn btn-sm join-item ${corpus === "lxx" ? "btn-primary" : "btn-ghost border border-base-300"}`} onClick={() => setCorpus("lxx")}>Septante</button>
          <button className={`btn btn-sm join-item ${corpus === "nt" ? "btn-primary" : "btn-ghost border border-base-300"}`} onClick={() => setCorpus("nt")}>Nouveau Testament</button>
        </div>
      </div>
      {err && <p className="mt-3 text-sm text-error">{err}</p>}

      {corpus === "lxx" && (
        <>
          <SinceLastVisit />
          <div role="tablist" className="mt-4 inline-flex gap-1 rounded-field bg-base-200 p-1 text-sm">
            <button role="tab" aria-selected={tab === "corriger"} className={`rounded-md px-3 py-1 ${tab === "corriger" ? "bg-base-100 font-medium shadow-sm" : "text-base-content/70 hover:text-base-content"}`} onClick={() => setTab("corriger")}>Corriger</button>
            <button role="tab" aria-selected={tab === "traduire"} className={`rounded-md px-3 py-1 ${tab === "traduire" ? "bg-base-100 font-medium shadow-sm" : "text-base-content/70 hover:text-base-content"}`} onClick={() => setTab("traduire")}>À traduire</button>
            <button role="tab" aria-selected={tab === "browse"} className={`rounded-md px-3 py-1 ${tab === "browse" ? "bg-base-100 font-medium shadow-sm" : "text-base-content/70 hover:text-base-content"}`} onClick={() => setTab("browse")}>Tout parcourir</button>
            <button role="tab" aria-selected={tab === "logs"} className={`rounded-md px-3 py-1 ${tab === "logs" ? "bg-base-100 font-medium shadow-sm" : "text-base-content/70 hover:text-base-content"}`} onClick={() => setTab("logs")}>Activité</button>
          </div>
          {tab === "corriger" && <ErrorMap onOpen={open} />}
          {tab === "traduire" && <ToTranslateList onOpen={open} />}
          {tab === "browse" && <BrowseList states={states} onOpen={open} />}
          {tab === "logs" && <LogsSection onOpen={open} />}
        </>
      )}
      {corpus === "nt" && <NtBrowse onOpen={openNt} />}

      {opened?.corpus === "nt" && (
        <NtChapterEditor key={`nt:${opened.book}:${opened.ch}`} book={opened.book} ch={Number(opened.ch)} onNavigate={(ch) => openNt(opened.book, ch)} onClose={close} />
      )}
      {opened?.corpus === "lxx" && (() => {
        const chs = ordered(opened.book, states[opened.book]).filter((c) => states[opened.book][c].scaled);
        const at = chs.indexOf(opened.ch);
        return (
          <ChapterRealign key={`${opened.book}:${opened.ch}`} book={opened.book} ch={opened.ch} focusRef={opened.focus}
            prevCh={at > 0 ? chs[at - 1] : null} nextCh={at >= 0 && at < chs.length - 1 ? chs[at + 1] : null}
            onNavigate={(ch) => open(opened.book, ch)}
            onClose={close} />
        );
      })()}
    </div>
  );
}

// Parcours de TOUS les chapitres arbitrables (scaled), pour ouvrir l'éditeur même sur un
// chapitre qui ne lève aucune erreur. Ouvre le même éditeur que Corriger.
function BrowseList({ states, onOpen }: { states: Record<string, Record<string, State>>; onOpen: (b: string, c: ChapterId) => void }) {
  const books = Object.keys(states).sort();
  if (!books.length) return <p className="mt-6 text-sm text-base-content/70">Aucun chapitre.</p>;
  return (
    <div className="mt-4 grid gap-4">
      {books.map((book) => {
        const chs = ordered(book, states[book]);
        const visible = chs.filter((c) => states[book][c].scaled);
        if (!visible.length) return null;
        const locked = chs.length - visible.length;
        return (
          <div key={book}>
            <h3 className="text-sm font-semibold">{BOOK[book] ?? book}
              {locked > 0 && <span className="ml-2 text-xs font-normal text-base-content/70">· {locked} chapitres verrouillés</span>}
            </h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {visible.map((c) => {
                const s = states[book][c];
                const notConv = s.state === "not-converged";
                return (
                  <button key={c} onClick={() => onOpen(book, c)}
                    className={`btn btn-sm ${notConv ? "btn-warning btn-outline" : s.pending ? "btn-outline border-error/50" : "btn-ghost border border-base-300"}`}
                    title={notConv ? "Non convergé : liage manuel" : s.pending ? `${s.pending} arbitrage(s) en attente` : "Auto-résolu"}>
                    {c}
                    {s.pending > 0 && <span className="badge badge-xs badge-error ml-1">{s.pending}</span>}
                    {notConv && <span className="ml-1 text-xs uppercase">manuel</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
