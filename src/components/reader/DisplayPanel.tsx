"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  DEFAULT_SETTINGS,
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
} from "../../lib/readerSettings";

type System = "erasmien" | "restituee";
export type AccountState = "anonymous" | "saving" | "saved" | "error";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const ROW = "flex min-h-11 items-center gap-3 text-sm wide:min-h-10";
const HOVER_ROW = "-mx-2 rounded-field px-2 transition-colors hover:bg-base-200/70";
const ICON_BUTTON = `grid h-11 w-9 shrink-0 cursor-pointer place-items-center rounded-field text-base-content/60 transition-colors hover:bg-base-200 hover:text-base-content wide:h-8 wide:w-8 ${FOCUS}`;
const TILE = `cursor-pointer rounded-field border transition-colors active:bg-base-300 ${FOCUS}`;
const TILE_ON = "border-primary bg-primary/10 text-primary";
const TILE_OFF = "border-base-300 hover:bg-base-200";
const TEXT_BUTTON = `inline-flex min-h-11 cursor-pointer items-center rounded-field text-xs font-medium text-base-content/80 underline-offset-2 hover:underline wide:min-h-8 ${FOCUS}`;

const SIZES: [LayerSize, string][] = [
  ["s", "Petite"],
  ["m", "Moyenne"],
  ["l", "Grande"],
];

