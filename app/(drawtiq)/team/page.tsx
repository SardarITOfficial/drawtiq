import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbJsonLd, JsonLd, teamJsonLd } from "@/components/json-ld";
import { TeamRoster, type RosterMember } from "@/components/team-roster";
import { getTeamMembers } from "@/lib/content/cms";
import { getPageSeo, pageContent } from "@/lib/content/page-content";
import { pageSeo } from "@/lib/seo";
import { showLink } from "@/lib/content/show";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageSeo("team");
  return pageSeo({
    title: seo.title || "Team",
    description:
      seo.description ||
      "Meet the Drawtiq team: designers, motion artists, editors and engineers working as one small studio.",
    alternates: { canonical: "/team" },
  });
}

const PLACEHOLDER_PHOTO = "/assets/avatars/placeholder.svg";

/**
 * Placeholder people, shown until the admin adds named team members in
 * Admin -> Public team. Replace before relying on this page.
 */
const PLACEHOLDER_MEMBERS: RosterMember[] = [
  { id: "p1", name: "Team member one", role: "Creative director", team: "Leadership", bio: "Sets the creative direction and keeps every project focused on the problem worth solving.", photo: PLACEHOLDER_PHOTO },
  { id: "p2", name: "Team member two", role: "Senior product designer", team: "Product", bio: "Turns research and messy requirements into clear flows and interfaces.", photo: PLACEHOLDER_PHOTO },
  { id: "p3", name: "Team member three", role: "Brand designer", team: "Brand", bio: "Builds identities and systems that hold together across every touchpoint.", photo: PLACEHOLDER_PHOTO },
  { id: "p4", name: "Team member four", role: "Motion designer", team: "Motion", bio: "Brings brands and interfaces to life with movement that explains.", photo: PLACEHOLDER_PHOTO },
  { id: "p5", name: "Team member five", role: "Video editor", team: "Video", bio: "Cuts story-first films and social edits, from assembly to delivery.", photo: PLACEHOLDER_PHOTO },
  { id: "p6", name: "Team member six", role: "Design engineer", team: "Engineering", bio: "Builds the fast, accessible front-ends the designs promise.", photo: PLACEHOLDER_PHOTO },
];

export default async function TeamPage() {
  const [{ data: team }, hero, teams, people, cta] = await Promise.all([
    getTeamMembers(),
    pageContent("team", "hero", {
      eyebrow: "The team",
      heading: "The people behind<br /><em>the pixels.</em>",
      lead: "One small studio: designers, motion artists, editors and engineers who work on your project from first sketch to launch.",
    }),
    pageContent("team", "teams", {
      eyebrow: "Our teams",
      items: [
        { name: "Product", body: "Research, UX and interface design." },
        { name: "Brand", body: "Identity, systems and graphic design." },
        { name: "Motion", body: "Animation for brands and products." },
        { name: "Video", body: "Editing, colour and sound." },
        { name: "Engineering", body: "Front-end builds with real craft." },
      ],
    }),
    pageContent("team", "people", {
      eyebrow: "Meet the people",
      heading: "Small team. <em>Senior hands.</em>",
      note: "Hover a name to meet them.",
    }),
    pageContent("team", "cta", {
      heading: "Want to make things with us?",
      paragraph: "See the roles we are hiring for, or tell us about the work you love to make.",
      button: { label: "See open roles", href: "/careers" },
    }),
  ]);

  const named = team.filter((member) => member.name?.trim());
  const members: RosterMember[] = named.length
    ? named.map((member) => ({
        id: member.id,
        name: member.name!.trim(),
        role: member.role,
        team: member.discipline || "Studio",
        bio: member.bio || "",
        photo: member.photo_path || PLACEHOLDER_PHOTO,
        linkedin: member.linkedin_url,
        website: member.website_url,
      }))
    : PLACEHOLDER_MEMBERS;
  const teamItems = (teams.items as Array<{ name: string; body: string }>).filter((item) => item.name);
  const countFor = (name: string) =>
    members.filter((member) => member.team.toLowerCase() === name.toLowerCase()).length;

  return (
    <main id="main">
      <JsonLd data={[teamJsonLd(named.map((member) => ({ name: member.name!, role: member.role, photo: member.photo_path, linkedin: member.linkedin_url, website: member.website_url }))), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Team", path: "/team" }])]} />
      <section className="page-hero section-wrap">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {hero.eyebrow}
        </p>
        <h1 dangerouslySetInnerHTML={{ __html: hero.heading }} />
        <p className="lead">{hero.lead}</p>
      </section>

      <section className="page-content section-wrap">
        {teamItems.length ? (
          <div className="team-units" aria-label={teams.eyebrow}>
            <p className="eyebrow">{teams.eyebrow}</p>
            <ul>
              {teamItems.map((item) => {
                const count = countFor(item.name);
                return (
                  <li key={item.name}>
                    <span className="team-unit-name">
                      {item.name}
                      {count ? <sup className="mono">{String(count).padStart(2, "0")}</sup> : null}
                    </span>
                    <span className="team-unit-body">{item.body}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="section-heading" style={{ marginTop: "88px" }}>
          <div>
            <p className="eyebrow">{people.eyebrow}</p>
            <h2 dangerouslySetInnerHTML={{ __html: people.heading }} />
          </div>
          <p className="heading-note">{people.note}</p>
        </div>

        <TeamRoster members={members} />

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
