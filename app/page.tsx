import type { Metadata } from "next";
import Link from "next/link";
import type { Text } from "../src/data/texts";
import { loadBooksFs, loadChapterFs, loadLemmasFs } from "../lib/nt-server";
import { NT, LXX, type ChapterId } from "../src/data/corpus";
import { listPublished } from "../lib/articles";
import { publicAuthor } from "../lib/profiles";
import { CATEGORY_LABEL } from "../src/components/articles/labels";
import Avatar from "../src/components/profile/Avatar";
import ResumeReading from "./_components/ResumeReading";
import RefJump from "../src/components/RefJump";
import HeroVerse, { type HeroWord } from "../src/components/HeroVerse";
import BibleNavigator, { type NavCorpus } from "../src/components/BibleNavigator";
import { loadBibleNav } from "../lib/bibleNav";
import { SITE_PITCH } from "../lib/seo";
import { loadSiteFacts } from "../lib/siteFacts";
import { isAdventSeason } from "../lib/avent";
import Chevron from "../src/components/Chevron";

export const metadata: Metadata = {
  description: `${SITE_PITCH} Sans publicité ni inscription.`,
  alternates: { canonical: "/" },
};

// Les articles sont publiés au runtime (ARTICLES_DIR) : l'accueil se régénère
// périodiquement pour les refléter (et immédiatement via revalidatePath à la
// publication). Sans cela, la page resterait figée à l'état du build.
export const revalidate = 300;

const TIPEEE = "https://fr.tipeee.com/anaginosko";

const SHORTCUTS = [
  { href: "/lectures", label: "Lectures du jour" },
  { href: "/nt/jn/1", label: "Prologue de Jean" },
  { href: "/nt/mt/5", label: "Béatitudes" },
  { href: "/lxx/gen/1", label: "Genèse 1" },
  { href: `/concordance/${encodeURIComponent("ἀγάπη")}`, label: "ἀγάπη", greek: true },
];

const chip = "inline-flex min-h-11 items-center rounded-full bg-base-300 px-4 text-[0.95rem] transition-colors hover:text-accent";
const sectionTitle = "font-greek text-3xl font-bold leading-tight wide:text-4xl";

function Hero({ verse, french, word, start, advent }: { verse: Text; french: string | null; word: HeroWord | null; start: string; advent: boolean }) {
  return (
    <section className="grid gap-10 pt-8 wide:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] wide:items-center wide:gap-14 wide:pt-16">
      <div>
        <h1 className="font-greek text-4xl font-bold leading-[1.08] tracking-tight wide:text-6xl">
          La Bible en grec
        </h1>
        <p className="mt-5 max-w-[40ch] text-lg leading-relaxed text-base-content/80 wide:text-xl">
          Le Nouveau Testament et la Septante, mot à mot.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={start} className="btn btn-primary btn-lg rounded-full px-7">
            Commencer à lire
          </Link>
          <Link href="/concordance" className="btn btn-outline btn-primary btn-lg rounded-full px-7">
            Explorer la concordance
          </Link>
        </div>
        {advent && (
          <Link href="/avent" className="mt-5 inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary hover:underline">
            Calendrier de l’Avent
            <Chevron to="right" />
          </Link>
        )}
      </div>
      <HeroVerse text={verse} french={french} word={word} />
    </section>
  );
}

function Jump({ books }: { books: { id: string; name: string; chapters: number; chapterList?: ChapterId[]; routePrefix: string }[] }) {
  return (
    <section className="mt-14 rounded-box bg-base-200 px-5 py-7 wide:mt-28 wide:px-10 wide:py-10">
      <label htmlFor="aller" className="block font-semibold">
        Aller à un passage ou à un mot
      </label>
      <div className="mt-3">
        <RefJump id="aller" books={books} routePrefix={NT.routePrefix} placeholder="Jean 3, 16 ou λόγος" submitLabel="Ouvrir" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <ResumeReading />
        {SHORTCUTS.map((s) => (
          <Link key={s.href} href={s.href} lang={s.greek ? "grc" : undefined} className={`${chip} ${s.greek ? "font-greek text-lg" : ""}`}>
            {s.label}
          </Link>
        ))}
      </div>
    </section>
  );
}

function Browse({ corpora }: { corpora: NavCorpus[] }) {
  return (
    <section className="mt-16 wide:mt-20">
      <h2 className={sectionTitle}>Parcourir la Bible</h2>
      <div className="mt-6 rounded-box border border-base-300 bg-base-100 p-5 wide:p-7">
        <BibleNavigator corpora={corpora} />
      </div>
    </section>
  );
}

