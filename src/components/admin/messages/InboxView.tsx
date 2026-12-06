"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/src/hooks/useAuth";
import Chevron from "@/src/components/Chevron";
import Markdown from "@/src/components/ai/Markdown";
import {
  can,
  fetchInbox,
  fetchInboxMessage,
  replyToMessage,
  setMessageRead,
  type InboxAttachment,
  type InboxItem,
  type InboxMessage,
} from "@/src/lib/api";
import { INBOX_CHANGED } from "../AdminFrame";
import { ICON } from "../icons";
import dynamic from "next/dynamic";
import { fileSize, longDate, shortDate } from "./format";

const MarkdownEditor = dynamic(() => import("./MarkdownEditor"), { ssr: false });

const REPLIED = "M9 17l-5-5 5-5M20 18v-2a4 4 0 00-4-4H4";

const message = (e: unknown) => (e instanceof Error ? e.message : "Action impossible.");
const sender = (m: { fromName: string | null; fromEmail: string }) => m.fromName || m.fromEmail;
const changed = () => window.dispatchEvent(new Event(INBOX_CHANGED));

function Row({ item, active, onOpen }: { item: InboxItem; active: boolean; onOpen: () => void }) {
  const unread = !item.readAt;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? "true" : undefined}
        className={`flex w-full gap-3 px-4 py-3 text-left transition-colors ${active ? "bg-base-200" : "hover:bg-base-200/60"}`}
      >
        <span className={`mt-2 size-2 shrink-0 rounded-full ${unread ? "bg-primary" : ""}`}>{unread && <span className="sr-only">Non lu</span>}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={`min-w-0 flex-1 truncate ${unread ? "font-semibold" : "font-medium"}`}>{sender(item)}</span>
            {item.repliedAt && (
              <span className="self-center text-base-content/60" aria-label="Répondu">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={REPLIED} />
                </svg>
              </span>
            )}
            <span className="shrink-0 text-xs tabular-nums text-base-content/70">{shortDate(item.receivedAt)}</span>
          </span>
          <span className={`block truncate text-sm ${unread ? "font-semibold" : ""}`}>{item.subject || "Sans objet"}</span>
          <span className="block truncate text-sm text-base-content/70">{item.preview}</span>
        </span>
      </button>
    </li>
  );
}

function Body({ text, html }: { text: string | null; html: string | null }) {
  if (text?.trim()) return <div className="mt-6 max-w-[72ch] whitespace-pre-wrap break-words leading-relaxed">{text.trim()}</div>;
  if (html)
    return (
      <iframe
        title="Contenu du message"
        srcDoc={`<base target="_blank">${html}`}
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        className="mt-6 h-[60vh] w-full rounded-box border border-base-300 bg-white"
      />
    );
  return <p className="mt-6 text-sm text-base-content/70">Message vide.</p>;
}

