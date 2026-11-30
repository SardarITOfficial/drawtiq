import "server-only";
import { cleanRichDoc } from "./rich-text";

import { cache } from "react";
import { hasSupabaseEnv } from "@/lib/env";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { getFaqs } from "./cms";
import { getCmsVersion, isCmsV2 } from "./cms-version";
import { fallbackProjects, projectAliases } from "./fallback-projects";
import { fallbackPosts } from "./fallback-posts";
import {
  fallbackServiceDetails,
  fallbackServices,
} from "./fallback-services";
import type {
  ContentResult,
  ContentSource,
  PostBlock,
  PublicDeliverable,
  PublicFaq,
  PublicPost,
  GalleryImage,
  PublicProject,
  PublicService,
  ServiceDetailFallback,
} from "./types";

type ContentMode = "auto" | "database" | "fallback";

type ProjectRow = {
  slug: string;
  title: string;
  subtitle: string | null;
  category: string | null;
  discipline: string | null;
  industry: string | null;
  scope: string | null;
  summary: string | null;
  challenge: string | null;
  approach: string | null;
  solution: string | null;
  outcome: string | null;
  visual_key: string | null;
  gallery: unknown;
  featured: boolean | null;
  sort_order: number | null;
  seo_title: string | null;
  seo_description: string | null;
  cover_image_path?: string | null;
  background_color?: string | null;
  project_type?: string | null;
  lead?: string | null;
  stats?: unknown;
  is_concept?: boolean | null;
  external_url?: string | null;
  external_label?: string | null;
  updated_at?: string | null;
  content?: unknown;
};

type ServiceRow = {
  slug: string;
  title: string;
  blurb: string | null;
  intro: string | null;
  icon: string | null;
  preview_path: string | null;
  tags: unknown;
  deliverables: unknown;
  faqs: unknown;
  sort_order: number | null;
  seo_title: string | null;
  seo_description: string | null;
  detail?: unknown;
};

type PostRow = {
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  read_time: string | null;
  visual: string | null;
  label: string | null;
  display: unknown;
  body: unknown;
  sort_order: number | null;
  published_at: string | null;
  created_at: string | null;
  updated_at?: string | null;
  cover_image_path?: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

// "*" so the optional background_color column (20261103000100) is read when
// it exists and never breaks the query before.
const PROJECT_COLUMNS = "*";

// "*" rather than a column list so the optional detail column
// (20261101000100) is read when it exists and never breaks the query before.
const SERVICE_COLUMNS = "*";

const POST_COLUMNS = "*";

const SERVICE_DETAIL_PATHS: Record<string, string> = {
  "service-ui-ux": "/service-ui-ux",
  "ui-ux-design": "/service-ui-ux",
  "digital-product-design": "/service-ui-ux",
  "service-graphic-design": "/service-graphic-design",
  "brand-identity": "/service-graphic-design",
  "graphic-design": "/service-graphic-design",
  "service-motion-design": "/service-motion-design",
  "motion-design": "/service-motion-design",
  "service-video-editing": "/service-video-editing",
  "video-editing": "/service-video-editing",
};

/**
 * CMS v2: every service has its own page. The four built-in pages keep their
 * addresses for their own service; every other service, including Digital
 * Product Design and Branding, renders at /services/<slug>.
 */
const V2_DETAIL_PATHS: Record<string, string> = {
  "service-ui-ux": "/service-ui-ux",
  "ui-ux-design": "/service-ui-ux",
  "service-graphic-design": "/service-graphic-design",
  "graphic-design": "/service-graphic-design",
  "service-motion-design": "/service-motion-design",
  "motion-design": "/service-motion-design",
  "service-video-editing": "/service-video-editing",
  "video-editing": "/service-video-editing",
};

/** CMS v2: the one service each built-in page shows. */
const V2_ROUTE_SERVICE: Record<string, string> = {
  "service-ui-ux": "ui-ux-design",
  "service-graphic-design": "graphic-design",
  "service-motion-design": "motion-design",
  "service-video-editing": "video-editing",
};

const POST_VISUALS = ["one", "two", "three", "four", "five"] as const;

function contentMode(): ContentMode {
  const configured = process.env.PUBLIC_CONTENT_SOURCE?.trim().toLowerCase();

  if (configured === "fallback" || configured === "static") {
    return "fallback";
  }

  if (configured === "database" || configured === "supabase") {
    return "database";
  }

  return "auto";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unable to load content.";
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => asString(item))
    .filter((item): item is string => Boolean(item));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeDeliverables(value: unknown): PublicDeliverable[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (typeof item === "string") {
      const title = item.trim();
      return title ? [{ title, body: "" }] : [];
    }

    const record = asRecord(item);
    if (!record) {
      return [];
    }

    const title =
      asString(record.title) ?? asString(record.name) ?? asString(record.label);
    const body =
      asString(record.description) ??
      asString(record.body) ??
      asString(record.text) ??
      asString(record.detail) ??
      "";

    return title ? [{ title, body }] : [];
  });
}

