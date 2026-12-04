import type { Metadata } from "next";
import AdventConfirm from "@/src/components/avent/AdventConfirm";

export const metadata: Metadata = { title: "Inscription au calendrier de l’Avent", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; newsletter?: string }> }) {
  const { token, newsletter } = await searchParams;
  return <AdventConfirm token={token ?? ""} newsletter={newsletter === "1"} />;
}
