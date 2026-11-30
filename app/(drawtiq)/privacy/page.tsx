import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getLegalContent } from "@/lib/content/legal";
import { pageSeo } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageSeo({
  title: "Privacy Policy",
  description: "How Drawtiq collects, uses and protects information from inquiries, job applications, the chat assistant, analytics and website reviews.",
  alternates: { canonical: "/privacy" },
});

export default async function PrivacyPage() {
  return <LegalPage content={await getLegalContent("privacy")} path="/privacy" />;
}
