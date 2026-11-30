import type { CmsTable } from "../cms/config";

export type PageCollectionLink = {
  table: "projects" | "services" | "blog_posts";
  href: string;
  label: string;
  description: string;
};

export type PageTableGroup = {
  table: CmsTable;
  title: string;
  description: string;
  /** Show only rows where column = value (and pre-fill it on new rows). */
  filter?: { column: string; value: string };
};

export type WebsitePage = {
  key: string;
  label: string;
  publicHref: string;
  description: string;
  /** Lists edited on this page, in page order (sections come from lib/admin/section-fields). */
  tables?: PageTableGroup[];
  collections?: PageCollectionLink[];
};

const projects: PageCollectionLink = {
  table: "projects",
  href: "/admin/projects",
  label: "Projects",
  description: "Portfolio pieces and case studies: text, images, stats and whether each is a concept project.",
};

const services: PageCollectionLink = {
  table: "services",
  href: "/admin/services",
  label: "Services",
  description: "The six services: list cards and each service's own detail page, deliverables and FAQs.",
};

const posts: PageCollectionLink = {
  table: "blog_posts",
  href: "/admin/posts",
  label: "Blog posts",
  description: "Insights articles. Published posts appear on the Insights page.",
};

const faqs = (value: "pricing" | "careers", title: string): PageTableGroup => ({
  table: "faqs",
  title,
  description: "Questions and answers, in order. Hidden ones are kept but not shown.",
  filter: { column: "page_key", value },
});

/**
 * One workspace per public page. Each lists only that page's sections (see
 * PAGE_SECTIONS in lib/admin/section-fields.ts) and its own lists.
 */
export const WEBSITE_PAGES: WebsitePage[] = [
  {
    key: "homepage",
    label: "Homepage",
    publicHref: "/",
    description: "Hero, selected work, services, process, studio, testimonials and notes.",
    tables: [{ table: "testimonials", title: "Testimonial quotes", description: "Quotes in the testimonials carousel, in order." }],
    collections: [projects, services, posts],
  },
  {
    key: "work",
    label: "Work / Portfolio",
    publicHref: "/work",
    description: "The portfolio page. The project cards come from Projects.",
    collections: [projects],
  },
  {
    key: "case-studies",
    label: "Case Studies",
    publicHref: "/work",
    description: "Labels shared by every case study. Each case study's own text, images, stats and project type are edited in its project.",
    collections: [projects],
  },
  {
    key: "services",
    label: "Services",
    publicHref: "/services",
    description: "The services overview and the labels shared by every service page.",
    collections: [services],
  },
  {
    key: "about",
    label: "About",
    publicHref: "/about",
    description: "Studio story, values and the team section (people come from Team).",
    tables: [{ table: "about_values", title: "Value cards", description: "The belief cards on the About page." }],
  },
  {
    key: "team",
    label: "Team",
    publicHref: "/team",
    description: "Team page copy and the people and disciplines shown on Team and About.",
    tables: [{ table: "team_members", title: "People and disciplines", description: "Rows with a name appear as people; rows without a name appear as discipline cards." }],
  },
  {
    key: "pricing",
    label: "Pricing",
    publicHref: "/pricing",
    description: "Plans, features, add-ons, ways to work and pricing FAQs.",
    tables: [
      { table: "pricing_plans", title: "Plans", description: "Plan names, prices, button labels and the featured plan." },
      { table: "pricing_plan_features", title: "Plan features", description: "Features listed inside each plan (choose the plan on each feature)." },
      { table: "pricing_included_features", title: "Included in every plan", description: "Features shared by all plans." },
      { table: "pricing_addons", title: "Add-ons", description: "Optional add-on services." },
      { table: "pricing_engagement_models", title: "Ways to work", description: "Engagement model panels." },
      faqs("pricing", "Pricing FAQs"),
    ],
  },
  {
    key: "careers",
    label: "Careers",
    publicHref: "/careers",
    description: "Careers page, job pages, perks, hiring steps and careers FAQs.",
    tables: [
      { table: "careers_roles", title: "Open roles", description: "Each role has its own job page." },
      { table: "careers_perks", title: "Perks", description: "Benefits and ways of working." },
      { table: "careers_process", title: "Hiring steps", description: "The hiring process, in order." },
      faqs("careers", "Careers FAQs"),
    ],
  },
  {
    key: "insights",
    label: "Insights / Blog",
    publicHref: "/insights",
    description: "Insights page and the labels shared by every article. Articles come from Blog posts.",
    collections: [posts],
  },
  {
    key: "contact",
    label: "Contact",
    publicHref: "/contact",
    description: "Contact page text, form labels and form fields. The email address is set in General settings.",
    tables: [
      { table: "contact_settings", title: "Contact page text", description: "Hero, intro, email label and form labels." },
      { table: "contact_form_fields", title: "Form fields", description: "Fields in the contact form, in order." },
    ],
  },
  {
    key: "legal",
    label: "Legal pages",
    publicHref: "/terms",
    description: "The Terms of Service and Privacy Policy linked in the footer.",
  },
  {
    key: "not-found",
    label: "404 page",
    publicHref: "/this-page-does-not-exist",
    description: "The page visitors see when an address does not exist: heading, text, buttons and suggested pages.",
  },
  {
    key: "ai-tools",
    label: "AI Chat & Review",
    publicHref: "/design-review",
    description: "The chat assistant shown on every page and the free design review page.",
  },
];

export function getWebsitePage(key: string) {
  return WEBSITE_PAGES.find((page) => page.key === key);
}