function normalizeFaqs(value: unknown): PublicFaq[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    const record = asRecord(item);
    if (!record) {
      return [];
    }

    const q = asString(record.question) ?? asString(record.q);
    const a = asString(record.answer) ?? asString(record.a);

    return q && a ? [{ q, a }] : [];
  });
}

function normalizeBlocks(value: unknown): PostBlock[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const blocks: PostBlock[] = [];

  for (const item of value) {
    const record = asRecord(item);
    if (!record) {
      continue;
    }

    const type = asString(record.type);
    const text = asString(record.text);

    if (type === "p" && text) {
      blocks.push({ type: "p", text });
    } else if (type === "h2" && text) {
      blocks.push({ type: "h2", text });
    } else if (type === "quote" && text) {
      blocks.push({ type: "quote", text });
    } else if (type === "list") {
      const items = asStringArray(record.items);
      if (items.length) {
        blocks.push({ type: "list", items });
      }
    }
  }

  return blocks;
}

function normalizeDisplay(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  const record = asRecord(value);
  if (!record) {
    return "";
  }

  return (
    asString(record.html) ??
    asString(record.markup) ??
    asString(record.display) ??
    asString(record.text) ??
    ""
  );
}

/** Gallery items are { src, alt } objects; plain path strings are accepted too. */
function normalizeGallery(value: unknown): GalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return { src: item.trim(), alt: "" };
      const record = asRecord(item);
      return record ? { src: asString(record.src)?.trim() ?? "", alt: asString(record.alt)?.trim() ?? "" } : { src: "", alt: "" };
    })
    .filter((item) => item.src && (/^https:\/\//.test(item.src) || (item.src.startsWith("/") && !item.src.startsWith("//"))));
}

/** Only http(s) links are shown as the external project button. */
function safeExternalUrl(value: unknown): string | null {
  const url = asString(value)?.trim();
  return url && /^https?:\/\/\S+$/i.test(url) ? url : null;
}

function mapProject(row: ProjectRow, v2 = false, version = 0): PublicProject {
  // In v2 the database is the only source for every text field.
  const fallback = v2 ? undefined : fallbackProjects.find((item) => item.slug === row.slug);
  // The mock-up illustration (shown only without a cover image) keeps its
  // built-in artwork data in both modes; it is not page copy.
  const art = fallbackProjects.find((item) => item.slug === row.slug);
  const configuredVisualKey = asString(row.visual_key);
  const visualKey =
    configuredVisualKey && configuredVisualKey !== "custom"
      ? configuredVisualKey
      : art?.visualKey ?? "custom";

  return {
    slug: row.slug,
    title: row.title || fallback?.title || (v2 ? "" : "Untitled project"),
    subtitle: asString(row.subtitle) ?? fallback?.subtitle ?? null,
    // The built-in project keeps its longer hero line until the summary is edited.
    // Level 2 stores the case-study hero line in projects.lead. Before that
    // an unedited built-in project keeps its longer built-in line.
    lead: version >= 2
      ? asString(row.lead) ?? asString(row.summary) ?? null
      : art?.lead && asString(row.summary) === art.summary
        ? art.lead
        : asString(row.summary) ?? fallback?.lead ?? null,
    summary: asString(row.summary) ?? fallback?.summary ?? null,
    category: asString(row.category) ?? fallback?.category ?? null,
    discipline: asString(row.discipline) ?? fallback?.discipline ?? null,
    industry: asString(row.industry) ?? fallback?.industry ?? null,
    scope: asString(row.scope) ?? fallback?.scope ?? null,
    challenge: asString(row.challenge) ?? fallback?.challenge ?? null,
    approach: asString(row.approach) ?? fallback?.approach ?? null,
    solution: asString(row.solution) ?? fallback?.solution ?? null,
    outcome: asString(row.outcome) ?? fallback?.outcome ?? null,
    visualKey,
    featured: row.featured === true,
    sortOrder: asNumber(row.sort_order),
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    galleryImages: normalizeGallery(row.gallery),
    externalUrl: safeExternalUrl(row.external_url),
    externalLabel: asString(row.external_label) ?? null,
    coverImage: asString(row.cover_image_path) ?? (version >= 2 ? null : art?.coverImage) ?? null,
    backgroundColor: asString(row.background_color) ?? null,
    seoTitle: asString(row.seo_title) ?? fallback?.seoTitle ?? null,
    seoDescription:
      asString(row.seo_description) ?? fallback?.seoDescription ?? null,
    visual: visualKey === art?.visualKey ? art?.visual : undefined,
    projectType: asString(row.project_type) ?? null,
    stats: normalizeStats(row.stats),
    isConcept: row.is_concept === true,
    updatedAt: asString(row.updated_at) ?? null,
    content: cleanRichDoc(row.content),
  };
}

function mapService(row: ServiceRow, v2 = false, version = 0): PublicService {
  // In v2 the database is the only source: no built-in copy fills gaps.
  const fallback = v2 ? undefined : fallbackServices.find((item) => item.slug === row.slug);
  const tags = asStringArray(row.tags);
  const deliverables = normalizeDeliverables(row.deliverables);
  const faqs = normalizeFaqs(row.faqs);

  return {
    id: asString((row as unknown as { id?: unknown }).id) ?? undefined,
    slug: row.slug,
    title: row.title || fallback?.title || (v2 ? "" : "Untitled service"),
    blurb: asString(row.blurb) ?? fallback?.blurb ?? null,
    intro: asString(row.intro) ?? fallback?.intro ?? null,
    icon: asString(row.icon) ?? fallback?.icon ?? null,
    previewPath: asString(row.preview_path) ?? (version >= 2 ? null : fallbackServices.find((item) => item.slug === row.slug)?.previewPath) ?? null,
    tags: tags.length ? tags : fallback?.tags ?? [],
    deliverables: deliverables.length
      ? deliverables
      : fallback?.deliverables ?? [],
    faqs: faqs.length ? faqs : fallback?.faqs ?? [],
    sortOrder: asNumber(row.sort_order),
    // Built-in services keep their dedicated pages; any other service gets /services/<slug>.
    detailPath: (v2 ? V2_DETAIL_PATHS : SERVICE_DETAIL_PATHS)[row.slug] ?? `/services/${row.slug}`,
    seoTitle: asString(row.seo_title) ?? fallback?.seoTitle ?? null,
    seoDescription:
      asString(row.seo_description) ?? fallback?.seoDescription ?? null,
    detail: normalizeServiceDetail(row.detail),
  };
}

/** Keep only well-formed, non-empty overrides from services.detail. */
function normalizeServiceDetail(value: unknown): PublicService["detail"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const text = (item: unknown) => (typeof item === "string" && item.trim() ? item.trim() : undefined);
  const detail: NonNullable<PublicService["detail"]> = {};

  if (text(raw.number)) detail.number = text(raw.number);
  if (text(raw.heroTitle)) detail.heroTitle = text(raw.heroTitle);
  if (raw.explore && typeof raw.explore === "object") {
    const explore = raw.explore as Record<string, unknown>;
    detail.explore = { label: text(explore.label), href: text(explore.href) };
  }
  if (text(raw.introHeadingPrefix)) detail.introHeadingPrefix = text(raw.introHeadingPrefix);
  if (text(raw.introHeadingEmphasis)) detail.introHeadingEmphasis = text(raw.introHeadingEmphasis);
  if (text(raw.sectionLabel)) detail.sectionLabel = text(raw.sectionLabel);
  const background = text(raw.imageBackground);
  if (background && /^#[0-9a-f]{6}$/i.test(background)) detail.imageBackground = background;

  const paragraphs = Array.isArray(raw.introParagraphs) ? raw.introParagraphs.map(text).filter(Boolean) as string[] : [];
  if (paragraphs.length) detail.introParagraphs = paragraphs;

  if (Array.isArray(raw.pair)) {
    detail.pair = raw.pair.slice(0, 2).map((card) => {
      const item = (card && typeof card === "object" ? card : {}) as Record<string, unknown>;
      return { number: text(item.number) ?? "", title: text(item.title) ?? "", body: text(item.body) ?? "" };
    });
  }

  if (raw.cta && typeof raw.cta === "object") {
    const cta = raw.cta as Record<string, unknown>;
    detail.cta = { heading: text(cta.heading), body: text(cta.body), label: text(cta.label), href: text(cta.href) };
  }

  return detail;
}

/** A project's own stats: up to four { number, label } pairs with text. */
function normalizeStats(value: unknown): Array<{ number: string; label: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>) : {}))
    .map((item) => ({ number: asString(item.number) ?? "", label: asString(item.label) ?? "" }))
    .filter((item) => item.number || item.label)
    .slice(0, 4);
}

