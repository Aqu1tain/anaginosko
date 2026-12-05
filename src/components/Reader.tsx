"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Text } from "../data/texts";
import { corpusById, parseRef } from "../data/corpus";
import { usePersistentState } from "../hooks/usePersistentState";
import { useInterlinear } from "../hooks/useInterlinear";
import { settingsStore, useAccountSettings } from "../hooks/useAccountSettings";
import {
  DEFAULT_LAYERS,
  GREEK_FONTS,
  LAYER_LABEL,
  PRESETS,
  formatLayers,
  matchesPreset,
  parseLayers,
  type Layer,
  type LayerId,
  type LayerSize,
  type ReaderSettings,
} from "../lib/readerSettings";
import { useAnnotationMaps } from "../hooks/useAnnotationMaps";
import { setLastRead } from "../lib/lastRead";
import { useAuth } from "../hooks/useAuth";
import {
  can,
  deleteAnnotation,
  recordView,
  fetchPronunciations,
  type Annotation,
} from "../lib/api";
import GreekText, { type TranslitMode, type AnnoScope, type AnnoSelection } from "./GreekText";
import { ANAGINOSKO_TRANSLATORS, creditName } from "../data/translators";
import ShareVerse from "./ShareVerse";
import { AdditionLink, CanonBanner } from "./reader/CanonBanner";
import { additionsReadAfter, canonPassage, inCanonPassage, verseLabel } from "../data/canon";
import ReportButton from "./ReportButton";
import ReportEditor, { type ReportTarget } from "./ReportEditor";
import AnnotationEditor, { type AnnotationTarget } from "./AnnotationEditor";
import Tour, { type TourStep } from "./Tour";

const TOUR_STEPS: TourStep[] = [
  {
    title: "Bienvenue sur Anaginosko",
    body: "La Bible en grec, chaque mot analysé.",
  },
  {
    target: ".glyph",
    body: "Touchez un mot pour voir son analyse et son sens.",
  },
  {
    target: 'button[aria-controls="reader-settings"]',
    body: "Réglez ici l’écriture, la prononciation et la traduction.",
  },
  {
    target: 'a[href="/concordance"]',
    body: "Cherchez un mot grec dans toute la Bible.",
  },
];

// Petit « i » après CHAQUE verset : au survol, il révèle son traducteur (Giguet par
// défaut, ou le traducteur maison). Les versets maison ont un « i » un peu plus marqué.
function TranslatorTip({ by }: { by: string }) {
  const maison = ANAGINOSKO_TRANSLATORS.has(by);
  return (
    <span
      className={`tip ml-1 inline-block cursor-help select-none align-middle text-[0.85em] ${maison ? "text-secondary/90" : "text-base-content/70"}`}
      data-tip={`Traduit par ${creditName(by)}`}
    >ⓘ</span>
  );
}

function SlidersIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h10M18 18h2" />
      <circle cx="16" cy="6" r="2" fill="currentColor" stroke="none" />
      <circle cx="8" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="16" cy="18" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Traduction d'un chapitre dont la versification diffère du grec : on affiche le
// texte français en continu, avec ses propres numéros, sans l'apparier au grec.
function FrenchChapterBlock({ french, credit }: { french: Record<string, string>; credit: React.ReactNode }) {
  const keys = Object.keys(french)
    .map(Number)
    .sort((a, b) => a - b);
  return (
    <div className="mt-6 rounded-box bg-base-200 px-4 py-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-base-content/70">
        Traduction
      </div>
      <p className="mt-1 text-xs text-base-content/70">
        Numérotation différente du grec, sans alignement par verset.
      </p>
      <p className="mt-2 leading-relaxed text-base-content/85">
        {keys.map((v) => (
          <span key={v}>
            <span className="verse-num">{v}</span>
            {french[String(v)]}{" "}
          </span>
        ))}
      </p>
      {credit}
    </div>
  );
}

type Sel = { anchorW: number; headW: number; g: number; char: string; scope: AnnoScope };

const SCOPES: { id: AnnoScope; label: string }[] = [
  { id: "char", label: "Caractère" },
  { id: "word", label: "Mot" },
  { id: "phrase", label: "Phrase" },
];

