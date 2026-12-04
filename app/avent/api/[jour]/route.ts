import { NextResponse } from "next/server";
import { ADVENT_YEAR, openDay, resolveAdventDay } from "@/lib/avent";
import { SITE } from "@/lib/seo";

const absolute = (src: string) => (/^https?:\/\//.test(src) ? src : `${SITE}${src}`);

// Case du jour pour les e-mails envoyés par l'API ; 404 tant qu'elle n'est pas ouverte.
export async function GET(_req: Request, { params }: { params: Promise<{ jour: string }> }) {
  const { jour } = await params;
  const day = /^\d{1,2}$/.test(jour) ? openDay(Number(jour)) : null;
  if (!day) return NextResponse.json({ error: "Case introuvable." }, { status: 404 });

  const d = await resolveAdventDay(day);
  return NextResponse.json(
    {
      year: ADVENT_YEAR,
      day: d.day,
      date: d.date,
      title: d.title,
      reference: d.reference,
      url: `${SITE}/avent/${d.day}`,
      readUrl: `${SITE}${d.readHref}`,
      greek: d.greek,
      french: d.french,
      word: d.word && { grec: d.word.grec, lemme: d.word.lemme, gloss: d.word.gloss, url: `${SITE}${d.word.href}` },
      context: d.context,
      image: d.image ? { url: absolute(d.image.src), alt: d.image.alt, credit: d.image.credit } : null,
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
