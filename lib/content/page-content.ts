import "server-only";
import { textGlyphs } from "@/lib/content/glyphs";

import { getPageSections } from "./cms";
import { isCmsV2 } from "./cms-version";
import { blankLike } from "./show";

/**
 * Deep-merges CMS content onto local fallback content. Arrays are replaced
 * wholesale so an editor can intentionally clear a list, while missing nested
 * fields keep their fallback values.
 */
function mergeContent(base: any, override: any): any {
  if (Array.isArray(base)) {
    return Array.isArray(override) ? override : base;
  }

  if (!base || typeof base !== "object") {
    return override ?? base;
  }

  if (!override || typeof override !== "object" || Array.isArray(override)) {
    return override ?? base;
  }

  const merged: Record<string, any> = { ...base };

  for (const [key, value] of Object.entries(override)) {
    merged[key] = key in base ? mergeContent(base[key], value) : value;
  }

  return merged;
}

/**
 * Returns a section's CMS content in the shape of `fallback`.
 *
 * Before CMS v2 the built-in fallback fills anything missing (unchanged
 * behaviour). In v2 the stored content is merged onto an empty copy of the
 * same shape, so a missing or cleared field stays empty instead of showing
 * invented copy, while renderers can still rely on the structure.
 */
export async function pageContent<T extends Record<string, any>>(
  pageKey: string,
  sectionKey: string,
  fallback: T
): Promise<T> {
  const [{ data }, v2] = await Promise.all([getPageSections(pageKey), isCmsV2()]);
  const stored = data.find((section) => section.section_key === sectionKey)?.content;
  const base = v2 ? blankLike(fallback) : fallback;
  // textGlyphs: symbols typed in the CMS (↗ ✳ …) render as text, not emoji.
  return stored && typeof stored === "object"
    ? textGlyphs(mergeContent(base, stored) as T)
    : base;
}

export type PageSeo = {
  title: string | null;
  description: string | null;
};

/**
 * Reads optional page-level SEO from page_sections. A dedicated `seo` section
 * wins; older rows with SEO filled on a content section remain supported.
 */
export async function getPageSeo(pageKey: string): Promise<PageSeo> {
  const { data } = await getPageSections(pageKey);
  const seoSection = data.find((section) => section.section_key === "seo");
  const title =
    seoSection?.seo_title?.trim() ||
    data.find((section) => section.seo_title?.trim())?.seo_title?.trim();
  const description =
    seoSection?.seo_description?.trim() ||
    data.find((section) => section.seo_description?.trim())?.seo_description?.trim();

  return {
    title: title || null,
    description: description || null,
  };
}
