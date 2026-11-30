"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { arb, arbErrors, BOOK } from "./ArbitrageBiblion";
import Chevron from "@/src/components/Chevron";
import { parseChapterId, type ChapterId } from "@/src/data/corpus";

// Refonte : carte des erreurs (où corriger) + réalignement DEUX COLONNES d'un chapitre.
// Le grec est fixe (gauche) ; le français Giguet est une bande glissable (droite) qui
// déborde sur les chapitres voisins. On fait glisser d'un cran pour tout recaler ; seul
// le chapitre affiché est enregistré. Les divergences de lecteurs = simple drapeau.

type Src = [number, number] | [number, number, number, number];
type Grec = { v: number; greek: string; ref: string; source: Src[]; giguet: { ch: number; v: number } | null; french: string | null; auto: Src[] | null; autoText: string | null; maison: string | null; by: string | null; overridden: boolean; flagged: boolean; validated: boolean };
type Band = { ch: number; v: number; text: string };
type RealignData = { book: string; ch: ChapterId; giguetChs: number[]; grec: Grec[]; band: Band[]; chapterFirstIndex: number; errorRefs: string[] };
type Overview = { books: { book: string; label: string; total: number; chapters: { ch: ChapterId; count: number }[] }[]; grandTotal: number };

// Affectation de travail d'un verset grec : indice dans la bande, orphelin, maison, ou
// "garder" (source complexe d'origine : extrait/multi, qu'on ne touche pas au glissement).
// "extract" : une PLAGE DE MOTS d'un verset Giguet (Giguet fusionne parfois deux
// versets grecs en un ; chaque grec prend alors sa part). ch/v = le verset Giguet,
// from/to = indices de mots 0-based inclusifs.
// "pick" : un verset Giguet ENTIER choisi n'importe où dans le livre (cherry-pick),
// même hors de la bande courante. On garde son texte pour l'aperçu.
// "auto" : retour au lien automatique Giguet, enregistré comme choix explicite (une
// révocation serait réinstallée depuis git à la fusion suivante).
type Assign = { kind: "band"; index: number } | { kind: "pick"; ch: number; v: number; text: string } | { kind: "extract"; ch: number; v: number; from: number; to: number } | { kind: "orphan" } | { kind: "maison"; text: string } | { kind: "auto" } | { kind: "keep" };

const closeMenus = () => (document.activeElement as HTMLElement | null)?.blur();