function mapPost(row: PostRow, v2 = false): PublicPost {
  const fallback = v2 ? undefined : fallbackPosts.find((item) => item.slug === row.slug);
  const visual = POST_VISUALS.includes(
    row.visual as (typeof POST_VISUALS)[number]
  )
    ? (row.visual as PublicPost["visual"])
    : fallback?.visual ?? "one";
  const display = normalizeDisplay(row.display) || fallback?.display || "";
  const body = normalizeBlocks(row.body);
  const date =
    asString(row.published_at) ?? asString(row.created_at) ?? fallback?.date ?? "";

  return {
    slug: row.slug,
    title: row.title || fallback?.title || (v2 ? "" : "Untitled note"),
    excerpt: asString(row.excerpt) ?? fallback?.excerpt ?? "",
    category: asString(row.category) ?? fallback?.category ?? (v2 ? "" : "Insights"),
    readTime: asString(row.read_time) ?? fallback?.readTime ?? "",
    date,
    visual,
    label: asString(row.label) ?? fallback?.label ?? "",
    display,
    body: body.length ? body : fallback?.body ?? [],
    sortOrder: asNumber(row.sort_order),
    seoTitle: asString(row.seo_title) ?? null,
    seoDescription: asString(row.seo_description) ?? null,
    updatedAt: asString(row.updated_at) ?? null,
    coverImage: asString(row.cover_image_path) ?? null,
  };
}

