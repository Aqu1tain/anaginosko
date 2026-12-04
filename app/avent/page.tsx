import type { Metadata } from "next";
import Link from "next/link";
import { ADVENT_DAYS, adventDateLabel, adventReference, isAdventSeason, openedCount } from "@/lib/avent";
import { todayInParis } from "@/lib/lectionnaire";
import { pageMetadata } from "@/lib/seo";
import AdventSubscribe from "@/src/components/avent/AdventSubscribe";
import AdventWreath, { litCandles } from "@/src/components/avent/AdventWreath";
import AdventInviteAdmin from "@/src/components/avent/AdventInviteAdmin";
import Chevron from "@/src/components/Chevron";

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Calendrier de l’Avent",
  description:
    "Du 1er au 25 décembre, un passage de la Bible en grec chaque jour : prophéties de la Septante et récits de l’enfance, avec la traduction française et un mot à découvrir.",
  path: "/avent",
});

const cell = "relative flex flex-col rounded-box p-4 sm:min-h-32";

// Portes fermées aux couleurs du temps liturgique : violet, rose le dimanche de
// Gaudete (13), or pour Noël.
const doorTone = (day: number) =>
  day === 25
    ? "bg-advent-gold text-advent"
    : day === 13
      ? "bg-advent-rose text-advent-content"
      : "bg-advent-soft text-advent-gold";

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
      <header className="relative overflow-hidden rounded-box bg-advent px-6 py-8 text-advent-content wide:px-10 wide:py-10">
        <div className="flex flex-col gap-8 wide:flex-row wide:items-center wide:justify-between wide:gap-12">
          <div className="flex items-center gap-6">
            <AdventWreath lit={litCandles(today)} />
            <div>
              <h1 className="font-greek text-3xl font-bold leading-tight wide:text-5xl">Calendrier de l’Avent</h1>
              <p className="mt-2 text-advent-content/80">Une lecture en grec chaque matin jusqu’à Noël</p>
            </div>
          </div>
          <AdventSubscribe className="text-base-content wide:w-[30rem] wide:shrink-0" />
        </div>
      </header>

      <ol className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 wide:mt-10 wide:grid-cols-5 wide:gap-4">
        {ADVENT_DAYS.map((d) => {
          const date = adventDateLabel(d.day);
          if (d.day > opened)
            return (
              <li
                key={d.day}
                className={`${cell} flex-row items-center justify-between sm:flex-col sm:items-start sm:justify-start ${doorTone(d.day)}`}
                aria-label={`${date}, à venir`}
              >
                <span className="font-greek text-4xl font-bold leading-none tabular-nums">{d.day}</span>
                <span className="opacity-70 sm:mt-auto sm:pt-3">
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
                className={`${cell} group h-full border-t-4 bg-base-100 shadow-sm transition-shadow hover:shadow-md ${
                  isToday ? "border-advent-gold ring-2 ring-advent-gold" : d.day === 13 ? "border-advent-rose" : "border-advent-soft"
                }`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-greek text-4xl font-bold leading-none tabular-nums text-advent-ink">{d.day}</span>
                  {isToday && <span className="rounded-full bg-advent-gold px-2.5 py-0.5 text-xs font-semibold text-advent">Aujourd’hui</span>}
                </span>
                <span className="mt-auto pt-3 font-semibold leading-snug">{d.title}</span>
                <span className="mt-1 text-sm text-base-content/70">{adventReference(d)}</span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-advent-ink group-hover:underline">
                  Lire
                  <Chevron to="right" />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <AdventInviteAdmin />
    </div>
  );
}