// ───────────────────────── Carte des erreurs (accueil) ─────────────────────────
export function ErrorMap({ onOpen }: { onOpen: (book: string, ch: ChapterId) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [openBook, setOpenBook] = useState<string | null>(null);
  useEffect(() => { arb<Overview>("/overview").then(setData).catch((e) => setErr(arbErrors(e).join(" "))); }, []);
  if (err) return <p className="mt-6 text-sm text-error">{err}</p>;
  if (!data) return <p className="mt-6 text-sm text-base-content/70">Chargement…</p>;
  if (!data.books.length) return <p className="mt-6 text-sm text-base-content/70">Tout est aligné.</p>;
  return (
    <div className="mt-4">
      <p className="text-sm text-base-content/80"><span className="font-semibold text-primary">{data.grandTotal}</span> versets à revoir, dans {data.books.length} livres.</p>
      <div className="mt-3 grid gap-2">
        {data.books.map((b) => (
          <div key={b.book} className="overflow-hidden rounded-box border border-base-300 bg-base-100">
            <button className="flex w-full items-center justify-between px-3.5 py-3 text-left hover:bg-base-200" onClick={() => setOpenBook(openBook === b.book ? null : b.book)}>
              <span className="font-medium">{b.label}</span>
              <span className="flex items-center gap-2"><span className="badge badge-warning badge-sm">{b.total} à revoir</span><span className="text-xs text-base-content/70">{openBook === b.book ? "▲" : "▼"}</span></span>
            </button>
            {openBook === b.book && (
              <div className="flex flex-wrap gap-1.5 border-t border-base-200 p-2.5">
                {b.chapters.map((c) => (
                  <button key={c.ch} className="btn btn-sm btn-outline" onClick={() => onOpen(b.book, c.ch)}>
                    ch. {c.ch} <span className="badge badge-xs badge-warning ml-1">{c.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── Réalignement deux colonnes ─────────────────────────
export function ChapterRealign({ book, ch, focusRef, prevCh, nextCh, onNavigate, onClose }: { book: string; ch: ChapterId; focusRef?: string; prevCh?: ChapterId | null; nextCh?: ChapterId | null; onNavigate?: (ch: ChapterId) => void; onClose: () => void }) {
  const [data, setData] = useState<RealignData | null>(null);
  const [assign, setAssign] = useState<Assign[]>([]);
  const [orig, setOrig] = useState<Assign[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null); // message doux (ex. « servi au prochain déploiement »)
  const [extractMode, setExtractMode] = useState<{ i: number; start: number | null } | null>(null); // sélection d'une plage de mots
  const [pickMode, setPickMode] = useState<number | null>(null); // cherry-pick : quel verset choisit un Giguet
  const [valid, setValid] = useState<Set<string>>(new Set()); // versets « vérifiés, c'est bon » (local, reflète l'API)
  // Optimiste, mais annulé et signalé si le serveur refuse : un « vérifié » affiché
  // doit toujours être un « vérifié » enregistré.
  const setValidated = async (refs: string[], on: boolean) => {
    const apply = (state: boolean) => setValid((s) => { const n = new Set(s); refs.forEach((r) => (state ? n.add(r) : n.delete(r))); return n; });
    apply(on);
    try {
      await arb("/validate", { method: "POST", body: JSON.stringify({ book, refs, on }) });
    } catch (e) {
      apply(!on);
      setErr(arbErrors(e));
    }
  };
  const toggleValid = (ref: string) => setValidated([ref], !valid.has(ref));
  // Plage de la bande où le glissement a le droit de puiser. Par DÉFAUT = le chapitre
  // courant seul (on s'arrête à sa frontière). On l'étend vers un voisin seulement si
  // le bon français y est (décalage inter-chapitres). Bornes en indices de bande.
  const [range, setRange] = useState<{ lo: number; hi: number }>({ lo: 0, hi: 0 });
  const chBounds = useMemo(() => {
    if (!data) return { lo: 0, hi: 0 };
    const idx = data.band.map((b, i) => (data.giguetChs.includes(b.ch) ? i : -1)).filter((i) => i >= 0);
    return { lo: idx[0] ?? 0, hi: idx[idx.length - 1] ?? (data.band.length - 1) };
  }, [data]);
  const firstG = data ? Math.min(...data.giguetChs) : 0;
  const lastG = data ? Math.max(...data.giguetChs) : 0;
  const hasCh = (c: number) => !!data?.band.some((b) => b.ch === c);
  const extend = (dir: -1 | 1) => {
    if (!data) return;
    const c = dir === 1 ? lastG + 1 : firstG - 1;
    const idx = data.band.map((b, i) => (b.ch === c ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return;
    setRange((r) => (dir === 1 ? { ...r, hi: idx[idx.length - 1] } : { ...r, lo: idx[0] }));
  };

  const bandIndexOf = useMemo(() => {
    const m = new Map<string, number>();
    data?.band.forEach((b, i) => m.set(`${b.ch}:${b.v}`, i));
    return m;
  }, [data]);

  const load = useCallback(async () => {
    let d: RealignData;
    try {
      d = await arb<RealignData>(`/realign?book=${book}&ch=${ch}`);
    } catch (e) {
      setErr(arbErrors(e));
      return;
    }
    setData(d);
    const m = new Map<string, number>(); d.band.forEach((b, i) => m.set(`${b.ch}:${b.v}`, i));
    const a: Assign[] = d.grec.map((g) => {
      if (g.maison) return { kind: "maison", text: g.maison };
      if (g.source.length === 0) return { kind: "orphan" };
      if (g.source.length === 1 && g.source[0].length === 4) { const s = g.source[0]; return { kind: "extract", ch: s[0], v: s[1], from: s[2], to: s[3] }; }
      if (g.giguet && m.has(`${g.giguet.ch}:${g.giguet.v}`)) return { kind: "band", index: m.get(`${g.giguet.ch}:${g.giguet.v}`)! };
      return { kind: "keep" };
    });
    setAssign(a); setOrig(a.map((x) => ({ ...x })));
    setValid(new Set(d.grec.filter((g) => g.validated).map((g) => g.ref)));
    const idx = d.band.map((b, i) => (d.giguetChs.includes(b.ch) ? i : -1)).filter((i) => i >= 0);
    setRange({ lo: idx[0] ?? 0, hi: idx[idx.length - 1] ?? d.band.length - 1 });
  }, [book, ch]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (data && focusRef) document.getElementById(`arb-v-${focusRef}`)?.scrollIntoView({ block: "center" });
  }, [data, focusRef]);

  const unsaved = assign.some((a, i) => JSON.stringify(a) !== JSON.stringify(orig[i]));
  useEffect(() => {
    if (!unsaved) return;
    const guard = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [unsaved]);
  // Ctrl/Cmd+S enregistre, comme dans un éditeur de texte.
  const saveRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); saveRef.current(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!data)
    return (
      <div className="fixed inset-0 z-[80] flex justify-end">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative h-full w-full max-w-4xl overflow-y-auto bg-base-100 p-5">
          <button className="btn btn-sm btn-ghost" onClick={onClose}>Fermer</button>
          {err && <p className="mt-3 text-sm text-error">{err.join(" ")}</p>}
        </div>
      </div>
    );

  const band = data.band;
  // Glisse d'un cran (delta) à partir du verset `from` (inclus). Ne touche que les
  // affectations "band" (les maison/orphelin/keep restent) ; borne à la bande.
  // Glissement : décale UNIFORMÉMENT l'indice de bande (pas de blocage). Un verset qui
  // tombe hors de la plage courante s'affiche orphelin (visible), mais garde son indice
  // pour qu'on puisse le ramener en glissant dans l'autre sens. C'est ce qu'on voit bouger.
  const inRange = (idx: number) => idx >= range.lo && idx <= range.hi && idx >= 0 && idx < band.length;
  const slide = (from: number, delta: number) => {
    setAssign((prev) => prev.map((a, i) => {
      if (i < from) return a;
      if (a.kind === "band") return { kind: "band", index: a.index + delta };
      if (a.kind === "extract") { const idx = bandIndexOf.get(`${a.ch}:${a.v}`); if (idx != null) return { kind: "band", index: idx + delta }; }
      return a; // maison / orphelin / keep : le glissement ne les emporte pas
    }));
  };
  const setRow = (i: number, a: Assign) => setAssign((prev) => prev.map((x, j) => (j === i ? a : x)));

  // Vide = pas de français à ce verset (orphelin, ou band hors plage).
  const isEmptyAt = (arr: Assign[], k: number) => { if (k < 0 || k >= arr.length) return true; const a = arr[k]; return a.kind === "orphan" || (a.kind === "band" && !inRange(a.index)); };
  // Déplace le BLOC collé (versets contigus avec un français) contenant `i`, d'un cran
  // vers le haut (dir -1) ou le bas (dir +1), dans le vide adjacent. S'arrête aux vides :
  // le bloc glisse dans la case vide voisine, l'autre bout devient vide. Touche bien le
  // verset cliqué (il fait partie du bloc).
  const moveBlock = (i: number, dir: -1 | 1) => setAssign((prev) => {
    if (isEmptyAt(prev, i)) return prev;
    let b = i, j = i;
    while (!isEmptyAt(prev, b - 1)) b--;
    while (!isEmptyAt(prev, j + 1)) j++;
    const a = [...prev];
    if (dir === -1) {
      if (b === 0) return prev; // bloc en haut, rien au-dessus
      for (let k = b - 1; k < j; k++) a[k] = prev[k + 1];
      a[j] = { kind: "orphan" };
    } else {
      if (j === prev.length - 1) return prev; // bloc en bas
      for (let k = j + 1; k > b; k--) a[k] = prev[k - 1];
      a[b] = { kind: "orphan" };
    }
    return a;
  });
  // Le bloc peut-il monter / descendre ? (y a-t-il un vide adjacent).
  const canUp = (i: number) => { if (isEmptyAt(assign, i)) return false; let b = i; while (!isEmptyAt(assign, b - 1)) b--; return b > 0; };
  const canDown = (i: number) => { if (isEmptyAt(assign, i)) return false; let j = i; while (!isEmptyAt(assign, j + 1)) j++; return j < assign.length - 1; };

  const wordsOf = (gc: number, gv: number): string[] => { const idx = bandIndexOf.get(`${gc}:${gv}`); return idx == null ? [] : band[idx].text.split(/\s+/).filter(Boolean); };
  const assignedV = (i: number): { ch: number; v: number } | null => { const a = assign[i]; if (a.kind === "band") return inRange(a.index) ? { ch: band[a.index].ch, v: band[a.index].v } : null; if (a.kind === "pick") return { ch: a.ch, v: a.v }; if (a.kind === "extract") return { ch: a.ch, v: a.v }; return null; };
  const ORPHAN = { text: "", tag: "sans traduction" };
  const frenchOf = (i: number): { text: string; tag: string } => {
    const a = assign[i];
    if (a.kind === "band") return inRange(a.index) ? { text: band[a.index].text, tag: `Giguet ${band[a.index].ch}:${band[a.index].v}` } : ORPHAN;
    if (a.kind === "pick") return { text: a.text, tag: `Giguet ${a.ch}:${a.v}` };
    if (a.kind === "extract") { const words = wordsOf(a.ch, a.v); return { text: words.slice(a.from, a.to + 1).join(" "), tag: `Giguet ${a.ch}:${a.v} · mots ${a.from + 1}-${a.to + 1}` }; }
    if (a.kind === "maison") return { text: a.text, tag: "maison" };
    if (a.kind === "auto") return data.grec[i].autoText ? { text: data.grec[i].autoText!, tag: "Giguet · lien automatique" } : ORPHAN;
    if (a.kind === "orphan") return ORPHAN;
    return { text: data.grec[i].french ?? "", tag: "extrait/multi (gardé)" };
  };
  const changed = (i: number) => {
    const a = assign[i], o = orig[i];
    if (a.kind !== o.kind) return true;
    if (a.kind === "band" && o.kind === "band") return a.index !== o.index;
    if (a.kind === "pick" && o.kind === "pick") return a.ch !== o.ch || a.v !== o.v;
    if (a.kind === "extract" && o.kind === "extract") return a.ch !== o.ch || a.v !== o.v || a.from !== o.from || a.to !== o.to;
    if (a.kind === "maison" && o.kind === "maison") return a.text !== o.text;
    return false;
  };
  const dirty = assign.map((_, i) => changed(i)).filter(Boolean).length;
  // Fermeture protégée : des heures de cherry-pick ne partent pas sur un clic hors
  // panneau, un changement de chapitre ou la fermeture de l'onglet.
  const confirmLeave = () => !dirty || window.confirm(`Abandonner ${dirty} modification(s) non enregistrée(s) ?`);
  const tryClose = () => { if (confirmLeave()) onClose(); };
  const tryNavigate = (target: ChapterId) => { if (confirmLeave()) onNavigate?.(target); };

  const save = async () => {
    setBusy(true); setErr(null); setNotice(null);
    const changes = data.grec.map((g, i) => ({ g, i })).filter(({ i }) => changed(i)).map(({ g, i }) => {
      const a = assign[i];
      if (a.kind === "band") return { ref: g.ref, sources: inRange(a.index) ? [[band[a.index].ch, band[a.index].v]] : [] };
      if (a.kind === "pick") return { ref: g.ref, sources: [[a.ch, a.v]] };
      if (a.kind === "extract") return { ref: g.ref, sources: [[a.ch, a.v, a.from, a.to]] };
      if (a.kind === "orphan") return { ref: g.ref, sources: [] };
      if (a.kind === "maison") return { ref: g.ref, sources: [], maison: a.text };
      if (a.kind === "auto") return { ref: g.ref, sources: g.auto ?? [] };
      return null;
    }).filter(Boolean);
    // try/finally : une réponse en erreur (arb() lève) ne doit pas figer le bouton en
    // « busy » pour toujours. On rend la main et on affiche une erreur lisible.
    try {
      const d = await arb<{ warning?: string }>("/resolve-batch", { method: "POST", body: JSON.stringify({ book, changes }) });
      setNotice(d.warning || null);
      await load();
    } catch (e) {
      setErr(arbErrors(e));
    } finally {
      setBusy(false);
    }
  };
  saveRef.current = () => { if (dirty && !busy) save(); };

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={tryClose} />
      <div className="relative h-full w-full max-w-4xl overflow-y-auto bg-base-100 p-5 shadow-2xl">
        <div className="sticky -top-5 z-10 -mx-5 -mt-5 border-b border-base-200 bg-base-100 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="join">
              <button className="btn btn-sm btn-ghost join-item" disabled={!prevCh || busy} title="Chapitre précédent" onClick={() => prevCh && tryNavigate(prevCh)}><Chevron to="left" /></button>
              <h2 className="join-item px-1 text-lg font-bold">{BOOK[book] ?? book} {ch}</h2>
              <button className="btn btn-sm btn-ghost join-item" disabled={!nextCh || busy} title="Chapitre suivant" onClick={() => nextCh && tryNavigate(nextCh)}><Chevron to="right" /></button>
            </div>
            {(() => { const remaining = data.errorRefs.filter((r) => !valid.has(r)); return remaining.length > 0 ? (
              <button className="btn btn-xs btn-success btn-outline" title="Ne plus signaler ce chapitre comme erreur" disabled={busy}
                onClick={() => setValidated(remaining, true)}>
                ✓ Tout est bon ({remaining.length})
              </button>
            ) : <span className="badge badge-success badge-sm">Chapitre vérifié</span>; })()}
            <div className="ml-auto flex items-center gap-2">
              <button className="btn btn-sm btn-primary" disabled={busy || !dirty} onClick={save} title="Ctrl+S">Enregistrer{dirty ? ` (${dirty})` : ""}</button>
              <button className="btn btn-sm btn-ghost" onClick={tryClose}>Fermer</button>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-base-content/70">
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {range.lo > chBounds.lo || range.hi < chBounds.hi ? null : (
                <span className="join">
                  {hasCh(firstG - 1) && <button className="btn btn-xs join-item" title="Le bon français vient du chapitre précédent" onClick={() => extend(-1)}><Chevron to="left" /> Inclure ch. {firstG - 1}</button>}
                  {hasCh(lastG + 1) && <button className="btn btn-xs join-item" title="Le bon français vient du chapitre suivant" onClick={() => extend(1)}>Inclure ch. {lastG + 1} <Chevron to="right" /></button>}
                </span>
              )}
              {(range.lo < chBounds.lo || range.hi > chBounds.hi) && <span className="badge badge-info badge-sm" title="La bande déborde sur un chapitre voisin">Bande étendue</span>}
              <span>Tout décaler</span>
              <span className="join">
                <button className="btn btn-xs join-item" title="Toute la traduction monte d'un cran" onClick={() => slide(0, 1)}>↑</button>
                <button className="btn btn-xs join-item" title="Toute la traduction descend d'un cran" onClick={() => slide(0, -1)}>↓</button>
              </span>
            </span>
          </div>
        </div>

        {err && <div className="mt-3 space-y-0.5 text-sm text-error">{err.map((e, i) => <p key={i}>{e}</p>)}</div>}
        {notice && <div className="alert alert-info mt-3 text-xs">{notice}</div>}

        <div className="mt-3 grid gap-1.5">
          {data.grec.map((g, i) => {
            const fr = frenchOf(i);
            const isDirty = changed(i);
            return (
              <div key={g.ref} id={`arb-v-${g.ref}`} className={`grid gap-3 rounded-box border p-2.5 sm:grid-cols-2 ${g.ref === focusRef ? "ring-2 ring-secondary/50 " : ""}${isDirty ? "border-primary bg-primary/5" : valid.has(g.ref) ? "border-success/40 bg-success/5" : g.flagged ? "border-warning/50" : "border-base-200"}`}>
                {/* Colonne GAUCHE : grec (fixe, autorité) */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-base-content/70">v.{g.v}</span>
                    <button className={`btn btn-xs ${valid.has(g.ref) ? "btn-success" : "btn-ghost text-success"}`} title="Vérifié, ne plus signaler comme erreur" onClick={() => toggleValid(g.ref)}>{valid.has(g.ref) ? "✓ Vérifié" : "C’est bon"}</button>
                    {g.flagged && !valid.has(g.ref) && <span className="badge badge-warning badge-xs" title="Signalé par les lecteurs">À vérifier</span>}
                    {g.overridden && <span className="badge badge-primary badge-xs">{g.by === "Βιβλίον" ? "Biblion" : g.by || "Réglé"}</span>}
                  </div>
                  <p className="font-greek mt-0.5 leading-snug">{g.greek}</p>
                </div>
                {/* Colonne DROITE : français. Flèches de BLOC toujours visibles (le bloc collé
                    monte/descend dans le vide voisin ; désactivées s'il n'y a pas de place). */}
                <div className="min-w-0 border-t border-base-200 pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs uppercase tracking-wider text-base-content/70">{fr.tag}{fr.tag === "maison" && g.by ? ` · ${g.by === "Βιβλίον" ? "Biblion" : g.by}` : ""}</span>
                    <span className="join ml-auto">
                      <button className="btn btn-ghost btn-xs join-item" title="Monter ce bloc de traduction d'un cran" disabled={!canUp(i)} onClick={() => moveBlock(i, -1)}>↑</button>
                      <button className="btn btn-ghost btn-xs join-item" title="Descendre ce bloc de traduction d'un cran" disabled={!canDown(i)} onClick={() => moveBlock(i, 1)}>↓</button>
                    </span>
                  </div>
                  {extractMode?.i === i && assignedV(i) ? (
                    // Sélecteur d'extrait : les mots du verset Giguet assigné, 1er clic = début, 2e = fin.
                    <div className="mt-0.5 rounded border-l-2 border-accent bg-accent/5 px-2 py-1.5">
                      <div className="flex items-center justify-between text-xs uppercase tracking-wider text-accent">
                        <span>Extrait de {assignedV(i)!.ch}:{assignedV(i)!.v} : {extractMode.start == null ? "cliquez le premier mot" : "cliquez le dernier mot"}</span>
                        <button className="btn btn-ghost btn-xs" onClick={() => setExtractMode(null)}>Annuler</button>
                      </div>
                      <p className="mt-1 text-sm leading-loose">
                        {wordsOf(assignedV(i)!.ch, assignedV(i)!.v).map((w, wi) => (
                          <button key={wi} type="button"
                            className={`mr-1 rounded px-0.5 hover:bg-accent/25 ${extractMode.start != null && wi === extractMode.start ? "bg-accent text-accent-content" : ""}`}
                            onClick={() => {
                              const av = assignedV(i)!;
                              if (extractMode.start == null) setExtractMode({ i, start: wi });
                              else { const [from, to] = extractMode.start <= wi ? [extractMode.start, wi] : [wi, extractMode.start]; setRow(i, { kind: "extract", ch: av.ch, v: av.v, from, to }); setExtractMode(null); }
                            }}>{w}</button>
                        ))}
                      </p>
                    </div>
                  ) : pickMode === i ? (
                    <CherryPick book={book} current={assignedV(i)} defaultCh={firstG} onPick={(pch, pv, ptext) => { setRow(i, { kind: "pick", ch: pch, v: pv, text: ptext }); setPickMode(null); }} onCancel={() => setPickMode(null)} />
                  ) : (
                    <>
                      <p className={`mt-0.5 text-sm leading-relaxed ${!fr.text ? "italic text-base-content/70" : ""}`}>{fr.text || "Sans traduction française"}</p>
                      {fr.tag === "maison" && g.autoText && <p className="mt-1 text-xs leading-relaxed text-base-content/70">Giguet : {g.autoText}</p>}
                    </>
                  )}
                  {extractMode?.i !== i && pickMode !== i && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <MaisonInline current={assign[i].kind === "maison" ? (assign[i] as { text: string }).text : g.french || ""} original={g.autoText} onSet={(t) => setRow(i, { kind: "maison", text: t })} />
                      {g.overridden && assign[i].kind !== "auto" && <button className="btn btn-ghost btn-xs" title="Reprendre le lien automatique vers Giguet" onClick={() => setRow(i, { kind: "auto" })}>Revenir à Giguet</button>}
                      <div className="group relative">
                        <div tabIndex={0} role="button" className="btn btn-ghost btn-xs">Autre lien ▾</div>
                        <ul tabIndex={0} className="invisible absolute right-0 top-full z-20 mt-1 w-64 rounded-box border border-base-300 bg-base-100 p-1 text-xs shadow group-focus-within:visible [&_button]:w-full [&_button]:rounded-md [&_button]:px-3 [&_button]:py-1.5 [&_button]:text-left [&_button:hover]:bg-base-200">
                          <li><button onClick={() => { closeMenus(); setPickMode(i); }}>Choisir un verset Giguet…</button></li>
                          {assignedV(i) && <li><button onClick={() => { closeMenus(); setExtractMode({ i, start: null }); }}>Garder un extrait</button></li>}
                          <li><button onClick={() => { closeMenus(); setRow(i, { kind: "orphan" }); }}>Sans traduction (orphelin)</button></li>
                        </ul>
                      </div>
                      {isDirty && <button className="btn btn-ghost btn-xs" onClick={() => setRow(i, { ...orig[i] })}>Annuler</button>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Logs (activité partagée) ─────────────────────────
type LogEntry = { by: string; at: string; kind: "lien" | "maison" | "validation" | "orphelin"; book: string; ref: string; detail?: string };
const KIND_LABEL: Record<string, string> = { lien: "lien", maison: "maison", validation: "vérifié", orphelin: "orphelin" };
const KIND_CLASS: Record<string, string> = { lien: "badge-primary", maison: "badge-secondary", validation: "badge-success", orphelin: "badge-ghost" };
const who = (by: string) => (by === "Βιβλίον" ? "Biblion" : by);
const when = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? iso : d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); };

export function LogsSection({ onOpen }: { onOpen?: (book: string, ch: ChapterId) => void }) {
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  useEffect(() => { arb<{ entries: LogEntry[] }>("/logs").then((d) => setEntries(d.entries || [])).catch(() => setEntries([])); }, []);
  if (!entries) return <p className="mt-6 text-sm text-base-content/70">Chargement…</p>;
  if (!entries.length) return <p className="mt-6 text-sm text-base-content/70">Aucune activité.</p>;
  return (
    <div className="mt-4">
      <div className="grid gap-1">
        {entries.map((e, i) => {
          const ch = parseChapterId(e.ref.split(":")[0]);
          return (
            <button key={i} type="button" disabled={!onOpen || ch === null}
              onClick={() => ch !== null && onOpen?.(e.book, ch)}
              className="flex flex-wrap items-center gap-2 rounded-box border border-base-300 bg-base-100 px-3 py-2 text-left text-sm enabled:hover:border-primary/40 enabled:cursor-pointer">
              <span className={`badge badge-xs ${KIND_CLASS[e.kind] || "badge-ghost"}`}>{KIND_LABEL[e.kind] || e.kind}</span>
              <span className="font-medium">{who(e.by)}</span>
              <span className="text-base-content/80">{BOOK[e.book] ?? e.book} {e.ref}</span>
              {e.detail && <span className="truncate text-xs text-base-content/70">{e.kind === "maison" ? `« ${e.detail}… »` : `← ${e.detail}`}</span>}
              <span className="ml-auto text-xs text-base-content/70">{when(e.at)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Cherry-pick : choisir N'IMPORTE QUEL verset Giguet du livre. À l'ouverture, on PARCOURT
// le chapitre du choix actuel, centré et surligné sur lui, avec navigation chapitre par
// chapitre — pour retrouver le bon verset sans connaître le texte par cœur. Taper ≥ 2
// lettres bascule en recherche plein texte dans tout le livre.
type Pick = { ch: number; v: number; text: string; linkedTo?: string | null; partial?: boolean };
function CherryPick({ book, current, defaultCh, onPick, onCancel }: { book: string; current: { ch: number; v: number } | null; defaultCh: number; onPick: (ch: number, v: number, text: string) => void; onCancel: () => void }) {
  const [q, setQ] = useState("");
  const [browseCh, setBrowseCh] = useState(current?.ch ?? defaultCh);
  const [browse, setBrowse] = useState<Pick[]>([]);
  const [found, setFound] = useState<Pick[]>([]);
  const searching = q.trim().length >= 2;
  const boxRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLButtonElement>(null);

  // Parcours du chapitre courant (liste complète des versets Giguet, contexte compris).
  useEffect(() => {
    let live = true;
    arb<{ results: Pick[] }>(`/search?book=${book}&ch=${browseCh}`).then((d) => { if (live) setBrowse(d.results || []); }).catch(() => {});
    return () => { live = false; };
  }, [book, browseCh]);

  // Recherche plein texte (tout le livre).
  useEffect(() => {
    if (!searching) { setFound([]); return; }
    const t = setTimeout(async () => { const d = await arb<{ results: Pick[] }>(`/search?book=${book}&q=${encodeURIComponent(q)}`); setFound(d.results || []); }, 250);
    return () => clearTimeout(t);
  }, [q, book, searching]);

  // Centre la liste sur le verset actuel à l'ouverture (scroll interne seulement).
  useEffect(() => {
    if (searching) return;
    const c = boxRef.current, el = curRef.current;
    if (c && el) c.scrollTop = el.offsetTop - c.clientHeight / 2 + el.clientHeight / 2;
  }, [browse, searching]);

  const list = searching ? found : browse;
  return (
    <div className="mt-0.5 rounded border-l-2 border-primary bg-primary/5 px-2 py-1.5">
      <div className="flex items-center gap-1.5">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher dans tout le livre…" className="input input-bordered input-xs min-w-0 flex-1" spellCheck={false} autoComplete="off" />
        <button className="btn btn-ghost btn-xs" onClick={onCancel}>Annuler</button>
      </div>
      {!searching && (
        <div className="mt-1 flex items-center justify-between text-xs uppercase tracking-wider text-base-content/70">
          <button className="btn btn-ghost btn-xs" disabled={browseCh <= 1} onClick={() => setBrowseCh((c) => Math.max(1, c - 1))}><Chevron to="left" /> ch. {browseCh - 1}</button>
          <span>Giguet · chapitre {browseCh}</span>
          <button className="btn btn-ghost btn-xs" onClick={() => setBrowseCh((c) => c + 1)}>ch. {browseCh + 1} <Chevron to="right" /></button>
        </div>
      )}
      <div ref={boxRef} className="relative mt-1 max-h-64 overflow-y-auto">
        {list.map((r) => {
          const isCur = !searching && current != null && r.ch === current.ch && r.v === current.v;
          return (
            <button key={`${r.ch}:${r.v}`} ref={isCur ? curRef : undefined} type="button"
              className={`block w-full rounded px-1.5 py-1 text-left text-sm hover:bg-primary/10 ${isCur ? "bg-primary/15 ring-1 ring-primary/40" : ""}`}
              onClick={() => onPick(r.ch, r.v, r.text)}>
              <span className="verse-num">{r.ch}:{r.v}</span>
              {isCur && <span className="badge badge-primary badge-xs mr-1 align-middle">Actuel</span>}
              {r.linkedTo && <span className="badge badge-ghost badge-xs mr-1 align-middle" title={`Déjà lié au grec ${r.linkedTo}`}>Lié {r.linkedTo}{r.partial ? " (part.)" : ""}</span>}
              {r.text.slice(0, 90)}{r.text.length > 90 ? "…" : ""}
            </button>
          );
        })}
        {searching && found.length === 0 && <p className="px-1.5 py-1 text-xs text-base-content/70">Aucun résultat.</p>}
        {!searching && browse.length === 0 && <p className="px-1.5 py-1 text-xs text-base-content/70">Chapitre vide.</p>}
      </div>
    </div>
  );
}

// Traduction maison inline (texte libre servi tel quel). La zone suit la longueur du
// texte ; Ctrl/Cmd+Entrée valide, Échap annule. La traduction de base reste sous les yeux.
export function MaisonInline({ current, original, originalLabel = "Giguet", onSet }: { current: string; original: string | null; originalLabel?: string; onSet: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(current);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, open]);
  const validate = () => { if (!text.trim()) return; onSet(text.trim()); setOpen(false); };
  if (!open) return <button className="btn btn-ghost btn-xs text-secondary" onClick={() => { setText(current); setOpen(true); }}>Traduire moi-même</button>;
  return (
    <span className="flex w-full flex-col gap-1">
      <textarea ref={area} className="textarea textarea-bordered textarea-sm w-full resize-none text-sm leading-relaxed" rows={3} value={text} autoFocus
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); validate(); }
          if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        }} />
      {original && <span className="text-xs leading-relaxed text-base-content/70">{originalLabel} : {original}</span>}
      <span className="flex items-center gap-1">
        <button className="btn btn-primary btn-xs" disabled={!text.trim()} onClick={validate}>Valider</button>
        <button className="btn btn-ghost btn-xs" onClick={() => setOpen(false)}>Annuler</button>
        <span className="ml-auto text-xs text-base-content/70">Ctrl+Entrée valide · Échap annule</span>
      </span>
    </span>
  );
}
