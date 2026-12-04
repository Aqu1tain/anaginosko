import type { MetadataRoute } from "next";
import { loadBooksFs, loadLemmasFs } from "@/lib/nt-server";
import { CORPORA } from "@/src/data/corpus";
import { listPublished } from "@/lib/articles";
import { listProfiles } from "@/lib/profiles";
import { RITES } from "@/lib/lectionnaire";
import { lessonPath, publishedCourses } from "@/lib/learn";
import { ADVENT_DAYS, openedCount } from "@/lib/avent";

const BASE = "https://anaginosko.fr";

// Les articles sont publiés au runtime (ARTICLES_DIR), hors build : sans revalidate
// le sitemap resterait figé à l'état du build et ne les inclurait jamais.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Pas de date pour les pages de corpus : une date fictive, renouvelée à chaque
  // régénération, ferait recrawler les 20 000 URL toutes les heures.
  const url = (p: string) => ({ url: `${BASE}${p}` });

  const articleUrls: MetadataRoute.Sitemap = listPublished().map((a) => ({
    url: `${BASE}/articles/${a.slug}`,
    lastModified: new Date(a.updatedAt),
  }));

  const profileUrls: MetadataRoute.Sitemap = listProfiles().map((p) => ({
    url: `${BASE}/contributeurs/${p.slug}`,
    lastModified: new Date(p.updatedAt),
  }));

  const corpusUrls: MetadataRoute.Sitemap = [];
  for (const c of CORPORA) {
    const books = await loadBooksFs(c);
    corpusUrls.push(url(c.routePrefix), url(c.concordanceBase));
    for (const b of books) {
      corpusUrls.push(url(`${c.routePrefix}/${b.id}`));
      const chs = b.chapterList ?? Array.from({ length: b.chapters }, (_, i) => i + 1);
      for (const ch of chs) corpusUrls.push(url(`${c.routePrefix}/${b.id}/${ch}`));
    }
    // Les fiches-lemmes : le plus gros actif de contenu du site (définitions
    // Bailly, occurrences, répartition). Sans elles, le corpus lexical est
    // invisible des moteurs.
    for (const e of await loadLemmasFs(c)) {
      corpusUrls.push(url(`${c.concordanceBase}/${encodeURIComponent(e.lemma)}`));
    }
  }

  return [
    url("/"),
    url("/a-propos"),
    url("/apprendre"),
    ...publishedCourses().flatMap((c) => [
      url(`/apprendre/${c.slug}`),
      ...c.parts.flatMap((p) => p.lessons.map((l) => url(lessonPath(c, l)))),
    ]),
    url("/lectures"),
    ...RITES.map((r) => url(`/lectures/${r.slug}`)),
    url("/avent"),
    ...ADVENT_DAYS.slice(0, openedCount()).map((d) => url(`/avent/${d.day}`)),
    url("/alphabet"),
    url("/prononciation"),
    url("/contributeurs"),
    url("/mentions"),
    url("/confidentialite"),
    url("/conditions"),
    url("/articles"),
    ...corpusUrls,
    ...articleUrls,
    ...profileUrls,
  ];
}
