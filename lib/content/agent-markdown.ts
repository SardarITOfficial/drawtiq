import "server-only";

import { getStudioKnowledge } from "@/lib/ai/studio-knowledge";
import { getGlobalSettings } from "@/lib/content/cms";
import { getCareerRole } from "@/lib/content/careers";
import { getPublishedPost, getPublishedProject } from "@/lib/content/data";
import { getLegalContent } from "@/lib/content/legal";
import { absoluteUrl, SITE_NAME } from "@/lib/seo";
import { richDocToMarkdown } from "@/lib/content/rich-text";

const DEFAULT_DESCRIPTION =
  "Drawtiq is an independent design studio for digital products and brand identities that need to work in the real world.";

const usd = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const clean = (value: string | null | undefined) => (value ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const link = (name: string, path: string, note?: string) => `- [${name}](${absoluteUrl(path)})${note ? `: ${note}` : ""}`;
const page = (title: string, path: string, lines: Array<string | false | null | undefined>) =>
  [`# ${title}`, "", `Source: ${absoluteUrl(path)}`, "", ...lines.filter((line) => line !== false && line !== null && line !== undefined)].join("\n").trim() + "\n";

type Knowledge = Awaited<ReturnType<typeof getStudioKnowledge>>;

const pricingLines = (k: Knowledge) => [
  ...k.plans.map((plan) => `- ${plan.name}: ${usd(plan.monthly)} per month, or ${usd(plan.quarterly)} per month billed quarterly. ${plan.tagline}`),
  ...k.addons.map((addon) => `- ${addon.title}: ${addon.price}. ${addon.note}`.trim()),
  ...(k.pricingNote ? ["", k.pricingNote] : []),
];
const processLines = (k: Knowledge) => k.process.map((step, index) => `${index + 1}. ${step.title}: ${step.body}`);
const faqLines = (faqs: Array<{ q: string; a: string }>) => faqs.flatMap((faq) => [`### ${faq.q}`, faq.a, ""]);

/** The whole site in one document: the homepage for agents, and /llms.txt. */
export async function siteMarkdown() {
  const [{ data: settings }, k] = await Promise.all([getGlobalSettings(), getStudioKnowledge()]);
  const faqs = [...k.faqs, ...k.services.flatMap((service) => service.faqs)];
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> ${clean(settings?.seo_description) || DEFAULT_DESCRIPTION}`,
    "",
    ...k.about.flatMap((paragraph) => [paragraph, ""]),
    "## Main pages",
    link("Home", "/", "Studio overview, selected work, services and process."),
    link("Work", "/work", "Portfolio and case studies."),
    link("Services", "/services", "What the studio designs and how engagements work."),
    link("Pricing", "/pricing", "Monthly plans, one-off packages and pricing questions."),
    link("Free website design review", "/design-review", "Checks a public website for layout, contrast, readability and speed."),
    link("About", "/about", "The studio, its values and its people."),
    link("Team", "/team", "The people who do the work."),
    link("Insights", "/insights", "Articles on design and product thinking."),
    link("Careers", "/careers", "Open roles and how the studio hires."),
    link("Contact", "/contact", "Start a project."),
    link("Terms of Service", "/terms"),
    link("Privacy Policy", "/privacy"),
  ];
  if (k.services.length) {
    lines.push("", "## Services", ...k.services.map((s) => link(s.title, s.path, `${s.intro || s.blurb}${s.tags.length ? ` Includes ${s.tags.join(", ")}.` : ""}`)));
  }
  if (k.plans.length || k.addons.length) lines.push("", "## Pricing (USD, starting points)", ...pricingLines(k), `Details: ${absoluteUrl("/pricing")}`);
  if (k.process.length) lines.push("", "## How a project works", ...processLines(k));
  if (k.projects.length) lines.push("", "## Selected work", ...k.projects.map((p) => link(p.title, p.path, p.summary || p.category)));
  if (k.team.length) lines.push("", "## Team", ...k.team.map((member) => `- ${member.name}: ${member.role}`));
  if (faqs.length) lines.push("", "## Frequently asked questions", ...faqLines(faqs));
  if (k.posts.length) lines.push("", "## Insights", ...k.posts.slice(0, 12).map((post) => link(post.title, post.path, post.excerpt)));
  lines.push("", "## Contact", `- Email: ${k.email}`, `- Project inquiries: ${absoluteUrl("/contact")}`, "");
  return lines.join("\n");
}

/** A Markdown version of one public page, or null when the page does not exist. */
export async function pageMarkdown(rawPath: string): Promise<string | null> {
  const path = rawPath.replace(/\/+$/, "") || "/";
  if (path === "/") return siteMarkdown();
  const k = await getStudioKnowledge();

  switch (path) {
    case "/work":
      return page("Work", path, k.projects.map((p) => link(p.title, p.path, [p.category, p.summary].filter(Boolean).join(". "))));
    case "/services":
      return page("Services", path, k.services.map((s) => link(s.title, s.path, s.intro || s.blurb)));
    case "/pricing":
      return page("Pricing", path, [...pricingLines(k), "", "## Ways of working", ...k.models.map((m) => `- ${m.title}: ${m.body}`), "", "## Questions", ...faqLines(k.faqs.filter((f) => f.path === "/pricing"))]);
    case "/about":
      return page("About Drawtiq", path, [...k.about.flatMap((text) => [text, ""]), "## How a project works", ...processLines(k), "", "## Team", ...k.team.map((m) => `- ${m.name}: ${m.role}`)]);
    case "/team":
      return page("Team", path, k.team.map((m) => `- ${m.name}: ${m.role}`));
    case "/insights":
      return page("Insights", path, k.posts.map((p) => link(p.title, p.path, p.excerpt)));
    case "/careers":
      return page("Careers", path, [k.openRoles.length ? "## Open roles" : "No roles are open right now. You can still send a portfolio.", ...k.openRoles.map((r) => link(r.title, r.path)), "", "## Questions", ...faqLines(k.faqs.filter((f) => f.path === "/careers"))]);
    case "/contact":
      return page("Contact", path, [k.replyTime, "", `- Email: ${k.email}`, `- Project form: ${absoluteUrl("/contact")}`]);
    case "/design-review":
      return page("Free website design review", path, ["Enter a public website address to check it on mobile and desktop for responsive layout, colour contrast, readability, layout stability and speed. The review is free and takes about a minute."]);
    case "/terms":
    case "/privacy": {
      const legal = await getLegalContent(path === "/terms" ? "terms" : "privacy");
      return page(legal.heading, path, [legal.updated, "", legal.intro, "", ...legal.sections.flatMap((s) => [`## ${s.title}`, s.body, ""])]);
    }
  }

  const service = k.services.find((item) => item.path === path);
  if (service) {
    return page(service.title, path, [
      service.blurb, "", service.intro, "",
      service.tags.length ? `Includes: ${service.tags.join(", ")}.` : null,
      service.deliverables.length ? `Deliverables: ${service.deliverables.join(", ")}.` : null,
      ...(service.faqs.length ? ["", "## Questions", ...faqLines(service.faqs)] : []),
    ]);
  }

  const [, section, slug, extra] = path.split("/");
  if (section === "case-study" && slug && !extra) {
    const { data: project } = await getPublishedProject(slug);
    if (!project) return null;
    return page(clean(project.title), path, [
      [project.category, project.industry, project.scope].filter(Boolean).join(" | "), "",
      clean(project.lead || project.summary), "",
      project.content ? `${richDocToMarkdown(project.content)}\n` : null,
      project.challenge ? `## The challenge\n${clean(project.challenge)}\n` : null,
      project.approach ? `## The approach\n${clean(project.approach)}\n` : null,
      project.solution ? `## The solution\n${clean(project.solution)}\n` : null,
      project.outcome ? `## The outcome\n${clean(project.outcome)}\n` : null,
      project.externalUrl ? `Full project: ${project.externalUrl}` : null,
    ]);
  }
  if (section === "insights" && slug && !extra) {
    const { data: post } = await getPublishedPost(slug);
    if (!post) return null;
    return page(clean(post.title), path, [
      post.date ? `Published: ${post.date.slice(0, 10)}` : null, "", clean(post.excerpt), "",
      ...post.body.flatMap((block) =>
        block.type === "h2" ? [`## ${clean(block.text)}`, ""]
        : block.type === "quote" ? [`> ${clean(block.text)}`, ""]
        : block.type === "list" ? [...block.items.map((item) => `- ${clean(item)}`), ""]
        : [clean(block.text), ""]
      ),
    ]);
  }
  if (section === "careers" && slug && !extra) {
    const role = await getCareerRole(slug);
    if (!role) return null;
    return page(clean(role.title), path, [
      [role.employmentType, role.location].filter(Boolean).join(" | "), "", clean(role.summary), "",
      ...role.description.map(clean), "",
      role.responsibilities.length ? "## Responsibilities" : null, ...role.responsibilities.map((item) => `- ${clean(item)}`), "",
      role.requirements.length ? "## Requirements" : null, ...role.requirements.map((item) => `- ${clean(item)}`),
    ]);
  }
  return null;
}
