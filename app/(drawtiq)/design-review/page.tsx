import type { Metadata } from "next";
import Link from "next/link";
import { ReviewTool } from "@/components/design-review/review-tool";
import { breadcrumbJsonLd, JsonLd, reviewToolJsonLd } from "@/components/json-ld";
import { getPageSeo, pageContent } from "@/lib/content/page-content";
import { aiConfigured } from "@/lib/ai/claude";
import { pageSeo } from "@/lib/seo";
import { showLink } from "@/lib/content/show";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageSeo("design-review");
  return pageSeo({
    title: seo.title || "Free website design review",
    description:
      seo.description ||
      "Check any website for responsive, contrast, readability and layout issues, and get design suggestions from Drawtiq.",
    alternates: { canonical: "/design-review" },
  });
}

export default async function DesignReviewPage(props: { searchParams: Promise<{ url?: string | string[] }> }) {
  const searchParams = await props.searchParams;
  const [hero, tool, cta] = await Promise.all([
    pageContent("design-review", "hero", {
      eyebrow: "Free design review",
      heading: "How does your site<br /><em>really look?</em>",
      lead: "Paste a link. We load the page on mobile and desktop, check it for responsive, contrast and layout problems, and show you exactly where the design can improve.",
    }),
    pageContent("design-review", "tool", {
      inputLabel: "Website address",
      placeholder: "yourwebsite.com",
      button: "Check my site",
      note: "Only the page you enter is checked. Public pages only; nothing is stored on our servers.",
    }),
    pageContent("design-review", "cta", {
      heading: "Want these fixed properly?",
      paragraph: "We redesign sites that look good and work on every screen. Tell us about yours.",
      button: { label: "Start a project", href: "/contact" },
    }),
  ]);
  const initialUrl = typeof searchParams.url === "string" ? searchParams.url.slice(0, 500) : "";

  return (
    <main id="main">
      <JsonLd data={[reviewToolJsonLd("Check any public website for responsive layout, colour contrast, readability and speed issues, with design suggestions."), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Design review", path: "/design-review" }])]} />
      <section className="page-hero section-wrap">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {hero.eyebrow}
        </p>
        <h1 dangerouslySetInnerHTML={{ __html: hero.heading }} />
        <p className="lead">{hero.lead}</p>
      </section>

      <section className="page-content section-wrap">
        <ReviewTool initialUrl={initialUrl} copy={tool} ai={aiConfigured()} />

        <div className="page-cta">
          <div>
            <h2>{cta.heading}</h2>
            <p>{cta.paragraph}</p>
          </div>
          {showLink(cta.button.label, cta.button.href) ? (
            <Link href={cta.button.href} className="button button-dark">
              {cta.button.label} <span>{"\u2197\uFE0E"}</span>
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}
