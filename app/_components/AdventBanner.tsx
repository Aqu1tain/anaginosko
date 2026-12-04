"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Chevron from "@/src/components/Chevron";

const KEY = "anaginosko:avent-2026-banner";
const parisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

// Bandeau fermable vers le calendrier de l'Avent, du 1er au 25 décembre 2026.
export default function AdventBanner() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const today = parisToday();
    let closed = false;
    try {
      closed = localStorage.getItem(KEY) === "1";
    } catch {}
    setShown(!closed && today >= "2026-12-01" && today <= "2026-12-25");
  }, []);

  useEffect(() => {
    if (!shown) return;
    document.documentElement.style.setProperty("--banner-h", "2.75rem");
    return () => {
      document.documentElement.style.removeProperty("--banner-h");
    };
  }, [shown]);

  if (!shown) return null;

  const close = () => {
    setShown(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };

  return (
    <div className="bg-advent text-advent-content">
      <div className="mx-auto flex min-h-11 max-w-[84rem] items-center gap-3 pl-4 pr-1 text-sm">
        <Link href="/avent" className="flex min-h-11 flex-1 items-center justify-center gap-x-2 py-1 text-center hover:underline">
          <span className="font-semibold text-advent-gold">Calendrier de l’Avent</span>
          <span className="hidden sm:inline">Une lecture en grec chaque matin jusqu’à Noël</span>
          <Chevron to="right" />
        </Link>
        <button type="button" onClick={close} aria-label="Fermer" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-advent-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
