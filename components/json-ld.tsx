import type { FooterSocial, GlobalSettings } from "@/lib/content/cms";
import { absoluteUrl, SITE_NAME, SITE_URL } from "@/lib/seo";

type JsonLdObject = Record<string, unknown>;

/**
 * schema.org structured data for search engines and AI answer engines.
 * Rendered server-side; "<" is escaped so CMS text can never close the tag.
 */
export function JsonLd({
  data,
}: {
  data: JsonLdObject | null | Array<JsonLdObject | null>;
}) {
  const items = (Array.isArray(data) ? data : [data]).filter(
    (item): item is JsonLdObject => Boolean(item)
  );
  if (items.length === 0) {
    return null;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(items.length === 1 ? items[0] : items).replace(/</g, "\\u003c"),
      }}
    />
  );
}

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

const DEFAULT_DESCRIPTION =
  "Drawtiq is an independent design studio for digital products and brand identities that need to work in the real world.";

export function organizationJsonLd(
  settings: GlobalSettings | null | undefined,
  social: FooterSocial[] | null | undefined,
  /** The header logo the site actually shows (CMS v2: from global/site). */
  logoPath?: string | null,
  extra: { telephone?: string | null; founder?: string | null; services?: Array<{ name: string; path: string; description?: string | null }> } = {}
): JsonLdObject {
  const email = settings?.contact_email || "contact@drawtiq.com";
  const sameAs = (social ?? [])
    .map((link) => link.href)
    .filter((href) => /^https?:\/\//i.test(href) && !href.includes(new URL(SITE_URL).host));

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    alternateName: settings?.copyright_holder || "Drawtiq Studio",
    url: SITE_URL,
    logo: absoluteUrl(logoPath || settings?.logo_path || "/assets/Drawtiq-logo.png"),
    description: settings?.seo_description || DEFAULT_DESCRIPTION,
    ...(settings?.footer_tagline ? { slogan: stripHtml(settings.footer_tagline) } : {}),
    email,
    ...(extra.telephone ? { telephone: extra.telephone } : {}),
    address: { "@type": "PostalAddress", addressCountry: "BD" },
    areaServed: "Worldwide",
    ...(extra.founder ? { founder: { "@type": "Person", name: extra.founder } } : {}),
    ...(extra.services?.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Design services",
            itemListElement: extra.services.map((service) => ({
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: stripHtml(service.name),
                url: absoluteUrl(service.path),
                ...(service.description ? { description: stripHtml(service.description) } : {}),
              },
            })),
          },
        }
      : {}),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "new business",
      email,
      ...(extra.telephone ? { telephone: extra.telephone } : {}),
      url: absoluteUrl("/contact"),
      availableLanguage: ["English"],
    },
    knowsAbout: [
      "UI/UX design",
      "Product design",
      "Brand identity",
      "Graphic design",
      "Motion design",
      "Video editing",
      "Website design",
    ],
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function websiteJsonLd(settings: GlobalSettings | null | undefined): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    description: settings?.seo_description || DEFAULT_DESCRIPTION,
    inLanguage: "en",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** FAQ rich results and a direct source for answer engines. */
export function faqJsonLd(items: Array<{ question: string; answer: string }>): JsonLdObject | null {
  const valid = items.filter((item) => item.question?.trim() && item.answer?.trim());
  if (valid.length === 0) {
    return null;
  }

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: valid.map((item) => ({
      "@type": "Question",
      name: stripHtml(item.question),
      acceptedAnswer: { "@type": "Answer", text: stripHtml(item.answer) },
    })),
  };
}

