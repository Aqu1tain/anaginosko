import type { Metadata } from "next";
import AdventUnsubscribe from "@/src/components/avent/AdventUnsubscribe";

export const metadata: Metadata = { title: "Désinscription du calendrier de l’Avent", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <AdventUnsubscribe token={(await searchParams).token ?? ""} />;
}
