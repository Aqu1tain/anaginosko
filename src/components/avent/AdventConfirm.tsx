"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { confirmAdvent } from "../../lib/api";

export default function AdventConfirm({ token, newsletter }: { token: string; newsletter: boolean }) {
  const [state, setState] = useState<"pending" | "done" | "error">(token ? "pending" : "error");

  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    confirmAdvent(token, newsletter)
      .then(() => setState("done"))
      .catch(() => setState("error"));
  }, [token, newsletter]);

  return (
    <div className="mx-auto max-w-sm pb-12 pt-12 text-center">
      <h1 className="text-3xl font-bold tracking-tight">
        {state === "done" ? "Inscription confirmée" : state === "pending" ? "Confirmation…" : "Lien invalide ou expiré"}
      </h1>
      {state !== "pending" && (
        <Link href="/avent" className="btn btn-primary mt-6 min-h-11 rounded-full px-5">
          Ouvrir le calendrier
        </Link>
      )}
    </div>
  );
}
