import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseStudyVisual } from "@/components/case-study-visual";
import { CaseGallery } from "@/components/case-gallery";
import { RichDocument } from "@/components/rich-document";
import { hasRichText } from "@/lib/content/rich-text";
import { getPublishedProject } from "@/lib/content/data";
import { getPageSeo, pageContent } from "@/lib/content/page-content";
import { isCmsV2 } from "@/lib/content/cms-version";
import { hasText, showLink } from "@/lib/content/show";
import { pageSeo } from "@/lib/seo";
import { breadcrumbJsonLd, caseStudyJsonLd, JsonLd } from "@/components/json-ld";

// Render per request: cached refreshes never complete on the host.
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ project: string }>;
};

const CASE_STUDY_FALLBACK = {
  projectTypeLabel: "PROJECT TYPE",
  projectType: "Illustrative concept",
  categoryFallback: "Case study",
  metaDisciplineLabel: "DISCIPLINE",
  metaIndustryLabel: "INDUSTRY",
  metaScopeLabel: "SCOPE",
  challengeEyebrow: "01 / The challenge",
  challengeHeading: "Find the signal in the noise.",
  challengeFallback:
    "This concept explores how a clearer hierarchy, a calmer visual language, and a more considered flow can make a complex experience feel easier to understand.",
  challengeExtra:
    "The experience needed to help people make sense of dense information without making the product feel simplistic. The challenge was to establish a clear hierarchy while keeping meaningful depth close at hand.",
  approachEyebrow: "02 / The approach",
  approachHeading: "Start with the human question.",
  approachFallback:
    "We organized the experience around the questions a user arrives with: Where do I stand? What changed? What should I look at next?",
  approachHighlights: [
    "Give the most important information a clear visual priority.",
    "Use consistent patterns for summaries, trends, and supporting details.",
    "Make key actions easy to scan and understand.",
    "Use color as a functional cue, not decoration.",
  ],
  solutionEyebrow: "03 / The solution",
  solutionHeading: "Clarity built into the system.",
  solutionFallback:
    "A considered type scale, restrained palette, modular cards, and simple chart language create a more coherent product experience. Responsive layouts keep the hierarchy intact as the available space changes.",
  stats: [
    { number: "01", label: "Clear primary summary" },
    { number: "02", label: "Consistent data patterns" },
    { number: "03", label: "Focused next steps" },
  ],
  outcomeEyebrow: "04 / The outcome",
  outcomeHeading: "Designed for better decisions.",
  outcomeFallback:
    "This is a design concept, so there are no verified client performance results or before-and-after metrics to report. In a live engagement, the next step would be to validate the experience with usability testing and measure task completion, comprehension, and confidence.",
  disclaimer:
    "All names, screens, and results on this page are illustrative concept material—not commissioned client work or measured outcomes.",
  ctaHeading: "Have a similar challenge?",
  ctaBody: "Let's shape a thoughtful solution around your users and goals.",
  ctaLabel: "Start a project",
  ctaHref: "/contact",
  backLabel: "← Back to all work",
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const [{ data: project }, seo] = await Promise.all([
    getPublishedProject(params.project),
    getPageSeo("case-studies"),
  ]);

  if (!project) {
    return { title: "Case Study not found" };
  }

  const description =
    project.seoDescription ||
    seo.description ||
    `${project.title}: a ${project.category ?? "design"} case study by Drawtiq. ${project.lead || project.summary || ""}`.trim().slice(0, 160);

  return pageSeo({
    title: project.seoTitle || `${project.title} Case Study`,
    description,
    alternates: { canonical: `/case-study/${project.slug}` },
    // The project's own cover is the image shown when this page is shared.
    ...(project.coverImage
      ? {
          openGraph: { images: [{ url: project.coverImage, alt: project.title }] },
          twitter: { images: [project.coverImage] },
        }
      : {}),
  });
}

