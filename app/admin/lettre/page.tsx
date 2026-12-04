import type { Metadata } from "next";
import NewsletterView from "@/src/components/admin/messages/NewsletterView";

export const metadata: Metadata = {
  title: "Lettre",
  robots: { index: false, follow: false },
};

export default function LettrePage() {
  return <NewsletterView />;
}
