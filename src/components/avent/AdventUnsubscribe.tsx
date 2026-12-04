"use client";

import Link from "next/link";
import { useState } from "react";
import { unsubscribeAdvent } from "../../lib/api";

export default function AdventUnsubscribe({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">(token ? "idle" : "error");

  const confirm = () => {
    setState("busy");
    unsubscribeAdvent(token)
      .then(() => setState("done"))
      .catch(() => setState("error"));
  };

  if (state === "done" || (state === "error" && !token))
    return (
      <div className="mx-auto max-w-sm pb-12 pt-12 text-center">
        <h1 className="text-3xl font-bold tracking-tight">{state === "done" ? "Désinscription confirmée" : "Lien invalide"}</h1>
        <Link href="/avent" className="btn btn-outline mt-6 min-h-11 rounded-full px-5">
          Ouvrir le calendrier
        </Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-sm pb-12 pt-12 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Calendrier de l’Avent</h1>
      <button type="button" onClick={confirm} disabled={state === "busy"} className="btn btn-primary mt-6 min-h-11 rounded-full px-5">
        Me désinscrire
      </button>
      {state === "error" && (
        <p role="alert" className="mt-3 text-sm text-error">
          Désinscription impossible. Réessayez plus tard.
        </p>
      )}
    </div>
  );
}
