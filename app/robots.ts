import type { MetadataRoute } from "next";
import { absoluteUrl, AI_CRAWLERS, isIndexingAllowed, SITE_URL } from "@/lib/seo";

// Read per request so the ALLOW_INDEXING switch applies without a rebuild.
export const dynamic = "force-dynamic";

const PRIVATE_PATHS = ["/admin", "/admin/", "/api/", "/auth/"];

export default function robots(): MetadataRoute.Robots {
  if (!isIndexingAllowed()) {
    // Indexing is off: AI crawlers may not read anything. Search engines may
    // still fetch pages, but only so they see the noindex tag and drop them;
    // a robots.txt block would hide that tag from them.
    return {
      rules: [
        { userAgent: AI_CRAWLERS, disallow: "/" },
        { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      ],
    };
  }

  // Public pages are open to search engines and AI answer engines. The admin,
  // auth callbacks, APIs and per-visitor review links are not content.
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS, "/design-review?url="] },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: [...PRIVATE_PATHS, "/design-review?url="] },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE_URL,
  };
}