function fallbackPostList(): PublicPost[] {
  return fallbackPosts.map((post, index) => ({
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category,
    readTime: post.readTime,
    date: post.date,
    visual: post.visual,
    label: post.label,
    display: post.display,
    body: post.body,
    sortOrder: index + 1,
    seoTitle: null,
    seoDescription: null,
  }));
}

function emptyResult<T>(data: T, source: ContentSource, error: string | null = null): ContentResult<T> {
  return { data, source, error };
}

/**
 * Public content fetchers.
 *
 * In auto mode, the database is used as soon as it has at least one published
 * record. Otherwise the original hardcoded content is returned so the site
 * keeps working before Supabase has been configured or seeded. Set
 * PUBLIC_CONTENT_SOURCE to "fallback" or "database" to force either side while
 * content is being verified.
 */

export const getPublishedProjects = cache(
  async (): Promise<ContentResult<PublicProject[]>> => {
    const mode = contentMode();

    if (mode === "fallback" || !hasSupabaseEnv()) {
      return emptyResult(fallbackProjects, "fallback");
    }

    try {
      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("projects")
        .select(PROJECT_COLUMNS)
        .eq("status", "published")
        .order("sort_order", { ascending: true })
        .order("published_at", { ascending: false, nullsFirst: false });

      if (error) {
        throw new Error(error.message);
      }

      const version = await getCmsVersion();
      const v2 = version >= 1;
      const projects = ((data ?? []) as ProjectRow[])
        .map((row) => mapProject(row, v2, version))
        .sort((a, b) => a.sortOrder - b.sortOrder);

      if (projects.length === 0 && mode === "auto" && !v2) {
        return emptyResult(fallbackProjects, "fallback");
      }

      return emptyResult(projects, "database");
    } catch (error) {
      return emptyResult(fallbackProjects, "fallback", errorMessage(error));
    }
  }
);

export const getPublishedProject = cache(
  async (slug: string): Promise<ContentResult<PublicProject | null>> => {
    const collection = await getPublishedProjects();
    const canonicalSlug = projectAliases[slug] ?? slug;
    const project =
      collection.data.find((item) => item.slug === canonicalSlug) ?? null;

    return {
      data: project,
      source: collection.source,
      error: collection.error,
    };
  }
);

