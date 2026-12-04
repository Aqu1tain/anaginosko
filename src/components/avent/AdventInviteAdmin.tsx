"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { can, fetchAdventInvitation, startAdventInvitation, type AdventInvitation } from "../../lib/api";

// Invitation des comptes existants, réservée à la permission « Comptes ». Hors
// production, l'API n'accepte qu'une adresse de test.
export default function AdventInviteAdmin() {
  const { user } = useAuth();
  const allowed = can(user, "accounts");
  const [info, setInfo] = useState<AdventInvitation | null>(null);
  const [only, setOnly] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!allowed) return;
    const load = () => fetchAdventInvitation().then(setInfo).catch(() => {});
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [allowed]);

  if (!allowed || !info) return null;

  const send = async () => {
    setConfirming(false);
    setError("");
    try {
      setInfo(await startAdventInvitation(only.trim() || undefined));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
    }
  };

  return (
    <section className="mt-10 rounded-box border border-base-300 p-5">
      <h2 className="font-semibold">Invitation des comptes</h2>
      <p className="mt-1 text-sm tabular-nums text-base-content/80">
        {info.pending} à inviter · {info.invited} invités · {info.subscribed} inscrits
        {info.running && " · envoi en cours"}
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-56">
          <span className="text-sm font-medium">{info.production ? "Adresse de test (facultatif)" : "Adresse de test"}</span>
          <input type="email" value={only} onChange={(e) => setOnly(e.target.value)} className="input input-bordered mt-1 min-h-11 w-full" />
        </label>
        <button
          type="button"
          disabled={info.running || (!info.production && !only.trim()) || (!only.trim() && !info.pending)}
          onClick={() => setConfirming(true)}
          className="btn btn-primary min-h-11 rounded-full px-5"
        >
          {only.trim() ? "Envoyer le test" : "Inviter les comptes"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error">
          {error}
        </p>
      )}
      {confirming && (
        <dialog open className="modal modal-open">
          <div className="modal-box max-w-md">
            <h3 className="text-lg font-semibold">
              {only.trim() ? `Envoyer l’invitation à ${only.trim()} ?` : `Envoyer l’invitation à ${info.pending} comptes ?`}
            </h3>
            <div className="modal-action">
              <button type="button" className="btn btn-ghost min-h-11" onClick={() => setConfirming(false)}>
                Annuler
              </button>
              <button type="button" className="btn btn-primary min-h-11" onClick={send}>
                Envoyer
              </button>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
