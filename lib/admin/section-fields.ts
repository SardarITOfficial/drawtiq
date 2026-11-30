/**
 * Website section editor: which sections each admin page workspace shows, in
 * the order they appear on the live page, and the input fields for each.
 *
 * Fields are derived from the section's stored content (after Migration A
 * every visible value is stored), with per-section rules that hide stored
 * values the site no longer uses and pick special inputs (pickers, images).
 * The same definitions drive the editor form and the server-side save, so a
 * form can never write anything the site does not read.
 */
import { NOT_FOUND_DEFAULTS } from "@/lib/content/not-found-defaults";
import { PRIVACY_DEFAULTS, TERMS_DEFAULTS } from "@/lib/content/legal-defaults";
import { breaksToText, sanitizeHeadingMarkup, textToBreaks } from "./heading";

export type SectionTable = "homepage_sections" | "page_sections" | "about_sections";

export type ItemField = {
  name: string;
  label: string;
  kind: "text" | "textarea" | "url" | "heading" | "lines";
};

export type SectionField =
  | { kind: "text" | "textarea" | "url" | "email" | "image" | "lines" | "number" | "boolean"; key: string; label: string; hint?: string }
  | { kind: "heading"; key: string; label: string; hint?: string; outline?: boolean }
  | { kind: "list"; key: string; label: string; hint?: string; long?: boolean; itemLabel: string; max?: number }
  | { kind: "link"; key: string; label: string; hint?: string }
  | { kind: "group"; key: string; label: string; hint?: string; fields: SectionField[] }
  | { kind: "repeater"; key: string; label: string; hint?: string; itemLabel: string; fields: ItemField[]; max?: number; fixed?: boolean }
  | { kind: "projects" | "posts"; key: string; label: string; hint?: string; max?: number };

export type SectionDef = {
  table: SectionTable;
  /** page_sections only. */
  pageKey?: string;
  key: string;
  title: string;
  description?: string;
  /** Page SEO: edits the row's seo_title / seo_description columns. */
  seo?: boolean;
  /** Stored keys the site does not read: kept, never shown. */
  hide?: string[];
  labels?: Record<string, string>;
  hints?: Record<string, string>;
  kinds?: Record<string, "projects" | "posts" | "image" | "list" | "textarea" | "lines">;
  max?: Record<string, number>;
  /** Starting content when the section is created with "Set up" (else empty). */
  defaults?: Record<string, unknown>;
  /** Fields offered even when nothing is stored for them yet. */
  ensure?: Record<string, string>;
};

// ---------------------------------------------------------------------------
// Page workspaces
// ---------------------------------------------------------------------------
const ps = (pageKey: string, key: string, title: string, extra: Partial<SectionDef> = {}): SectionDef => ({
  table: "page_sections", pageKey, key, title, ...extra,
});
const seo = (pageKey: string): SectionDef => ps(pageKey, "seo", "Search listing (SEO)", {
  seo: true,
  description: "Title and description shown in search results and link previews.",
});