export const getPublishedServices = cache(
  async (): Promise<ContentResult<PublicService[]>> => {
    const mode = contentMode();

    if (mode === "fallback" || !hasSupabaseEnv()) {
      return emptyResult(fallbackServices, "fallback");
    }

    try {
      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("services")
        .select(SERVICE_COLUMNS)
        .eq("status", "published")
        .order("sort_order", { ascending: true })
        .order("published_at", { ascending: false, nullsFirst: false });

      if (error) {
        throw new Error(error.message);
      }

      const version = await getCmsVersion();
      const v2 = version >= 1;
      const services = ((data ?? []) as ServiceRow[])
        .map((row) => mapService(row, v2, version))
        .sort((a, b) => a.sortOrder - b.sortOrder);

      if (services.length === 0 && mode === "auto" && !v2) {
        return emptyResult(fallbackServices, "fallback");
      }

      return emptyResult(services, "database");
    } catch (error) {
      return emptyResult(fallbackServices, "fallback", errorMessage(error));
    }
  }
);

export const getPublishedServiceDetail = cache(
  async (
    routeSlug: string
  ): Promise<ContentResult<ServiceDetailFallback | null>> => {
    const fallbackDetail =
      fallbackServiceDetails.find((detail) => detail.routeSlug === routeSlug) ??
      null;

    if (!fallbackDetail) {
      return emptyResult(null, "fallback");
    }

    const [collection, v2] = await Promise.all([getPublishedServices(), isCmsV2()]);

    if (v2 && collection.source === "database") {
      const slug = V2_ROUTE_SERVICE[routeSlug] ?? routeSlug;
      const service = collection.data.find((item) => item.slug === slug);
      return {
        data: service ? await serviceDetailV2(service, routeSlug) : null,
        source: "database",
        error: collection.error,
      };
    }

    if (collection.source === "fallback") {
      return {
        data: fallbackDetail,
        source: "fallback",
        error: collection.error,
      };
    }

    // The most specific slug wins (graphic-design before brand-identity).
    const service =
      [...fallbackDetail.serviceSlugs]
        .reverse()
        .map((slug) => collection.data.find((item) => item.slug === slug))
        .find(Boolean) ?? null;

    if (!service) {
      return {
        data: null,
        source: "database",
        error: collection.error,
      };
    }

    return {
      data: {
        ...fallbackDetail,
        // Built-in hover drawings are not hero images; only admin uploads are.
        image: service.previewPath && !service.previewPath.startsWith("/assets/services/") ? service.previewPath : null,
        imageBackground: service.detail?.imageBackground ?? null,
        heroTitle: service.blurb || fallbackDetail.heroTitle,
        lead: service.intro || fallbackDetail.lead,
        number: service.detail?.number || fallbackDetail.number,
        introHeadingPrefix: service.detail?.introHeadingPrefix || fallbackDetail.introHeadingPrefix,
        introHeadingEmphasis: service.detail?.introHeadingEmphasis || fallbackDetail.introHeadingEmphasis,
        introParagraphs: service.detail?.introParagraphs?.length
          ? service.detail.introParagraphs
          : fallbackDetail.introParagraphs,
        sectionLabel: service.detail?.sectionLabel || fallbackDetail.sectionLabel,
        // Each card field falls back on its own, so editing one title keeps the rest.
        pair: fallbackDetail.pair.map((card, index) => ({
          number: service.detail?.pair?.[index]?.number || card.number,
          title: service.detail?.pair?.[index]?.title || card.title,
          body: service.detail?.pair?.[index]?.body || card.body,
        })),
        cta: {
          heading: service.detail?.cta?.heading || fallbackDetail.cta.heading,
          body: service.detail?.cta?.body || fallbackDetail.cta.body,
          label: service.detail?.cta?.label || fallbackDetail.cta.label,
          href: service.detail?.cta?.href || fallbackDetail.cta.href,
        },
        deliverables: service.deliverables.length
          ? service.deliverables
          : fallbackDetail.deliverables,
        faqs: service.faqs.length ? service.faqs : fallbackDetail.faqs,
        seoTitle: service.seoTitle || fallbackDetail.seoTitle,
        seoDescription:
          service.seoDescription || fallbackDetail.seoDescription,
      },
      source: "database",
      error: collection.error,
    };
  }
);

/**
 * Detail page content for a service added in the admin (one without a
 * built-in page). Everything comes from the service's own fields, with
 * neutral defaults for anything left empty.
 */
