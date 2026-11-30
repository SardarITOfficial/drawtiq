import Link from "next/link";
import { notFound } from "next/navigation";
import { Faq } from "@/components/faq";
import { hasText, showLink } from "@/lib/content/show";
import { getPublishedServiceDetail, getServiceDetailBySlug } from "@/lib/content/data";
import { pageContent } from "@/lib/content/page-content";
import { breadcrumbJsonLd, faqJsonLd, JsonLd, serviceJsonLd } from "@/components/json-ld";
import { serviceArtKind } from "@/components/service-art";
import { ServiceHeroVisual } from "@/components/service-hero-visual";

/**
 * A service detail page. Built-in services pass their routeSlug (e.g.
 * "service-ui-ux"); services added in the admin pass serviceSlug and render
 * at /services/<slug>.
 */
export async function ServiceDetailPage({ routeSlug: builtInRoute, serviceSlug }: { routeSlug?: string; serviceSlug?: string }) {
  const [{ data: detail }, copy] = await Promise.all([
    serviceSlug
      ? getServiceDetailBySlug(serviceSlug).then((data) => ({ data }))
      : getPublishedServiceDetail(builtInRoute ?? ""),
    pageContent("service-details", "shared", { eyebrowSuffix: "Service detail", heroPrimaryLabel: "Start a project", heroPrimaryHref: "/contact", heroSecondaryLabel: "Explore deliverables", approachEyebrow: "How we approach it", faqEyebrow: "A few common questions", faqHeading: "Good to <em>know.</em>" }),
  ]);

  if (!detail) {
    notFound();
  }

  const routeSlug = detail.routeSlug;
  const artId = `svc-${routeSlug.replace(/[^a-z0-9-]/gi, "-")}`;

  return (
    <main id="main">
      <JsonLd
        data={[
          serviceJsonLd({ name: detail.heroTitle, description: detail.lead, path: `/${routeSlug}` }),
          ...(detail.faqs.length ? [faqJsonLd(detail.faqs.map((item) => ({ question: item.q, answer: item.a })))] : []),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Services", path: "/services" },
            { name: detail.heroTitle, path: `/${routeSlug}` },
          ]),
        ]}
      />
      <section className="page-hero section-wrap">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {[detail.number, copy.eyebrowSuffix].filter(Boolean).join(" / ")}
        </p>
        <h1>{detail.heroTitle}</h1>
        <p className="lead">{detail.lead}</p>
        <div className="hero-actions" style={{ marginTop: "30px" }}>
          {showLink(copy.heroPrimaryLabel, copy.heroPrimaryHref) ? (
            <Link href={copy.heroPrimaryHref} className="button button-dark">
              {copy.heroPrimaryLabel} <span>{"\u2197\uFE0E"}</span>
            </Link>
          ) : null}
          {showLink(copy.heroSecondaryLabel) ? (
            <Link href="#deliverables" className="text-link">
              {copy.heroSecondaryLabel} <span>↓</span>
            </Link>
          ) : null}
        </div>
      </section>

      <section className="section-wrap svc-hero-section">
        <ServiceHeroVisual
          kind={serviceArtKind(`${routeSlug} ${detail.heroTitle}`)}
          id={artId}
          title={detail.heroTitle}
          number={detail.number}
          caption={detail.lead}
          image={detail.image}
          imageBackground={detail.imageBackground}
        />
      </section>


      <section className="page-content section-wrap">
        <div className="service-detail-grid">
          <div className="service-detail-copy">
            <p className="eyebrow">{copy.approachEyebrow}</p>
            <h2>
              {detail.introHeadingPrefix} <em>{detail.introHeadingEmphasis}</em>
            </h2>
            {detail.introParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {showLink(detail.exploreLabel, detail.exploreHref) ? (
              <Link href={detail.exploreHref} className="text-link">
                {detail.exploreLabel} <span>{"\u2197\uFE0E"}</span>
              </Link>
            ) : null}
          </div>
          <div id="deliverables" hidden={!detail.deliverables.length && !hasText(detail.sectionLabel)}>
            <p className="eyebrow">{detail.sectionLabel}</p>
            <div className="deliverables">
              {detail.deliverables.map((item, index) => (
                <article className="deliverable" key={`${item.title}-${index}`}>
                  <span className="mono">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    {item.body ? <p>{item.body}</p> : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>

        {detail.pair.length ? (
        <div className="service-pair">
          {detail.pair.map((item, index) => (
            <article className="service-panel" key={`${item.number}-${index}`}>
              <span className="mono">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
        ) : null}

        {detail.faqs.length ? (
          <>
            <div className="section-heading" style={{ marginTop: "100px" }}>
              <div>
                <p className="eyebrow">{copy.faqEyebrow}</p>
                <h2 dangerouslySetInnerHTML={{ __html: copy.faqHeading }} />
              </div>
            </div>

            <Faq items={detail.faqs} />
          </>
        ) : null}

        {hasText(detail.cta.heading) || hasText(detail.cta.body) || showLink(detail.cta.label, detail.cta.href) ? (
        <div className="page-cta">
          <div>
            <h2>{detail.cta.heading}</h2>
            <p>{detail.cta.body}</p>
          </div>
          {showLink(detail.cta.label, detail.cta.href) ? (
            <Link href={detail.cta.href} className="button button-dark">
              {detail.cta.label} <span>{"\u2197\uFE0E"}</span>
            </Link>
          ) : null}
        </div>
        ) : null}
      </section>
    </main>
  );
}
