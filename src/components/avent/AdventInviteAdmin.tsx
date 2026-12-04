"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { can, fetchAdventInvitation, sendAdventDay, startAdventInvitation, type AdventInvitation } from "../../lib/api";

type Action = "invite" | "day";

const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

// Invitation des comptes et envoi de la lecture du jour, réservés à la permission
// « Comptes ». Hors production, l'API n'accepte qu'une adresse de test.
export default function AdventInviteAdmin() {
  const { user } = useAuth();
  const allowed = can(user, "accounts");
  const [info, setInfo] = useState<AdventInvitation | null>(null);
  const [only, setOnly] = useState("");
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!allowed) return;
    const load = () => fetchAdventInvitation().then(setInfo).catch(() => {});
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [allowed]);

  if (!allowed || !info) return null;

  const target = only.trim();
  const run = async (action: Action) => {
    setConfirming(null);
    setError("");
    try {
      setInfo(await (action === "invite" ? startAdventInvitation(target || undefined) : sendAdventDay(target || undefined)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
    }
  };

  const invite = info.lastInvite;
  const daily = info.daily;
  const question =
    confirming === "invite"
      ? target
        ? `Envoyer l’invitation à ${target} ?`
        : `Envoyer l’invitation à ${info.pending} comptes ?`
      : target
        ? `Envoyer la lecture du jour à ${target} ?`
        : "Envoyer la lecture du jour aux inscrits qui ne l’ont pas reçue ?";

  return (
    <section className="mt-10 rounded-box border border-base-300 p-5">
      <h2 className="font-semibold">Envois</h2>
      <ul className="mt-2 space-y-1 text-sm tabular-nums text-base-content/80">
        <li>
          Invitation : {info.pending} à inviter · {info.invited} invités · {info.subscribed} inscrits
          {info.running && " · envoi en cours"}
        </li>
        {invite && (
          <li>
            Dernière invitation ({time(invite.at)}
            {invite.only ? `, test à ${invite.only}` : ""}) : {invite.total === 0 ? "aucun compte visé" : `${invite.sent} envoyée${invite.sent > 1 ? "s" : ""}, ${invite.failed} échec${invite.failed > 1 ? "s" : ""}`}
            {invite.error && <span className="text-error"> · {invite.error}</span>}
          </li>
        )}
        <li>
          Lecture du jour : envoi automatique {daily.enabled ? "actif" : "inactif"}
          {daily.day ? ` · case ${daily.day} reçue par ${daily.sentToday}` : ""}
        </li>
        {daily.lastRun && (
          <li>
            Dernier envoi ({time(daily.lastRun.at)}) :{" "}
            {daily.lastRun.error ? (
              <span className="text-error">{daily.lastRun.error}</span>
            ) : (
              `${daily.lastRun.report?.sent ?? 0} envoyée(s), ${daily.lastRun.report?.failed ?? 0} échec(s)`
            )}
            {daily.lastRun.report?.error && <span className="text-error"> · {daily.lastRun.report.error}</span>}
          </li>
        )}
      </ul>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-56">
          <span className="text-sm font-medium">{info.production ? "Adresse de test (facultatif)" : "Adresse de test"}</span>
          <input type="email" value={only} onChange={(e) => setOnly(e.target.value)} className="input input-bordered mt-1 min-h-11 w-full" />
        </label>
        <button
          type="button"
          disabled={info.running || (!info.production && !target) || (!target && !info.pending)}
          onClick={() => setConfirming("invite")}
          className="btn btn-primary min-h-11 rounded-full px-5"
        >
          {target ? "Tester l’invitation" : "Inviter les comptes"}
        </button>
        <button
          type="button"
          disabled={!daily.day || (!info.production && !target)}
          onClick={() => setConfirming("day")}
          className="btn btn-outline min-h-11 rounded-full px-5"
        >
          {target ? "Tester la lecture du jour" : "Envoyer la lecture du jour"}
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
            <h3 className="text-lg font-semibold">{question}</h3>
            <div className="modal-action">
              <button type="button" className="btn btn-ghost min-h-11" onClick={() => setConfirming(null)}>
                Annuler
              </button>
              <button type="button" className="btn btn-primary min-h-11" onClick={() => run(confirming)}>
                Envoyer
              </button>
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}
