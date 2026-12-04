const parse = (iso: string) => new Date(iso.replace(" ", "T"));

export const count = (n: number, word: string) => `${n.toLocaleString("fr-FR")} ${word}${n > 1 ? "s" : ""}`;

// Heure pour aujourd'hui, sinon « 4 déc. » (avec l'année si elle diffère).
export function shortDate(iso: string) {
  const d = parse(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

export const longDate = (iso: string) =>
  parse(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