export function articleJsonLd(post: {
  slug: string;
  title: string;
  excerpt?: string | null;
  date?: string | null;
  updatedAt?: string | null;
  category?: string | null;
}): JsonLdObject {
  const url = absoluteUrl(`/insights/${post.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: stripHtml(post.title),
    description: post.excerpt ? stripHtml(post.excerpt) : undefined,
    url,
    mainEntityOfPage: url,
    ...(post.date ? { datePublished: post.date, dateModified: post.updatedAt || post.date } : {}),
    ...(post.category ? { articleSection: post.category } : {}),
    inLanguage: "en",
    author: { "@id": ORGANIZATION_ID },
    publisher: { "@id": ORGANIZATION_ID },
    image: absoluteUrl("/opengraph-image"),
  };
}

export function serviceJsonLd(service: {
  name: string;
  description?: string | null;
  path: string;
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: stripHtml(service.name),
    serviceType: stripHtml(service.name),
    description: service.description ? stripHtml(service.description) : undefined,
    url: absoluteUrl(service.path),
    provider: { "@id": ORGANIZATION_ID },
    areaServed: "Worldwide",
  };
}

export function caseStudyJsonLd(project: {
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  industry?: string | null;
  scope?: string | null;
  image?: string | null;
  externalUrl?: string | null;
  updatedAt?: string | null;
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": `${absoluteUrl(`/case-study/${project.slug}`)}#work`,
    name: stripHtml(project.title),
    description: project.description ? stripHtml(project.description) : undefined,
    url: absoluteUrl(`/case-study/${project.slug}`),
    ...(project.category ? { genre: project.category } : {}),
    ...(project.industry ? { about: stripHtml(project.industry) } : {}),
    ...(project.scope ? { keywords: stripHtml(project.scope) } : {}),
    ...(project.image ? { image: absoluteUrl(project.image) } : {}),
    ...(project.externalUrl ? { sameAs: project.externalUrl } : {}),
    ...(project.updatedAt ? { dateModified: project.updatedAt } : {}),
    inLanguage: "en",
    creator: { "@id": ORGANIZATION_ID },
  };
}

/** A page about the studio itself: AboutPage, ContactPage and similar. */
export function webPageJsonLd(page: { type: string; name: string; path: string; description?: string | null }): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": page.type,
    name: stripHtml(page.name),
    url: absoluteUrl(page.path),
    ...(page.description ? { description: stripHtml(page.description) } : {}),
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORGANIZATION_ID },
    inLanguage: "en",
  };
}

/** A listing page (portfolio, services, articles) with its entries in order. */
export function collectionJsonLd(page: {
  type?: string;
  name: string;
  path: string;
  description?: string | null;
  items: Array<{ name: string; path: string }>;
}): JsonLdObject {
  return {
    ...webPageJsonLd({ type: page.type ?? "CollectionPage", name: page.name, path: page.path, description: page.description }),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: page.items.length,
      itemListElement: page.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: stripHtml(item.name),
        url: absoluteUrl(item.path),
      })),
    },
  };
}

export function teamJsonLd(
  members: Array<{ name: string; role: string; photo?: string | null; linkedin?: string | null; website?: string | null }>
): JsonLdObject | null {
  if (!members.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `The ${SITE_NAME} team`,
    itemListElement: members.map((member, index) => {
      const sameAs = [member.linkedin, member.website].filter((href): href is string => Boolean(href && /^https?:\/\//i.test(href)));
      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Person",
          name: stripHtml(member.name),
          jobTitle: stripHtml(member.role),
          worksFor: { "@id": ORGANIZATION_ID },
          ...(member.photo && !member.photo.includes("placeholder") ? { image: absoluteUrl(member.photo) } : {}),
          ...(sameAs.length ? { sameAs } : {}),
        },
      };
    }),
  };
}

/** Published plans and starting prices, for price questions in answer engines. */
export function pricingJsonLd(
  plans: Array<{ name: string; tagline?: string | null; monthly_price: number }>,
  addons: Array<{ title: string; price: string; note?: string | null }>
): JsonLdObject | null {
  const offers: JsonLdObject[] = [
    ...plans
      .filter((plan) => plan.monthly_price > 0)
      .map((plan) => ({
        "@type": "Offer",
        name: `${stripHtml(plan.name)} plan`,
        ...(plan.tagline ? { description: stripHtml(plan.tagline) } : {}),
        url: absoluteUrl("/pricing"),
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: plan.monthly_price,
          priceCurrency: "USD",
          unitText: "MONTH",
        },
      })),
    ...addons.flatMap((addon) => {
      const amount = Number(addon.price.replace(/[^0-9.]/g, ""));
      if (!amount) return [];
      return [
        {
          "@type": "Offer",
          name: stripHtml(addon.title),
          ...(addon.note ? { description: stripHtml(addon.note) } : {}),
          url: absoluteUrl("/pricing"),
          priceSpecification: { "@type": "PriceSpecification", minPrice: amount, priceCurrency: "USD" },
        },
      ];
    }),
  ];
  if (!offers.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name: `${SITE_NAME} design plans and packages`,
    url: absoluteUrl("/pricing"),
    itemListElement: offers,
  };
}

/** The free website review tool. */
export function reviewToolJsonLd(description?: string | null): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${SITE_NAME} free website design review`,
    url: absoluteUrl("/design-review"),
    applicationCategory: "DesignApplication",
    operatingSystem: "Any",
    ...(description ? { description: stripHtml(description) } : {}),
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    provider: { "@id": ORGANIZATION_ID },
  };
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}