// Groupe de contrôle avec un mini label au-dessus.
function Group({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-base-300/70 pt-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-base-content/70">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

const SIZES: [LayerSize, string, string][] = [
  ["s", "Petite", "text-xs"],
  ["m", "Moyenne", "text-sm"],
  ["l", "Grande", "text-base"],
];

// Ordre et style d'une ligne affichée sous le mot.
function LayerControls({
  layer,
  first,
  last,
  onMove,
  onChange,
}: {
  layer: Layer;
  first: boolean;
  last: boolean;
  onMove: (delta: number) => void;
  onChange: (patch: Partial<Layer>) => void;
}) {
  const button = "grid h-10 w-10 place-items-center rounded-field text-sm transition-colors hover:bg-base-200 disabled:opacity-30 wide:h-8 wide:w-8";
  const pressed = "bg-primary/10 text-primary";
  return (
    <div className="mb-1 flex items-center gap-0.5 pl-3" role="group" aria-label={`Style de la ligne ${LAYER_LABEL[layer.id]}`}>
      <button type="button" onClick={() => onMove(-1)} disabled={first} aria-label="Monter" className={button}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
      <button type="button" onClick={() => onMove(1)} disabled={last} aria-label="Descendre" className={button}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <span className="mx-1 h-5 w-px bg-base-300" aria-hidden="true" />
      {SIZES.map(([size, label, text]) => (
        <button
          key={size}
          type="button"
          onClick={() => onChange({ size })}
          aria-pressed={layer.size === size}
          aria-label={`Taille ${label.toLowerCase()}`}
          className={`${button} ${text} ${layer.size === size ? pressed : ""}`}
        >
          A
        </button>
      ))}
      <span className="mx-1 h-5 w-px bg-base-300" aria-hidden="true" />
      <button type="button" onClick={() => onChange({ bold: !layer.bold })} aria-pressed={layer.bold} aria-label="Gras" className={`${button} font-bold ${layer.bold ? pressed : ""}`}>
        G
      </button>
      <button type="button" onClick={() => onChange({ italic: !layer.italic })} aria-pressed={layer.italic} aria-label="Italique" className={`${button} font-serif italic ${layer.italic ? pressed : ""}`}>
        I
      </button>
    </div>
  );
}

function Toggle({ label, checked, onChange, nested = false }: { label: string; checked: boolean; onChange: (on: boolean) => void; nested?: boolean }) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm wide:min-h-10 ${nested ? "pl-4 text-base-content/80" : ""}`}>
      <span>{label}</span>
      <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

// Choix entre deux ou trois valeurs : une barre discrète, l'option active en relief.
function Choice<T extends string>({
  label,
  hideLabel = false,
  value,
  onChange,
  options,
}: {
  label: string;
  hideLabel?: boolean;
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="py-1">
      {!hideLabel && <div className="mb-1 text-sm">{label}</div>}
      <div className="flex rounded-field bg-base-200 p-0.5" role="group" aria-label={label}>
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={value === id}
            className={`min-h-10 flex-1 rounded-[calc(var(--radius-field)-2px)] px-2 text-sm transition-colors ${value === id ? "bg-base-100 font-medium shadow-sm" : "text-base-content/70 hover:text-base-content"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Reader({ text }: { text: Text }) {
  // Mot à surligner (?w=) lu côté client après hydratation, pour ne pas rendre
  // la page dynamique ni casser le SSG du texte grec.
  const [highlight, setHighlight] = useState<number | null>(null);
  useEffect(() => {
    const w = new URLSearchParams(window.location.search).get("w");
    setHighlight(w ? Number(w) : null);
  }, []);

  // Clés de préférence distinctes par mode, pour que chaque mode garde son réglage.
  // Traduction affichée par défaut, en colonnes si l'écran le permet
  // (effectiveTranslation retombe sur « verses » sur mobile).
  const [manuscript, setManuscript] = usePersistentState<boolean>("anaginosko:manuscript", false, settingsStore);
  const [boldVerbs, setBoldVerbs] = usePersistentState<boolean>("anaginosko:bold-verbs", false, settingsStore);
  const [showGlosses, setShowGlosses] = usePersistentState<boolean>("anaginosko:interlinear", false, settingsStore);
  const [senses, setSenses] = usePersistentState<"first" | "all">("anaginosko:interlinear-senses", "first", settingsStore);
  const [glossArticle, setGlossArticle] = usePersistentState<boolean>("anaginosko:interlinear-article", false, settingsStore);
  const [showAnalysis, setShowAnalysis] = usePersistentState<boolean>("anaginosko:analysis", false, settingsStore);
  const [layerSpec, setLayerSpec] = usePersistentState<string>("anaginosko:layers", DEFAULT_LAYERS, settingsStore);
  const [separators, setSeparators] = usePersistentState<boolean>("anaginosko:separators", false, settingsStore);
  const [font, setFont] = usePersistentState<string>("anaginosko:greek-font", "gentium", settingsStore);
  const [customizing, setCustomizing] = useState(false);
  const layers = useMemo(() => parseLayers(layerSpec), [layerSpec]);
  const [mode, setMode] = usePersistentState<TranslitMode>("anaginosko:translit", "off", settingsStore);
  const [translation, setTranslation] = usePersistentState<"off" | "verses" | "columns">("anaginosko:translation", "columns", settingsStore);
  const [showAnnotations, setShowAnnotations] = usePersistentState<boolean>("anaginosko:annotations", true, settingsStore);
  const [textScale, setTextScale] = usePersistentState<number>("anaginosko:textScale", 1, settingsStore);
  const adjustScale = (d: number) =>
    setTextScale((s) => Math.min(1.6, Math.max(0.8, Math.round((s + d) * 100) / 100)));

  const settings: ReaderSettings = {
    manuscript,
    boldVerbs,
    interlinear: showGlosses,
    senses,
    article: glossArticle,
    analysis: showAnalysis,
    layers: layerSpec,
    separators,
    font,
    translit: mode,
    translation,
    annotations: showAnnotations,
    textScale,
  };
  // Applique un préréglage ou les réglages du compte : seuls les champs fournis changent.
  const applySettings = (next: Partial<ReaderSettings>) => {
    if (next.manuscript !== undefined) setManuscript(next.manuscript);
    if (next.boldVerbs !== undefined) setBoldVerbs(next.boldVerbs);
    if (next.interlinear !== undefined) setShowGlosses(next.interlinear);
    if (next.senses !== undefined) setSenses(next.senses);
    if (next.article !== undefined) setGlossArticle(next.article);
    if (next.analysis !== undefined) setShowAnalysis(next.analysis);
    if (next.layers !== undefined) setLayerSpec(next.layers);
    if (next.separators !== undefined) setSeparators(next.separators);
    if (next.font !== undefined) setFont(next.font);
    if (next.translit !== undefined) setMode(next.translit);
    if (next.translation !== undefined) setTranslation(next.translation);
    if (next.annotations !== undefined) setShowAnnotations(next.annotations);
    if (next.textScale !== undefined) setTextScale(next.textScale);
  };
  useAccountSettings(settings, applySettings);

  const layerOn: Record<LayerId, boolean> = { translit: mode !== "off", gloss: showGlosses, analysis: showAnalysis };
  const toggleLayer = (id: LayerId, on: boolean) => {
    if (id === "gloss") setShowGlosses(on);
    else if (id === "analysis") setShowAnalysis(on);
    else setMode(!on ? "off" : text.translitErasmien || text.mots?.[0]?.erasmien ? "erasmien" : "restituee");
  };
  const updateLayers = (next: Layer[]) => setLayerSpec(formatLayers(next));
  const moveLayer = (index: number, delta: number) => {
    const next = [...layers];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    updateLayers(next);
  };

  // Panneau de réglages d'affichage, replié par défaut (US-1).
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSettingsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen]);

  // Tutoriel guidé, montré une seule fois (US-2).
  const [tipSeen, setTipSeen] = usePersistentState<boolean>("anaginosko:tour:v1", false);

  // Les colonnes côte à côte n'ont de sens qu'à partir de 640px ; en dessous on
  // n'offre pas l'option (elle serait identique à « Versets »). Départ à true
  // pour coller au rendu serveur, puis ajusté après montage (US-6).
  const [colsAvailable, setColsAvailable] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 40rem)");
    const update = () => setColsAvailable(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { user, ready } = useAuth();
  const pathname = usePathname();
  const canAnnotate = can(user, "annotations");
  const [annotateMode, setAnnotateMode] = useState(false);
  const [sel, setSel] = useState<Sel | null>(null);
  const [editTarget, setEditTarget] = useState<AnnotationTarget | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Annotation | null>(null);
  // Overrides de prononciation (par forme) -> translittération affichée dans
  // l'interlinéaire, cohérente avec la fiche du mot.
  const [pronOverrides, setPronOverrides] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    fetchPronunciations()
      .then((rows) => {
        const m = new Map<string, string>();
        for (const o of rows) if (o.translit) m.set(`${o.grec}:${o.system}`, o.translit);
        setPronOverrides(m);
      })
      .catch(() => {});
  }, []);

  const ref = text.id;
  const mots = text.mots;
  const motGrec = (w: number) => mots?.[Math.floor(w / 2)]?.grec ?? "";

  const { maps, displayById, reload } = useAnnotationMaps(ref, mots, showAnnotations);

  useEffect(() => {
    recordView(ref);
  }, [ref]);

  // « Dernier texte lu » : enregistré seulement si l'on reste sur le texte un
  // court instant. Ainsi, traverser des chapitres en spammant Retour pour
  // rentrer à l'accueil n'écrase pas le dernier chapitre réellement lu (le
  // chapitre traversé est démonté avant l'échéance).
  useEffect(() => {
    const t = setTimeout(() => {
      setLastRead({
        href: window.location.pathname,
        label: document.title.replace(/\s*·\s*Anaginosko$/, "") || text.reference,
      });
    }, 1500);
    return () => clearTimeout(t);
  }, [ref, text.reference]);

  // Quitter le mode annotation efface la sélection en cours.
  useEffect(() => {
    if (!annotateMode) setSel(null);
  }, [annotateMode]);

  const canManage = (a: Annotation) =>
    can(user, "moderate") || (!!user && a.userId != null && a.userId === user.id);

  const onSelectLetter = (w: number, g: number, cluster: string) => {
    setSel((prev) => {
      if (!prev) return { anchorW: w, headW: w, g, char: cluster, scope: "word" };
      if (prev.scope === "phrase") return { ...prev, headW: w };
      return { anchorW: w, headW: w, g, char: cluster, scope: prev.scope };
    });
  };

  const setScope = (scope: AnnoScope) =>
    setSel((prev) => (prev ? { ...prev, scope, headW: scope === "phrase" ? prev.headW : prev.anchorW } : prev));

  const selection: AnnoSelection = sel
    ? { from: sel.anchorW, to: sel.headW, g: sel.g, scope: sel.scope }
    : null;

  const openEditorFromSelection = () => {
    if (!sel) return;
    const from = Math.min(sel.anchorW, sel.headW);
    const to = Math.max(sel.anchorW, sel.headW);
    let grec: string, wordIndex: number, endWordIndex: number | null, graphemeIndex: number | null, scopeLabel: string;
    if (sel.scope === "char") {
      grec = sel.char || motGrec(sel.anchorW);
      wordIndex = sel.anchorW;
      endWordIndex = null;
      graphemeIndex = sel.g;
      scopeLabel = "caractère";
    } else if (sel.scope === "word") {
      grec = motGrec(sel.anchorW);
      wordIndex = sel.anchorW;
      endWordIndex = null;
      graphemeIndex = null;
      scopeLabel = "mot";
    } else {
      const parts: string[] = [];
      for (let w = from; w <= to; w += 2) parts.push(motGrec(w));
      grec = parts.join(" ");
      wordIndex = from;
      endWordIndex = to;
      graphemeIndex = null;
      scopeLabel = "phrase";
    }
    setEditTarget({
      ref,
      verse: text.mots?.[Math.floor(wordIndex / 2)]?.verse ?? null,
      wordIndex,
      endWordIndex,
      graphemeIndex,
      grec,
      scopeLabel,
    });
  };

  const openEditorForExisting = (a: Annotation) => {
    // Mot affiché dans CE texte (remappé si annotation liée), pour le grec.
    const disp = displayById.get(a.id);
    const from = disp?.w ?? a.wordIndex ?? 0;
    const to = disp?.end ?? from;
    const parts: string[] = [];
    for (let w = from; w <= to; w += 2) parts.push(motGrec(w));
    const scopeLabel = a.graphemeIndex != null ? "caractère" : a.endWordIndex != null ? "phrase" : "mot";
    // ref/wordIndex d'ORIGINE pour la mise à jour : ne déplace pas l'annotation.
    setEditTarget({
      ref: a.ref,
      verse: a.verse,
      wordIndex: a.wordIndex ?? 0,
      endWordIndex: a.endWordIndex,
      graphemeIndex: a.graphemeIndex,
      grec: parts.join(" ") || motGrec(from),
      scopeLabel,
      existing: a,
    });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteAnnotation(pendingDelete.id);
    } catch {
      /* ignore */
    }
    setPendingDelete(null);
    reload();
  };

  const hasErasmien = !!text.translitErasmien || !!text.mots?.[0]?.erasmien;
  const hasRestituee = !!text.translitRestituee || !!text.mots?.[0]?.restituee;
  const french = text.francais;
  const hasFrench = !!french && Object.keys(french).length > 0;

  const parsedRef = useMemo(() => parseRef(text.id), [text.id]);
  const corpus = parsedRef ? corpusById(parsedRef.corpus) : null;
  const isLxx = corpus?.id === "lxx";
  const glossFor = useInterlinear(corpus?.dataPrefix, showGlosses, { senses, article: glossArticle });
  const greekVerses = useMemo(
    () =>
      [...new Set((text.mots ?? []).map((m) => m.verse).filter((v): v is number => v != null))].sort(
        (a, b) => a - b,
      ),
    [text.mots],
  );
  // « Traduit par : <traducteur de base>[, <traducteurs maison distincts>] » : le
  // traducteur de base (Giguet pour la LXX, Crampon pour le NT) plus, le cas échéant,
  // qui a traduit maison des versets de CE chapitre. Détail par verset via le « i ».
  const baseTranslator = isLxx ? "Pierre Giguet" : "Sainte Bible néo-Crampon Libre";
  const maisonNames = useMemo(
    () => (text.maison ? [...new Set(Object.values(text.maison))].map(creditName) : []),
    [text.maison],
  );
  // Le traducteur de base n’est crédité que s’il traduit AU MOINS un verset RÉELLEMENT
  // AFFICHÉ : on regarde les versets grecs (pas les lignes Giguet orphelines, présentes
  // dans le fr.json mais masquées au lecteur). Chapitre entièrement retraduit (NT comme
  // LXX) => traducteur de base non crédité.
  const hasBase = useMemo(
    () => greekVerses.some((v) => french != null && v in french && !text.maison?.[v]),
    [greekVerses, french, text.maison],
  );
  const who = [...(hasBase ? [baseTranslator] : []), ...maisonNames].join(", ");
  const provenance = !hasBase
    ? ""
    : isLxx
      ? " · transcription Wikisource adaptée, CC BY-SA 4.0"
      : " · © 2022 Fraternité de Tibériade, CC BY-SA 4.0";
  const translatedBy = `Traduit par : ${who}${provenance}.`;
  // Pied de traduction : le crédit, et pour un traducteur l'accès direct à l'atelier
  // du chapitre lu, aligné sur la colonne de lecture.
  const creditRow = (
    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-base-content/80">
      <p>{translatedBy}</p>
      {can(user, "arbitrage") && parsedRef && (
        <a
          href={`/admin/arbitrage?corpus=${parsedRef.corpus}&book=${parsedRef.book}&ch=${parsedRef.chapter}`}
          className="link shrink-0 text-base-content/80 underline-offset-2"
        >
          Traduire dans l’atelier
        </a>
      )}
    </div>
  );

  // Lien profond d’un verset : ancré à droite de la zone, révélé au survol (cf. classes
  // de CopyVerseLink), sur un fond opaque pour ne jamais chevaucher le texte. Masqué en
  // scriptio continua (le manuscrit continu n’a pas de découpe par verset).
  // Desktop : dans la marge à gauche de la colonne, révélé au survol, jamais sur le texte.
  // Cible de signalement au niveau d'un verset : erreur de traduction/texte ou
  // demande d'ajout de note. Ouvert à tous les visiteurs.
  const verseReportTarget = (v: number): ReportTarget => ({
    ref,
    verse: v,
    wordIndex: null,
    endWordIndex: null,
    graphemeIndex: null,
    annotationId: null,
    scopeLabel: "verset",
    categories: ["traduction", "texte", "demande_note"],
  });
  const copyLink = (v: number) =>
    manuscript ? null : (
      <div className="absolute right-full top-3 z-10 mr-1 hidden flex-col items-center wide:flex">
        {parsedRef && <ShareVerse corpus={parsedRef.corpus} book={parsedRef.book} chapter={parsedRef.chapter} v={v} />}
        <ReportButton target={verseReportTarget(v)} />
      </div>
    );
  // Mobile : pas de survol ni de marge — un bouton discret mais toujours visible, à la fin
  // du verset, donc atteignable au doigt. Masqué sur desktop (la marge prend le relais).
  const copyLinkInline = (v: number) =>
    manuscript ? null : (
      <span className="ml-1.5 inline-flex align-middle wide:hidden">
        {parsedRef && <ShareVerse corpus={parsedRef.corpus} book={parsedRef.book} chapter={parsedRef.chapter} v={v} />}
        <ReportButton target={verseReportTarget(v)} />
      </span>
    );

  // Matière deutérocanonique du chapitre : bandeau, numéros de Rahlfs dans les
  // additions d'Esther, et renvoi vers l'addition qui se lit après un verset.
  const book = parsedRef?.book ?? "";
  const chapter = parsedRef?.chapter ?? 0;
  const passage = useMemo(() => (isLxx ? canonPassage(book, chapter) : null), [isLxx, book, chapter]);
  const readAfter = useMemo(() => (isLxx ? additionsReadAfter(book, chapter) : new Map()), [isLxx, book, chapter]);
  const labelOf = useCallback((v: number) => verseLabel(book, chapter, v), [book, chapter]);
  const additionAfter = (v: number) => (readAfter.has(v) ? <AdditionLink addition={readAfter.get(v)!} /> : null);
  const chapterLead = (
    <>
      {passage && passage.from == null && <CanonBanner passage={passage} />}
      {additionAfter(0)}
    </>
  );
  const verseRow = (v: number, className: string, children: React.ReactNode) => (
    <Fragment key={v}>
      {passage?.from === v && <CanonBanner passage={passage} />}
      <div
        id={`v${v}`}
        className={`group relative scroll-mt-20 border-b border-base-300/70 ${className}${inCanonPassage(passage, v) ? " canon-range" : ""}`}
      >
        {copyLink(v)}
        {children}
      </div>
      {additionAfter(v)}
    </Fragment>
  );

  // La traduction n'est appariée verset par verset que si ses clés recouvrent
  // exactement celles du grec. Pour le NT (Crampon), les écarts sont purement
  // additifs (versets du TR omis par SBLGNT) : apparier par numéro reste juste,
  // on garde donc le rendu historique. Pour la LXX, Giguet (1872) suit une
  // versification renumérotée (ex. Is 8,23 = Is 9,1) : quand les ensembles
  // diffèrent, apparier par numéro ment sur l'alignement → bloc continu.
  const exactlyAligned = useMemo(() => {
    if (!hasFrench) return false;
    const fr = new Set(Object.keys(french!).map(Number));
    return greekVerses.length === fr.size && greekVerses.every((v) => fr.has(v));
  }, [hasFrench, french, greekVerses]);
  // Décision d'affichage : le manifeste `_align` (précalculé par realign-lxx-french)
  // fait foi ; sans manifeste, on retombe sur l'heuristique (LXX + ensembles de
  // versets non identiques).
  const useFrenchBlock =
    hasFrench && (text.frenchBlock ?? (isLxx && !exactlyAligned));
  // Ossature des versets : union grec ∪ français, pour ne perdre aucun verset
  // d'aucun côté (versets-seulement-grec ou versets-seulement-français du NT).
  const verses = useMemo(() => {
    if (useFrenchBlock || !hasFrench) return greekVerses;
    // LXX : on n'affiche QUE les versets grecs et leur français lié. Un verset Giguet
    // non lié (versification surnuméraire) ne remonte PAS comme ligne française orpheline :
    // hors du grec et de son verset associé, on ne garde rien.
    if (isLxx) return greekVerses;
    // NT : union grec ∪ français, pour garder les versets que SBLGNT omet (écart additif).
    const union = new Set(greekVerses);
    for (const k of Object.keys(french!)) union.add(Number(k));
    return [...union].sort((a, b) => a - b);
  }, [useFrenchBlock, hasFrench, greekVerses, french, isLxx]);

  // Sur mobile, « colonnes » retombe sur « versets » (même rendu) et n'est pas
  // proposé dans les contrôles.
  const effectiveTranslation =
    !colsAvailable && translation === "columns" ? "verses" : translation;
  const transMode = hasFrench ? effectiveTranslation : "off";

  // Signale au conteneur de page (.reading-page) si on est en mode colonnes, pour
  // que le fil d'Ariane et la nav, rendus hors du lecteur, s'élargissent avec lui.
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const page = rootRef.current?.closest<HTMLElement>(".reading-page");
    if (!page) return;
    page.dataset.cols = String(transMode === "columns");
    return () => {
      page.dataset.cols = "false";
    };
  }, [transMode]);

  const greekProps = {
    boldVerbs,
    glossFor,
    showAnalysis,
    layers,
    separators,
    font: font === "gentium" ? undefined : font,
    spanWords: maps?.spanWords,
    charSpots: maps?.charSpots,
    markers: maps?.markers,
    annotateMode,
    selection,
    onSelectLetter,
    canManage,
    onEditAnnotation: openEditorForExisting,
    onDeleteAnnotation: (a: Annotation) => setPendingDelete(a),
    onReportAnnotation: (a: Annotation) =>
      setReportTarget({
        ref: a.ref,
        verse: a.verse,
        wordIndex: a.wordIndex,
        endWordIndex: a.endWordIndex,
        graphemeIndex: a.graphemeIndex,
        annotationId: a.id,
        scopeLabel: "commentaire",
        categories: ["commentaire"],
      }),
    pronOverrides,
  };

  const selGrec = sel
    ? sel.scope === "char"
      ? sel.char
      : sel.scope === "word"
        ? motGrec(sel.anchorW)
        : (() => {
            const from = Math.min(sel.anchorW, sel.headW);
            const to = Math.max(sel.anchorW, sel.headW);
            const parts: string[] = [];
            for (let w = from; w <= to; w += 2) parts.push(motGrec(w));
            return parts.join(" ");
          })()
    : "";
  const phraseNeedsEnd = sel?.scope === "phrase" && sel.anchorW === sel.headW;

  return (
    <article ref={rootRef}>
      {!settingsOpen && !annotateMode && (
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={settingsOpen}
          aria-controls="reader-settings"
          className="btn btn-sm fixed right-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 gap-1.5 rounded-full border-base-300 bg-base-100/95 shadow-md backdrop-blur-md wide:top-[calc(5rem+var(--banner-h,0px))] wide:right-[calc(1rem+var(--study-panel-w))] wide:transition-[right] wide:bottom-auto"
        >
          <SlidersIcon />
          <span className="font-medium">Affichage</span>
        </button>
      )}

      <div
        id="reader-settings"
        role="dialog"
        aria-modal="true"
        aria-label="Réglages d’affichage"
        className={`fixed inset-0 z-50 ${settingsOpen ? "" : "hidden"}`}
      >
        <div
          className="absolute inset-0 bg-black/40 wide:bg-transparent"
          onClick={() => setSettingsOpen(false)}
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-base-300 bg-base-100 p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl wide:inset-x-auto wide:top-[calc(5rem+var(--banner-h,0px))] wide:right-[calc(1rem+var(--study-panel-w))] wide:transition-[right] wide:bottom-auto wide:max-h-[calc(100dvh-7rem-var(--banner-h,0px))] wide:w-80 wide:rounded-2xl wide:border wide:border-base-300 wide:p-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Affichage</h2>
            <button
              onClick={() => setSettingsOpen(false)}
              aria-label="Fermer"
              className="btn btn-ghost btn-sm btn-circle"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="@container flex flex-col gap-3">
            {ready && !user && (
              <Link
                href={`/login?next=${encodeURIComponent(pathname)}`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-field bg-base-200 px-3 text-sm font-medium hover:bg-base-300 wide:min-h-10"
              >
                Créer un compte pour garder ces réglages
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            )}
            <div className="grid grid-cols-2 gap-1.5 @xs:grid-cols-4" role="group" aria-label="Préréglages">
              {PRESETS.map((preset) => {
                const active = matchesPreset(settings, preset);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applySettings(preset.settings)}
                    aria-pressed={active}
                    title={preset.hint}
                    className={`min-h-11 rounded-field border px-2 text-sm font-medium transition-colors wide:min-h-10 @xs:px-1 @xs:text-[0.8125rem] ${active ? "border-primary bg-primary/10 text-primary" : "border-base-300 hover:bg-base-200"}`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <Group
              title="Sous chaque mot"
              action={
                <button
                  type="button"
                  onClick={() => setCustomizing((on) => !on)}
                  aria-pressed={customizing}
                  className="-my-2 inline-flex min-h-11 items-center px-1 text-xs font-medium text-primary wide:min-h-8"
                >
                  {customizing ? "Terminer" : "Personnaliser"}
                </button>
              }
            >
              {layers.map((layer, index) => {
                if (layer.id === "translit" && !hasErasmien && !hasRestituee) return null;
                return (
                  <div key={layer.id}>
                    <Toggle label={LAYER_LABEL[layer.id]} checked={layerOn[layer.id]} onChange={(on) => toggleLayer(layer.id, on)} />
                    {customizing && (
                      <LayerControls
                        layer={layer}
                        first={index === 0}
                        last={index === layers.length - 1}
                        onMove={(delta) => moveLayer(index, delta)}
                        onChange={(patch) => updateLayers(layers.map((l) => (l.id === layer.id ? { ...l, ...patch } : l)))}
                      />
                    )}
                    {!customizing && layer.id === "gloss" && showGlosses && (
                      <>
                        <Toggle label="Tous les sens" checked={senses === "all"} onChange={(on) => setSenses(on ? "all" : "first")} nested />
                        <Toggle label="Article glosé" checked={glossArticle} onChange={setGlossArticle} nested />
                      </>
                    )}
                    {!customizing && layer.id === "translit" && mode !== "off" && hasErasmien && hasRestituee && (
                      <Choice
                        label="Système de prononciation"
                        hideLabel
                        value={mode}
                        onChange={setMode}
                        options={[
                          ["erasmien", "Érasmien"],
                          ["restituee", "Restituée"],
                        ]}
                      />
                    )}
                  </div>
                );
              })}
              <Toggle label="Séparateurs entre les mots" checked={separators} onChange={setSeparators} />
            </Group>

            {hasFrench && (
              <Group title="Traduction">
                <Choice
                  label="Traduction"
                  hideLabel
                  value={effectiveTranslation}
                  onChange={setTranslation}
                  options={[
                    ["off", "Aucune"],
                    ["verses", "Versets"],
                    ...(colsAvailable ? ([["columns", "Colonnes"]] as ["columns", string][]) : []),
                  ]}
                />
              </Group>
            )}

            <Group title="Texte">
              <div className="grid grid-cols-4 gap-1.5 py-1" role="group" aria-label="Police du grec">
                {GREEK_FONTS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFont(option.id)}
                    aria-pressed={font === option.id}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-field border px-1 transition-colors ${font === option.id ? "border-primary bg-primary/10 text-primary" : "border-base-300 hover:bg-base-200"}`}
                  >
                    <span lang="grc" data-greek-font={option.id} className="font-greek text-xl leading-none">
                      αω
                    </span>
                    <span className="mt-1 max-w-full truncate text-[0.6875rem]">{option.label}</span>
                  </button>
                ))}
              </div>
              <Toggle label="Écriture manuscrite" checked={manuscript} onChange={setManuscript} />
              <Toggle label="Verbes en gras" checked={boldVerbs} onChange={setBoldVerbs} />
              <div className="flex min-h-11 items-center justify-between gap-3 text-sm wide:min-h-10">
                <span>Taille</span>
                <div className="flex items-center gap-1" role="group" aria-label="Taille du texte">
                  <button
                    type="button"
                    onClick={() => adjustScale(-0.1)}
                    disabled={textScale <= 0.8}
                    aria-label="Réduire le texte"
                    className="btn btn-ghost btn-sm btn-square h-11 w-11 text-xs font-semibold wide:h-8 wide:w-8"
                  >
                    A
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextScale(1)}
                    aria-label="Taille par défaut"
                    className="btn btn-ghost btn-sm h-11 w-14 px-0 text-xs tabular-nums wide:h-8"
                  >
                    {Math.round(textScale * 100)} %
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustScale(0.1)}
                    disabled={textScale >= 1.6}
                    aria-label="Agrandir le texte"
                    className="btn btn-ghost btn-sm btn-square h-11 w-11 text-lg font-semibold wide:h-8 wide:w-8"
                  >
                    A
                  </button>
                </div>
              </div>
            </Group>

            <Group title="Annotations">
              <Toggle label="Afficher les annotations" checked={showAnnotations} onChange={setShowAnnotations} />
              {canAnnotate && (
                <button
                  type="button"
                  onClick={() => setAnnotateMode((v) => !v)}
                  aria-pressed={annotateMode}
                  className={`btn btn-sm mt-1 h-11 w-full wide:h-8 ${annotateMode ? "btn-accent" : "btn-outline border-base-300"}`}
                >
                  {annotateMode ? "Quitter l’annotation" : "Annoter"}
                </button>
              )}
            </Group>

            <button
              type="button"
              onClick={() => {
                setTipSeen(false);
                setSettingsOpen(false);
              }}
              className="inline-flex min-h-11 items-center self-start text-xs font-medium text-base-content/80 underline-offset-2 hover:underline wide:min-h-8"
            >
              Revoir le tutoriel
            </button>
          </div>
        </div>
      </div>

      {transMode === "off" ? (
        <div className="mt-5 mx-auto max-w-2xl">
          {chapterLead}
          {manuscript ? (
            // Scriptio continua : tout le grec en continu, sans découpe ni lien de verset.
            <GreekText text={text} size="lg" scale={textScale} translit={mode} manuscript={manuscript} highlightWord={highlight} {...greekProps} />
          ) : (
            verses.map((v) =>
              verseRow(
                v,
                "py-4 first:pt-0 last:border-0",
                <>
                  <GreekText text={text} size="lg" scale={textScale} translit={mode} manuscript={manuscript} verseOnly={v} verseLabel={labelOf} highlightWord={highlight} {...greekProps} />
                  {copyLinkInline(v)}
                </>,
              ),
            )
          )}
        </div>
      ) : useFrenchBlock ? (
        // Versification divergente : on rend le grec verset par verset (texte
        // primaire, complet) puis la traduction en bloc continu, sans apparier.
        <div className="mt-5 mx-auto max-w-2xl">
          {chapterLead}
          {verses.map((v) =>
            verseRow(
              v,
              "py-4 first:pt-0 last:border-0",
              <>
                <GreekText
                  text={text}
                  size="lg"
                  scale={textScale}
                  translit={mode}
                  manuscript={manuscript}
                  verseOnly={v}
                  verseLabel={labelOf}
                  highlightWord={highlight}
                  {...greekProps}
                />
                {copyLinkInline(v)}
              </>,
            ),
          )}
          <FrenchChapterBlock french={french!} credit={creditRow} />
        </div>
      ) : transMode === "verses" ? (
        <div className="mt-5 mx-auto max-w-2xl">
          {chapterLead}
          {verses.map((v) =>
            verseRow(
              v,
              "py-4 first:pt-0 last:border-0",
              <>
                <GreekText
                  text={text}
                  size="lg"
                  scale={textScale}
                  translit={mode}
                  manuscript={manuscript}
                  verseOnly={v}
                  verseLabel={labelOf}
                  highlightWord={highlight}
                  {...greekProps}
                />
                {v in french! && (
                  <p className="mt-2 leading-relaxed text-base-content/85">
                    <span className="verse-num">{labelOf(v)}</span>
                    {french![v]}
                    <TranslatorTip by={text.maison?.[v] ?? baseTranslator} />
                    {copyLinkInline(v)}
                  </p>
                )}
              </>,
            ),
          )}
          {creditRow}
        </div>
      ) : (
        // Côte à côte : grec | français, alignés par verset. Sous 640px, dégrade
        // en colonne unique empilée (interligne) pour rester lisible (US-6). Sur
        // desktop, profite de la largeur (les deux colonnes respirent).
        <div className="mt-5 mx-auto wide:max-w-5xl">
          {chapterLead}
          {verses.map((v) =>
            verseRow(
              v,
              "trans-row py-3",
              <>
                <div className="trans-grec">
                  <GreekText
                    text={text}
                    size="lg"
                    scale={textScale}
                    translit={mode}
                    manuscript={manuscript}
                    verseOnly={v}
                    verseLabel={labelOf}
                    highlightWord={highlight}
                    {...greekProps}
                  />
                </div>
                <div className="trans-fr leading-relaxed text-base-content/85">
                  {v in french! && (
                    <>
                      <span className="verse-num">{labelOf(v)}</span>
                      {french![v]}
                      <TranslatorTip by={text.maison?.[v] ?? baseTranslator} />
                      {copyLinkInline(v)}
                    </>
                  )}
                </div>
              </>,
            ),
          )}
          {creditRow}
        </div>
      )}

      <Tour
        active={!tipSeen && !settingsOpen && !annotateMode}
        steps={TOUR_STEPS}
        onDone={() => setTipSeen(true)}
      />

      {annotateMode && (
        <div className="fixed inset-x-0 bottom-[calc(4.2rem+env(safe-area-inset-bottom))] z-40 px-3 wide:bottom-6 wide:left-auto wide:right-[calc(1rem+var(--study-panel-w))] wide:transition-[right] wide:px-0">
          <div className="mx-auto max-w-md rounded-2xl border border-base-300 bg-base-100/95 p-3 shadow-2xl backdrop-blur-md wide:w-80">
            {sel ? (
              <>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="truncate font-greek text-lg text-primary">{selGrec}</span>
                  <button onClick={() => setSel(null)} className="btn btn-ghost btn-xs shrink-0">
                    Effacer
                  </button>
                </div>
                <div className="join w-full">
                  {SCOPES.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setScope(s.id)}
                      aria-pressed={sel.scope === s.id}
                      className={`btn join-item btn-sm flex-1 ${sel.scope === s.id ? "btn-primary" : "btn-outline border-base-300"}`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={openEditorFromSelection}
                  disabled={phraseNeedsEnd}
                  className="btn btn-accent btn-sm mt-2 w-full"
                >
                  {phraseNeedsEnd ? "Touchez le dernier mot…" : "Annoter"}
                </button>
              </>
            ) : (
              <p className="text-center text-sm text-base-content/80">
                Touchez le mot à annoter.
              </p>
            )}
          </div>
        </div>
      )}

      {editTarget && (
        <AnnotationEditor
          target={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            setSel(null);
            reload();
          }}
        />
      )}

      {reportTarget && (
        <ReportEditor target={reportTarget} onClose={() => setReportTarget(null)} />
      )}

      {pendingDelete &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={() => setPendingDelete(null)} aria-hidden="true" />
            <div role="dialog" aria-label="Confirmer la suppression" className="relative w-full max-w-xs rounded-2xl border border-base-300 bg-base-100 p-5 shadow-2xl">
              <p className="text-sm">Supprimer cette annotation&nbsp;?</p>
              <p className="mt-1 line-clamp-3 text-xs text-base-content/80">{pendingDelete.body}</p>
              <div className="mt-4 flex justify-end gap-2">
                <button onClick={() => setPendingDelete(null)} className="btn btn-ghost btn-sm">
                  Annuler
                </button>
                <button onClick={confirmDelete} className="btn btn-error btn-sm">
                  Supprimer
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </article>
  );
}
