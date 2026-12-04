"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/src/hooks/useAuth";
import { can, fetchNewsletter, previewNewsletter, sendNewsletter, type Newsletter, type NewsletterIssue } from "@/src/lib/api";
import { count, longDate } from "./format";

const SUBJECT_MAX = 150;
const DRAFT_KEY = "anaginosko:lettre";

type Draft = { subject: string; markdown: string };

const readDraft = (): Draft | null => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
  } catch {
    return null;
  }
};

const writeDraft = (d: Draft) => {
  try {
    if (d.subject || d.markdown) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
};

const message = (e: unknown) => (e instanceof Error ? e.message : "Envoi impossible.");

function IssueRow({ issue }: { issue: NewsletterIssue }) {
  const done = issue.sent + issue.failed;
  return (
    <li className="px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1 basis-60 font-medium">{issue.subject}</span>
        <span className="tabular-nums text-base-content/80 sm:w-48">
          {issue.status === "sending" ? (
            `En cours · ${done.toLocaleString("fr-FR")} / ${issue.recipients.toLocaleString("fr-FR")}`
          ) : issue.status === "failed" && !issue.sent ? (
            <span className="text-error">Échec</span>
          ) : (
            <>
              {count(issue.sent, "envoyé")}
              {issue.failed > 0 && <span className="text-error"> · {count(issue.failed, "échec")}</span>}
            </>
          )}
        </span>
        <span className="text-base-content/70 sm:w-40 sm:truncate">{issue.sentBy}</span>
        <span className="text-base-content/70 sm:w-48 sm:text-right">{issue.sentAt && longDate(issue.sentAt)}</span>
      </div>
      {issue.error && <p className="mt-1 text-error">{issue.error}</p>}
    </li>
  );
}

export default function NewsletterView() {
  const { user, ready } = useAuth();
  const allowed = can(user, "messages");
  const [info, setInfo] = useState<Newsletter | null>(null);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<Draft>({ subject: "", markdown: "" });
  const [restored, setRestored] = useState(false);
  const [mono, setMono] = useState(false);
  const [html, setHtml] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [testTo, setTestTo] = useState<string | null>(null);
  const [busy, setBusy] = useState<"test" | "send" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState(false);
  const seq = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(
    () =>
      fetchNewsletter()
        .then((d) => {
          setInfo(d);
          setLoadError("");
        })
        .catch((e) => setLoadError(message(e))),
    [],
  );

  useEffect(() => {
    const saved = readDraft();
    if (saved) setDraft({ subject: saved.subject ?? "", markdown: saved.markdown ?? "" });
    setRestored(true);
  }, []);

  useEffect(() => {
    if (restored) writeDraft(draft);
  }, [draft, restored]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  useEffect(() => {
    if (!info?.running) return;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [info?.running, load]);

  const refreshPreview = useCallback(async ({ subject, markdown }: Draft) => {
    const id = ++seq.current;
    setPreviewing(true);
    try {
      const next = await previewNewsletter(subject, markdown);
      if (id !== seq.current) return;
      setHtml(next);
      setPreviewError("");
    } catch (e) {
      if (id === seq.current) setPreviewError(message(e));
    } finally {
      if (id === seq.current) setPreviewing(false);
    }
  }, []);

  useEffect(() => {
    if (!allowed || !restored) return;
    if (!draft.markdown.trim()) {
      seq.current++;
      setHtml("");
      setPreviewing(false);
      return;
    }
    const timer = setTimeout(() => refreshPreview(draft), 800);
    return () => clearTimeout(timer);
  }, [allowed, restored, draft, refreshPreview]);

  useEffect(() => {
    if (confirming) dialog.current?.showModal();
  }, [confirming]);

  if (!ready) return null;
  if (!allowed) return <p className="py-12 text-base-content/80">Réservé à la messagerie.</p>;

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const to = (testTo ?? user?.email ?? "").trim();
  const filled = !!draft.subject.trim() && !!draft.markdown.trim();
  const locked = !!busy || !!info?.running;
  const subscribers = info?.subscribers ?? 0;
  const current = info?.issues.find((i) => i.status === "sending");

  const run = async (kind: "test" | "send") => {
    setConfirming(false);
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      const res = await sendNewsletter(draft.subject.trim(), draft.markdown, kind === "test" ? to : undefined);
      if (kind === "test") return setNotice(`Test envoyé à ${to}.`);
      if ("issues" in res) setInfo(res);
      setDraft({ subject: "", markdown: "" });
      setNotice("Envoi lancé.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-10 pb-12 pt-6">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Lettre</h1>
        {info && (
          <p className="text-sm text-base-content/70">
            {count(info.subscribers, "abonné")} · {info.replyTo ? `Répondre à : ${info.replyTo}` : "Pas d’adresse de réponse"}
          </p>
        )}
      </header>

      {loadError && (
        <p role="alert" className="text-sm text-error">
          {loadError}
        </p>
      )}

      <div className="grid gap-8 wide:grid-cols-2 wide:items-start">
        <div className="space-y-5">
          <label className="block">
            <span className="flex items-baseline justify-between text-sm font-medium">
              Objet
              <span className="font-normal tabular-nums text-base-content/70">
                {draft.subject.length} / {SUBJECT_MAX}
              </span>
            </span>
            <input
              value={draft.subject}
              maxLength={SUBJECT_MAX}
              onChange={(e) => set({ subject: e.target.value })}
              className="input input-bordered mt-1.5 min-h-11 w-full"
            />
          </label>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="lettre-texte" className="text-sm font-medium">
                Texte
              </label>
              <div className="flex items-center gap-4 text-sm text-base-content/70">
                <span className="tabular-nums">{count(draft.markdown.length, "caractère")}</span>
                <label className="flex min-h-11 cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={mono} onChange={(e) => setMono(e.target.checked)} className="toggle toggle-sm" />
                  Chasse fixe
                </label>
              </div>
            </div>
            <textarea
              id="lettre-texte"
              value={draft.markdown}
              onChange={(e) => set({ markdown: e.target.value })}
              spellCheck
              className={`textarea textarea-bordered mt-1 min-h-[24rem] w-full resize-y text-base leading-relaxed wide:min-h-[32rem] ${mono ? "font-mono text-sm" : ""}`}
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 basis-56">
              <span className="text-sm font-medium">Adresse de test</span>
              <input
                type="email"
                value={testTo ?? user?.email ?? ""}
                onChange={(e) => setTestTo(e.target.value)}
                className="input input-bordered mt-1.5 min-h-11 w-full"
              />
            </label>
            <button type="button" disabled={!filled || !to || locked} onClick={() => run("test")} className="btn btn-outline min-h-11 rounded-full px-5">
              {busy === "test" ? <span className="loading loading-spinner loading-sm" aria-label="Envoi" /> : "Envoyer le test"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-5">
            <p role="status" className="text-sm text-base-content/80">
              {current ? (
                <span className="flex items-center gap-2 tabular-nums">
                  <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                  Envoi en cours · {(current.sent + current.failed).toLocaleString("fr-FR")} / {current.recipients.toLocaleString("fr-FR")}
                </span>
              ) : info?.running ? (
                "Envoi en cours"
              ) : (
                notice
              )}
            </p>
            <button
              type="button"
              disabled={!filled || !subscribers || locked}
              onClick={() => setConfirming(true)}
              className="btn btn-primary min-h-11 rounded-full px-6"
            >
              {busy === "send" ? <span className="loading loading-spinner loading-sm" aria-label="Envoi" /> : info ? `Envoyer à ${count(subscribers, "abonné")}` : "Envoyer"}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
        </div>

        <section aria-labelledby="lettre-apercu" className="wide:sticky wide:top-20">
          <div className="flex items-center justify-between gap-3">
            <h2 id="lettre-apercu" className="text-sm font-medium">
              Aperçu
            </h2>
            <button
              type="button"
              disabled={!draft.markdown.trim() || previewing}
              onClick={() => refreshPreview(draft)}
              className="btn btn-ghost btn-sm min-h-11 rounded-full px-4"
            >
              {previewing ? <span className="loading loading-spinner loading-xs" aria-label="Actualisation" /> : "Actualiser"}
            </button>
          </div>
          {previewError && (
            <p role="alert" className="mb-2 text-sm text-error">
              {previewError}
            </p>
          )}
          {html ? (
            <iframe
              title="Aperçu de l’e-mail"
              srcDoc={html}
              sandbox=""
              className="mt-1 h-[36rem] w-full rounded-box border border-base-300 bg-white wide:h-[calc(100dvh-9rem)]"
            />
          ) : (
            <div className="mt-1 h-[36rem] rounded-box border border-dashed border-base-300 wide:h-[calc(100dvh-9rem)]" />
          )}
        </section>
      </div>

      <section aria-labelledby="lettre-envois">
        <h2 id="lettre-envois" className="text-lg font-semibold">
          Envois
        </h2>
        {info?.issues.length ? (
          <ul className="mt-3 divide-y divide-base-300 rounded-box border border-base-300">
            {info.issues.map((issue) => (
              <IssueRow key={issue.id} issue={issue} />
            ))}
          </ul>
        ) : (
          info && <p className="mt-2 text-sm text-base-content/70">Aucun envoi.</p>
        )}
      </section>

      {confirming && (
        <dialog ref={dialog} className="modal" onClose={() => setConfirming(false)}>
          <div className="modal-box max-w-md">
            <h3 className="text-lg font-semibold">Envoyer la lettre à {count(subscribers, "abonné")}&nbsp;?</h3>
            <p className="mt-2 break-words text-sm text-base-content/80">«&nbsp;{draft.subject.trim()}&nbsp;»</p>
            <div className="modal-action">
              <button type="button" className="btn btn-ghost min-h-11" onClick={() => dialog.current?.close()}>
                Annuler
              </button>
              <button type="button" className="btn btn-primary min-h-11" onClick={() => run("send")}>
                Envoyer
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
