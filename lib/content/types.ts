export type ContentSource = "database" | "fallback" | "mixed";

export type ContentResult<T> = {
  data: T;
  source: ContentSource;
  error: string | null;
};

export type ProjectVisualMeta = {
  brand?: string;
  number?: string;
  listNumber?: string;
  growth?: string;
  note?: string;
  listLabel?: string;
  detailLabel?: string;
  listEyebrow?: string;
};

import type { RichDoc } from "./rich-text";

export type GalleryImage = { src: string; alt: string };

export type PublicProject = {
  slug: string;
  title: string;
  subtitle: string | null;
  lead: string | null;
  summary: string | null;
  category: string | null;
  discipline: string | null;
  industry: string | null;
  scope: string | null;
  challenge: string | null;
  approach: string | null;
  solution: string | null;
  outcome: string | null;
  visualKey: string;
  featured: boolean;
  sortOrder: number;
  gallery: unknown[];
  /** Case-study gallery images, in order (empty = no gallery section). */
  galleryImages: GalleryImage[];
  /** Formatted case-study content from the rich text editor (CMS level 4). */
  content?: RichDoc | null;
  /** Button under the case-study description, e.g. "View on Behance". */
  externalUrl?: string | null;
  externalLabel?: string | null;
  /** Cover image uploaded in the admin; replaces the illustration when set. */
  coverImage?: string | null;
  /** Admin-chosen colour behind the project image; null keeps the built-in one. */
  backgroundColor?: string | null;
  /** CMS v2: shown as "Project type" on the case study; hidden when empty. */
  projectType?: string | null;
  /** CMS v2: this project's own results; the stats block is hidden when empty. */
  stats?: Array<{ number: string; label: string }>;
  /** CMS v2: shows the shared concept disclaimer on this case study. */
  isConcept?: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  /** Last edit in the CMS, for search engines. */
  updatedAt?: string | null;
  visual?: ProjectVisualMeta;
};

export type PublicDeliverable = {
  title: string;
  body: string;
};

export type PublicFaq = {
  q: string;
  a: string;
};

export type PublicService = {
  /** Database id (absent for built-in fallback services). */
  id?: string;
  slug: string;
  title: string;
  blurb: string | null;
  intro: string | null;
  icon: string | null;
  previewPath: string | null;
  tags: string[];
  deliverables: PublicDeliverable[];
  faqs: PublicFaq[];
  sortOrder: number;
  detailPath: string;
  seoTitle: string | null;
  seoDescription: string | null;
  /** Detail page overrides edited in the admin (services.detail). */
  detail?: Partial<Pick<ServiceDetailFallback, "number" | "heroTitle" | "introHeadingPrefix" | "introHeadingEmphasis" | "introParagraphs" | "sectionLabel" | "pair">> & {
    cta?: Partial<ServiceCta>;
    /** Link under the intro paragraphs on the detail page. */
    explore?: { label?: string; href?: string };
    /** Hex colour behind the uploaded service image. */
    imageBackground?: string;
  };
};

export type ServiceCta = {
  heading: string;
  body: string;
  href: string;
  label: string;
};

export type ServiceDetailFallback = {
  routeSlug: string;
  serviceSlugs: string[];
  number: string;
  heroTitle: string;
  lead: string;
  introHeadingPrefix: string;
  introHeadingEmphasis: string;
  introParagraphs: string[];
  sectionLabel: string;
  deliverables: PublicDeliverable[];
  faqs: PublicFaq[];
  pair: Array<{ number: string; title: string; body: string }>;
  cta: ServiceCta;
  exploreHref: string;
  exploreLabel: string;
  visual: "motion" | "video" | null;
  /** Service image uploaded in admin, shown in the detail hero. */
  image?: string | null;
  /** Admin-chosen colour behind that image. */
  imageBackground?: string | null;
  seoTitle: string;
  seoDescription: string;
};

export type PostBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; items: string[] };

export type PublicPost = {
  /** Last edit in the CMS, for search engines. */
  updatedAt?: string | null;
  /** Uploaded thumbnail for the blog cards (CMS level 4); empty = colour artwork. */
  coverImage?: string | null;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  date: string;
  visual: "one" | "two" | "three" | "four" | "five";
  label: string;
  display: string;
  body: PostBlock[];
  sortOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
};
