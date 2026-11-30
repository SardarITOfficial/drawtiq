import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getLegalContent } from "@/lib/content/legal";
import { pageSeo } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageSeo({
  title: "Terms of Service",
  description: "The terms for using drawtiq.com, including the free website design review, the chat assistant, published prices and site content.",
  alternates: { canonical: "/terms" },
});

export default async function TermsPage() {
  return <LegalPage content={await getLegalContent("terms")} path="/terms" />;
}
