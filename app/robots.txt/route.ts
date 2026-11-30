import { absoluteUrl, AI_CRAWLERS, isIndexingAllowed, SITE_URL } from "@/lib/seo";

// Read per request so the ALLOW_INDEXING switch applies without a rebuild.
export const dynamic = "force-dynamic";

const PRIVATE_PATHS = ["/admin", "/admin/", "/api/", "/auth/"];

/** How the content may be used: search and AI answers yes, model training no. */
const CONTENT_SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=no";

const group = (agents: string[], rules: string[]) => [...agents.map((agent) => `User-Agent: ${agent}`), ...rules, ""].join("\n");

export function GET() {
  const disallow = (paths: string[]) => paths.map((path) => `Disallow: ${path}`);
  const body = isIndexingAllowed()
    ? [
        // Public pages are open to search engines and AI answer engines. The
        // admin, auth callbacks, APIs and per-visitor review links are not content.
        group(["*"], [CONTENT_SIGNAL, "Allow: /", ...disallow([...PRIVATE_PATHS, "/design-review?url="])]),
        group(AI_CRAWLERS, [CONTENT_SIGNAL, "Allow: /", ...disallow([...PRIVATE_PATHS, "/design-review?url="])]),
        `Host: ${SITE_URL}`,
        `Sitemap: ${absoluteUrl("/sitemap.xml")}`,
        "",
      ].join("\n")
    : [group(AI_CRAWLERS, ["Disallow: /"]), group(["*"], ["Allow: /", ...disallow(PRIVATE_PATHS)])].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
