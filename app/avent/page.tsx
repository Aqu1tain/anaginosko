import type { Metadata } from "next";
import Link from "next/link";
import { ADVENT_DAYS, adventDateLabel, adventReference, isAdventSeason, openedCount } from "@/lib/avent";
import { todayInParis } from "@/lib/lectionnaire";
import { pageMetadata } from "@/lib/seo";
import AdventSubscribe from "@/src/components/avent/AdventSubscribe";

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Calendrier de l’Avent",
  description:
    "Du 1er au 25 décembre, un passage de la Bible en grec chaque jour : prophéties de la Septante et récits de l’enfance, avec la traduction française et un mot à découvrir.",
  path: "/avent",
});

const cell = "flex flex-col rounded-box p-4 sm:min-h-28";

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export default function Page() {
  const today = todayInParis();
  const opened = openedCount(today);
  const current = isAdventSeason(today) ? opened : 0;

  return (
    <div className="pb-12 pt-6">
      <header className="flex flex-col gap-6 wide:flex-row wide:items-end wide:justify-between wide:gap-12">
        <h1 className="font-greek text-3xl font-bold leading-tight wide:text-5xl">Calendrier de l’Avent</h1>
        <AdventSubscribe className="wide:w-[34rem] wide:shrink-0" />
      </header>

      <ol className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 wide:mt-10 wide:grid-cols-5 wide:gap-4">
        {ADVENT_DAYS.map((d) => {
          const date = adventDateLabel(d.day);
          if (d.day > opened)
            return (
              <li key={d.day} className={`${cell} flex-row items-center justify-between bg-base-200 text-base-content/60 sm:flex-col sm:items-start sm:justify-start`} aria-label={`${date}, à venir`}>
                <span className="font-greek text-3xl font-bold leading-none tabular-nums">{d.day}</span>
                <span className="sm:mt-auto sm:pt-3">
                  <LockIcon />
                </span>
              </li>
            );
          const isToday = d.day === current;
          return (
            <li key={d.day}>
              <Link
                href={`/avent/${d.day}`}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${date} : ${d.title}`}
                className={`${cell} h-full border transition-colors ${
                  isToday
                    ? "border-primary bg-primary text-primary-content"
                    : "border-base-300 bg-base-100 hover:border-base-content/30"
                }`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-greek text-3xl font-bold leading-none tabular-nums">{d.day}</span>
                  {isToday && <span className="text-sm font-medium">Aujourd’hui</span>}
                </span>
                <span className="mt-auto pt-3 font-semibold leading-snug">{d.title}</span>
                <span className={`mt-1 text-sm ${isToday ? "text-primary-content/80" : "text-base-content/70"}`}>
                  {adventReference(d)}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