export const PAGE_SECTIONS: Record<string, SectionDef[]> = {
  homepage: [
    { table: "homepage_sections", key: "showcase-light", title: "Hero", description: "Headline, intro, buttons, the four service cards and the moving word strip.", labels: { cards: "Service cards", marquee: "Moving word strip", "cards.product": "Card 1 · UI/UX & Product", "cards.brand": "Card 2 · Brand identity", "cards.motion": "Card 3 · Motion design", "cards.video": "Card 4 · Video editing" } },
    { table: "homepage_sections", key: "work-section", title: "01 · Selected work", description: "Heading, link and which projects appear.", hide: ["bottomCta"], kinds: { featuredProjects: "projects" }, labels: { featuredProjects: "Projects shown here", cta: "Header link" } },
    { table: "homepage_sections", key: "services-section", title: "02 · What we do", description: "Heading and notes. The service rows come from Services.", labels: { tagsFallback: "Tags line for services without tags", footerNote: "Closing note", "footerNote.drawn": "Handwritten line", "footerNote.mono": "Small capitals line" } },
    { table: "homepage_sections", key: "process-section", title: "03 · How we work", labels: { steps: "Steps" } },
    { table: "homepage_sections", key: "studio-section", title: "04 · The studio", hide: ["visualAsset", "visualPoster", "visualFallback"], labels: { values: "Values", valuesTitle: "Values title", linkLabel: "Link label", linkHref: "Link", artIndex: "Artwork label", artCaption: "Artwork tags (separate with /)", stamp: "Artwork note" } },
    { table: "homepage_sections", key: "testimonials", title: "05 · Testimonials", description: "Heading and attribution. The quotes are listed below.", hide: ["items", "note"] },
    { table: "homepage_sections", key: "insights-section", title: "06 · Notes from the studio", kinds: { featuredPosts: "posts" }, max: { featuredPosts: 3 }, labels: { featuredPosts: "Posts shown here", cardLinkLabel: "Card link label", ctaHeading: "Closing heading", ctaBody: "Closing text", ctaLabel: "Closing button label", ctaHref: "Closing button link" } },
    seo("homepage"),
  ],
  work: [ps("work", "hero", "Hero"), ps("work", "filters", "Filters and project cards"), ps("work", "cta", "Closing call to action", { hide: ["disclaimer"] }), seo("work")],
  "case-studies": [
    ps("case-studies", "shared", "Labels on every case study", { hide: ["stats", "projectType"], hints: { disclaimer: "Shown only on projects marked as concept projects." } }),
  ],
  services: [
    ps("services", "hero", "Hero"),
    ps("services", "list", "Service list"),
    ps("services", "engagement-panels", "Ways to work"),
    ps("services", "note", "Closing note"),
    ps("services", "cta", "Closing call to action"),
    ps("service-details", "shared", "Labels on every service page"),
    seo("services"),
  ],
  about: [
    { table: "about_sections", key: "hero", title: "Hero" },
    { table: "about_sections", key: "point-of-view", title: "Our point of view" },
    { table: "about_sections", key: "values", title: "Values heading", description: "The value cards are listed below." },
    { table: "about_sections", key: "team", title: "Team section", description: "Heading and link. The people shown are the named team members from Website pages → Team.", hide: ["disclaimer"], labels: { linkLabel: "Link label", linkHref: "Link" } },
    { table: "about_sections", key: "cta", title: "Closing call to action" },
    seo("about"),
  ],
  legal: [
    ps("terms", "content", "Terms of Service", { defaults: TERMS_DEFAULTS, description: "Until this is set up, the built-in text is shown.", labels: { updated: "Last updated line", sections: "Sections" } }),
    ps("privacy", "content", "Privacy Policy", { defaults: PRIVACY_DEFAULTS, description: "Until this is set up, the built-in text is shown.", labels: { updated: "Last updated line", sections: "Sections" } }),
  ],
  "not-found": [
    ps("not-found", "content", "404 page", {
      description: "Shown for any address the site does not have. Until this is set up, the built-in text is used.",
      defaults: NOT_FOUND_DEFAULTS,
      labels: { primary: "Main button", secondary: "Second link", linksTitle: "Suggested pages title", links: "Suggested pages" },
    }),
  ],
  team: [ps("team", "hero", "Hero"), ps("team", "teams", "Teams row"), ps("team", "people", "People heading"), ps("team", "cta", "Closing call to action"), seo("team")],
  pricing: [ps("pricing", "copy", "Page copy", { labels: { planLabels: "Plan card labels" } }), seo("pricing")],
  careers: [
    ps("careers", "hero", "Hero", { hide: ["primaryEmail"] }),
    ps("careers", "why", "Why Drawtiq"),
    ps("careers", "roles", "Open roles heading"),
    ps("careers", "role-open", "\"Don't see your role?\"", { hide: ["email"] }),
    ps("careers", "hiring", "Hiring steps heading"),
    ps("careers", "faq", "FAQ heading"),
    ps("careers", "cta", "Closing call to action", { hide: ["email"] }),
    ps("careers-role", "shared", "Labels on every job page"),
    ps("careers-role", "apply", "Application page"),
    seo("careers"),
  ],
  insights: [ps("insights", "hero", "Hero"), ps("insights", "list", "Article list"), ps("insights", "cta", "Closing call to action"), ps("insights-detail", "shared", "Labels on every article"), seo("insights")],
  contact: [ps("contact", "next-steps", "What happens next", { kinds: { steps: "list" } }), seo("contact")],
  "ai-tools": [
    ps("design-review", "hero", "Design review · hero"),
    ps("design-review", "tool", "Design review · tool"),
    ps("design-review", "cta", "Design review · closing call to action"),
    seo("design-review"),
    ps("global", "chatbot", "Chat assistant", { kinds: { quickReplies: "list", knowledge: "textarea" }, labels: { quickReplies: "Quick replies", knowledge: "Extra facts (one per line)", enabled: "Show the chat assistant" } }),
  ],
  "header-footer": [
    ps("global", "site", "Header, logos and copyright", { ensure: { telephone: "" }, hints: { telephone: "Business phone in international format, for example +8801XXXXXXXXX. Used in search and AI listings." }, kinds: { logoPath: "image", footerLogoPath: "image" }, labels: { logoPath: "Logo (light backgrounds)", footerLogoPath: "White logo (dark backgrounds)", logoAlt: "Logo description (alt text)", footerLogoAlt: "White logo description", logoAriaLabel: "Logo link label (screen readers)", navCtaLabel: "Header button label", navCtaHref: "Header button link", mobileCtaEyebrow: "Mobile menu label", mobileCtaLabel: "Mobile menu button", footerCtaLabel: "Footer button label", copyrightSuffix: "Text after the copyright" } }),
    ps("global", "footer-modern", "Footer", { labels: { marquee: "Moving word strip", exploreLabel: "First column title", companyLabel: "Second column title", connectLabel: "Social column title", wordmark: "Large wordmark", status: "Status line" } }),
  ],
};

