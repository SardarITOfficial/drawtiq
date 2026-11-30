import Link from "next/link";
import { NotFoundPath, NotFoundStage } from "@/components/not-found-stage";
import { hasText, showLink } from "@/lib/content/show";
import type { NotFoundContent } from "@/lib/content/not-found-defaults";

/** The orbiting "0" of the oversized 404. */
function OrbitZero() {
  return (
    <svg className="nf-zero" viewBox="0 0 200 200" aria-hidden="true">
      <circle className="nf-zero-ring" cx="100" cy="100" r="84" />
      <circle className="nf-zero-dash" cx="100" cy="100" r="62" />
      <g className="nf-zero-orbit">
        <circle className="nf-zero-track" cx="100" cy="100" r="40" />
        <circle className="nf-zero-moon" cx="100" cy="16" r="9" />
      </g>
      <circle className="nf-zero-core" cx="100" cy="100" r="14" />
    </svg>
  );
}

export function NotFoundView({ content }: { content: NotFoundContent }) {
  const links = (content.links ?? []).filter((link) => showLink(link.label, link.href));

  return (
    <main id="main" className="nf">
      <NotFoundStage>
        <div className="nf-grid" aria-hidden="true" />
        <div className="nf-glow" aria-hidden="true" />

        <div className="nf-digits" aria-hidden="true">
          <span className="nf-digit">4</span>
          <span className="nf-digit nf-digit-zero">
            <OrbitZero />
          </span>
          <span className="nf-digit">4</span>
        </div>

        <div className="nf-copy">
          <div className="nf-copy-main">
            {hasText(content.eyebrow) ? (
              <p className="eyebrow">
                <span className="status-dot"></span>
                {content.eyebrow}
              </p>
            ) : null}
            <h1 dangerouslySetInnerHTML={{ __html: content.heading }} />
            <NotFoundPath />
          </div>
          <div className="nf-copy-side">
            {hasText(content.lead) ? <p className="lead">{content.lead}</p> : null}
            <div className="nf-actions">
              {showLink(content.primary?.label, content.primary?.href) ? (
                <Link href={content.primary.href} className="button button-dark">
                  {content.primary.label} <span aria-hidden="true">{"\u2197\uFE0E"}</span>
                </Link>
              ) : null}
              {showLink(content.secondary?.label, content.secondary?.href) ? (
                <Link href={content.secondary.href} className="text-link">
                  {content.secondary.label} <span aria-hidden="true">{"\u2192\uFE0E"}</span>
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </NotFoundStage>

      {links.length ? (
        <section className="nf-links section-wrap" aria-label={content.linksTitle || "Suggested pages"}>
          {hasText(content.linksTitle) ? <p className="eyebrow">{content.linksTitle}</p> : null}
          <ul>
            {links.map((link, index) => (
              <li key={`${link.href}-${index}`} style={{ ["--i" as string]: index }}>
                <Link href={link.href} className="nf-link">
                  <span className="nf-link-index mono">{String(index + 1).padStart(2, "0")}</span>
                  <span className="nf-link-label">{link.label}</span>
                  {hasText(link.body) ? <span className="nf-link-body">{link.body}</span> : null}
                  <span className="nf-link-arrow" aria-hidden="true">{"\u2197\uFE0E"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
