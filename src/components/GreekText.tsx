"use client";

import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
import type { Text } from "../data/texts";
import { tokenizeText } from "../lib/tokenize";
import { isClickable, type GraphemeInfo } from "../lib/greek";
import { useSheet } from "./SheetContext";
import type { Annotation } from "../lib/api";
import AnnotationMarker from "./AnnotationMarker";
import Translit from "./Translit";
import type { GlossLookup } from "../hooks/useInterlinear";
import { caseOf, shortAnalysis } from "../lib/interlinear";
import { DEFAULT_LAYERS, parseLayers, type Layer, type LayerId } from "../lib/readerSettings";

const BASE_LAYERS = parseLayers(DEFAULT_LAYERS);
const LAYER_SIZE = { s: "text-[0.4em]", m: "text-[0.5em]", l: "text-[0.6em]" };
const LAYER_TONE: Record<LayerId, string> = { translit: "text-base-content/80", gloss: "text-base-content/75", analysis: "text-base-content/60" };

export type TranslitMode = "off" | "erasmien" | "restituee";
export type AnnoScope = "char" | "word" | "phrase";
export type AnnoSelection = { from: number; to: number; g: number; scope: AnnoScope } | null;

function GreekText({
  text,
  size,
  scale = 1,
  translit = "off",
  manuscript = false,
  boldVerbs = false,
  glossFor,
  showAnalysis = false,
  layers = BASE_LAYERS,
  separators = false,
  font,
  verseOnly = null,
  verseLabel,
  highlightWord = null,
  spanWords,
  charSpots,
  markers,
  annotateMode = false,
  selection = null,
  onSelectLetter,
  canManage,
  onEditAnnotation,
  onDeleteAnnotation,
  onReportAnnotation,
  pronOverrides,
}: {
  text: Text;
  size: "lg" | "md";
  /** Multiplicateur de taille du texte grec (contrôle lecteur). */
  scale?: number;
  translit?: TranslitMode;
  manuscript?: boolean;
  /** Verbes en gras, pour repérer la structure de la phrase. */
  boldVerbs?: boolean;
  /** Glose française affichée sous chaque mot (interlinéaire). */
  glossFor?: GlossLookup;
  /** Analyse grammaticale abrégée sous chaque mot. */
  showAnalysis?: boolean;
  /** Ordre et style des lignes affichées sous le mot. */
  layers?: Layer[];
  /** Filet entre les mots, pour voir ce qui se rapporte à quoi. */
  separators?: boolean;
  /** Police du grec. */
  font?: string;
  /** Ne rendre que les mots de ce verset (mode étude). */
  verseOnly?: number | null;
  /** Numéro affiché d'un verset quand il diffère du numéro interne (additions d'Esther). */
  verseLabel?: (v: number) => string;
  /** Index de jeton à surligner temporairement (suivi de concordance). */
  highlightWord?: number | null;
  /** Mots couverts par une annotation mot/phrase -> soulignement du mot. */
  spanWords?: Map<number, Annotation[]>;
  /** Caractères annotés, clé `${w}:${g}` -> soulignement de la lettre. */
  charSpots?: Map<string, Annotation[]>;
  /** Pastille ⓘ à poser après ce mot (fin de groupe / mot / caractère). */
  markers?: Map<number, Annotation[]>;
  /** Mode philologue : un clic sélectionne une lettre/un mot. */
  annotateMode?: boolean;
  selection?: AnnoSelection;
  onSelectLetter?: (wordIndex: number, graphemeIndex: number, cluster: string) => void;
  canManage?: (a: Annotation) => boolean;
  onEditAnnotation?: (a: Annotation) => void;
  onDeleteAnnotation?: (a: Annotation) => void;
  onReportAnnotation?: (a: Annotation) => void;
  /** Translittérations overridées, clé `${grec}:${system}` -> translit affichée. */
  pronOverrides?: Map<string, string>;
}) {
  const { active, clickLetter } = useSheet();
  const containerRef = useRef<HTMLDivElement>(null);
  const [flashW, setFlashW] = useState<number | null>(null);
  const tokens = useMemo(() => tokenizeText(text), [text]);
  // Interlinéaire = prononciation ou glose sous chaque mot (moderne ET manuscrit).
  const interlinear = translit !== "off" || !!glossFor || showAnalysis;
  const shownLayers = layers.filter((layer) =>
    layer.id === "translit" ? translit !== "off" : layer.id === "gloss" ? !!glossFor : showAnalysis,
  );

  // Mots avec leur index de jeton d'origine (stable pour data-w / activate).
  const words = useMemo(() => {
    const arr: Array<[number, (typeof tokens)[number] & { type: "word" }]> = [];
    tokens.forEach((t, i) => {
      if (t.type === "word") arr.push([i, t as never]);
    });
    return arr;
  }, [tokens]);

  const shown = verseOnly == null ? words : words.filter(([, t]) => t.word.verse === verseOnly);

  const firstKey = useMemo(() => {
    for (const [w, t] of shown) {
      const g = t.word.graphemes.findIndex(isClickable);
      if (g >= 0) return `${w}:${g}`;
    }
    return null;
  }, [shown]);

  // Sélection de CE texte (plusieurs textes peuvent partager une page) : le mot
  // ouvert est surligné ; une lettre seule ne l'est que sans analyse du mot.
  const mine = active && active.ref === text.id ? active : null;
  const tabbableKey = mine ? `${mine.w}:${mine.g}` : firstKey;
  const activeWord = mine?.stage === 2 ? mine.w : -1;

  // Surlignage temporaire d'un mot (arrivée depuis la concordance).
  useEffect(() => {
    if (highlightWord == null) return;
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-w="${highlightWord}"]`);
    if (!el) return; // le mot n'est pas dans cette instance (autre verset)
    setFlashW(highlightWord);
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const t = setTimeout(() => setFlashW(null), 2600);
    return () => clearTimeout(t);
  }, [highlightWord]);

  const activate = (el: HTMLElement) => {
    const w = Number(el.dataset.w);
    const g = Number(el.dataset.g);
    const token = tokens[w];
    if (!token || token.type !== "word") return;
    const info = token.word.graphemes[g];
    if (!info) return;
    // Mode philologue : un clic sélectionne la lettre/le mot à annoter.
    if (annotateMode && onSelectLetter) {
      onSelectLetter(w, g, manuscript ? (info.letter?.upper ?? info.cluster) : info.cluster);
      return;
    }
    clickLetter({ ref: text.id, w, g, info, word: token.word.context, verse: token.word.verse });
  };

  const moveFocus = (current: HTMLElement, to: "prev" | "next" | "first" | "last") => {
    const all = Array.from(containerRef.current?.querySelectorAll<HTMLElement>(".glyph") ?? []);
    if (all.length === 0) return;
    const i = all.indexOf(current);
    const next =
      to === "first" ? all[0]
      : to === "last" ? all[all.length - 1]
      : to === "next" ? all[Math.min(all.length - 1, i + 1)]
      : all[Math.max(0, i - 1)];
    current.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".glyph");
    if (el) activate(el);
  };

  // Neutralise la sélection native du double/triple-clic sur une lettre ; le
  // glisser pour copier reste possible.
  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.detail > 1 && (e.target as HTMLElement).closest(".glyph")) e.preventDefault();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".glyph");
    if (!el) return;
    const actions: Record<string, () => void> = {
      Enter: () => activate(el),
      " ": () => activate(el),
      ArrowRight: () => moveFocus(el, "next"),
      ArrowDown: () => moveFocus(el, "next"),
      ArrowLeft: () => moveFocus(el, "prev"),
      ArrowUp: () => moveFocus(el, "prev"),
      Home: () => moveFocus(el, "first"),
      End: () => moveFocus(el, "last"),
    };
    const action = actions[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  };

  // Taille de base (rem) × multiplicateur du contrôle lecteur, posée en style
  // inline ; les enfants (glyphes, interlinéaire en `em`) suivent.
  const baseRem = size === "lg" ? 1.95 : 1.5;
  const fontSize = `${(baseRem * scale).toFixed(3)}rem`;
  const containerSpacing = interlinear
    ? manuscript
      ? "leading-snug tracking-wide"
      : "leading-snug"
    : manuscript
      ? "leading-relaxed tracking-wide break-all"
      : size === "lg"
        ? "leading-[1.85]"
        : "leading-[1.8]";

  // Premier mot de chaque verset, et de chaque sous-verset lettré (« 35a »).
  const verseAt = useMemo(() => {
    const map = new Map<number, { verse: number; sub: string | null }>();
    let last: string | null = null;
    for (const [w, t] of words) {
      const { verse, sub } = t.word;
      if (verse == null) continue;
      const key = `${verse}${sub ?? ""}`;
      if (key !== last) map.set(w, { verse, sub });
      last = key;
    }
    return map;
  }, [words]);

  // En mode continu (verseOnly null), le numéro de verset porte l'ancre id=v{n}
  // pour les liens profonds ; dans les modes verset-par-verset, c'est le conteneur
  // du lecteur qui la porte (on évite un id en double).
  const verseMark = (w: number) => {
    if (manuscript || !verseAt.has(w)) return null;
    const { verse: v, sub } = verseAt.get(w)!;
    return (
      <span id={verseOnly == null && !sub ? `v${v}` : undefined} className="verse-num scroll-mt-20">
        {verseLabel ? verseLabel(v) : v}
        {sub}
      </span>
    );
  };

  const selFrom = selection ? Math.min(selection.from, selection.to) : -1;
  const selTo = selection ? Math.max(selection.from, selection.to) : -1;
  const wordSelected = (w: number) =>
    selection != null && selection.scope !== "char" && w >= selFrom && w <= selTo;

  const renderGlyphs = (graphemes: GraphemeInfo[], w: number) =>
    graphemes.map((info, g) => {
      if (!isClickable(info)) return manuscript ? null : <span key={g}>{info.cluster}</span>;
      const key = `${w}:${g}`;
      const isActive = mine?.stage === 1 && mine.w === w && mine.g === g;
      const charAnno = charSpots?.has(key);
      const charSel =
        selection?.scope === "char" && w === selection.from && g === selection.g;
      return (
        <span
          key={g}
          className={`glyph${isActive ? " is-active is-letter" : ""}${charAnno ? " glyph-annotated" : ""}${charSel ? " glyph-selected" : ""}`}
          role="button"
          tabIndex={key === tabbableKey ? 0 : -1}
          aria-label={`Lettre ${info.letter!.name}`}
          aria-expanded={mine?.w === w}
          data-w={w}
          data-g={g}
        >
          {manuscript ? info.letter!.upper : info.cluster}
        </span>
      );
    });

  // En lecture, le clic ouvre le mot : un seul élément par mot (au lieu d'un par
  // lettre) allège le DOM et l'hydratation. Le détail lettre par lettre reste pour
  // l'annotation, les annotations de lettre et les mots sans analyse.
  const letterLevel = annotateMode || !!charSpots?.size || selection?.scope === "char";

  const renderWord = (graphemes: GraphemeInfo[], w: number) => {
    const g = graphemes.findIndex(isClickable);
    const label = manuscript
      ? graphemes.filter(isClickable).map((i) => i.letter!.upper).join("")
      : graphemes.map((i) => i.cluster).join("");
    if (g < 0) return label;
    return (
      <span
        className="glyph glyph-word"
        role="button"
        tabIndex={`${w}:${g}` === tabbableKey ? 0 : -1}
        aria-expanded={mine?.w === w}
        data-w={w}
        data-g={g}
      >
        {label}
      </span>
    );
  };

  const markerFor = (w: number) => {
    const annos = markers?.get(w);
    if (!annos?.length) return null;
    return (
      <AnnotationMarker
        annotations={annos}
        canManage={canManage}
        onEdit={onEditAnnotation}
        onDelete={onDeleteAnnotation}
        onReport={onReportAnnotation}
      />
    );
  };

  return (
    <div
      ref={containerRef}
      dir="ltr"
      lang="grc"
      role="group"
      aria-label="Texte grec"
      data-text-ref={text.id}
      data-pick={annotateMode ? "letter" : "word"}
      onClick={onClick}
      onMouseDown={onMouseDown}
      onKeyDown={onKeyDown}
      style={{ fontSize }}
      data-greek-font={font}
      className={`font-greek ${containerSpacing}`}
    >
      {shown.map(([w, token], idx) => {
        const glyphs =
          letterLevel || !token.word.context ? renderGlyphs(token.word.graphemes, w) : renderWord(token.word.graphemes, w);
        const annoCls = spanWords?.has(w) ? " word-annotated" : "";
        const selCls = wordSelected(w) ? " word-selected" : "";
        const verbCls = boldVerbs && token.word.context?.nature === "Verbe" ? " verb-bold" : "";
        const wordCls = `word whitespace-nowrap${w === activeWord ? " word-active" : ""}${w === flashW ? " word-flash" : ""}${annoCls}${selCls}${verbCls}`;

        if (!interlinear) {
          return (
            <Fragment key={w}>
              {idx > 0 && !manuscript ? " " : null}
              {verseMark(w)}
              <span className={wordCls}>{glyphs}</span>
              {markerFor(w)}
            </Fragment>
          );
        }

        const ctx = token.word.context;
        let tr = ctx && translit !== "off" ? (translit === "restituee" ? ctx.restituee : ctx.erasmien) : null;
        // Une préposition se glose d'après le cas du premier nom qui la suit.
        const governed =
          ctx?.nature === "Préposition" && glossFor
            ? (shown.slice(idx + 1, idx + 5).map(([, next]) => caseOf(next.word.context)).find(Boolean) ?? null)
            : null;
        const gloss = ctx && glossFor ? glossFor(ctx, governed) : null;
        const parse = ctx && showAnalysis ? shortAnalysis(ctx.morph) : "";
        if (ctx && pronOverrides) {
          const ov = pronOverrides.get(`${ctx.grec}:${translit}`);
          if (ov) tr = ov;
        }
        const values: Record<LayerId, React.ReactNode> = {
          translit: tr ? <Translit value={tr} stressedClass="text-accent" /> : null,
          gloss,
          analysis: parse || null,
        };
        const spacing = separators ? "border-l border-base-300 px-2" : manuscript ? "mr-1.5" : "mr-2.5";
        return (
          <span key={w} className={`mb-2 inline-flex flex-col items-center align-top ${spacing}`}>
            <span className={wordCls}>
              {verseMark(w)}
              {glyphs}
              {markerFor(w)}
            </span>
            {/* Chaque ligne active garde sa place, même vide : les lignes restent alignées d'un mot à l'autre. */}
            {shownLayers.map((layer) => (
              <span
                key={layer.id}
                lang={layer.id === "translit" ? undefined : "fr"}
                aria-hidden={layer.id === "translit" ? undefined : "true"}
                className={`mt-0.5 whitespace-nowrap font-sans leading-tight ${LAYER_SIZE[layer.size]} ${LAYER_TONE[layer.id]}${layer.bold ? " font-semibold" : ""}${layer.italic ? " italic" : ""}`}
              >
                {values[layer.id] ?? "\u00a0"}
              </span>
            ))}
          </span>
        );
      })}
    </div>
  );
}

export default memo(GreekText);