export function findSectionDef(table: string, pageKey: string | null | undefined, key: string): SectionDef | undefined {
  for (const defs of Object.values(PAGE_SECTIONS)) {
    const def = defs.find((d) => d.table === table && d.key === key && (table !== "page_sections" || d.pageKey === pageKey));
    if (def) return def;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Field inference from stored content
// ---------------------------------------------------------------------------
const WORDS: Record<string, string> = {
  cta: "call to action", href: "link", url: "link", seo: "SEO", faq: "FAQ", ui: "UI", ux: "UX", id: "ID",
  eyebrow: "small label", kicker: "kicker", lead: "intro", primary: "primary", secondary: "secondary",
};
const LABELS: Record<string, string> = {
  eyebrow: "Small label (eyebrow)", heading: "Heading", lead: "Intro", intro: "Intro", note: "Note", body: "Text",
  paragraph: "Paragraph", paragraphs: "Paragraphs", label: "Label", title: "Title", button: "Button", cta: "Button",
  ctaPrimary: "Main button", ctaSecondary: "Second link", href: "Link", items: "Items", steps: "Steps", emptyText: "Text when the list is empty",
  disclaimer: "Disclaimer", greeting: "Greeting", placeholder: "Placeholder", status: "Status", index: "Number", number: "Number",
  caption: "Caption", symbol: "Symbol", text: "Text", value: "Value", name: "Name",
};
// Common keys first, in reading order; the four hero cards and note lines in page order.
const ORDER = ["eyebrow", "kicker", "index", "number", "symbol", "label", "status", "title", "heading", "emphasis", "lead", "intro", "body", "paragraph", "paragraphs", "note", "text", "product", "brand", "motion", "video", "drawn", "mono"];

export function humanize(key: string): string {
  if (LABELS[key]) return LABELS[key];
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").toLowerCase().split(" ");
  const text = words.map((w) => WORDS[w] ?? w).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const isRich = (v: string) => /<(em|span)\b/i.test(v);
const hasBreaks = (v: string) => /<br\s*\/?>/i.test(v);
const isUrlKey = (k: string) => /(href|url|link)$/i.test(k);
const isLong = (k: string, v: string) => v.length > 90 || /(lead|body|paragraph|note|description|intro|disclaimer|greeting|knowledge|answer|subheading|hint|text)$/i.test(k);
// Image paths only: never alt texts or labels that merely mention a logo.
const isImageKey = (k: string, v: string) =>
  !/(alt|label|aria|caption|text|index)$/i.test(k) &&
  (/^(image|logo|photo|avatar|poster)$/i.test(k) || /(image|logo|photo|avatar|poster)(path|url|src)?$/i.test(k) || /\.(png|jpe?g|webp|svg|gif|avif)$/i.test(v));

/** Singular item name for "+ Add …" buttons, from the list's key. */
const ITEM_NAMES: Record<string, string> = { marquee: "word", quickReplies: "reply", categories: "category", principles: "principle", items: "item", steps: "step", values: "value", stats: "result", cards: "card", paragraphs: "paragraph" };
export function itemName(key: string): string {
  if (ITEM_NAMES[key]) return ITEM_NAMES[key];
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(" ");
  const last = words.at(-1) ?? "item";
  return last.endsWith("ies") ? last.slice(0, -3) + "y" : last.endsWith("s") ? last.slice(0, -1) : "item";
}

function stringKind(key: string, value: string): SectionField["kind"] {
  if (isRich(value)) return "heading";
  if (hasBreaks(value)) return "lines";
  if (/email$/i.test(key)) return "email";
  if (isUrlKey(key)) return "url";
  if (isImageKey(key, value)) return "image";
  return isLong(key, value) ? "textarea" : "text";
}

function itemFieldsFor(items: Array<Record<string, unknown>>): ItemField[] {
  const keys = [...new Set(items.flatMap((item) => Object.keys(item ?? {})))];
  return sortKeys(keys).map((name) => {
    const sample = items.map((item) => item?.[name]).find((v) => typeof v === "string") as string | undefined;
    const kind = sample === undefined ? "text" : stringKind(name, sample);
    return {
      name,
      label: humanize(name),
      kind: kind === "heading" || kind === "lines" || kind === "textarea" || kind === "url" ? kind : "text",
    };
  });
}

function sortKeys(keys: string[]): string[] {
  const rank = (k: string) => {
    const i = ORDER.indexOf(k);
    if (i >= 0) return i;
    if (/href$/i.test(k)) return 90;
    if (/^cta|cta$/i.test(k)) return 80;
    return 50;
  };
  return [...keys].sort((a, b) => rank(a) - rank(b));
}

function inferField(key: string, value: unknown, def: SectionDef, prefix = ""): SectionField | null {
  const path = prefix ? `${prefix}.${key}` : key;
  const label = def.labels?.[path] ?? def.labels?.[key] ?? humanize(key);
  const hint = def.hints?.[path] ?? def.hints?.[key];
  const forced = def.kinds?.[path] ?? def.kinds?.[key];

  if (forced === "projects" || forced === "posts") return { kind: forced, key, label, hint, max: def.max?.[key] };
  if (forced === "list") return { kind: "list", key, label, hint, itemLabel: itemName(key), long: Array.isArray(value) && value.some((v) => String(v).length > 90) };
  if (forced === "image") return { kind: "image", key, label, hint };
  if (forced === "textarea" || forced === "lines") return { kind: forced, key, label, hint };

  if (typeof value === "boolean") return { kind: "boolean", key, label, hint };
  if (typeof value === "number") return { kind: "number", key, label, hint };
  if (typeof value === "string" || value === null || value === undefined) {
    const kind = stringKind(key, value ?? "");
    return kind === "heading"
      ? { kind, key, label, hint, outline: /headline-outline/.test(value ?? "") }
      : ({ kind, key, label, hint } as SectionField);
  }
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === "string")) {
      return { kind: "list", key, label, hint, itemLabel: itemName(key), long: value.some((v) => String(v).length > 90) || /paragraph/i.test(key) };
    }
    const items = value.filter((v) => v && typeof v === "object") as Array<Record<string, unknown>>;
    if (!items.length) return null;
    return { kind: "repeater", key, label, hint, itemLabel: itemName(key), fields: itemFieldsFor(items) };
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (keys.length && keys.every((k) => k === "label" || k === "href")) return { kind: "link", key, label, hint };
    const fields = sortKeys(keys)
      .filter((k) => !(def.hide ?? []).includes(`${path}.${k}`))
      .map((k) => inferField(k, obj[k], def, path))
      .filter(Boolean) as SectionField[];
    return { kind: "group", key, label, hint, fields };
  }
  return null;
}

