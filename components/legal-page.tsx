import { breadcrumbJsonLd, JsonLd, webPageJsonLd } from "@/components/json-ld";
import { hasText } from "@/lib/content/show";
import type { LegalContent } from "@/lib/content/legal-defaults";

export function LegalPage({ content, path }: { content: LegalContent; path: string }) {
  return (
    <main id="main">
      <JsonLd
        data={[
          webPageJsonLd({ type: "WebPage", name: content.heading, path, description: content.intro }),
          breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: content.heading, path }]),
        ]}
      />
      <section className="page-hero section-wrap">
        {hasText(content.eyebrow) ? (
          <p className="eyebrow">
            <span className="status-dot"></span>
            {content.eyebrow}
          </p>
        ) : null}
        <h1>{content.heading}</h1>
        {hasText(content.intro) ? <p className="lead">{content.intro}</p> : null}
        {hasText(content.updated) ? <p className="legal-updated mono">{content.updated}</p> : null}
      </section>
      <section className="section-wrap">
        <div className="post-body legal-body">
          {content.sections
            .filter((section) => hasText(section.title) || hasText(section.body))
            .map((section, index) => (
              <div key={`${section.title}-${index}`}>
                {hasText(section.title) ? <h2>{section.title}</h2> : null}
                {section.body.split(/\n\s*\n/).filter(hasText).map((paragraph, line) => (
                  <p key={line}>{paragraph}</p>
                ))}
              </div>
            ))}
        </div>
      </section>
    </main>
  );
}
