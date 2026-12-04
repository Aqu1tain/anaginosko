import Link from "next/link";
import { ADVENT_DAYS, adventReference, isAdventSeason, openedCount } from "@/lib/avent";
import Chevron from "@/src/components/Chevron";

// Encart vers la case du jour du calendrier de l'Avent, du 1er au 25 décembre.
export default function AdventPromo({ className = "" }: { className?: string }) {
  if (!isAdventSeason()) return null;
  const d = ADVENT_DAYS.find((x) => x.day === openedCount());
  if (!d) return null;
  return (
    <Link
      href={`/avent/${d.day}`}
      className={`group flex max-w-md items-center gap-4 rounded-box bg-advent px-5 py-4 text-advent-content transition-colors hover:bg-advent-soft ${className}`}
    >
      <span className="font-greek text-4xl font-bold leading-none tabular-nums text-advent-gold">{d.day}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-advent-gold">Calendrier de l’Avent</span>
        <span className="block truncate font-medium">{d.title}</span>
        <span className="block text-sm text-advent-content/75">{adventReference(d)}</span>
      </span>
      <Chevron to="right" />
    </Link>
  );
}