function Figures({ figures }: { figures: { href: string; value: number; label: string }[] }) {
  return (
    <section className="mt-24 grid gap-8 sm:grid-cols-2 wide:mt-32 wide:grid-cols-4">
      {figures.map((f) => (
        <Link key={f.href} href={f.href} className="group flex flex-col gap-2">
          <span className="font-greek text-5xl leading-none tabular-nums wide:text-6xl">{f.value.toLocaleString("fr-FR")}</span>
          <span className="text-lg transition-colors group-hover:text-accent">{f.label}</span>
        </Link>
      ))}
    </section>
  );
}

// Derniers articles publiés, en cartes. Absents tant que rien n'est publié (pas de
// section vide).
function LatestArticles() {
  const latest = listPublished().slice(0, 3);
  if (latest.length === 0) return null;
  return (
    <section className="mt-24 wide:mt-32">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className={sectionTitle}>Derniers articles</h2>
        <Link href="/articles" className="font-semibold text-primary hover:underline">
          Tous les articles
        </Link>
      </div>
      <div className="mt-8 grid gap-4 wide:grid-cols-3">
        {latest.map((a) => {
          const author = publicAuthor(a.author.userId, a.author.name);
          return (
            <Link
              key={a.id}
              href={`/articles/${a.slug}`}
              className="group flex flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 transition-all hover:border-base-content/20 hover:shadow-md"
            >
              {a.cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.cover} alt="" className="h-40 w-full object-cover" loading="lazy" />
              )}
              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {CATEGORY_LABEL[a.category]}
                </p>
                <h3 className="mt-1.5 text-lg font-semibold leading-snug group-hover:text-primary">{a.title}</h3>
                {a.excerpt && <p className="mt-1.5 line-clamp-3 text-sm text-base-content/80">{a.excerpt}</p>}
                <div className="mt-auto flex items-center gap-2 pt-4 text-xs text-base-content/70">
                  <Avatar name={author.name} photo={author.photo} size={22} />
                  <span className="min-w-0 truncate">{author.name}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function Support() {
  return (
    <section
      data-nosnippet=""
      className="mt-14 flex flex-col gap-5 rounded-box bg-base-200 px-5 py-7 wide:mt-16 wide:flex-row wide:items-center wide:justify-between wide:px-10 wide:py-9"
    >
      <p className="max-w-[52ch] text-lg leading-relaxed text-base-content/80">
        Gratuit et sans publicité, Anaginosko vit de vos dons.
      </p>
      <a href={TIPEEE} target="_blank" rel="noreferrer noopener" className="btn btn-accent btn-lg self-start rounded-full px-7 wide:self-auto">
        Nous soutenir
      </a>
    </section>
  );
}

export default async function Home() {
  const [ntBooks, lxxBooks, ntLemmas, jn1, bibleNav, facts] = await Promise.all([
    loadBooksFs(NT),
    loadBooksFs(LXX),
    loadLemmasFs(NT),
    loadChapterFs("jn", 1, NT),
    loadBibleNav(),
    loadSiteFacts(),
  ]);
  // Recherche de référence globale : NT et LXX fusionnés, chaque livre pointe vers
  // son corpus (les noms et ids ne se chevauchent pas entre les deux).
  const allBooks = [
    ...ntBooks.map((b) => ({ id: b.id, name: b.name, chapters: b.chapters, routePrefix: NT.routePrefix })),
    ...lxxBooks.map((b) => ({ id: b.id, name: b.name, chapters: b.chapters, chapterList: b.chapterList, routePrefix: LXX.routePrefix })),
  ];
  // Verset vitrine (Jean 1,1) réduit au 1er verset : charge légère, rendu interactif
  // par HeroVerse via le SheetContext global.
  const verse: Text = { ...jn1, francais: null, mots: (jn1.mots ?? []).filter((m) => m.verse === 1) };
  const logos = ntLemmas.find((e) => e.lemma === "λόγος");
  const word = logos ? { lemma: logos.lemma, gloss: "parole", nature: logos.nature.toLowerCase(), count: logos.count } : null;

  return (
    <div>
      <Hero verse={verse} french={jn1.francais?.["1"] ?? null} word={word} start="/nt/jn/1" advent={isAdventSeason()} />
      <Jump books={allBooks} />
      <Browse corpora={bibleNav} />
      <Figures
        figures={[
          { href: "/nt", value: facts.nt.books, label: "livres du Nouveau Testament" },
          { href: "/lxx", value: facts.lxx.books, label: "livres de la Septante" },
          { href: "/concordance", value: facts.lemmas, label: "mots grecs dans la concordance" },
          { href: "/a-propos", value: facts.baillyNotices, label: "notices du Bailly" },
        ]}
      />
      <LatestArticles />
      <Support />
    </div>
  );
}
