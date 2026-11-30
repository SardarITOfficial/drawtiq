import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { breadcrumbJsonLd, JsonLd } from "@/components/json-ld";
import { getCareerRole, getCareerRoles, getHiringSteps } from "@/lib/content/careers";
import { isCmsV2 } from "@/lib/content/cms-version";
import { getGlobalSettings } from "@/lib/content/cms";
import { pageContent } from "@/lib/content/page-content";
import { absoluteUrl, pageSeo } from "@/lib/seo";
import { showLink } from "@/lib/content/show";

type Props = { params: Promise<{ slug: string }> };

const COPY = {
  eyebrow: "Careers / Open role",
  typeLabel: "Type",
  locationLabel: "Location",
  statusLabel: "Status",
  openStatus: "Accepting applications",
  closedStatus: "Applications closed",
  aboutEyebrow: "01 / The role",
  aboutHeading: "What you will do.",
  responsibilitiesEyebrow: "02 / Responsibilities",
  responsibilitiesHeading: "Your work, day to day.",
  requirementsEyebrow: "03 / Requirements",
  requirementsHeading: "What you bring.",
  niceEyebrow: "04 / Nice to have",
  niceHeading: "Bonus points.",
  hiringEyebrow: "How hiring works",
  hiringHeading: "A clear, <em>human process.</em>",
  applyLabel: "Apply for this role",
  closedNote: "This role is not accepting applications right now. You are still welcome to send us your portfolio.",
  ctaHeading: "Sound like you?",
  ctaBody: "Send your portfolio and a short note. A real person reads every application.",
  backLabel: "← All open roles",
};

export async function generateStaticParams() {
  const roles = await getCareerRoles();
  return roles.map((role) => ({ slug: role.slug }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const role = await getCareerRole(params.slug);
  if (!role) return { title: "Role not found" };
  return pageSeo({
    title: `${role.title} — Careers`,
    description: role.summary || `Join Drawtiq as a ${role.title}.`,
    alternates: { canonical: `/careers/${role.slug}` },
  });
}

export default async function CareerRolePage(props: Props) {
  const params = await props.params;
  const [role, steps, copy, { data: settings }] = await Promise.all([
    getCareerRole(params.slug),
    getHiringSteps(),
    pageContent("careers-role", "shared", COPY),
    getGlobalSettings(),
  ]);

  if (!role) {
    notFound();
  }

  const about = role.description.length ? role.description : [role.summary].filter(Boolean);
  const applyHref = `/careers/${role.slug}/apply`;
  const careersEmail = (await isCmsV2()) ? settings?.careers_email ?? "" : settings?.careers_email || "contact@drawtiq.com";
  const sections = [
    { eyebrow: copy.responsibilitiesEyebrow, heading: copy.responsibilitiesHeading, items: role.responsibilities },
    { eyebrow: copy.requirementsEyebrow, heading: copy.requirementsHeading, items: role.requirements },
    { eyebrow: copy.niceEyebrow, heading: copy.niceHeading, items: role.niceToHave },
  ].filter((section) => section.items.length > 0);

  const jobPosting = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: role.title,
    description: [role.summary, ...role.description].filter(Boolean).join("\n\n") || role.title,
    employmentType: role.employmentType ?? undefined,
    hiringOrganization: { "@type": "Organization", name: "Drawtiq", sameAs: absoluteUrl("/") },
    ...(role.location && /remote/i.test(role.location) ? { jobLocationType: "TELECOMMUTE" } : {}),
    url: absoluteUrl(`/careers/${role.slug}`),
    directApply: role.isOpen,
  };

  return (
    <main id="main">
      <JsonLd
        data={[
          role.isOpen ? jobPosting : null,
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Careers", path: "/careers" },
            { name: role.title, path: `/careers/${role.slug}` },
          ]),
        ]}
      />
      <section className="page-hero section-wrap detail-hero">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {copy.eyebrow}
        </p>
        <h1>{role.title}</h1>
        {role.summary ? <p className="lead">{role.summary}</p> : null}
        <div className="case-meta">
          <div>
            <span className="mono">{copy.typeLabel}</span>
            <strong>{role.employmentType ?? "—"}</strong>
          </div>
          <div>
            <span className="mono">{copy.locationLabel}</span>
            <strong>{role.location ?? "—"}</strong>
          </div>
          <div>
            <span className="mono">{copy.statusLabel}</span>
            <strong>{role.isOpen ? copy.openStatus : copy.closedStatus}</strong>
          </div>
          <div className="job-hero-action">
            {role.isOpen ? (
              showLink(copy.applyLabel, applyHref) ? (
                <Link href={applyHref} className="button button-accent">
                  {copy.applyLabel} <span>{"\u2197\uFE0E"}</span>
                </Link>
              ) : null
            ) : (
              <a href={`mailto:${careersEmail}`} className="text-link">
                {careersEmail} <span>{"\u2197\uFE0E"}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="section-wrap">
        {about.length ? (
          <div className="case-story">
            <div>
              <p className="eyebrow">{copy.aboutEyebrow}</p>
              <h2>{copy.aboutHeading}</h2>
            </div>
            <div>
              {about.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>
        ) : null}

        {sections.map((section) => (
          <div className="case-story" key={section.eyebrow}>
            <div>
              <p className="eyebrow">{section.eyebrow}</p>
              <h2>{section.heading}</h2>
            </div>
            <div>
              <ul className="job-list">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}

        <div className="section-heading" style={{ marginTop: "100px" }}>
          <div>
            <p className="eyebrow">{copy.hiringEyebrow}</p>
            <h2 dangerouslySetInnerHTML={{ __html: copy.hiringHeading }} />
          </div>
        </div>
        <div className="process-track">
          <div className="process-line"><span></span></div>
          {steps.map((step) => (
            <article className="process-step" key={step.n}>
              <span className="step-index">{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>

        <div className="page-cta">
          <div>
            <h2>{role.isOpen ? copy.ctaHeading : copy.closedStatus}</h2>
            <p>{role.isOpen ? copy.ctaBody : copy.closedNote}</p>
          </div>
          {role.isOpen ? (
            showLink(copy.applyLabel, applyHref) ? (
              <Link href={applyHref} className="button button-dark">
                {copy.applyLabel} <span>{"\u2197\uFE0E"}</span>
              </Link>
            ) : null
          ) : (
            <a href={`mailto:${careersEmail}`} className="button button-dark">
              {careersEmail} <span>{"\u2197\uFE0E"}</span>
            </a>
          )}
        </div>
      </section>

      <p className="section-wrap job-back">
        <Link href="/careers#open-roles" className="text-link">
          {copy.backLabel}
        </Link>
      </p>
    </main>
  );
}
