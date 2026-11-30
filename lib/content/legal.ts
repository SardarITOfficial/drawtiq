import "server-only";

import { getPageSections } from "@/lib/content/cms";
import { pageContent } from "@/lib/content/page-content";
import { PRIVACY_DEFAULTS, TERMS_DEFAULTS, type LegalContent } from "@/lib/content/legal-defaults";

/** Stored text once the page is set up in the admin, otherwise the starting text. */
export async function getLegalContent(page: "terms" | "privacy"): Promise<LegalContent> {
  const defaults = page === "terms" ? TERMS_DEFAULTS : PRIVACY_DEFAULTS;
  const { data } = await getPageSections(page);
  if (!data.some((section) => section.section_key === "content")) return defaults;
  return pageContent(page, "content", defaults);
}
