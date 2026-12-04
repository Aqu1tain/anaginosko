import type { Metadata } from "next";
import InboxView from "@/src/components/admin/messages/InboxView";

export const metadata: Metadata = {
  title: "Messages",
  robots: { index: false, follow: false },
};

export default function MessagesPage() {
  return <InboxView />;
}
