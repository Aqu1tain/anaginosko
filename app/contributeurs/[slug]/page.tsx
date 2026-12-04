import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProfileBySlug } from "@/lib/profiles";
import { listPublished } from "@/lib/articles";
import { CATEGORY_LABEL } from "@/src/components/articles/labels";
import Avatar from "@/src/components/profile/Avatar";
import SocialIcon from "@/src/components/profile/SocialIcon";
import { socialNetwork } from "@/src/components/profile/socialNetworks";
import JsonLd from "@/app/_components/JsonLd";

export const dynamic = "force-dynamic";

const SITE = "https://anaginosko.fr";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProfileBySlug(slug);
  if (!p) return { title: "Profil introuvable", robots: { index: false, follow: false } };
  return {
    title: p.displayName,
    description: p.bio ? p.bio.slice(0, 200) : `Profil de ${p.displayName} sur Anaginosko.`,
    alternates: { canonical: `/contributeurs/${p.slug}` },
  };
}

export default async function ContributorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProfileBySlug(slug);
  if (!p) notFound();

  const articles = listPublished().filter((a) => a.author.userId === p.userId);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: p.displayName,
      ...(p.fullName && p.fullName !== p.displayName ? { alternateName: p.fullName } : {}),
      ...(p.bio ? { description: p.bio } : {}),
      ...(p.photo ? { image: `${SITE}${p.photo}` } : {}),
      ...(p.links.length ? { sameAs: p.links.map((l) => l.url) } : {}),
      url: `${SITE}/contributeurs/${p.slug}`,
    },
  };

  return (
    <div className="mx-auto max-w-2xl pb-12 pt-6">
      <JsonLd data={jsonLd} />

      <header className="flex flex-col items-center text-center">
        <Avatar name={p.displayName} photo={p.photo} size={112} />
        <h1 className="mt-4 text-3xl font-bold tracking-tight">{p.displayName}</h1>
        {p.fullName && p.fullName !== p.displayName && (
          <p className="mt-1 text-base-content/80">{p.fullName}</p>
        )}
        {p.bio && <p className="mt-3 max-w-prose whitespace-pre-wrap text-base-content/80">{p.bio}</p>}
        {p.links.length > 0 && (
          <ul className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {p.links.map((l, i) => {
              const network = socialNetwork(l.url);
              return (
                <li key={i}>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    aria-label={network?.name}
                    title={network?.name}
                    className={network ? "btn btn-outline btn-circle h-11 w-11" : "btn btn-outline btn-sm"}
                  >
                    {network ? <SocialIcon network={network} /> : l.label}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </header>

      <section className="mt-12">
        <h2 className="text-lg font-semibold">
          Articles{articles.length > 0 ? ` (${articles.length})` : ""}
        </h2>
        {articles.length === 0 ? (
          <p className="mt-3 text-sm text-base-content/70">Aucun article publié.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {articles.map((a) => (
              <li key={a.id}>
                <Link href={`/articles/${a.slug}`} className="group block rounded-box border border-base-300 p-4 transition-colors hover:border-primary/40">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold uppercase tracking-wide text-primary/80">{CATEGORY_LABEL[a.category]}</span>
                    {a.publishedAt && (
                      <time className="text-base-content/70">{new Date(a.publishedAt).toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric" })}</time>
                    )}
                  </div>
                  <h3 className="mt-1 font-semibold group-hover:text-primary">{a.title}</h3>
                  {a.excerpt && <p className="mt-1 line-clamp-2 text-sm text-base-content/80">{a.excerpt}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
