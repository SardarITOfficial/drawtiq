/** The studio's published facts, shared by the assistant and llms.txt. */
export type StudioKnowledge = {
  email: string;
  tagline: string;
  about: string[];
  /** The contact page's promise about replies. */
  replyTime: string;
  /** The pricing page's note about quotes. */
  pricingNote: string;
  services: Array<{
    slug: string;
    title: string;
    blurb: string;
    intro: string;
    tags: string[];
    path: string;
    deliverables: string[];
    faqs: Array<{ q: string; a: string }>;
  }>;
  plans: Array<{ name: string; tagline: string; monthly: number; quarterly: number; features: string[] }>;
  addons: Array<{ title: string; price: string; note: string }>;
  models: Array<{ title: string; body: string }>;
  faqs: Array<{ q: string; a: string; path: string }>;
  process: Array<{ title: string; body: string }>;
  team: Array<{ name: string; role: string }>;
  projects: Array<{ title: string; category: string; industry: string; summary: string; path: string }>;
  posts: Array<{ title: string; excerpt: string; path: string }>;
  openRoles: Array<{ title: string; path: string }>;
  /** Extra facts written by the team in Admin → AI Chat & Review. */
  notes: string;
};

const usd = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/** The same facts as plain text, for the assistant's instructions. */
export function knowledgeText(k: StudioKnowledge, site: string) {
  const block = (title: string, lines: string[]) => (lines.length ? `## ${title}\n${lines.join("\n")}` : "");
  return [
    block("About the studio", [k.tagline, ...k.about].filter(Boolean)),
    block(
      "Services",
      k.services.map((s) =>
        [
          `- ${s.title} (${site}${s.path}): ${[s.blurb, s.intro].filter(Boolean).join(" ")}`,
          s.tags.length ? `  Includes: ${s.tags.join(", ")}.` : "",
          s.deliverables.length ? `  Deliverables: ${s.deliverables.join(", ")}.` : "",
          ...s.faqs.map((faq) => `  Q: ${faq.q} A: ${faq.a}`),
        ]
          .filter(Boolean)
          .join("\n")
      )
    ),
    block("Monthly plans (USD)", [
      ...k.plans.map(
        (p) =>
          `- ${p.name}: ${usd(p.monthly)} per month, or ${usd(p.quarterly)} per month billed quarterly. ${p.tagline} Includes: ${p.features.join("; ")}.`
      ),
      k.pricingNote,
    ]),
    block("One-off work (USD)", k.addons.map((a) => `- ${a.title}: ${a.price}. ${a.note}`)),
    block("Ways of working", k.models.map((m) => `- ${m.title}: ${m.body}`)),
    block("How a project runs", k.process.map((p, i) => `${i + 1}. ${p.title}: ${p.body}`)),
    block("Questions we are often asked", k.faqs.map((f) => `Q: ${f.q} A: ${f.a}`)),
    block("Team", k.team.map((t) => `- ${t.name}: ${t.role}`)),
    block("Selected work", k.projects.map((p) => `- ${p.title} (${p.category}${p.industry ? `, ${p.industry}` : ""}): ${site}${p.path}. ${p.summary}`)),
    block("Articles", k.posts.map((p) => `- ${p.title}: ${site}${p.path}`)),
    block("Open roles", k.openRoles.length ? k.openRoles.map((r) => `- ${r.title}: ${site}${r.path}`) : ["No roles are open right now; people can still send a portfolio."]),
    block("Contact", [`Email: ${k.email}`, `Project form: ${site}/contact`, k.replyTime]),
    block("More from the team", k.notes ? [k.notes] : []),
  ]
    .filter(Boolean)
    .join("\n\n");
}