/** The input fields for a section, from its stored content. */
export function fieldsForSection(def: SectionDef, content: Record<string, unknown> | null | undefined): SectionField[] {
  const value = { ...(def.ensure ?? {}), ...(content && typeof content === "object" ? content : {}) };
  return sortKeys(Object.keys(value))
    .filter((key) => !(def.hide ?? []).includes(key))
    .map((key) => inferField(key, value[key], def))
    .filter(Boolean) as SectionField[];
}

// ---------------------------------------------------------------------------
// Server-side cleaning of submitted values
// ---------------------------------------------------------------------------
const MAX_TEXT = 5000;
const SAFE_URL = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i;

export type CleanResult = { value: Record<string, unknown>; errors: Record<string, string> };

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").slice(0, MAX_TEXT) : value == null ? "" : String(value).slice(0, MAX_TEXT);
}

function cleanUrl(value: unknown, path: string, errors: Record<string, string>): string {
  const text = cleanText(value).trim();
  if (text && !SAFE_URL.test(text)) errors[path] = "Use a site path like /contact, a full https:// link, mailto: or tel:.";
  return text;
}

function cleanItem(fields: ItemField[], item: unknown, path: string, errors: Record<string, string>) {
  const source = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
  return Object.fromEntries(
    fields.map((field) => {
      const raw = source[field.name];
      if (field.kind === "heading") return [field.name, sanitizeHeadingMarkup(cleanText(raw))];
      if (field.kind === "lines") return [field.name, textToBreaks(breaksToText(cleanText(raw)))];
      if (field.kind === "url") return [field.name, cleanUrl(raw, `${path}.${field.name}`, errors)];
      return [field.name, cleanText(raw).replace(/[<>]/g, "")];
    })
  );
}