const ACCOUNT_TEXT: Record<Exclude<AccountState, "anonymous">, string> = {
  saving: "Enregistrement…",
  saved: "Enregistré sur votre compte",
  error: "Enregistrement impossible",
};

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function GripIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {[5, 12, 19].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
    </svg>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-base-300/70 pt-3">
      <h3 className="mb-1 text-xs font-medium text-base-content/70">{title}</h3>
      {children}
    </section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={`${ROW} ${HOVER_ROW} cursor-pointer justify-between`}>
      <span>{label}</span>
      <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

// Flèches du clavier dans un groupe de choix : le choix voisin est pris tout de suite.
function chooseWithArrows(event: React.KeyboardEvent<HTMLElement>) {
  const delta = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 0;
  if (delta === 0) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  const next = buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + delta];
  if (!next) return;
  event.preventDefault();
  next.focus();
  next.click();
}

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
      <div className="flex rounded-field bg-base-200 p-0.5" role="group" aria-label={label} onKeyDown={chooseWithArrows}>
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={value === id}
            className={`min-h-10 flex-1 cursor-pointer rounded-[calc(var(--radius-field)-2px)] px-2 text-sm transition-colors ${FOCUS} ${value === id ? "bg-base-100 font-medium shadow-sm" : "text-base-content/70 hover:bg-base-100/60 hover:text-base-content"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const SCRUB_STEP_PX = 8;
const HOLD_DELAY = 400;
const HOLD_PACE = 70;

// Valeur numérique : boutons qui se répètent tant qu'on appuie, et valeur qu'on
// fait glisser de gauche à droite.
function Scrubber({
  label,
  value,
  min,
  max,
  step,
  reset,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  reset: number;
  onChange: (value: number) => void;
}) {
  const current = useRef(value);
  current.current = value;
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; value: number } | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  const snap = (raw: number) => Math.min(max, Math.max(min, Math.round(Math.round(raw / step) * step * 100) / 100));
  const set = (raw: number) => {
    const next = snap(raw);
    if (next === current.current) return false;
    current.current = next;
    onChange(next);
    return true;
  };
  const release = () => window.clearTimeout(timer.current);
  const hold = (event: React.PointerEvent<HTMLButtonElement>, direction: number) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const again = () => {
      if (set(current.current + direction * step)) timer.current = window.setTimeout(again, HOLD_PACE);
    };
    if (set(current.current + direction * step)) timer.current = window.setTimeout(again, HOLD_DELAY);
  };
  useEffect(() => {
    const pending = timer;
    return () => window.clearTimeout(pending.current);
  }, []);

  const stepButton = (direction: number, name: string, text: string) => (
    <button
      type="button"
      onPointerDown={(e) => hold(e, direction)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onClick={(e) => e.detail === 0 && set(value + direction * step)}
      disabled={direction < 0 ? value <= min : value >= max}
      aria-label={name}
      className={`grid h-11 w-11 cursor-pointer place-items-center rounded-field font-semibold transition-colors hover:bg-base-200 active:bg-base-300 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent wide:h-8 wide:w-8 ${text} ${FOCUS}`}
    >
      A
    </button>
  );

  const percent = `${Math.round(value * 100)} %`;
  return (
    <div className={`${ROW} justify-between`}>
      <span>{label}</span>
      <div className="flex items-center gap-1">
        {stepButton(-1, "Réduire le texte", "text-xs")}
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={Math.round(min * 100)}
          aria-valuemax={Math.round(max * 100)}
          aria-valuenow={Math.round(value * 100)}
          aria-valuetext={percent}
          title="Glisser pour ajuster, double-clic pour 100 %"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            origin.current = { x: e.clientX, value };
            setScrubbing(true);
          }}
          onPointerMove={(e) => {
            if (!origin.current) return;
            set(origin.current.value + Math.round((e.clientX - origin.current.x) / SCRUB_STEP_PX) * step);
          }}
          onPointerUp={() => {
            origin.current = null;
            setScrubbing(false);
          }}
          onPointerCancel={() => {
            origin.current = null;
            setScrubbing(false);
          }}
          onDoubleClick={() => set(reset)}
          onKeyDown={(e) => {
            const keys: Record<string, number> = { ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step, Home: min, End: max };
            const target = keys[e.key];
            if (target === undefined) return;
            e.preventDefault();
            set(target);
          }}
          className={`grid h-11 w-16 cursor-ew-resize touch-none place-items-center rounded-field text-xs tabular-nums transition-colors select-none wide:h-8 ${FOCUS} ${scrubbing ? "bg-primary/10 text-primary" : "bg-base-200 hover:bg-base-300"}`}
        >
          {percent}
        </div>
        {stepButton(1, "Agrandir le texte", "text-lg")}
      </div>
    </div>
  );
}

type Drag = { index: number; dy: number; height: number };

// Lignes qu'on réordonne en les tirant par leur poignée, ou aux flèches du clavier.
function SortableRows<T extends string>({
  ids,
  label,
  onMove,
  children,
}: {
  ids: T[];
  label: (id: T) => string;
  onMove: (from: number, to: number) => void;
  children: (id: T) => React.ReactNode;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [moved, setMoved] = useState("");
  const origin = useRef(0);
  const last = ids.length - 1;
  const target = drag ? Math.min(last, Math.max(0, drag.index + Math.round(drag.dy / drag.height))) : -1;

  const offset = (index: number) => {
    if (!drag) return 0;
    if (index === drag.index) return Math.min((last - index) * drag.height, Math.max(-index * drag.height, drag.dy));
    if (drag.index < index && index <= target) return -drag.height;
    if (target <= index && index < drag.index) return drag.height;
    return 0;
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to > last || to === from) return;
    onMove(from, to);
    setMoved(`${label(ids[from])} : position ${to + 1} sur ${ids.length}`);
  };
  const drop = () => {
    if (!drag) return;
    move(drag.index, target);
    setDrag(null);
  };

  return (
    <div>
      {ids.map((id, index) => {
        const dragged = drag?.index === index;
        return (
          <div
            key={id}
            data-row
            style={{ transform: `translateY(${offset(index)}px)` }}
            className={`flex min-h-11 items-center gap-1 text-sm wide:min-h-10 ${HOVER_ROW} ${dragged ? "relative z-10 bg-base-100 shadow-md" : drag ? "transition-transform duration-150 motion-reduce:transition-none" : ""}`}
          >
            <button
              type="button"
              aria-label={`Déplacer ${label(id)}`}
              title="Glisser pour réordonner"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                origin.current = e.clientY;
                setDrag({ index, dy: 0, height: e.currentTarget.closest<HTMLElement>("[data-row]")!.offsetHeight });
              }}
              onPointerMove={(e) => drag && setDrag({ ...drag, dy: e.clientY - origin.current })}
              onPointerUp={drop}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => {
                const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
                if (delta === 0) return;
                e.preventDefault();
                move(index, index + delta);
              }}
              className={`-ml-2 grid h-11 w-7 shrink-0 touch-none place-items-center rounded-field text-base-content/40 transition-colors hover:text-base-content wide:h-8 ${FOCUS} ${dragged ? "cursor-grabbing text-base-content" : "cursor-grab"}`}
            >
              <GripIcon />
            </button>
            {children(id)}
          </div>
        );
      })}
      <span className="sr-only" aria-live="polite">
        {moved}
      </span>
    </div>
  );
}

const sameSettings = (a: ReaderSettings, b: ReaderSettings) =>
  (Object.keys(a) as (keyof ReaderSettings)[]).every((key) => a[key] === b[key]);

export default function DisplayPanel({
  open,
  onClose,
  settings,
  apply,
  systems,
  translation,
  account,
  loginHref,
  annotate,
  onTutorial,
}: {
  open: boolean;
  onClose: () => void;
  settings: ReaderSettings;
  apply: (patch: Partial<ReaderSettings>) => void;
  // Systèmes de prononciation disponibles pour ce texte.
  systems: System[];
  // Absent quand le texte n'a pas de traduction.
  translation: { value: ReaderSettings["translation"]; columns: boolean } | null;
  // Absent tant que la session n'est pas connue.
  account: AccountState | null;
  loginHref: string;
  // Absent sans le droit d'annoter.
  annotate: { active: boolean; toggle: () => void } | null;
  onTutorial: () => void;
}) {
  const [page, setPage] = useState<LayerId | null>(null);
  const [undo, setUndo] = useState<ReaderSettings | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const previousPage = useRef<LayerId | null>(null);

  const layers = parseLayers(settings.layers).filter((layer) => layer.id !== "translit" || systems.length > 0);
  const shown: Record<LayerId, boolean> = { translit: settings.translit !== "off", gloss: settings.interlinear, analysis: settings.analysis };
  const show = (id: LayerId, on: boolean) => {
    if (id === "gloss") apply({ interlinear: on });
    else if (id === "analysis") apply({ analysis: on });
    else apply({ translit: on ? systems[0] : "off" });
  };
  const updateLayers = (change: (all: Layer[]) => Layer[]) => apply({ layers: formatLayers(change(parseLayers(settings.layers))) });
  const moveLayer = (from: number, to: number) =>
    updateLayers((all) => {
      const next = all.filter((layer) => layer.id !== layers[from].id);
      next.splice(all.findIndex((layer) => layer.id === layers[to].id), 0, layers[from]);
      return next;
    });
  const styleLayer = (id: LayerId, patch: Partial<Layer>) => updateLayers((all) => all.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)));

  useEffect(() => {
    if (open) return panel.current?.focus();
    setPage(null);
    setUndo(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return page ? setPage(null) : onClose();
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>("a, button:not(:disabled), input, [tabindex='0']")];
      const edge = event.shiftKey ? focusable[0] : focusable[focusable.length - 1];
      if (document.activeElement !== edge && panel.current.contains(document.activeElement)) return;
      event.preventDefault();
      (event.shiftKey ? focusable[focusable.length - 1] : focusable[0])?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, page, onClose]);

  // Le focus suit la navigation : bouton Retour à l'entrée, ligne d'origine au retour.
  useEffect(() => {
    const from = previousPage.current;
    previousPage.current = page;
    if (!open || from === page) return;
    panel.current?.querySelector<HTMLElement>(page ? "[data-back]" : `[data-open="${from}"]`)?.focus();
  }, [page, open]);

  const isDefault = sameSettings(settings, DEFAULT_SETTINGS);
  const active = page ? layers.find((layer) => layer.id === page) : undefined;

  return (
    <div id="reader-settings" role="dialog" aria-modal="true" aria-label="Réglages d’affichage" className={`fixed inset-0 z-50 ${open ? "" : "hidden"}`}>
      <div className="absolute inset-0 bg-black/25 wide:bg-transparent" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        tabIndex={-1}
        className="animate-settings absolute inset-x-0 bottom-0 flex max-h-[72dvh] flex-col rounded-t-2xl border-t border-base-300 bg-base-100 shadow-2xl outline-none wide:inset-x-auto wide:top-[calc(5rem+var(--banner-h,0px))] wide:right-[calc(1rem+var(--study-panel-w))] wide:bottom-auto wide:max-h-[calc(100dvh-7rem-var(--banner-h,0px))] wide:w-80 wide:rounded-2xl wide:border wide:border-base-300 wide:transition-[right]"
      >
        <div className="flex shrink-0 items-center gap-1 px-4 pt-3 pb-2 wide:px-3">
          {active && (
            <button type="button" data-back onClick={() => setPage(null)} aria-label="Retour" className={`${ICON_BUTTON} -ml-2`}>
              <Icon path="m15 18-6-6 6-6" />
            </button>
          )}
          <h2 className="flex-1 truncate font-semibold">{active ? LAYER_LABEL[active.id] : "Affichage"}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" title="Fermer (Échap)" className={`${ICON_BUTTON} -mr-2`}>
            <Icon path="M6 6l12 12M18 6 6 18" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] wide:px-3 wide:pb-3">
          {active ? (
            <div key={active.id} className="animate-page flex flex-col gap-3">
              <div>
                <Toggle label="Afficher" checked={shown[active.id]} onChange={(on) => show(active.id, on)} />
                {active.id === "translit" && systems.length > 1 && (
                  <Choice
                    label="Système"
                    value={settings.translit === "off" ? systems[0] : settings.translit}
                    onChange={(translit) => apply({ translit })}
                    options={[
                      ["erasmien", "Érasmien"],
                      ["restituee", "Restituée"],
                    ]}
                  />
                )}
                {active.id === "gloss" && (
                  <>
                    <Toggle label="Tous les sens" checked={settings.senses === "all"} onChange={(on) => apply({ senses: on ? "all" : "first" })} />
                    <Toggle label="Article glosé" checked={settings.article} onChange={(article) => apply({ article })} />
                  </>
                )}
              </div>
              <Group title="Style">
                <Choice label="Taille" value={active.size} onChange={(size) => styleLayer(active.id, { size })} options={SIZES} />
                <Toggle label="Gras" checked={active.bold} onChange={(bold) => styleLayer(active.id, { bold })} />
                <Toggle label="Italique" checked={active.italic} onChange={(italic) => styleLayer(active.id, { italic })} />
              </Group>
            </div>
          ) : (
            <div className="@container animate-page flex flex-col gap-3 [--page-from:-8px]">
              {account === "anonymous" && (
                <Link
                  href={loginHref}
                  className={`flex min-h-11 items-center justify-between gap-2 rounded-field bg-base-200 px-3 text-sm font-medium transition-colors hover:bg-base-300 wide:min-h-10 ${FOCUS}`}
                >
                  Créer un compte pour garder ces réglages
                  <Icon path="m9 6 6 6-6 6" size={14} />
                </Link>
              )}

              <div className="grid grid-cols-2 gap-1.5 @xs:grid-cols-4" role="group" aria-label="Préréglages" onKeyDown={chooseWithArrows}>
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => apply(preset.settings)}
                    aria-pressed={matchesPreset(settings, preset)}
                    title={preset.hint}
                    className={`${TILE} min-h-11 px-2 text-sm font-medium wide:min-h-10 @xs:px-1 @xs:text-[0.8125rem] ${matchesPreset(settings, preset) ? TILE_ON : TILE_OFF}`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <Group title="Sous chaque mot">
                <SortableRows ids={layers.map((layer) => layer.id)} label={(id) => LAYER_LABEL[id]} onMove={moveLayer}>
                  {(id) => (
                    <>
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 self-stretch">
                        <span className="truncate">{LAYER_LABEL[id]}</span>
                        <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={shown[id]} onChange={(e) => show(id, e.target.checked)} />
                      </label>
                      <button type="button" data-open={id} onClick={() => setPage(id)} aria-label={`Options de ${LAYER_LABEL[id]}`} title="Options et style" className={`${ICON_BUTTON} -mr-2`}>
                        <Icon path="m9 6 6 6-6 6" />
                      </button>
                    </>
                  )}
                </SortableRows>
                <Toggle label="Séparateurs entre les mots" checked={settings.separators} onChange={(separators) => apply({ separators })} />
              </Group>

              {translation && (
                <Group title="Traduction">
                  <Choice
                    label="Traduction"
                    hideLabel
                    value={translation.value}
                    onChange={(value) => apply({ translation: value })}
                    options={[
                      ["off", "Aucune"],
                      ["verses", "Versets"],
                      ...(translation.columns ? ([["columns", "Colonnes"]] as ["columns", string][]) : []),
                    ]}
                  />
                </Group>
              )}

              <Group title="Texte">
                <div className="grid grid-cols-4 gap-1.5 py-1" role="group" aria-label="Police du grec" onKeyDown={chooseWithArrows}>
                  {GREEK_FONTS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => apply({ font: option.id })}
                      aria-pressed={settings.font === option.id}
                      className={`${TILE} flex min-h-14 flex-col items-center justify-center px-1 ${settings.font === option.id ? TILE_ON : TILE_OFF}`}
                    >
                      <span lang="grc" data-greek-font={option.id} className="font-greek text-xl leading-none">
                        αω
                      </span>
                      <span className="mt-1 max-w-full truncate text-[0.6875rem]">{option.label}</span>
                    </button>
                  ))}
                </div>
                <Scrubber label="Taille" value={settings.textScale} min={0.8} max={1.6} step={0.05} reset={1} onChange={(textScale) => apply({ textScale })} />
                <div className="hidden wide:block">
                  <Choice
                    label="Largeur"
                    value={settings.width}
                    onChange={(width) => apply({ width })}
                    options={[
                      ["auto", "Auto"],
                      ["column", "Colonne"],
                      ["full", "Pleine"],
                    ]}
                  />
                </div>
                <Toggle label="Écriture manuscrite" checked={settings.manuscript} onChange={(manuscript) => apply({ manuscript })} />
                <Toggle label="Verbes en gras" checked={settings.boldVerbs} onChange={(boldVerbs) => apply({ boldVerbs })} />
              </Group>

              <Group title="Annotations">
                <Toggle label="Afficher les annotations" checked={settings.annotations} onChange={(annotations) => apply({ annotations })} />
                {annotate && (
                  <button
                    type="button"
                    onClick={annotate.toggle}
                    aria-pressed={annotate.active}
                    className={`btn btn-sm mt-1 h-11 w-full wide:h-8 ${annotate.active ? "btn-accent" : "btn-outline border-base-300"}`}
                  >
                    {annotate.active ? "Quitter l’annotation" : "Annoter"}
                  </button>
                )}
              </Group>

              <div className="flex flex-wrap items-center gap-x-4 border-t border-base-300/70 pt-1">
                {undo ? (
                  <button
                    type="button"
                    onClick={() => {
                      apply(undo);
                      setUndo(null);
                    }}
                    className={TEXT_BUTTON}
                  >
                    Annuler
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setUndo(settings);
                      apply(DEFAULT_SETTINGS);
                    }}
                    disabled={isDefault}
                    className={`${TEXT_BUTTON} disabled:cursor-default disabled:opacity-40 disabled:hover:no-underline`}
                  >
                    Réinitialiser
                  </button>
                )}
                <button type="button" onClick={onTutorial} className={TEXT_BUTTON}>
                  Revoir le tutoriel
                </button>
                {account && account !== "anonymous" && (
                  <span role="status" className={`ml-auto text-xs ${account === "error" ? "text-error" : "text-base-content/60"}`}>
                    {ACCOUNT_TEXT[account]}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