export default async function CaseStudyPage(props: Props) {
  const params = await props.params;
  const [{ data: project }, copy, v2] = await Promise.all([
    getPublishedProject(params.project),
    pageContent("case-studies", "shared", CASE_STUDY_FALLBACK),
    isCmsV2(),
  ]);

  if (!project) {
    notFound();
  }

  // CMS v2: type and stats belong to each project (empty = hidden), and the
  // shared disclaimer shows only on projects marked as concepts. Before v2
  // the shared values apply to every case study, as before.
  const projectType = v2 ? project.projectType ?? "" : copy.projectType;
  const stats = (v2 ? project.stats ?? [] : copy.stats) as Array<{ number: string; label: string }>;
  const disclaimer = v2 ? (project.isConcept ? copy.disclaimer : "") : copy.disclaimer;
  // The short description under the title: the hero line, else the summary.
  const lead = hasText(project.lead) ? project.lead! : project.summary ?? "";
  // The shared stand-in text describes concept work, so a real client project
  // only ever shows what was written for it.
  const standIn = (text: string) => (!v2 || project.isConcept ? text : "");
  const challenge = project.challenge || standIn(copy.challengeFallback);
  const challengeExtra = standIn(copy.challengeExtra);
  const approach = project.approach || standIn(copy.approachFallback);
  const solution = project.solution || standIn(copy.solutionFallback);
  const outcome = project.outcome || standIn(copy.outcomeFallback);

  return (
    <main id="main">
      <JsonLd
        data={[
          caseStudyJsonLd({
            slug: project.slug,
            title: project.title,
            description: lead,
            category: project.category,
            industry: project.industry,
            scope: project.scope,
            image: project.coverImage,
            externalUrl: project.externalUrl,
            updatedAt: project.updatedAt,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Work", path: "/work" },
            { name: project.title, path: `/case-study/${project.slug}` },
          ]),
        ]}
      />
      <section className="page-hero section-wrap detail-hero">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {project.category ?? copy.categoryFallback}
        </p>
        {/* The subtitle is not repeated here: it is used by the homepage card art. */}
        <h1 id="case-title" data-reveal data-reveal-delay="0.05">
          {project.title}
        </h1>
        <p className="lead" id="case-lead" data-reveal data-reveal-delay="0.15">
          {lead}
        </p>
        {project.externalUrl && hasText(project.externalLabel) ? (
          <p className="case-external" data-reveal data-reveal-delay="0.2">
            <a href={project.externalUrl} className="button button-dark" target="_blank" rel="noopener noreferrer">
              {project.externalLabel} <span aria-hidden="true">{"\u2197\uFE0E"}</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        ) : null}
        <div className="case-meta">
          <div>
            <span className="mono">{copy.metaDisciplineLabel}</span>
            <strong id="case-discipline">{project.discipline ?? "—"}</strong>
          </div>
          <div>
            <span className="mono">{copy.metaIndustryLabel}</span>
            <strong id="case-industry">{project.industry ?? "—"}</strong>
          </div>
          <div>
            <span className="mono">{copy.metaScopeLabel}</span>
            <strong id="case-scope">{project.scope ?? "—"}</strong>
          </div>
          {hasText(projectType) ? (
            <div>
              <span className="mono">{copy.projectTypeLabel}</span>
              <strong>{projectType}</strong>
            </div>
          ) : null}
        </div>
      </section>

      <section className="section-wrap">
        <CaseStudyVisual project={project} />
      </section>

      {project.content && hasRichText(project.content) ? (
        <section className="section-wrap">
          <RichDocument doc={project.content} className="post-body case-content" />
        </section>
      ) : null}

      <section className="section-wrap">
        {hasText(challenge) ? (
        <div className="case-story">
          <div>
            <p className="eyebrow">{copy.challengeEyebrow}</p>
            <h2 id="case-problem-title" data-reveal data-reveal-delay="0.2">{copy.challengeHeading}</h2>
          </div>
          <div>
            <p id="case-challenge" data-reveal data-reveal-delay="0.25">
              {challenge}
            </p>
            {hasText(challengeExtra) ? <p>{challengeExtra}</p> : null}
          </div>
        </div>
        ) : null}
        {hasText(approach) ? (
        <div className="case-story">
          <div>
            <p className="eyebrow">{copy.approachEyebrow}</p>
            <h2 id="case-approach-title" data-reveal data-reveal-delay="0.3">{copy.approachHeading}</h2>
          </div>
          <div>
            <p id="case-approach">{approach}</p>
            {!project.approach && hasText(approach) && (
              <ul>
                {(copy.approachHighlights as string[]).map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        ) : null}
        {hasText(solution) || stats.length ? (
        <div className="case-story">
          <div>
            <p className="eyebrow">{copy.solutionEyebrow}</p>
            <h2 id="case-solution" data-reveal data-reveal-delay="0.35">{copy.solutionHeading}</h2>
          </div>
          <div>
            <p>{solution}</p>
            {stats.length ? (
            <div className="case-stats">
              {stats.map((stat, index) => (
                <div className="case-stat" key={`${stat.number}-${index}`}>
                  <strong>{stat.number}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>
            ) : null}
          </div>
        </div>
        ) : null}
        {hasText(outcome) || hasText(disclaimer) ? (
        <div className="case-story">
          <div>
            <p className="eyebrow">{copy.outcomeEyebrow}</p>
            <h2 id="case-outcome" data-reveal data-reveal-delay="0.4">{copy.outcomeHeading}</h2>
          </div>
          <div>
            <p>{outcome}</p>
            {hasText(disclaimer) ? (
              <p className="team-note">
                {disclaimer}
              </p>
            ) : null}
          </div>
        </div>
        ) : null}
      </section>

      {project.galleryImages.length ? (
        <section className="section-wrap case-gallery-section" aria-label={`${project.title} gallery`}>
          <CaseGallery images={project.galleryImages} title={project.title} />
        </section>
      ) : null}

      <section className="section-wrap">
        <div className="page-cta">
          <div>
            <h2 data-reveal data-reveal-delay="0.45">{copy.ctaHeading}</h2>
            <p>{copy.ctaBody}</p>
          </div>
          {showLink(copy.ctaLabel, copy.ctaHref) ? (
            <Link href={copy.ctaHref} className="button button-dark">
              {copy.ctaLabel} <span>{"\u2197\uFE0E"}</span>
            </Link>
          ) : null}
        </div>
        <p className="page-back">
          <Link href="/work" className="text-link">
            {copy.backLabel}
          </Link>
        </p>
      </section>
    </main>
  );
}
