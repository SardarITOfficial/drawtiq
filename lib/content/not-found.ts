import "server-only";

import { getPageSections } from "@/lib/content/cms";
import { pageContent } from "@/lib/content/page-content";
import { textGlyphs } from "@/lib/content/glyphs";
import { NOT_FOUND_DEFAULTS, type NotFoundContent } from "@/lib/content/not-found-defaults";

/**
 * 404 page copy. Once the section exists in the CMS it is the only source
 * (an emptied field stays empty, as everywhere else). Before it has been set
 * up, the built-in copy is shown so the page is never blank.
 */
export async function getNotFoundContent(): Promise<NotFoundContent> {
  const { data } = await getPageSections("not-found");
  if (!data.some((section) => section.section_key === "content")) return textGlyphs(NOT_FOUND_DEFAULTS);
  return pageContent("not-found", "content", NOT_FOUND_DEFAULTS);
}
