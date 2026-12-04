"use client";

import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { joinAdvent, setAdvent } from "../../lib/api";

type Status = "idle" | "busy" | "sent" | "error";

export default function AdventSubscribe({ className = "" }: { className?: string }) {
  const { user, ready, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [newsletter, setNewsletter] = useState(false);
  const [status, setStatus] = useState<Status>("idle");

  const run = async (task: () => Promise<Status>) => {
    setStatus("busy");
    try {
      setStatus(await task());
    } catch {
      setStatus("error");
    }
  };

  const toggle = (on: boolean) =>
    run(async () => {
      signIn({ ...user!, advent: await setAdvent(on) });
      return "idle";
    });

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await joinAdvent(email.trim(), newsletter);
      return "sent";
    });
  };

  const busy = status === "busy";

  const content = () => {
    if (user?.advent)
      return (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="font-medium">Vous recevez le calendrier</p>
          <button type="button" onClick={() => toggle(false)} disabled={busy} className="btn btn-ghost btn-sm min-h-11 font-normal text-base-content/70">
            Arrêter
          </button>
        </div>
      );
    if (user)
      return (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">La case du jour par e-mail</p>
          <button type="button" onClick={() => toggle(true)} disabled={busy} className="btn btn-primary min-h-11 rounded-full px-5">
            Recevoir le calendrier
          </button>
        </div>
      );
    if (status === "sent")
      return (
        <p role="status" className="flex min-h-11 items-center font-medium">
          Un e-mail de confirmation vous attend.
        </p>
      );
    return (
      <form onSubmit={join} className="flex flex-wrap gap-3 sm:items-end">
        <label className="min-w-0 flex-1 basis-56">
          <span className="text-sm font-medium">La case du jour par e-mail</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@exemple.fr"
            className="input input-bordered mt-1 min-h-11 w-full"
          />
        </label>
        <button type="submit" disabled={busy} className="btn btn-primary min-h-11 rounded-full px-5">
          Recevoir le calendrier
        </button>
        <label className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} className="checkbox checkbox-sm" />
          Recevoir aussi les nouveaux articles et cours
        </label>
      </form>
    );
  };

  return (
    <section aria-label="Recevoir le calendrier par e-mail" className={`rounded-box bg-base-200 p-4 wide:p-5 ${className}`}>
      <div className={ready ? undefined : "invisible"}>{content()}</div>
      {status === "error" && (
        <p role="alert" className="mt-2 text-sm text-error">
          Envoi impossible. Réessayez plus tard.
        </p>
      )}
    </section>
  );
}
