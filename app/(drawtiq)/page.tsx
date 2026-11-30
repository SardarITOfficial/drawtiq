import type { Metadata } from "next";
import { getGlobalSettings } from "@/lib/content/cms";
import { getPageSeo } from "@/lib/content/page-content";
import {
  HomepageContent,
} from "@/components/homepage-sections";
import { pageSeo } from "@/lib/seo";
import { caseStudyJsonLd, JsonLd, serviceJsonLd, webPageJsonLd } from "@/components/json-ld";
import { getPublishedProjects, getPublishedServices } from "@/lib/content/data";

export async function generateMetadata(): Promise<Metadata> {
  const [seo, { data: settings }] = await Promise.all([
    getPageSeo("homepage"),
    getGlobalSettings(),
  ]);
  const siteTitle =
    settings?.seo_title || "Drawtiq — Design that moves brands forward";
  const pageTitle = seo.title?.trim();

  return pageSeo({
    // The global title already contains the full site title. Use an absolute
    // title for the homepage so the root template does not append it twice.
    title:
      pageTitle && pageTitle !== siteTitle
        ? pageTitle
        : { absolute: siteTitle },
    description:
      seo.description ||
      settings?.seo_description ||
      "Drawtiq is an independent design studio for digital products and brand identities that need to work in the real world.",
    alternates: { canonical: "/" },
  });
}

export default async function HomePage() {
  const [{ data: services }, { data: projects }, seo] = await Promise.all([
    getPublishedServices(),
    getPublishedProjects(),
    getPageSeo("homepage"),
  ]);
  return (
    <main id="main">
      <HomepageContent />
      {/* After the sections: the hero must stay the first element in <main>. */}
      <JsonLd
        data={[
          webPageJsonLd({ type: "WebPage", name: seo.title || "Drawtiq", path: "/", description: seo.description }),
          ...(services ?? []).map((service) =>
            serviceJsonLd({ name: service.title, description: service.intro || service.blurb, path: service.detailPath })
          ),
          ...(projects ?? []).slice(0, 6).map((project) =>
            caseStudyJsonLd({
              slug: project.slug,
              title: project.title,
              description: project.lead || project.summary,
              category: project.category,
              industry: project.industry,
              image: project.coverImage,
              updatedAt: project.updatedAt,
            })
          ),
        ]}
      />
    </main>
  );
}