// Les fichiers s'ouvrent chez Resend, hors du site : une pièce jointe piégée ne
// s'exécute jamais sur l'origine d'Anaginosko.
function Attachments({ items, error }: { items: InboxAttachment[]; error: string | null }) {
  if (error) return <p className="mt-6 text-sm text-error">Pièces jointes indisponibles : {error}</p>;
  if (!items.length) return null;
  return (
    <section aria-label="Pièces jointes" className="mt-6 border-t border-base-300 pt-4">
      <h3 className="text-sm font-medium text-base-content/80">{items.length > 1 ? `${items.length} pièces jointes` : "Pièce jointe"}</h3>
      <ul className="mt-3 flex flex-wrap gap-3">
        {items.map((item) => {
          const name = item.filename || "Sans nom";
          const image = item.contentType.startsWith("image/");
          return (
            <li key={item.id} className="min-w-0 max-w-full">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`Ouvrir ${name}`}
                className="flex max-w-xs flex-col overflow-hidden rounded-box border border-base-300 transition-colors hover:border-base-content/30 hover:bg-base-200/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={name} loading="lazy" className="max-h-56 w-full bg-base-200 object-contain" />
                )}
                <span className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm">
                  <span className="truncate font-medium">{name}</span>
                  <span className="shrink-0 tabular-nums text-base-content/70">{fileSize(item.size)}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type ReaderProps = { id: number; reply: string; setReply: (text: string) => void; onBack: () => void; onRead: () => void; onUnread: () => void };

function Reader({ id, reply, setReply, onBack, onRead, onUnread }: ReaderProps) {
  const [msg, setMsg] = useState<InboxMessage | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetchInboxMessage(id)
      .then((m) => {
        setMsg(m);
        if (!m.readAt) return setMessageRead(id, true).then(onRead);
      })
      .catch((e) => setError(message(e)));
  }, [id, onRead]);

  const markUnread = () =>
    setMessageRead(id, false)
      .then(onUnread)
      .catch((e) => setError(message(e)));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setReplyError("");
    setNotice("");
    try {
      const updated = await replyToMessage(id, reply);
      setMsg((current) => ({ ...updated, attachments: current?.attachments, attachmentsError: current?.attachmentsError }));
      setReply("");
      setEditorKey((k) => k + 1);
      setNotice("Réponse envoyée.");
      changed();
    } catch (err) {
      setReplyError(message(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <article className="wide:rounded-box wide:border wide:border-base-300 wide:p-6">
      <button type="button" onClick={onBack} className="btn btn-ghost btn-sm -ml-3 mb-3 min-h-11 gap-1.5 wide:hidden">
        <Chevron to="left" />
        Messages
      </button>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {!msg && !error && <p className="text-sm text-base-content/70">Chargement…</p>}
      {msg && (
        <>
          <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-64">
              <h2 className="break-words text-xl font-semibold">{msg.subject || "Sans objet"}</h2>
              <p className="mt-2 break-words text-sm">
                <span className="font-medium">{sender(msg)}</span>
                {msg.fromName && <span className="text-base-content/70"> &lt;{msg.fromEmail}&gt;</span>}
              </p>
              <p className="text-sm text-base-content/70">
                {longDate(msg.receivedAt)}
                {msg.to && ` · à ${msg.to}`}
              </p>
            </div>
            <button type="button" onClick={markUnread} className="btn btn-ghost btn-sm -ml-4 min-h-11 rounded-full px-4 wide:ml-0">
              Marquer comme non lu
            </button>
          </header>
          {msg.error && <p className="mt-4 text-sm text-error">{msg.error}</p>}
          <Body text={msg.text} html={msg.html} />
          <Attachments items={msg.attachments ?? []} error={msg.attachmentsError ?? null} />

          {msg.replies.length > 0 && (
            <section aria-label="Réponses" className="mt-8 space-y-3 border-t border-base-300 pt-6">
              {msg.replies.map((r, i) => (
                <div key={i} className="rounded-box bg-base-200/60 p-4">
                  <p className="mb-2 text-xs text-base-content/70">
                    {r.by ? `${r.by} · ` : ""}
                    {longDate(r.sentAt)}
                  </p>
                  <div className="max-w-[72ch] leading-relaxed">
                    <Markdown text={r.markdown} />
                  </div>
                </div>
              ))}
            </section>
          )}

          <form onSubmit={send} className="mt-8 border-t border-base-300 pt-6">
            <p className="text-sm font-medium">Répondre</p>
            <div className="mt-1.5">
              <MarkdownEditor key={`${id}-${editorKey}`} initial={reply} onChange={setReply} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
              {replyError && (
                <p role="alert" className="mr-auto text-sm text-error">
                  {replyError}
                </p>
              )}
              {notice && (
                <p role="status" className="mr-auto text-sm text-base-content/80">
                  {notice}
                </p>
              )}
              <button type="submit" disabled={!reply.trim() || sending} className="btn btn-primary min-h-11 rounded-full px-6">
                {sending ? <span className="loading loading-spinner loading-sm" aria-label="Envoi" /> : "Envoyer la réponse"}
              </button>
            </div>
          </form>
        </>
      )}
    </article>
  );
}

export default function InboxView() {
  const { user, ready } = useAuth();
  const allowed = can(user, "messages");
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});

  const load = useCallback(
    () =>
      fetchInbox()
        .then((d) => {
          setItems(d.messages);
          setError("");
        })
        .catch((e) => setError(message(e))),
    [],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  const patch = useCallback((id: number, readAt: string | null) => {
    setItems((list) => list?.map((m) => (m.id === id ? { ...m, readAt } : m)) ?? null);
    changed();
  }, []);

  const onRead = useCallback(() => {
    if (openId !== null) patch(openId, new Date().toISOString());
  }, [openId, patch]);

  if (!ready) return null;
  if (!allowed) return <p className="py-12 text-base-content/80">Réservé à la messagerie.</p>;

  const open = (id: number) => {
    setOpenId(id);
    if (!matchMedia("(min-width: 75rem)").matches) window.scrollTo(0, 0);
  };

  const unread = () => {
    if (openId === null) return;
    patch(openId, null);
    setOpenId(null);
  };

  return (
    <div className="pb-12 pt-6">
      <h1 className={`text-3xl font-bold tracking-tight ${openId !== null ? "hidden wide:block" : ""}`}>Messages</h1>
      {error && (
        <p role="alert" className="mt-4 text-sm text-error">
          {error}
        </p>
      )}
      {!items && !error && <p className="mt-6 text-sm text-base-content/70">Chargement…</p>}
      {items && !items.length && <p className="mt-6 text-base-content/70">Aucun message.</p>}
      {items && items.length > 0 && (
        <div className="mt-6 grid gap-6 wide:grid-cols-[24rem_minmax(0,1fr)] wide:items-start">
          <ul className={`divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 ${openId !== null ? "hidden wide:block" : ""}`}>
            {items.map((m) => (
              <Row key={m.id} item={m} active={m.id === openId} onOpen={() => open(m.id)} />
            ))}
          </ul>
          {openId !== null ? (
            <Reader
              key={openId}
              id={openId}
              reply={replies[openId] ?? ""}
              setReply={(text) => setReplies((r) => ({ ...r, [openId]: text }))}
              onBack={() => setOpenId(null)} onRead={onRead} onUnread={unread} />
          ) : (
            <div className="hidden min-h-[32rem] items-center justify-center rounded-box border border-dashed border-base-300 text-base-content/25 wide:flex">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICON.inbox} />
              </svg>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
