import { getGlobalSettings } from "@/lib/content/cms";
import { getStudioKnowledge } from "@/lib/ai/studio-knowledge";
import { absoluteUrl, isIndexingAllowed, SITE_NAME } from "@/lib/seo";

// llms.txt (https://llmstxt.org): a plain-language map of the site for AI
// answer engines. Built from the same published CMS content as the pages.
export const dynamic = "force-dynamic";

const DEFAULT_DESCRIPTION =
  "Drawtiq is an independent design studio for digital products and brand identities that need to work in the real world.";

const usd = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const clean = (value: string | null | undefined) => (value ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

export async function GET() {
  // No map for AI answer engines while the site is kept out of indexes.
  if (!isIndexingAllowed()) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const [{ data: settings }, k] = await Promise.all([getGlobalSettings(), getStudioKnowledge()]);
  const link = (name: string, path: string, note?: string) => `- [${name}](${absoluteUrl(path)})${note ? `: ${note}` : ""}`;

  const lines: string[] = [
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
  ];

  if (k.services.length) {
    lines.push("", "## Services");
    for (const service of k.services) {
      const includes = service.tags.length ? ` Includes ${service.tags.join(", ")}.` : "";
      lines.push(link(service.title, service.path, `${service.intro || service.blurb}${includes}`));
    }
  }

  if (k.plans.length || k.addons.length) {
    lines.push("", "## Pricing (USD, starting points)");
    for (const plan of k.plans) {
      lines.push(`- ${plan.name}: ${usd(plan.monthly)} per month, or ${usd(plan.quarterly)} per month billed quarterly. ${plan.tagline}`);
    }
    for (const addon of k.addons) lines.push(`- ${addon.title}: ${addon.price}. ${addon.note}`.trim());
    if (k.pricingNote) lines.push("", k.pricingNote);
    lines.push(`Details: ${absoluteUrl("/pricing")}`);
  }

  if (k.process.length) {
    lines.push("", "## How a project works");
    k.process.forEach((step, index) => lines.push(`${index + 1}. ${step.title}: ${step.body}`));
  }

  if (k.projects.length) {
    lines.push("", "## Selected work");
    for (const project of k.projects) lines.push(link(project.title, project.path, project.summary || project.category));
  }

  if (k.team.length) {
    lines.push("", "## Team");
    for (const member of k.team) lines.push(`- ${member.name}: ${member.role}`);
  }

  const faqs = [...k.faqs, ...k.services.flatMap((service) => service.faqs)];
  if (faqs.length) {
    lines.push("", "## Frequently asked questions");
    for (const faq of faqs) lines.push(`### ${faq.q}`, faq.a, "");
  }

  if (k.posts.length) {
    lines.push("", "## Insights");
    for (const post of k.posts.slice(0, 12)) lines.push(link(post.title, post.path, post.excerpt));
  }

  lines.push("", "## Contact", `- Email: ${k.email}`, `- Project inquiries: ${absoluteUrl("/contact")}`, "");

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