/**
 * Builds the content to store: the stored content with each editable field
 * replaced by its cleaned submitted value. Keys not in the form are kept as
 * they are, so hidden legacy values are never lost.
 */
export function applySectionFields(
  fields: SectionField[],
  stored: Record<string, unknown>,
  submitted: Record<string, unknown>,
  allowedSlugs: { projects: string[]; posts: string[] },
  prefix = "",
  errors: Record<string, string> = {}
): CleanResult {
  const value: Record<string, unknown> = { ...stored };
  for (const field of fields) {
    const raw = submitted?.[field.key];
    const path = prefix ? `${prefix}.${field.key}` : field.key;
    switch (field.kind) {
      case "heading":
        value[field.key] = sanitizeHeadingMarkup(cleanText(raw));
        break;
      case "lines":
        value[field.key] = textToBreaks(breaksToText(cleanText(raw)));
        break;
      case "url":
        value[field.key] = cleanUrl(raw, path, errors);
        break;
      case "email": {
        const text = cleanText(raw).trim();
        if (text && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) errors[path] = "Enter a valid email address.";
        value[field.key] = text;
        break;
      }
      case "image": {
        const text = cleanText(raw).trim();
        if (text && !/^(\/(?!\/)|https:\/\/)/i.test(text)) errors[path] = "Upload an image or use a /path or https:// link.";
        value[field.key] = text;
        break;
      }
      case "number":
        value[field.key] = Number.isFinite(Number(raw)) ? Number(raw) : 0;
        break;
      case "boolean":
        value[field.key] = raw === true;
        break;
      case "list":
        value[field.key] = (Array.isArray(raw) ? raw : []).map((v) => cleanText(v).replace(/[<>]/g, "").trim()).filter(Boolean).slice(0, field.max ?? 50);
        break;
      case "link": {
        const link = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
        value[field.key] = { label: cleanText(link.label).replace(/[<>]/g, ""), href: cleanUrl(link.href, `${path}.href`, errors) };
        break;
      }
      case "group": {
        const base = stored?.[field.key] && typeof stored[field.key] === "object" ? (stored[field.key] as Record<string, unknown>) : {};
        const sub = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
        value[field.key] = applySectionFields(field.fields, base, sub, allowedSlugs, path, errors).value;
        break;
      }
      case "repeater": {
        const items = (Array.isArray(raw) ? raw : []).slice(0, field.max ?? 30);
        value[field.key] = items.map((item, i) => cleanItem(field.fields, item, `${path}.${i}`, errors));
        break;
      }
      case "projects":
      case "posts": {
        const allowed = allowedSlugs[field.kind];
        value[field.key] = (Array.isArray(raw) ? raw : []).filter((slug): slug is string => typeof slug === "string" && allowed.includes(slug)).slice(0, field.max ?? 12);
        break;
      }
      default:
        value[field.key] = cleanText(raw).replace(/[<>]/g, "");
    }
  }
  return { value, errors };
}