export const getServiceDetailBySlug = cache(
  async (slug: string): Promise<ServiceDetailFallback | null> => {
    const [{ data: services }, v2] = await Promise.all([getPublishedServices(), isCmsV2()]);
    const index = services.findIndex((item) => item.slug === slug);
    const service = services[index];
    if (!service) return null;
    if (v2) return serviceDetailV2(service, `services/${service.slug}`);

    const detail = service.detail ?? {};
    const pair = (detail.pair ?? [])
      .filter((card) => card?.title)
      .map((card, i) => ({ number: card.number || `0${i + 1}`, title: card.title || "", body: card.body || "" }));

    return {
      routeSlug: `services/${service.slug}`,
      serviceSlugs: [service.slug],
      number: detail.number || String(index + 1).padStart(2, "0"),
      heroTitle: service.blurb || service.title,
      lead: service.intro || "",
      introHeadingPrefix: detail.introHeadingPrefix || service.title,
      introHeadingEmphasis: detail.introHeadingEmphasis || "",
      introParagraphs: detail.introParagraphs ?? [],
      sectionLabel: detail.sectionLabel || "What’s included",
      deliverables: service.deliverables,
      faqs: service.faqs,
      pair,
      cta: {
        heading: detail.cta?.heading || "Have a project in mind?",
        body: detail.cta?.body || "Tell us what you are working on and we will suggest a sensible place to start.",
        label: detail.cta?.label || "Start a project",
        href: detail.cta?.href || "/contact",
      },
      exploreHref: "/work",
      exploreLabel: "Explore selected work",
      visual: null,
      image: service.previewPath && !service.previewPath.startsWith("/assets/services/") ? service.previewPath : null,
      imageBackground: service.detail?.imageBackground ?? null,
      seoTitle: service.seoTitle || service.title,
      seoDescription: service.seoDescription || service.intro || "",
    };
  }
);

/**
 * CMS v2 detail page: only this service's own stored content and its own
 * FAQs. Empty fields stay empty and the page hides those elements.
 */
async function serviceDetailV2(service: PublicService, routeSlug: string): Promise<ServiceDetailFallback> {
  const detail = service.detail ?? {};
  const { data: faqs } = service.id ? await getFaqs("service", service.id) : { data: [] };
  return {
    routeSlug,
    serviceSlugs: [service.slug],
    number: detail.number ?? "",
    heroTitle: detail.heroTitle ?? "",
    lead: service.intro ?? "",
    introHeadingPrefix: detail.introHeadingPrefix ?? "",
    introHeadingEmphasis: detail.introHeadingEmphasis ?? "",
    introParagraphs: detail.introParagraphs ?? [],
    sectionLabel: detail.sectionLabel ?? "",
    deliverables: service.deliverables,
    faqs: faqs.map((item) => ({ q: item.question, a: item.answer })),
    pair: (detail.pair ?? []).filter((card) => card.title || card.body),
    cta: {
      heading: detail.cta?.heading ?? "",
      body: detail.cta?.body ?? "",
      label: detail.cta?.label ?? "",
      href: detail.cta?.href ?? "",
    },
    exploreHref: detail.explore?.href ?? "",
    exploreLabel: detail.explore?.label ?? "",
    visual: null,
    image: service.previewPath && !service.previewPath.startsWith("/assets/services/") ? service.previewPath : null,
    imageBackground: detail.imageBackground ?? null,
    seoTitle: service.seoTitle ?? "",
    seoDescription: service.seoDescription ?? "",
  };
}

export const getPublishedPosts = cache(
  async (): Promise<ContentResult<PublicPost[]>> => {
    const mode = contentMode();

    if (mode === "fallback" || !hasSupabaseEnv()) {
      return emptyResult(fallbackPostList(), "fallback");
    }

    try {
      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("blog_posts")
        .select(POST_COLUMNS)
        .eq("status", "published")
        .order("sort_order", { ascending: true })
        .order("published_at", { ascending: false, nullsFirst: false });

      if (error) {
        throw new Error(error.message);
      }

      const v2 = await isCmsV2();
      const posts = ((data ?? []) as PostRow[])
        .map((row) => mapPost(row, v2))
        .sort((a, b) => a.sortOrder - b.sortOrder);

      if (posts.length === 0 && mode === "auto" && !v2) {
        return emptyResult(fallbackPostList(), "fallback");
      }

      return emptyResult(posts, "database");
    } catch (error) {
      return emptyResult(fallbackPostList(), "fallback", errorMessage(error));
    }
  }
);

export const getPublishedPost = cache(
  async (slug: string): Promise<ContentResult<PublicPost | null>> => {
    const collection = await getPublishedPosts();
    const post = collection.data.find((item) => item.slug === slug) ?? null;

    return {
      data: post,
      source: collection.source,
      error: collection.error,
    };
  }
);
