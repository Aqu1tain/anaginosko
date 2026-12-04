"use client";

import { Children, useRef, useState } from "react";
import Chevron from "@/src/components/Chevron";

// Choix entre plusieurs messes du jour, entre deux formes d'une lecture ou entre
// les lectures d'une messe : les panneaux sont tous rendus côté serveur, un seul
// est visible. `steps` fige les onglets en haut et propose la lecture suivante.
export default function Choice({
  label,
  options,
  initial = 0,
  steps = false,
  children,
}: {
  label: string;
  options: string[];
  initial?: number;
  steps?: boolean;
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(initial);
  const top = useRef<HTMLDivElement>(null);
  const panels = Children.toArray(children);
  const next = steps && active < options.length - 1 ? active + 1 : null;

  const go = (idx: number) => {
    setActive(idx);
    if (steps && top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: "start" });
  };

  return (
    <div>
      <div ref={top} className={steps ? "scroll-mt-14" : undefined} />
      <div
        role="tablist"
        aria-label={label}
        className={`flex flex-wrap gap-2 ${steps ? "sticky top-14 z-10 -mx-4 bg-base-100/95 px-4 py-3 backdrop-blur wide:mx-0 wide:px-0" : ""}`}
      >
        {options.map((option, idx) => (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={idx === active}
            onClick={() => go(idx)}
            className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-colors ${
              idx === active ? "bg-primary text-primary-content" : "bg-base-200 hover:text-accent"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      {panels.map((panel, idx) => (
        <div key={idx} role="tabpanel" hidden={idx !== active}>
          {panel}
        </div>
      ))}
      {next !== null && (
        <button type="button" onClick={() => go(next)} className="btn btn-outline btn-sm mt-8 gap-1.5">
          {options[next]}
          <Chevron to="right" />
        </button>
      )}
    </div>
  );
}
