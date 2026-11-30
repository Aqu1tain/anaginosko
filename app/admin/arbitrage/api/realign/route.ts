import { NextResponse } from "next/server";
import { requireEditor, states, effectiveSources, servedText, greekVerses, overrides, giguet, links, materialize, biblionQueue, validatedSet, coverageGaps, GREEK_REF, type Source } from "@/lib/arbitration";
import { parseChapterId } from "@/src/data/corpus";
import { estherAddition } from "@/lib/esther-additions.mjs";

export const dynamic = "force-dynamic";

// Données du réalignement DEUX COLONNES d'un chapitre.
//  - grec : les versets du chapitre courant (colonne GAUCHE, fixe, autorité). Ce sont
//    les SEULS versets que l'enregistrement réécrit.
//  - bande : les versets Giguet du chapitre ET des voisins (ch-1..ch+2), en ordre
//    (colonne DROITE, glissable). Sert à tirer le bon français, y compris d'un chapitre
//    voisin (décalage inter-chapitres type 1 Chroniques), sans toucher aux autres grecs.
//  - drapeaux : versets signalés « à vérifier » par les lecteurs (divergence Phase 2),
//    montrés comme simple alerte, jamais comme un choix A/B.
export async function GET(req: Request) {
  const auth = await requireEditor(req.headers.get("authorization"));
  if (!auth.ok) return NextResponse.json({ error: "Réservé aux contributeurs." }, { status: 401 });
  const url = new URL(req.url);
  const book = url.searchParams.get("book") || "";
  const ch = parseChapterId(url.searchParams.get("ch") ?? "");
  const st = ch === null ? null : states()[book]?.[ch];
  if (ch === null || !st) return NextResponse.json({ error: "Chapitre inconnu." }, { status: 404 });
  if (!st.scaled) return NextResponse.json({ error: "Chapitre non scaled : verrouillé." }, { status: 403 });
  const gv = greekVerses(book, ch);
  if (!gv) return NextResponse.json({ error: "Chapitre grec introuvable." }, { status: 404 });

  const ov = overrides()[book] || {};
  const flagged = new Set(biblionQueue().filter((c) => c.book === book).map((c) => c.grec).filter(Boolean));
  const validated = validatedSet();
  const autoLinks = links()[book] || {};

  const grec = gv.map(({ v, greek }) => {
    const ref = `${ch}:${v}`;
    const sources = (effectiveSources(book, ref) || []) as Source[];
    const single = sources.length === 1 && sources[0].length === 2 ? { ch: sources[0][0], v: sources[0][1] } : null;
    const auto = (autoLinks[ref] ?? null) as Source[] | null;
    return {
      v, greek, ref,
      source: sources, // brut (peut être extrait/multi)
      giguet: single, // le verset Giguet entier assigné, si mapping simple (base du glissement)
      french: servedText(book, ref),
      auto, // lien automatique d'origine, hors arbitrage : base de « revenir à Giguet »
      autoText: auto?.length ? materialize(book, auto) : null,
      maison: ov[ref]?.maison || null,
      by: ov[ref]?.by || null,
      overridden: !!ov[ref],
      flagged: flagged.has(ref),
      validated: validated.has(`${book}:${ref}`),
    };
  });

  // Chapitres Giguet propres au chapitre grec : lui-même, ou pour une addition
  // d'Esther ceux que ses liens auto visent (à défaut, celui où elle s'insère).
  const autoChs = [...new Set(grec.flatMap((g) => g.auto ?? []).map((s) => s[0]))].sort((a, b) => a - b);
  const giguetChs = typeof ch === "number" ? [ch] : autoChs.length ? autoChs : [Number(estherAddition(ch)?.units[0].split(":")[0])];

  // Bande Giguet : chapitres propres -1..+2, en ordre (ch puis v).
  const band: { ch: number; v: number; text: string }[] = [];
  for (let c = Math.max(0, giguetChs[0] - 1); c <= giguetChs[giguetChs.length - 1] + 2; c++) {
    const g = giguet()[book]?.[String(c)];
    if (!g) continue;
    for (const v of Object.keys(g).map(Number).sort((a, b) => a - b)) band.push({ ch: c, v, text: g[String(v)] });
  }

  // Erreurs OUVERTES de ce chapitre (grec sans français + trous côté Giguet + signalés),
  // hors résolues/validées : sert le bouton « tout ce chapitre est bon » et le compteur.
  const gaps = coverageGaps();
  const errorSet = new Set<string>();
  const addErr = (r?: string) => { if (r && GREEK_REF.test(r) && r.split(":")[0] === String(ch) && !ov[r] && !validated.has(`${book}:${r}`)) errorSet.add(r); };
  for (const e of gaps.greekSansEtat?.[book] || []) addErr(e.ref);
  for (const e of gaps.trous?.[book] || []) addErr(e.ref);
  for (const c of biblionQueue()) if (c.book === book) addErr(c.grec);

  return NextResponse.json({ book, ch, giguetChs, grec, band, chapterFirstIndex: band.findIndex((b) => b.ch === giguetChs[0]), errorRefs: [...errorSet] });
}
