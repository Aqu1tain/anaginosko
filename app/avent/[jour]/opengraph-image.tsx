import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { adventCard, articleCard } from "@/app/_og/cards";
import { adventDateLabel, openDay, resolveAdventDay } from "@/lib/avent";

export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";
export const alt = "Calendrier de l’Avent · Anaginosko";
export const dynamic = "force-dynamic";

const toJpeg = (buf: Buffer) => sharp(buf).resize(size.width, size.height, { fit: "cover" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();

const reply = (buf: Buffer) => new Response(new Uint8Array(buf), { headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=3600" } });

const localImage = (src: string) => {
  const publicDir = path.join(process.cwd(), "public");
  const file = path.resolve(publicDir, `.${src}`);
  return src.startsWith("/") && file.startsWith(publicDir + path.sep) ? readFile(file).catch(() => null) : Promise.resolve(null);
};

export default async function Image({ params }: { params: Promise<{ jour: string }> }) {
  const { jour } = await params;
  const day = /^\d{1,2}$/.test(jour) ? openDay(Number(jour)) : null;
  const cover = day?.image && (await localImage(day.image.src));
  if (cover) return reply(await toJpeg(cover));

  const d = day && (await resolveAdventDay(day));
  const card = await (d
    ? adventCard({ date: adventDateLabel(d.day), title: d.title, reference: d.reference, greek: d.greek[0]?.text ?? null })
    : articleCard({ category: "Avent", title: "Calendrier de l’Avent", excerpt: "", author: null }));
  return reply(await toJpeg(Buffer.from(await card.arrayBuffer())));
}
