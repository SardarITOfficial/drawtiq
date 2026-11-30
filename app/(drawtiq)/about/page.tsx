import { textGlyphs } from "@/lib/content/glyphs";
import Link from "next/link";
import { getAboutSections, getAboutValues, getTeamMembers } from "@/lib/content/cms";
import { getPageSeo } from "@/lib/content/page-content";
import { isCmsV2 } from "@/lib/content/cms-version";
import { blankLike, showLink } from "@/lib/content/show";
import type { Metadata } from "next";
import { pageSeo } from "@/lib/seo";
import { HomepageStudioArt } from "@/components/homepage-sections";
import { FALLBACK_TEAM, TeamGrid } from "@/components/team-grid";
import { TeamPeople } from "@/components/team-people";
import { breadcrumbJsonLd, JsonLd, webPageJsonLd } from "@/components/json-ld";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageSeo("about");
  return pageSeo({
    title: seo.title || "About the Studio",
    description:
      seo.description ||
      "Drawtiq is an independent design studio for digital products and brand identities that need to work in the real world.",
    alternates: { canonical: "/about" },
  });
}

const fallbackValues = [
  ["01 / CURIOUS", "Ask better questions.", "We challenge assumptions before we commit to a solution."],
  ["02 / CLEAR", "Make the complex feel simple.", "Good design helps people understand what matters and what to do next."],
  ["03 / THOUGHTFUL", "Details have a job.", "Every choice should serve the experience, the message, or the moment."],
  ["04 / OPEN", "Make together.", "We invite feedback early and make progress visible throughout the work."],
  ["05 / PRACTICAL", "Beautiful and useful.", "Creative ambition matters most when it works in the real world."],
  ["06 / CAREFUL", "Leave things better.", "We aim to deliver work teams can understand, use, and build on."],
];
function mergeSection(base: any, override: any): any {
  if (Array.isArray(base)) return Array.isArray(override) ? override : base;
  if (!base || typeof base !== "object") return override ?? base;
  if (!override || typeof override !== "object" || Array.isArray(override)) return override ?? base;

  const merged: Record<string, any> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    merged[key] = key in base ? mergeSection(base[key], value) : value;
  }
  return merged;
}

/** Before CMS v2 built-in copy fills gaps; in v2 missing fields stay empty. */
function section(sections: any[], key: string, fallback: any, v2 = false) {
  const base = v2 ? blankLike(fallback) : fallback;
  const value = sections.find((item) => item.section_key === key)?.content;
  return value && typeof value === "object" ? textGlyphs(mergeSection(base, value)) : base;
}

export default async function AboutPage() {
  const [{ data: sections }, { data: values }, { data: team }, v2] = await Promise.all([getAboutSections(), getAboutValues(), getTeamMembers(), isCmsV2()]);
  const hero = section(sections, "hero", { eyebrow: "05 / The studio", heading: "Not just how it looks.<br /><em>How it works.</em>", lead: "We make digital products and identities for teams who want the work to do a job—not just look the part." }, v2);
  const point = section(sections, "point-of-view", { eyebrow: "Our point of view", heading: "Curiosity, plain talk, and <em>care.</em>", paragraphs: ["We're a small studio. We work directly with founders and product teams, ask a lot of questions, and stay close to the work from first sketch to launch. No handoffs to a mystery team.", "No design theatre. No decks that die in a folder. Just clear decisions and work that ships.", "We do our best work when design is part of the thinking from the beginning—not a layer added at the end."] }, v2);
  const valueHeading = section(sections, "values", { eyebrow: "What guides us", heading: "A few things we <em>believe.</em>" }, v2);
  // The team section shows the people managed on the Team page (Admin → Team).
  const teamHeading = section(sections, "team", { eyebrow: "The team", heading: "The people who <em>do the work.</em>", note: "The designers you meet at the start stay with your project through launch.", linkLabel: "Meet the whole team", linkHref: "/team" }, v2);
  const cta = section(sections, "cta", { heading: "Good work starts with a good question.", paragraph: "Tell us what you're hoping to make better.", button: { label: "Start a conversation", href: "/contact" } }, v2);
  const valueItems = values.length ? values.map((item) => [item.index_label, item.title, item.body]) : v2 ? [] : fallbackValues;
  // Named people first (as on the Team page); without any, the discipline cards remain.
  const people = team
    .filter((item) => item.name?.trim())
    .map((item) => ({ id: item.id, name: item.name!.trim(), role: item.role, photo: item.photo_path || null }));
  const teamItems: Array<[string, string]> = team.length ? team.map((item) => [item.role, item.discipline || ""]) : v2 ? [] : FALLBACK_TEAM;
  return (
    <main id="main">
      <JsonLd
        data={[
          webPageJsonLd({ type: "AboutPage", name: "About Drawtiq", path: "/about" }),
          breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "About", path: "/about" }]),
        ]}
      />
      <section className="page-hero section-wrap">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {hero.eyebrow}
        </p>
         <h1 dangerouslySetInnerHTML={{ __html: hero.heading }} />
        <p className="lead">
          {hero.lead}
        </p>
      </section>

      <section className="page-content section-wrap">
        <div className="about-split">
          <HomepageStudioArt />
          <div className="service-detail-copy">
            <p className="eyebrow">{point.eyebrow}</p>
            <h2 dangerouslySetInnerHTML={{ __html: point.heading }} />
            {(point.paragraphs as string[]).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </div>
        </div>

        <div className="section-heading" style={{ marginTop: "100px" }}>
          <div>
            <p className="eyebrow">{valueHeading.eyebrow}</p>
            <h2 dangerouslySetInnerHTML={{ __html: valueHeading.heading }} />
          </div>
        </div>

        <div className="value-grid">
          {valueItems.map(([index, title, body]) => <article className="value-card" key={index}><span className="mono">{index}</span><h3>{title}</h3><p>{body}</p></article>)}
        </div>

        <div className="section-heading" style={{ marginTop: "100px" }}>
          <div>
            <p className="eyebrow">{teamHeading.eyebrow}</p>
            <h2 dangerouslySetInnerHTML={{ __html: teamHeading.heading }} />
          </div>
          <p className="heading-note">{teamHeading.note}</p>
        </div>

        {people.length ? <TeamPeople people={people} href={teamHeading.linkHref || "/team"} /> : <TeamGrid items={teamItems} />}

        {showLink(teamHeading.linkLabel, teamHeading.linkHref) ? (
          <p className="team-people-link">
            <Link href={teamHeading.linkHref} className="text-link">
              {teamHeading.linkLabel} <span aria-hidden="true">{"\u2192\uFE0E"}</span>
            </Link>
          </p>
        ) : null}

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
