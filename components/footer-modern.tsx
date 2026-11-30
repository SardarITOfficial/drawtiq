import Link from "next/link";
import type { FooterLink, FooterSocial, GlobalSettings } from "@/lib/content/cms";
import { FooterSpotlight } from "./footer-spotlight";
import { FooterWordmark } from "./footer-wordmark";
import { hasText, showLink } from "@/lib/content/show";

const fallbackLinks = [
  { label: "Work", href: "/work" }, { label: "Services", href: "/services" },
  { label: "Pricing", href: "/pricing" }, { label: "Insights", href: "/insights" },
  { label: "About", href: "/about" }, { label: "Team", href: "/team" },
  { label: "Careers", href: "/careers" }, { label: "Contact", href: "/contact" },
];

export type FooterModernCopy = {
  eyebrow: string;
  heading: string;
  emphasis: string;
  ctaLabel: string;
  ctaHref: string;
  status: string;
  marquee: string[];
  exploreLabel: string;
  companyLabel: string;
  connectLabel: string;
  wordmark: string;
};

/** Studio profiles shown under Connect when the CMS has no external social links. */
export const DEFAULT_SOCIAL_LINKS = [
  { label: "Facebook", href: "https://www.facebook.com/drawtiq/" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/draw-tiq/" },
  { label: "Dribbble", href: "https://dribbble.com/drawtiq" },
  { label: "Behance", href: "https://www.behance.net/drawtiq" },
];

export const FOOTER_MODERN_DEFAULTS: FooterModernCopy = {
  eyebrow: "Have a project in mind?",
  heading: "Let’s make something",
  emphasis: "worth using.",
  ctaLabel: "Start a project",
  ctaHref: "/contact",
  status: "Booking new projects",
  marquee: ["Brand identity", "Product design", "Motion design", "Video editing", "Web development", "Design systems"],
  exploreLabel: "Explore",
  companyLabel: "Studio",
  connectLabel: "Connect",
  wordmark: "Drawtiq",
};

/** Make sure the Team page is linked, after About, even if the CMS list predates it. */
export function withTeamLink<T extends { label: string; href: string }>(links: T[]): Array<T | { label: string; href: string }> {
  if (links.some((link) => link.href === "/team")) return links;
  const about = links.findIndex((link) => link.href === "/about");
  const team = { label: "Team", href: "/team" };
  return about === -1 ? [...links, team] : [...links.slice(0, about + 1), team, ...links.slice(about + 1)];
}

/** "Drawtiq Studio. Made with care." -> "Drawtiq Studio", so the suffix shows once. */
function copyrightHolder(holder: string, suffix: string) {
  let value = holder.trim().replace(/\.$/, "");
  if (suffix && value.toLowerCase().endsWith(suffix.toLowerCase())) {
    value = value.slice(0, value.length - suffix.length).trim().replace(/\.$/, "");
  }
  return value || "Drawtiq Studio";
}

/**
 * Site footer: a large call-to-action band with a moving service marquee,
 * grouped link columns, and an oversized outlined wordmark, all from the CMS.
 */
export function FooterModern({
  links,
  social,
  settings,
  site,
  copy = FOOTER_MODERN_DEFAULTS,
  v2 = false,
}: {
  links?: FooterLink[];
  social?: FooterSocial[];
  settings?: GlobalSettings | null;
  site?: { logoPath?: string; logoAlt?: string; logoAriaLabel?: string; copyrightSuffix?: string };
  copy?: FooterModernCopy;
  /** CMS v2: show stored values only, never built-in stand-ins. */
  v2?: boolean;
}) {
  const year = new Date().getFullYear();
  const suffix = (v2 ? site?.copyrightSuffix ?? "" : site?.copyrightSuffix || "Made with care.").trim().replace(/\.$/, "");
  const holder = v2 ? (settings?.copyright_holder ?? "").trim() : copyrightHolder(settings?.copyright_holder || "Drawtiq Studio", suffix);
  const email = v2 ? settings?.contact_email ?? "" : settings?.contact_email || "contact@drawtiq.com";
  const footerLinks = withTeamLink<{ label: string; href: string }>(links?.length || v2 ? links ?? [] : fallbackLinks);
  const half = Math.ceil(footerLinks.length / 2);
  const columns = [
    { label: copy.exploreLabel, items: footerLinks.slice(0, half) },
    { label: copy.companyLabel, items: footerLinks.slice(half) },
  ].filter((column) => column.items.length > 0);
  // External profiles only; email and the contact page already have their own spots.
  const external = (social ?? []).filter((item) => /^https?:\/\//i.test(item.href));
  const connect = external.length || v2 ? external : DEFAULT_SOCIAL_LINKS;
  const words = copy.marquee.length || v2 ? copy.marquee.filter(Boolean) : FOOTER_MODERN_DEFAULTS.marquee;
  // Each half of the loop must be wider than any screen, or a gap shows at the seam.
  const marquee = words.length ? Array.from({ length: Math.max(2, Math.ceil(12 / words.length)) }, () => words).flat() : [];

  return (
    <footer className="site-footer footer-modern">
      <FooterSpotlight />
      <div className="fm-marquee" aria-hidden="true">
        <div className="fm-marquee-track">
          {[0, 1].map((loop) => (
            <span className="fm-marquee-group" key={loop}>
              {marquee.map((word, index) => (
                <span key={`${loop}-${index}`}>
                  {word}
                  <i className="fm-marquee-star">✦</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="section-wrap fm-cta">
        <div>
          <p className="fm-eyebrow">
            <span className="status-dot"></span>
            {copy.status}
          </p>
          <p className="fm-kicker">{copy.eyebrow}</p>
          <h2 className="fm-heading">
            {copy.heading} <em>{copy.emphasis}</em>
          </h2>
        </div>
        <div className="fm-cta-actions">
          {showLink(copy.ctaLabel, copy.ctaHref) ? (
            <Link className="fm-cta-button" href={copy.ctaHref}>
              <span>{copy.ctaLabel}</span>
              <span className="fm-cta-arrow" aria-hidden="true">{"\u2197\uFE0E"}</span>
            </Link>
          ) : null}
          {hasText(email) ? (
            <a className="fm-email" href={`mailto:${email}`}>
              {email}
            </a>
          ) : null}
        </div>
      </div>

      <div className="section-wrap fm-grid">
        <div className="fm-brand">
          <Link className="site-logo-link footer-logo-link" href="/" aria-label={site?.logoAriaLabel || "Drawtiq home"}>
            <img
              src={site?.logoPath || (v2 ? undefined : "/assets/Drawtiq-logo-white.png")}
              alt={site?.logoAlt || (v2 ? "" : "Drawtiq")}
              className="site-logo footer-logo"
              width={180}
              height={30}
              loading="lazy"
              decoding="async"
            />
          </Link>
          {v2 ? (hasText(settings?.footer_tagline) ? <p>{settings?.footer_tagline}</p> : null) : <p>{settings?.footer_tagline || <>Small studio.<br />Clear thinking.<br />Work made to be used.</>}</p>}
        </div>

        {columns.map((column) => (
          <nav className="fm-col" key={column.label} aria-label={column.label}>
            <p className="fm-col-label">{column.label}</p>
            {column.items.map((link) => (
              <Link key={link.href} href={link.href} className="fm-link">
                <span>{link.label}</span>
              </Link>
            ))}
          </nav>
        ))}

        <div className="fm-col">
          <p className="fm-col-label">{copy.connectLabel}</p>
          {connect.map((link) => (
            <a key={link.href} href={link.href} className="fm-link" target="_blank" rel="noopener noreferrer">
              <span>{link.label}</span> <i aria-hidden="true">{"\u2197\uFE0E"}</i>
            </a>
          ))}
        </div>
      </div>

      {v2 ? (hasText(copy.wordmark) ? <FooterWordmark text={copy.wordmark} /> : null) : <FooterWordmark text={copy.wordmark || "Drawtiq"} />}

      <div className="fm-bottom">
        <div className="section-wrap fm-bottom-inner">
        <span>
          © {year} {[holder, suffix].filter(Boolean).join(". ")}{" "}
          <svg className="footer-heart" viewBox="0 0 24 24" width="12" height="12" role="img" aria-label="love">
            <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.6 2.6 4.5 6.4 4.1c2.2-.2 4 .9 5.6 2.9 1.6-2 3.4-3.1 5.6-2.9 3.8.4 5.5 4.5 4 7.7C19.5 16.4 12 21 12 21z" />
          </svg>
        </span>
        <nav className="fm-legal" aria-label="Legal">
          <Link className="mono" href="/privacy">Privacy</Link>
          <Link className="mono" href="/terms">Terms</Link>
        </nav>
        {v2 ? (hasText(settings?.footer_bottom_text) ? <span className="mono">{settings?.footer_bottom_text}</span> : null) : <span className="mono">{settings?.footer_bottom_text || "DESIGNED TO MOVE YOU."}</span>}
        </div>
      </div>
    </footer>
  );
}
