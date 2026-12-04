import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ADVENT_DAYS, adventDateLabel, adventReference, openDay, openedCount, resolveAdventDay } from "@/lib/avent";
import { clip, pageMetadata } from "@/lib/seo";
import PassageGreek from "@/app/lectures/_components/PassageGreek";
import AdventSubscribe from "@/src/components/avent/AdventSubscribe";
import Chevron from "@/src/components/Chevron";

export const revalidate = 300;
export const generateStaticParams = async () => [];

type Props = { params: Promise<{ jour: string }> };

const dayOf = async (params: Props["params"]) => {
  const { jour } = await params;
  return /^\d{1,2}$/.test(jour) ? openDay(Number(jour)) : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await dayOf(params);
  if (!d) return {};
  return pageMetadata({
    title: `${d.title}, ${adventDateLabel(d.day)}`,
    description: `${adventReference(d)} en grec et en français. ${clip(d.context, 120)}`,
    path: `/avent/${d.day}`,
    type: "article",
  });
}

function DayLink({ day, to }: { day: number; to: "left" | "right" }) {
  const d = ADVENT_DAYS.find((x) => x.day === day)!;
  return (
    <Link
      href={`/avent/${day}`}
      rel={to === "left" ? "prev" : "next"}
      className={`group flex min-h-11 items-center gap-3 rounded-box px-2 py-2 hover:bg-base-200 ${to === "right" ? "ml-auto text-right" : ""}`}
    >
      {to === "left" && <Chevron to="left" />}
      <span className="flex flex-col">
        <span className="text-sm text-base-content/70">{adventDateLabel(day)}</span>
        <span className="font-medium group-hover:text-accent">{d.title}</span>
      </span>
      {to === "right" && <Chevron to="right" />}
    </Link>
  );
}

export default async function Page({ params }: Props) {
  const day = await dayOf(params);
  if (!day) notFound();
  const d = await resolveAdventDay(day);
  const french = Object.fromEntries(d.french.map((f) => [f.v, f.text]));

  return (
    <article className="pb-12 pt-6">
      <Link href="/avent" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-base-content/80 hover:text-accent">
        <Chevron to="left" />
        Calendrier de l’Avent
      </Link>

      <header className="mt-4 rounded-box bg-advent px-6 py-7 text-advent-content wide:px-10 wide:py-9">
        <p className="inline-flex items-center gap-2 font-medium text-advent-gold">
          <span className="font-greek text-2xl font-bold leading-none tabular-nums">{d.day}</span>
          {adventDateLabel(d.day)}
        </p>
        <h1 className="mt-2 font-greek text-3xl font-bold leading-tight wide:text-5xl">{d.title}</h1>
        <p className="mt-2 text-lg text-advent-content/80">{d.reference}</p>
      </header>

      <div className="mt-8 grid gap-10 wide:grid-cols-[minmax(0,1fr)_22rem] wide:gap-14">
        <div className="min-w-0">
          {d.image && (
            <figure className="mb-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.image.src} alt={d.image.alt} className="max-h-[28rem] w-full rounded-box object-cover" />
              <figcaption className="mt-2 text-xs text-base-content/70">{d.image.credit}</figcaption>
            </figure>
          )}
          <PassageGreek text={d.text} verses={d.verses} french={french} />
          {d.credit && <p className="mt-3 text-xs text-base-content/70">Traduction : {d.credit}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-box border-l-4 border-advent-gold bg-base-200 px-5 py-4">
            <p className="font-medium">Tout le chapitre, mot à mot, dans le lecteur</p>
            <Link href={d.readHref} className="btn min-h-11 gap-1.5 rounded-full border-0 bg-advent px-5 text-advent-content hover:bg-advent-soft">
              Lire le passage en entier
              <Chevron to="right" />
            </Link>
          </div>
        </div>

        <aside className="flex flex-col gap-8">
          {d.word && (
            <section className="rounded-box border-t-4 border-advent-gold bg-base-100 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-base-content/70">Mot du jour</h2>
              <p lang="grc" className="mt-2 font-greek text-4xl leading-tight text-advent-ink">{d.word.grec}</p>
              {d.word.lemme !== d.word.grec && (
                <p lang="grc" className="mt-1 font-greek text-lg text-base-content/80">{d.word.lemme}</p>
              )}
              {d.word.gloss && (
                <p className="mt-3 text-sm leading-relaxed text-base-content/80">
                  {clip(d.word.gloss, 200)}{" "}
                  <a
                    href={`https://bailly.app/${encodeURIComponent(d.word.glossUri!)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link whitespace-nowrap"
                  >
                    Bailly
                  </a>
                </p>
              )}
            </section>
          )}

          <section>
            <h2 className="text-lg font-semibold">Contexte</h2>
            <p className="mt-2 max-w-[60ch] leading-relaxed text-base-content/85">{d.context}</p>
          </section>

          {d.word && (
            <Link href={d.word.href} className="btn btn-outline min-h-11 self-start rounded-full px-5">
              Voir le mot dans le texte
            </Link>
          )}
        </aside>
      </div>

      <nav aria-label="Jours du calendrier" className="mt-12 flex flex-wrap items-center gap-3 border-t border-base-300 pt-4">
        {d.day > 1 && <DayLink day={d.day - 1} to="left" />}
        {d.day < openedCount() && <DayLink day={d.day + 1} to="right" />}
      </nav>

      <AdventSubscribe className="mt-8 max-w-3xl" />
    </article>
  );
}
